// js/auth-i18n.js — shared login/registration translation runtime

const SUPPORTED_LANGUAGES = new Set([
  "en", "fr", "it", "es", "de", "ar", "he", "ja", "ru", "sw", "zh"
]);

const RTL_LANGUAGES = new Set(["ar", "he"]);

let currentLanguage = "en";
let englishTranslations = {};
let currentTranslations = {};

function normalizeLanguage(value) {
  const lang = String(value || "")
    .split("-")[0]
    .toLowerCase()
    .trim();

  return SUPPORTED_LANGUAGES.has(lang) ? lang : "";
}

function resolveInitialLanguage() {
  const params = new URLSearchParams(location.search);
  const candidates = [
    params.get("lang"),
    params.get("lng"),
    localStorage.getItem("msiSelectedLanguage"),
    localStorage.getItem("i18nextLng"),
    document.documentElement.lang,
    navigator.language,
    "en"
  ];

  for (const candidate of candidates) {
    const normalized = normalizeLanguage(candidate);
    if (normalized) return normalized;
  }

  return "en";
}

async function fetchLocale(language) {
  const response = await fetch(`/locales/${language}.json`, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`Locale load failed: ${language} (${response.status})`);
  }
  return response.json();
}

function interpolate(template, vars = {}) {
  return String(template ?? "").replace(/{{\s*(\w+)\s*}}/g, (_, key) => {
    return vars[key] == null ? "" : String(vars[key]);
  });
}

export function t(key, fallback = key, vars = {}) {
  const value = currentTranslations[key] ?? englishTranslations[key] ?? fallback ?? key;
  return interpolate(value, vars);
}

function setTranslatedAttribute(selector, dataAttribute, targetAttribute) {
  document.querySelectorAll(selector).forEach((element) => {
    const key = element.dataset[dataAttribute];
    if (!key) return;
    const fallback = element.getAttribute(targetAttribute) || "";
    element.setAttribute(targetAttribute, t(key, fallback));
  });
}

export function applyAuthTranslations() {
  document.documentElement.lang = currentLanguage;
  document.documentElement.dir = RTL_LANGUAGES.has(currentLanguage) ? "rtl" : "ltr";

  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.dataset.i18n;
    if (!key) return;
    const fallback = element.textContent || "";
    element.textContent = t(key, fallback);
  });

  setTranslatedAttribute("[data-i18n-placeholder]", "i18nPlaceholder", "placeholder");
  setTranslatedAttribute("[data-i18n-alt]", "i18nAlt", "alt");
  setTranslatedAttribute("[data-i18n-aria-label]", "i18nAriaLabel", "aria-label");
  setTranslatedAttribute("[data-i18n-title]", "i18nTitle", "title");

  const selector = document.getElementById("authLanguageSelect");
  if (selector) selector.value = currentLanguage;
}

export async function changeAuthLanguage(language, { persist = true } = {}) {
  const normalized = normalizeLanguage(language) || "en";

  if (!Object.keys(englishTranslations).length) {
    try {
      englishTranslations = await fetchLocale("en");
    } catch (error) {
      console.warn("[AUTH-I18N] English locale unavailable:", error?.message || error);
      englishTranslations = {};
    }
  }

  if (normalized === "en") {
    currentTranslations = englishTranslations;
  } else {
    try {
      currentTranslations = await fetchLocale(normalized);
    } catch (error) {
      console.warn(`[AUTH-I18N] ${normalized} locale unavailable; using English:`, error?.message || error);
      currentTranslations = englishTranslations;
    }
  }

  currentLanguage = normalized;

  if (persist) {
    localStorage.setItem("msiSelectedLanguage", normalized);
    localStorage.setItem("i18nextLng", normalized);
  }

  applyAuthTranslations();
  window.dispatchEvent(new CustomEvent("msi:auth-language-changed", {
    detail: { language: normalized }
  }));

  return normalized;
}

function bindLanguageSelector() {
  const selector = document.getElementById("authLanguageSelect");
  if (!selector || selector.dataset.msiBound === "1") return;

  selector.dataset.msiBound = "1";
  selector.addEventListener("change", async () => {
    await changeAuthLanguage(selector.value);
  });
}

async function initialize() {
  if (document.readyState === "loading") {
    await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }

  bindLanguageSelector();
  await changeAuthLanguage(resolveInitialLanguage(), { persist: false });
}

export const authI18nReady = initialize().catch((error) => {
  console.warn("[AUTH-I18N] Initialization failed; English page text remains available:", error?.message || error);
});

window.msiAuthI18n = {
  t,
  changeLanguage: changeAuthLanguage,
  applyTranslations: applyAuthTranslations,
  ready: authI18nReady,
  get language() {
    return currentLanguage;
  }
};
