// public-smd/modules/smd-form.js

import { requireSaveMyDateAuth, bindLogoutButton } from "./smd-auth.js";
import {
  bindTemplateCategoryListener,
  requireSelectedTemplate,
  getSelectedTemplate
} from "./smd-template-picker.js";

import {
  bindSaveMyDatePreview
} from "./smd-preview.js";

import {
  createSaveMyDateOrder,
  createSaveMyDateCheckoutSession
} from "./smd-api.js";

import {
  initSmdI18n,
  smdT
} from "./smd-i18n.js";

const FIXED_LABEL = "Formal Invitation to follow.";

const SMD_DEBUG_ENABLED =
  new URLSearchParams(window.location.search).get("debug") === "1";

function smdWriteDebug_(debugEl, value) {
  if (!debugEl) return;

  if (!SMD_DEBUG_ENABLED) {
    debugEl.hidden = true;
    debugEl.textContent = "";
    return;
  }

  debugEl.hidden = false;
  debugEl.textContent = JSON.stringify(value, null, 2);
}

function byId(id) {
  return document.getElementById(id);
}

function getFormPayload(user) {
  const category = byId("smdCategory")?.value?.trim();
  const hostName = byId("smdHostName")?.value?.trim();
  const eventReason = byId("smdEventReason")?.value?.trim() || "";
  const date = byId("smdDate")?.value?.trim();
  const city = byId("smdCity")?.value?.trim();
  const country = byId("smdCountry")?.value?.trim();
  const cityCountry = [city, country].filter(Boolean).join(", ");
  const selectedTemplate = getSelectedTemplate();

  return {
    product: "savemydate",
    ownerUid: user?.uid || "",
    ownerEmail: user?.email || "",
    category,
    typeKey: "save_my_date",
    selectedTemplateId: selectedTemplate?.templateId || "",
    template: selectedTemplate
      ? {
        templateId: selectedTemplate.templateId,
        label: selectedTemplate.label,
        thumbnailPath: selectedTemplate.thumbnailPath,
        backgroundPath: selectedTemplate.backgroundPath || selectedTemplate.thumbnailPath || "",
        brandOverlayPath: selectedTemplate.brandOverlayPath || selectedTemplate.overlayPath || "",
        htmlPath: selectedTemplate.htmlPath
      }
      : null,
    form: {
      hostName,
      eventReason,
      eventName: eventReason,
      date,
      city,
      country,
      cityCountry,
      fixedLabel: FIXED_LABEL
    }
  };
}

function updatePreview() {
  const hostName = byId("smdHostName")?.value?.trim() || "Host Name";
  const date = byId("smdDate")?.value?.trim() || "Date";
  const city = byId("smdCity")?.value?.trim() || "City";
  const country = byId("smdCountry")?.value?.trim() || "Country";

  byId("previewHost").textContent = hostName;
  byId("previewDate").textContent = date;
  byId("previewLocation").textContent = `${city}, ${country}`;
}

function bindPreviewInputs() {
  ["smdHostName", "smdDate", "smdCity", "smdCountry"].forEach((id) => {
    byId(id)?.addEventListener("input", updatePreview);
    byId(id)?.addEventListener("change", updatePreview);
  });
}


let smdCurrentPaymentOrderId = "";

function smdSetText_(id, value) {
  const el = document.getElementById(id);
  if (el) {
    el.textContent = value || "-";
  }
}

function smdFormatAmount_(order) {
  const commercial = order?.commercial || {};
  const amount = Number(commercial.finalAmount || 0);
  const currency = String(commercial.currency || "EUR").trim().toUpperCase();

  if (!amount || amount <= 0) {
    return "-";
  }

  return `${amount.toFixed(2)} ${currency}`;
}

