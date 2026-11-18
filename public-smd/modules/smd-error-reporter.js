const SMD_ERROR_REPORT_URL =
  location.hostname.includes("savemysidate-dev")
    ? "https://europe-west1-myspecialinvitation-dev.cloudfunctions.net/reportClientError"
    : "https://europe-west1-myspecialinvitation-1c8dd.cloudfunctions.net/reportClientError";

function isImportantFirebaseClientError_(message = "") {
  const text = String(message || "").toLowerCase();

  return [
    "api_key_service_blocked",
    "requests-to-this-api",
    "securetoken.googleapis.com",
    "identitytoolkit.googleapis.com",
    "firebaseinstallations.googleapis.com",
    "firebaseappcheck.googleapis.com",
    "auth/requests-to-this-api"
  ].some((needle) => text.includes(needle));
}

async function reportClientError_(source, errorLike) {
  const message =
    String(errorLike?.message || errorLike?.reason?.message || errorLike || "");

  if (!isImportantFirebaseClientError_(message)) return;

  const payload = {
    app: "savemysidate",
    source,
    message,
    href: location.href,
    origin: location.origin,
    userAgent: navigator.userAgent,
    createdAt: Date.now()
  };

  try {
    await fetch(SMD_ERROR_REPORT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload),
      keepalive: true
    });
  } catch {
    // Reporting must never block the customer flow.
  }
}

window.addEventListener("error", (event) => {
  reportClientError_("window.error", event.error || event.message);
});

window.addEventListener("unhandledrejection", (event) => {
  reportClientError_("window.unhandledrejection", event.reason);
});

window.SMD_REPORT_CLIENT_ERROR = reportClientError_;