/* public-smd/modules/smd-i18n.js */

/**
 * Save My Date frontend-only translation helper.
 *
 * Scope:
 * - SMD pages only.
 * - Does not touch MSI / MSI QR.
 * - Does not touch Firebase Functions, payment, CORS, or database logic.
 */

export const SMD_LANG_STORAGE_KEY = "smdLang";

export const SMD_SUPPORTED_LANGS = [
  { code: "en", label: "English" },
  { code: "it", label: "Italiano" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "de", label: "Deutsch" },
  { code: "ja", label: "日本語" },
  { code: "ru", label: "Русский" },
  { code: "sw", label: "Kiswahili" },
  { code: "zh", label: "中文" },
  { code: "ar", label: "العربية" },
  { code: "he", label: "עברית" }
];

const RTL_LANGS = new Set(["ar", "he"]);

const SMD_TRANSLATIONS = {
  en: {
    languageLabel: "Language",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "Simple one-page save-the-date page.",
    logout: "Logout",

    createYourSaveMyDate: "Create your Save My Date",
    category: "Category",
    selectCategory: "Select category",
    private: "Private",
    corporate: "Corporate",

    chooseTemplate: "Choose a template",
    selectCategoryToShowTemplates: "Select a category to show templates.",
    noTemplateSelected: "No template selected.",

    hostName: "Host Name",
    eventReason: "Event / Reason",
    eventReasonPlaceholder: "e.g. Wedding, Birthday Party, Graduation, Product Launch",
    date: "Date",
    city: "City",
    country: "Country",
    formalInvitationToFollow: "Formal Invitation to follow.",

    continue: "Continue",
    creatingOrder: "Creating order...",

    preview: "Preview",
    selectTemplateToPreview: "Select a template to preview.",
    saveMyDatePreview: "Save My Date Preview",

    reviewAndPay: "Review and pay",
    reviewBeforePayment: "Your Save My Date order has been created. Please review the details before payment.",
    orderId: "Order ID",
    template: "Template",
    location: "Location",
    amount: "Amount",
    proceedToPayment: "Proceed to payment",
    proceedToPaymentTitle: "Proceed to Payment",

    orderCreatedPaymentNotStarted: "Order created. Payment has not started yet.",
    noOrderReadyForPayment: "No Save My Date order is ready for payment yet.",
    openingCheckout: "Opening checkout...",
    openingSecureStripeCheckout: "Opening secure Stripe checkout...",
    checkoutUrlMissing: "Checkout URL was not returned.",
    couldNotOpenCheckout: "Could not open checkout.",
    orderCreatedNoOrderId: "Order was created, but no order ID was returned.",
    orderCreationFailed: "Order creation failed",

    userMustClickProceedToPayment: "User must click Proceed to Payment."
  }
};

function normalizeLang_(value) {
  const raw = String(value || "").trim().toLowerCase();
  const short = raw.split("-")[0];

  return SMD_SUPPORTED_LANGS.some((row) => row.code === short)
    ? short
    : "en";
}

export function getSmdLang() {
  const stored = localStorage.getItem(SMD_LANG_STORAGE_KEY);
  return normalizeLang_(stored || navigator.language || "en");
}

export function setSmdLang(lang) {
  const clean = normalizeLang_(lang);
  localStorage.setItem(SMD_LANG_STORAGE_KEY, clean);
  return clean;
}

export function smdT(key, fallback = "") {
  const lang = getSmdLang();
  const cleanKey = String(key || "").trim();

  if (!cleanKey) return fallback || "";

  return (
    SMD_TRANSLATIONS?.[lang]?.[cleanKey] ||
    SMD_TRANSLATIONS?.en?.[cleanKey] ||
    fallback ||
    cleanKey
  );
}

export function applySmdTranslations(root = document) {
  const lang = getSmdLang();

  document.documentElement.lang = lang;
  document.documentElement.dir = RTL_LANGS.has(lang) ? "rtl" : "ltr";

  root.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    el.textContent = smdT(key, el.textContent || "");
  });

  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    el.setAttribute("placeholder", smdT(key, el.getAttribute("placeholder") || ""));
  });

  root.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
    const key = el.getAttribute("data-i18n-aria-label");
    el.setAttribute("aria-label", smdT(key, el.getAttribute("aria-label") || ""));
  });

  root.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    el.setAttribute("title", smdT(key, el.getAttribute("title") || ""));
  });
}

export function initSmdI18n(options = {}) {
  const selectId = options.selectId || "smdLangSelect";
  const select = document.getElementById(selectId);

  if (select) {
    select.innerHTML = SMD_SUPPORTED_LANGS.map((row) => {
      const selected = row.code === getSmdLang() ? "selected" : "";
      return `<option value="${row.code}" ${selected}>${row.label}</option>`;
    }).join("");

    select.value = getSmdLang();

    select.addEventListener("change", () => {
      setSmdLang(select.value);
      applySmdTranslations(document);
      document.dispatchEvent(new CustomEvent("smd:languagechange", {
        detail: {
          lang: getSmdLang()
        }
      }));
    });
  }

  applySmdTranslations(document);

  return {
    lang: getSmdLang(),
    t: smdT
  };
}