function showSmdPaymentStep_(result) {
  const order = result?.order || {};
  const form = order?.form || {};
  const template = order?.template || {};
  const orderId = String(result?.orderId || order?.orderId || "").trim();

  if (!orderId) {
   throw new Error(smdT("orderCreatedNoOrderId", "Order was created, but no order ID was returned."));
  }

  smdCurrentPaymentOrderId = orderId;

  sessionStorage.setItem("smdLastOrderId", orderId);
  sessionStorage.setItem("smdPendingPaymentOrderId", orderId);
  sessionStorage.setItem("smdLastOrder", JSON.stringify(order));

  smdSetText_("smdCreatedOrderId", orderId);
  smdSetText_("smdCreatedTemplateLabel", template.label || order.selectedTemplateId || "");
  smdSetText_("smdCreatedHostName", form.hostName || "");
  smdSetText_("smdCreatedEventReason", form.eventReason || "");
  smdSetText_("smdCreatedDate", form.date || "");
  smdSetText_("smdCreatedLocation", form.cityCountry || "");
  smdSetText_("smdCreatedAmount", smdFormatAmount_(order));

  const status = document.getElementById("smdPaymentStatus");
  if (status) {
   status.textContent = smdT("orderCreatedPaymentNotStarted", "Order created. Payment has not started yet.");
  }

  const section = document.getElementById("smdPaymentStep");
  if (section) {
    section.hidden = false;
    section.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  const payBtn = document.getElementById("smdPayNowBtn");
  if (payBtn) {
    payBtn.disabled = false;
    payBtn.textContent = smdT("proceedToPaymentTitle", "Proceed to Payment");
  }
}

function bindSmdPayNowButton_() {
  const payBtn = document.getElementById("smdPayNowBtn");
  if (!payBtn) return;

  payBtn.addEventListener("click", async () => {
    const orderId =
      smdCurrentPaymentOrderId ||
      sessionStorage.getItem("smdPendingPaymentOrderId") ||
      sessionStorage.getItem("smdLastOrderId") ||
      "";

    if (!orderId) {
      alert(smdT("noOrderReadyForPayment", "No Save My Date order is ready for payment yet."));
      return;
    }

    const status = document.getElementById("smdPaymentStatus");

    try {
      payBtn.disabled = true;
      payBtn.textContent = smdT("openingCheckout", "Opening checkout...");

      if (status) {
        status.textContent = smdT("openingSecureStripeCheckout", "Opening secure Stripe checkout...");
      }

      const checkout = await createSaveMyDateCheckoutSession(orderId);

      console.log("[SMD] checkout session created:", checkout);

      sessionStorage.setItem(
        "smdLastCheckoutSessionId",
        checkout.checkoutSessionId || ""
      );

      const checkoutUrl = checkout.checkoutUrl || checkout.url;

      if (!checkoutUrl) {
        throw new Error(smdT("checkoutUrlMissing", "Checkout URL was not returned."));
      }

      window.location.assign(checkoutUrl);
    } catch (err) {
      console.error("[SMD] checkout start failed:", err);

      if (status) {
        status.textContent = err?.message || smdT("couldNotOpenCheckout", "Could not open checkout.");
      }

      payBtn.disabled = false;
      payBtn.textContent = smdT("proceedToPaymentTitle", "Proceed to Payment");

      alert(err?.message || smdT("couldNotOpenCheckout", "Could not open checkout."));
    }
  });
}


function bindFormSubmit(user) {
  const form = byId("smdForm");
  const debug = byId("smdDebugOutput");

  if (debug && !SMD_DEBUG_ENABLED) {
    debug.hidden = true;
  }

  if (!form) return;

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const selectedTemplate = requireSelectedTemplate();
    if (!selectedTemplate) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    const oldText = submitBtn?.textContent || smdT("continue", "Continue");

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = smdT("creatingOrder", "Creating order...");
    }

    const payload = getFormPayload(user);

    console.log("[SMD] form payload:", payload);

    smdWriteDebug_(debug, payload);

    try {

      const result = await createSaveMyDateOrder(payload);

      console.log("[SMD] order created:", result);

      showSmdPaymentStep_(result);

      smdWriteDebug_(debug, {
        order: result,
        nextStep: smdT("userMustClickProceedToPayment", "User must click Proceed to Payment.")
      });


      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = smdT("continue", "Continue");
      }


    } catch (err) {
      console.error("[SMD] order creation failed:", err);
      alert(`${smdT("orderCreationFailed", "Order creation failed")}:\n\n${err?.message || err}`);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = oldText;
      }
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
    initSmdI18n();
  const user = await requireSaveMyDateAuth({ redirect: true });
  if (!user) return;

  bindLogoutButton();
  bindTemplateCategoryListener();
  bindSaveMyDatePreview();
  bindFormSubmit(user);
  bindSmdPayNowButton_();

  console.log("[SMD] authenticated user:", user.uid, user.email);
});