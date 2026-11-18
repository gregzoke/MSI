import { initPageLocale, t } from "/modules/portal-page-locale.js?v=20261105-i18n-1";
import { appCheck } from "/modules/firebase-init.js";
import { getToken as getAppCheckToken } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";

// Submit one public agent promo request to the backend request endpoint.
// Includes preferred payout affiliate and current reference payout currency (EUR).

console.log("[AGENT-REQUEST] VERSION = 2026-05-10-b");

const form = document.getElementById("agentRequestForm");
const submitBtn = document.getElementById("submitBtn");
const formMessage = document.getElementById("formMessage");

const FN_BASE = "https://europe-west1-myspecialinvitation-1c8dd.cloudfunctions.net";

async function getAppCheckTokenSafe_() {
  try {
    if (!appCheck) return "";

    const result = await getAppCheckToken(appCheck, false);
    return result?.token || "";
  } catch (err) {
    console.warn("[agent-request] App Check token unavailable:", err);
    return "";
  }
}

function setMessage(text, type = "") {
  formMessage.textContent = text;
  formMessage.className = `form-message ${type}`.trim();
}

// Collect one public agent promo request, including preferred payout affiliate.
// Current MSI reference payout currency is fixed to EUR.
function getFormPayload() {
  const fullName = document.getElementById("fullName").value.trim();
  const email = document.getElementById("email").value.trim().toLowerCase();
  const phone = document.getElementById("phone").value.trim();
  const country = document.getElementById("country").value.trim();
  const companyName = document.getElementById("companyName").value.trim();
  const audience = document.getElementById("audience").value.trim();
  const payoutAffiliate = document.getElementById("payoutAffiliate").value.trim();
  const payoutCurrency = "EUR";
  const note = document.getElementById("note").value.trim();
  const acceptedTerms = document.getElementById("acceptedTerms").checked;

  return {
    fullName,
    email,
    phone,
    country,
    companyName,
    audience,
    payoutAffiliate,
    payoutCurrency,
    note,
    acceptedTerms
  };
}

function validatePayload(p) {
  if (!p.fullName) return t("required");
  if (!p.email) return t("required");
  if (!p.phone) return t("required");
  if (!p.country) return t("required");
  if (!p.audience) return t("required");
  if (!p.payoutAffiliate) return t("required");
  if (!p.note) return t("required");
  if (!p.acceptedTerms) return t("accept");
  return "";
}

const localeReady = initPageLocale();

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  await localeReady;
  if (submitBtn.disabled) return;
  setMessage("");

  const payload = getFormPayload();
  const validationError = validatePayload(payload);
  if (validationError) {
    setMessage(validationError, "error");
    return;
  }

  submitBtn.disabled = true;
  setMessage(t("submitting"));

    try {
    const appCheckToken = await getAppCheckTokenSafe_();

    if (!appCheckToken) {
      throw new Error(t("secure"));
    }

    const resp = await fetch(`${FN_BASE}/submitAgentPromoRequest`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Firebase-AppCheck": appCheckToken,
      },
      body: JSON.stringify(payload)
    });

    const data = await resp.json().catch(() => ({}));

    if (!resp.ok) {
      throw new Error(data?.error || `Request failed (${resp.status})`);
    }

    form.reset();

    setMessage(
      t("submitted"),
      "success"
    );

    console.log("[agent-request] submitted:", data);
  } catch (err) {
    console.error("[agent-request] submit failed:", err);
    setMessage(err?.message === t("secure") ? t("secure") : t("request_error"), "error");
  } finally {
    submitBtn.disabled = false;
  }
});