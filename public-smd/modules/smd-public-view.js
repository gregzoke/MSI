import {
  getSaveMyDatePublicOrder,
  submitSaveMyDateResponse
} from "./smd-api.js";

import {
  initSmdI18n,
  smdT,
  getSmdLang
} from "./smd-i18n.js";

const FIXED_LABEL = "Formal Invitation to follow.";

let currentOrderId = "";
let currentToken = "";
let currentPublicOrder = null;

function byId(id) {
  return document.getElementById(id);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDisplayDate(rawDate) {
  if (!rawDate) return smdT("dateFallback", "Date");

  try {
    const d = new Date(`${rawDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return rawDate;

    return d.toLocaleDateString(getSmdLang() === "en" ? "en-GB" : getSmdLang(), {
      day: "2-digit",
      month: "long",
      year: "numeric"
    });
  } catch {
    return rawDate;
  }
}

function replacePublicPlaceholders(html, data) {
  const safe = {
    hostName: escapeHtml(data.hostName),
    eventReason: escapeHtml(data.eventReason),
    eventName: escapeHtml(data.eventName || data.eventReason),
    date: escapeHtml(data.date),
    eventDate: escapeHtml(data.eventDate),
    city: escapeHtml(data.city),
    country: escapeHtml(data.country),
    cityCountry: escapeHtml(data.cityCountry),
    fixedLabel: escapeHtml(data.fixedLabel),
    backgroundImageUrl: escapeHtml(data.backgroundImageUrl),
    backgroundPath: escapeHtml(data.backgroundPath || data.backgroundImageUrl),
    brandOverlayUrl: escapeHtml(data.brandOverlayUrl),
    brandOverlayPath: escapeHtml(data.brandOverlayPath || data.brandOverlayUrl),
    brandOverlayOpacity: escapeHtml(data.brandOverlayOpacity || "0.65")
  };

  return String(html || "")
    .replaceAll("{{hostName}}", safe.hostName)
    .replaceAll("{{eventReason}}", safe.eventReason)
    .replaceAll("{{eventName}}", safe.eventName)
    .replaceAll("{{date}}", safe.date)
    .replaceAll("{{eventDate}}", safe.eventDate)
    .replaceAll("{{city}}", safe.city)
    .replaceAll("{{country}}", safe.country)
    .replaceAll("{{cityCountry}}", safe.cityCountry)
    .replaceAll("{{fixedLabel}}", safe.fixedLabel)
    .replaceAll("{{backgroundImageUrl}}", safe.backgroundImageUrl)
    .replaceAll("{{backgroundPath}}", safe.backgroundPath)
    .replaceAll("{{brandOverlayUrl}}", safe.brandOverlayUrl)
    .replaceAll("{{brandOverlayPath}}", safe.brandOverlayPath)
    .replaceAll("{{brandOverlayOpacity}}", safe.brandOverlayOpacity);
}

async function fetchTemplateHtml(template) {
  const htmlPath = String(template?.htmlPath || "/templates/shared/smd-default.html").trim();

  const res = await fetch(htmlPath, { cache: "no-store" });

  if (!res.ok) {
    throw new Error(`Template HTML not found: ${htmlPath}`);
  }

  return await res.text();
}

async function renderPublicOrder(order) {
  const iframe = byId("smdPublicPreviewFrame");
  if (!iframe) return;

  const form = order.form || {};
  const template = order.template || {};

  const data = {
    hostName: form.hostName || smdT("hostNameFallback", "Host Name"),
    eventReason:
      form.eventReason ||
      form.eventName ||
      smdT("eventReasonFallback", "Event / Reason"),
    eventName:
      form.eventName ||
      form.eventReason ||
      smdT("eventReasonFallback", "Event / Reason"),
    date: form.date || "",
    eventDate: formatDisplayDate(form.date || ""),
    city: form.city || "",
    country: form.country || "",
    cityCountry: form.cityCountry || [form.city, form.country].filter(Boolean).join(", "),

    // This is fixed SMD text, not host-entered data, so it follows selected language.
    fixedLabel: smdT("formalInvitationToFollow", form.fixedLabel || FIXED_LABEL),

    backgroundImageUrl: template.backgroundPath || template.thumbnailPath || "",
    backgroundPath: template.backgroundPath || template.thumbnailPath || "",
    brandOverlayUrl: template.brandOverlayPath || "",
    brandOverlayPath: template.brandOverlayPath || "",
    brandOverlayOpacity: template.brandOverlayOpacity || "0.65"
  };

  const html = await fetchTemplateHtml(template);
  iframe.srcdoc = replacePublicPlaceholders(html, data);
}

function bindResponseForm() {
  const form = byId("smdPublicResponseForm");
  if (!form) return;

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const status = byId("smdPublicResponseStatus");
    const submitBtn = form.querySelector('button[type="submit"]');
    const oldText = submitBtn?.textContent || smdT("submitResponse", "Submit response");

    const answer = new FormData(form).get("answer");

    const payload = {
      orderId: currentOrderId,
      token: currentToken,
      name: byId("smdResponderName")?.value?.trim() || "",
      email: byId("smdResponderEmail")?.value?.trim() || "",
      answer,
      note: byId("smdResponderNote")?.value?.trim() || "",
      termsAccepted: byId("smdTermsAccepted")?.checked === true
    };

    try {
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = smdT("submitting", "Submitting...");
      }

      if (status) {
        status.textContent = smdT("submittingYourResponse", "Submitting your response...");
      }

      await submitSaveMyDateResponse(payload);

      if (status) {
        status.textContent = smdT("responseSubmitted", "Thank you. Your response has been submitted.");
      }

      form.reset();
      form.hidden = true;
    } catch (err) {
      console.error("[SMD Public] response submit failed:", err);

      const msg = err?.message || smdT("couldNotSubmitResponse", "Could not submit response.");

      if (status) {
        status.textContent = msg;
      }

      alert(msg);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = oldText;
      }
    }
  });
}

async function initPublicView() {
  const params = new URLSearchParams(window.location.search);

  currentOrderId = params.get("order") || "";
  currentToken = params.get("token") || "";

  const status = byId("smdPublicStatus");
  const responseSection = byId("smdPublicResponseSection");

  if (!currentOrderId || !currentToken) {
    if (status) {
      status.textContent = smdT("invalidSaveMyDateLink", "Invalid Save My Date link.");
    }
    return;
  }

  try {
    if (status) {
      status.textContent = smdT("loadingSaveMyDate", "Loading Save My Date...");
    }

    currentPublicOrder = await getSaveMyDatePublicOrder(
      currentOrderId,
      currentToken
    );

    await renderPublicOrder(currentPublicOrder);

    if (status) {
      status.textContent = "";
    }

    if (responseSection) {
      responseSection.hidden = false;
    }
  } catch (err) {
    console.error("[SMD Public] load failed:", err);

    if (status) {
      status.textContent = err?.message || smdT("couldNotLoadSaveMyDate", "Could not load this Save My Date page.");
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initSmdI18n();
  bindResponseForm();
  initPublicView();

  document.addEventListener("smd:languagechange", async () => {
    if (currentPublicOrder) {
      await renderPublicOrder(currentPublicOrder);
    }
  });
});