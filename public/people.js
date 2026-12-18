
// ✅ people.js — cleaned: single DOMContentLoaded, no native form navigation, stable modal flow
console.log("🚀 people.js loaded");
console.log("[DIAG] people origin:", location.origin);
console.log("[DIAG] referrer:", document.referrer);
console.log("[DIAG] login_origin flag:", localStorage.getItem("msi_login_origin"));
console.log("[MSI] people.js VERSION = 2026-06-consistent-section-display-v1");




import { loadTemplateByCurrentSelection, restoreFormData, unlockFormSection, toggleButtonState, addDropdownListener } from "./LocFtns/functions.js";
import { getAuth, signOut, onAuthStateChanged, setPersistence, browserLocalPersistence, getRedirectResult, connectAuthEmulator, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getToken as getAppCheckToken } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";
import { storage, appCheck, app, authReady } from "./modules/firebase-init.js"; // 2 dots because location is 2 folders up.
import { restoreFormSectionFromSession } from "/modules/form-save-restore.js";
//import { highlightField, setupRadioLogic, populateAllDropdowns, setupCountryCityChaining, saveFormData, showSection, getButtonIds, generateEventSummaryRows, validateEventType1Fields } from "./dist/form-section-utils.js";
import { highlightField, setupRadioLogic, saveFormData, showSection, getButtonIds, generateEventSummaryRows, validateEventType1Fields } from "./dist/form-section-utils.js";
import { validateImageUpload } from "./modules/file-validation-utils.js?v=2";
import { bindGuestFormBehavior } from "./modules/guest-form-utils.js";
import { addNextEventRow, removeEventRow } from "./modules/event-row-controller.js";
import { hideEventBlock } from "./modules/event-toggle-utils.js";
import { handleFinalSubmission } from "./modules/submit-handler.js";
import { updatePlcholderFromMapping } from "./modules/updatePlcholderFromMapping.js";
import { getStorage, ref as sRef, uploadBytes, uploadBytesResumable, getDownloadURL } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import { getDatabase, ref as dbRef, get } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
// Decide which Storage instance to use for uploads.
// - DEV → use `storage` from firebase-init (dev bucket, new correct behavior)
// - PROD → use the same explicit bucket reference that worked for months
// Choose the correct Storage instance for uploads:
// - DEV → use firebase-init defaultStorage (dev bucket)
// - PROD → use the historical explicit bucket used for 6+ months
// On DEV: uploadStorage === defaultStorage → dev bucket.
// On PROD: uploadStorage is a Storage instance created exactly like your old
//  code (getStorage(app, "myspecialinvitation-1c8dd.firebasestorage.app")).


/*
const uploadStorage = (function () {
  try {
    if (window.MSI_ENV === "prod") {
      // Keep the historically working prod behavior:
      return getStorage(app, "gs://myspecialinvitation-1c8dd.firebasestorage.app");
    }
    // DEV (and anything else) → use config-based storage
    return storage;
  } catch (e) {
    console.warn("[image-upload] uploadStorage fallback:", e);
    return storage;
  }
})();
*/


const auth = getAuth(app);
const db = getDatabase(app);

async function requireInvitationUser() {
  await authReady;
  const user = auth.currentUser;
  if (!user?.uid) {
    alert(msiPeopleT_(
      "people.errors.not_signed_in",
      "Not signed in."
    ));
    return null;
  }
  return user;
}

window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  safeHideSummaryModal();
  if (rotatePublishedTicketSessionIfNeeded_("browser Back/Forward restoration")) {
    // The restored DOM still contains old invitation fields and selectors.
    // Re-enter the creation flow instead of silently submitting that old DOM.
    // Keep same-origin path but drop stale template handoff/query parameters.
    window.location.replace(location.pathname);
  }
});

// Local/Prod detection
const IS_LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);

const DEV = ["localhost", "127.0.0.1"].includes(location.hostname);

// ==== Cloud Functions base (prod vs emulator) ====
const FN_BASES = {
  prod: "https://europe-west1-myspecialinvitation-1c8dd.cloudfunctions.net",
  local: "http://127.0.0.1:5001/myspecialinvitation-1c8dd/europe-west1",
};

// ID: [CONSENT_FLAGS_v1]
window.__msiAllowSubmit = false; // only true after user confirms
window.__msiDirty = false; // you can set this to true on any form change
window.__msiBusySubmit = false;   // prevents double runs in same click

window.msiGrantConsent = function () {
  window.__msiAllowSubmit = true;
};
window.msiRevokeConsent = function () {
  window.__msiAllowSubmit = false;
  window.__msiBusySubmit = false;
};



//   ::::::::::::::::::::::::::::::::::::::::.:::::USER SIGN-OUT::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//  ::::::::::::::::::::::::::::::::::::::::::::::::BEGIN:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

let UserCreds = JSON.parse(sessionStorage.getItem("user-creds"));
let UserInfo = JSON.parse(sessionStorage.getItem("user-info"));
let SignoutBtn = document.getElementById('signoutbutton');


let Signout = () => {
  signOut(auth).then(() => {  // signout function from firebase
    sessionStorage.removeItem("user-creds");
    sessionStorage.removeItem("user-info");
    window.location.href = 'login.html'

  })
}

SignoutBtn?.addEventListener("click", Signout);

//   ::::::::::::::::::::::::::::::::::::::::.:::::USER SIGN-OUT::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
////////::::::::::::::::::::::::::::::::END:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::////
















/* ID: [TRIPWIRE_CF_UNIFIED_v1] — single fetch wrapper with tracing + duplicate-submit guard */
(() => {
  // keep ONE saved reference to the original fetch
  const origFetch = window.fetch.bind(window);

  // track in-flight submit calls (by URL)
  const inflight = new Set();

  window.fetch = async function (url, opts = {}) {
    const method = (opts?.method || "GET").toUpperCase();
    const isSubmit =
      typeof url === "string" &&
      url.includes("/submitTicketIdempotentV2") &&
      method === "POST";

    if (isSubmit) {
      // trace OUT
      console.log("[TRACE submit →]", url, method);

      // hard guard: block double click while first submit not resolved
      if (inflight.has(url)) {
        console.warn("[TRIPWIRE] Duplicate submit while busy:", url);
        // You can either THROW (strict) or RETURN the in-flight promise (coalesce).
        // Strict (recommended):
        throw new Error(
          msiPeopleT_(
            "people.errors.duplicate_submit",
            "A submission is already in progress. Please wait."
          )
        );
        // If you prefer coalescing instead, comment the line above and implement a Map-based reuse.
      }
      inflight.add(url);
    }

    try {
      const res = await origFetch(url, opts);
      if (isSubmit) console.log("[TRACE submit ←]", res.status);
      return res;
    } finally {
      if (isSubmit) inflight.delete(url);
    }
  };
})();


const PRIVATE_PICKER_MAP = {
  Wedding: { categoryKey: "private", typeKey: "wedding", section: "wedding", targetFieldId: "weddingselectedTemplateInput" },
  Birthday: { categoryKey: "private", typeKey: "birthday", section: "birthday", targetFieldId: "birthdayselectedTemplateInput" },

  // dropdown value -> canonical TemplateMap-All typeKey (keep your existing hidden input IDs)
  Prvtprty: { categoryKey: "private", typeKey: "privateparty", section: "privateparty", targetFieldId: "prvtprtyselectedTemplateInput" },
  Clbprty: { categoryKey: "private", typeKey: "clubparty", section: "clubparty", targetFieldId: "clbprtyselectedTemplateInput" },
  Anivsry: { categoryKey: "private", typeKey: "anniversary", section: "privateanniversary", targetFieldId: "anivsryselectedTemplateInput" },

  Christ: { categoryKey: "private", typeKey: "christian", section: "christian", targetFieldId: "christselectedTemplateInput" },
  Muslim: { categoryKey: "private", typeKey: "muslim", section: "muslim", targetFieldId: "muslimselectedTemplateInput" },
  Judea: { categoryKey: "private", typeKey: "jewish", section: "jewish", targetFieldId: "judeaselectedTemplateInput" },
  Buddha: { categoryKey: "private", typeKey: "buddhist", section: "buddhist", targetFieldId: "buddhaselectedTemplateInput" },

  Grdtn: { categoryKey: "private", typeKey: "graduation", section: "graduation", targetFieldId: "grdtnselectedTemplateInput" },
  Funrl: { categoryKey: "private", typeKey: "funeral", section: "funeral", targetFieldId: "funrlselectedTemplateInput" },
  Othrs: { categoryKey: "private", typeKey: "others", section: "others", targetFieldId: "othrsselectedTemplateInput" },
};

const CORPORATE_PICKER_MAP = {
  // map your corporate dropdown values (people.html) to canonical keys used in TemplateMap-All.json
  Evnt: { categoryKey: "corporate", typeKey: "event", section: "event", targetFieldId: "ceventselectedTemplateInput" },
  Cnvtn: { categoryKey: "corporate", typeKey: "convention", section: "convention", targetFieldId: "ccnvtnselectedTemplateInput" },
  Ingurtn: { categoryKey: "corporate", typeKey: "inauguration", section: "inauguration", targetFieldId: "cingrnselectedTemplateInput" }, // note: hidden input id in HTML is cingrn...
  Anivsry: { categoryKey: "corporate", typeKey: "anniversary", section: "corporateanniversary", targetFieldId: "canniselectedTemplateInput" },
  Yrendprty: { categoryKey: "corporate", typeKey: "yearendparty", section: "yearendparty", targetFieldId: "cyendselectedTemplateInput" },
  Sminr: { categoryKey: "corporate", typeKey: "seminar", section: "seminar", targetFieldId: "csmnrselectedTemplateInput" },
  Othrs: { categoryKey: "corporate", typeKey: "others", section: "others", targetFieldId: "cothrselectedTemplateInput" },
};

/* =====================  ID: [TYPE_CONTEXT_RESOLVER_v1]  =====================
   Single source of truth for: category + typeKey + targetFieldId (hidden input)
   Works for ALL private + corporate invitation types.
*/
function resolveSelectedContext() {
  const privVal = (document.getElementById("privateInvitations")?.value || "").trim();
  const corpVal = (document.getElementById("corporateInvitations")?.value || "").trim();

  if (privVal && PRIVATE_PICKER_MAP[privVal]) return PRIVATE_PICKER_MAP[privVal];
  if (corpVal && CORPORATE_PICKER_MAP[corpVal]) return CORPORATE_PICKER_MAP[corpVal];

  // fallback: try to infer from picker-return target id
  const target = (sessionStorage.getItem("templateTargetFieldId") || "").trim();
  if (target) {
    const hitPriv = Object.values(PRIVATE_PICKER_MAP).find(x => x.targetFieldId === target);
    if (hitPriv) return hitPriv;
    const hitCorp = Object.values(CORPORATE_PICKER_MAP).find(x => x.targetFieldId === target);
    if (hitCorp) return hitCorp;
  }

  // default
  return PRIVATE_PICKER_MAP.Wedding;
}

function setSessionTypeContext(ctx) {
  sessionStorage.setItem("selectedCategory", ctx.categoryKey || "");
  sessionStorage.setItem("selectedTypeKey", ctx.typeKey || "");
  // Back-compat keys
  sessionStorage.setItem("selectedInvitationTypeKey", ctx.typeKey || "");
  sessionStorage.setItem("selectedInvitationType", ctx.typeKey || "");
}

function ensureHiddenInputById(id) {
  if (!id) return null;
  let el = document.getElementById(id);
  if (el) return el;
  el = document.createElement("input");
  el.type = "hidden";
  el.id = id;
  el.name = id;
  document.querySelector("form")?.appendChild(el);
  return el;
}

function getActiveTemplateTargetFieldId() {
  const fromSession = (sessionStorage.getItem("templateTargetFieldId") || "").trim();
  if (fromSession) return fromSession;
  const ctx = resolveSelectedContext();
  return ctx?.targetFieldId || "";
}

function resolveTemplateTargetFieldIdSync() {
  const id = getActiveTemplateTargetFieldId();
  return id || null;
}




/* =====================================
   ID: [CF_BASE_v1] — pick prod/emulator
   ===================================== */
// Put this helper ONCE near the top of people.js
function getFnBase() {
  const h = location.hostname;
  const isLocal = (h === "localhost" || h === "127.0.0.1");
  // Emulator base (if you're running local emulators)
  const EMU = "http://127.0.0.1:5001/myspecialinvitation-dev/europe-west1";
  // Prod base (matches your functions region)
  const PROD = "https://europe-west1-myspecialinvitation-1c8dd.cloudfunctions.net";
  // Dev hosting points to the *dev* project’s functions:
  const DEV = "https://europe-west1-myspecialinvitation-dev.cloudfunctions.net";

  if (isLocal) return EMU;
  if (h.endsWith("myspecialinvitation-dev.web.app") ||
    h.endsWith("myspecialinvitation-dev.firebaseapp.com")) return DEV;
  return PROD;
}


// ADD: Load customer-visible PDF/QR unit price
// from the central public MSI pricing catalogue.
// Backend/Stripe pricing remains authoritative.
function formatMsiPublicPrice_(amount, currency = "EUR") {
  const n = Number(amount);

  if (!Number.isFinite(n) || n < 0) {
    return "";
  }

  const code = String(currency || "EUR")
    .trim()
    .toUpperCase();

  const digits = Number.isInteger(n) ? 0 : 2;

  try {
    return new Intl.NumberFormat("en-IE", {
      style: "currency",
      currency: code,
      minimumFractionDigits: digits,
      maximumFractionDigits: 2
    }).format(n);
  } catch {
    return `${n.toFixed(digits)} ${code}`;
  }
}


async function loadMsiPdfQrPublicPrice_() {
  const priceEl =
    document.getElementById("pdfQrUnitPriceDisplay");

  if (!priceEl) return;

  try {
    const response = await fetch(
      `${getFnBase()}/getPublicPricingCatalog`,
      {
        method: "GET",
        headers: {
          Accept: "application/json"
        },
        cache: "no-store"
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    const pdfQr =
      data?.products?.msi_invitation?.pdf_qr || {};

    const amount =
      Number(pdfQr.amountPerUnit);

    const currency =
      String(data?.currency || "EUR")
        .trim()
        .toUpperCase();

    if (
      data?.ok !== true ||
      pdfQr.active === false ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      throw new Error(
        "Invalid public PDF/QR pricing payload."
      );
    }

    const formattedPrice =
      formatMsiPublicPrice_(amount, currency);

    priceEl.textContent =
      msiPeopleT_(
        "people.pdf_qr.price_per_ticket",
        "— {{price}} per ticket",
        { price: formattedPrice }
      );

    priceEl.hidden = false;

    console.log("[MSI PUBLIC PRICING]", {
      version: String(data.version || ""),
      source: String(data.source || ""),
      currency,
      pdfQrUnitAmount: amount
    });

  } catch (error) {
    priceEl.textContent = "";
    priceEl.hidden = true;

    console.warn(
      "[MSI PUBLIC PRICING] load failed:",
      error?.message || error
    );
  }
}


// ADD: initial central price load + re-render after language changes
/*  
This deliberately re-reads the public central catalogue when the language changes.
 That's a tiny GET request and keeps the implementation simple and authoritative.
*/
document.addEventListener("DOMContentLoaded", () => {
  loadMsiPdfQrPublicPrice_();

  if (
    window.i18next?.on &&
    !window.__msiPdfQrPricingI18nBound
  ) {
    window.__msiPdfQrPricingI18nBound = true;

    window.i18next.on("languageChanged", () => {
      loadMsiPdfQrPublicPrice_();
    });
  }
});


//This ensures that when translation is add, it
// will save the selected value as msiSelectedLanguage, 
// and overrides automatic language detection.
function getCurrentInvitationLanguage_() {
  const allowed = new Set([
    "en", "it", "fr", "es", "de", "ja", "ru", "sw", "zh", "ar", "he"
  ]);

  const normalize = (value) => {
    const lang = String(value || "")
      .split("-")[0]
      .toLowerCase()
      .trim();

    return allowed.has(lang) ? lang : "";
  };

  /*
   * Priority rule:
   * 1. MSI explicit user selection
   * 2. i18next persisted language
   * 3. current i18next runtime language
   * 4. <html lang="">
   * 5. browser language
   * 6. English fallback
   */
  const candidates = [
    localStorage.getItem("msiSelectedLanguage"),
    localStorage.getItem("i18nextLng"),
    window.i18next?.language,
    document.documentElement.lang,
    navigator.language,
    "en"
  ];

  for (const raw of candidates) {
    const lang = normalize(raw);
    if (lang) return lang;
  }

  return "en";
}

/* =========================================================
   ID: [PEOPLE_DYNAMIC_I18N_HELPERS_v1]
   Translation helpers for text created dynamically by people.js.
   ========================================================= */
function msiPeopleT_(key, fallback = "", vars = {}) {
  const fallbackText = String(fallback ?? "");

  try {
    const i18n = window.i18next;
    if (i18n && typeof i18n.t === "function" && i18n.isInitialized === true) {
      return String(i18n.t(key, { defaultValue: fallbackText, ...vars }));
    }
  } catch (error) {
    console.warn("[PEOPLE-DYNAMIC-I18N] fallback used:", key, error?.message || error);
  }

  let result = fallbackText;
  Object.entries(vars || {}).forEach(([name, value]) => {
    result = result.replaceAll(`{{${name}}}`, String(value ?? ""));
  });
  return result;
}

function msiPeopleRequired_(fieldKey, fieldFallback, vars = {}) {
  const field = msiPeopleT_(fieldKey, fieldFallback, vars);
  return msiPeopleT_(
    "people.validation.required_field",
    "{{field}} is required.",
    { field }
  );
}

function getSelectedInvitationTypeLabel_(fallback = "") {
  const privateSel = document.getElementById("privateInvitations");
  const corporateSel = document.getElementById("corporateInvitations");

  const privateText =
    privateSel && privateSel.selectedIndex > 0
      ? String(privateSel.options[privateSel.selectedIndex]?.text || "").trim()
      : "";

  const corporateText =
    corporateSel && corporateSel.selectedIndex > 0
      ? String(corporateSel.options[corporateSel.selectedIndex]?.text || "").trim()
      : "";

  return privateText || corporateText || String(fallback || "").trim();
}

function getSelectedEventTypeLabel_(eventNumber) {
  const select = document.getElementById(`tpy${Number(eventNumber)}Evt`);
  if (!select) return "";

  const rawValue = String(select.value || "").trim();
  if (!rawValue) return "";

  const selectedText = String(select.options?.[select.selectedIndex]?.text || "").trim();
  return selectedText || rawValue;
}

function getMsiImageModeSummaryLabel_(mode) {
  const normalized = String(mode || "").toLowerCase().trim();

  if (normalized === "user" || normalized === "usr") {
    return msiPeopleT_("people.summary.image_mode_user", "Personal image");
  }

  if (["msi", "mis", "core", "default"].includes(normalized)) {
    return msiPeopleT_("people.summary.image_mode_msi", "MySpecialInvitation image");
  }

  return msiPeopleT_("people.summary.not_selected", "(not selected)");
}

/** ::::::::::::::::visible/open-event validator
So we need one common rule before summary and before final Save Draft:
Before reading events, synchronize Event 2/Event 3 state:
hidden/removed = disabled + excluded
shown/re-added = enabled + included
 
 */

function getMsiEventBlock_(eventNumber) {
  const n = Number(eventNumber);
  const blockId = n === 1 ? "event1BlockWed2" : `event${n}BlockWed`;
  return document.getElementById(blockId);
}

function getMsiEventFieldIds_(eventNumber) {
  const n = Number(eventNumber);

  return [
    `tpy${n}Evt`,
    `tpy${n}Dt`,
    `tpy${n}Tm`,
    `tpy${n}Ctry`,
    `tpy${n}Cty`,
    `tpy${n}Adrs`,
    `tpy${n}Cmnt`
  ];
}

function getMsiTrimmedValue_(id) {
  return String(document.getElementById(id)?.value || "").trim();
}

function setMsiEventBlockControlsDisabled_(block, disabled) {
  if (!block) return;

  block.querySelectorAll("input, select, textarea").forEach((el) => {
    el.disabled = disabled;
  });
}

function msiEventBlockHasAnyValue_(eventNumber) {
  return getMsiEventFieldIds_(eventNumber).some((id) => {
    return !!getMsiTrimmedValue_(id);
  });
}


/* =========================================================
   ID: [REMOVED_OPTIONAL_EVENTS_GUARD_v1]
   Prevents Event 2 / Event 3 from being revived by Phase-2
   "show all fields" logic during submit/validation/modal cycles.
   ========================================================= */

function isMsiOptionalEventBlockId_(id) {
  return id === "event2BlockWed" || id === "event3BlockWed";
}

function isMsiOptionalEventRemovedByUser_(block) {
  if (!block) return false;

  const blockId = String(block.id || "").trim();
  if (!isMsiOptionalEventBlockId_(blockId)) return false;

  let storedHidden = false;
  try {
    storedHidden = sessionStorage.getItem(`msi_hidden_${blockId}`) === "1";
  } catch { }

  const memoryHidden =
    window.__msiRemovedOptionalEvents instanceof Set &&
    window.__msiRemovedOptionalEvents.has(blockId);

  return (
    storedHidden ||
    memoryHidden ||
    block.classList.contains("msi-event-manually-hidden") ||
    block.dataset.msiHiddenEvent === "1" ||
    block.getAttribute("aria-hidden") === "true"
  );
}

function isInsideMsiRemovedOptionalEvent_(el) {
  if (!el) return false;

  const event2 = document.getElementById("event2BlockWed");
  const event3 = document.getElementById("event3BlockWed");

  return [event2, event3].some((block) => {
    return !!block && isMsiOptionalEventRemovedByUser_(block) && (el === block || block.contains(el));
  });
}

function forceKeepMsiRemovedOptionalEventsHidden_() {
  ["event2BlockWed", "event3BlockWed"].forEach((blockId) => {
    const block = document.getElementById(blockId);
    if (!block || !isMsiOptionalEventRemovedByUser_(block)) return;

    block.classList.add("msi-event-manually-hidden");
    block.dataset.msiHiddenEvent = "1";
    block.setAttribute("aria-hidden", "true");
    block.style.setProperty("display", "none", "important");

    setMsiEventBlockControlsDisabled_(block, true);
  });
}


function isMsiEventBlockManuallyHidden_(block) {
  if (!block) return true;

  const blockId = String(block.id || "").trim();

  let storedHidden = false;
  try {
    storedHidden = !!blockId && sessionStorage.getItem(`msi_hidden_${blockId}`) === "1";
  } catch { }

  return isMsiOptionalEventRemovedByUser_(block);
}

function isMsiEventBlockActuallyVisible_(block) {
  if (!block) return false;
  if (block.hidden) return false;

  const style = window.getComputedStyle(block);
  if (style.display === "none" || style.visibility === "hidden") return false;

  return true;
}

function syncMsiEventBlockBeforeRead_(eventNumber) {
  const n = Number(eventNumber);
  const block = getMsiEventBlock_(n);

  if (!block) return false;

  // Event 1 is mandatory and must always be readable.
  if (n === 1) {
    block.classList.remove("msi-event-manually-hidden");
    block.dataset.msiHiddenEvent = "0";
    block.removeAttribute("aria-hidden");
    setMsiEventBlockControlsDisabled_(block, false);
    return true;
  }

  const manuallyHidden = isMsiEventBlockManuallyHidden_(block);
  const hasAnyValue = msiEventBlockHasAnyValue_(n);
  const actuallyVisible = isMsiEventBlockActuallyVisible_(block);

  // Removed/hidden optional event stays excluded.
  // A removed Event 2/Event 3 must not be revived by stale values.
  //This is the important correction. Once the user has explicitly 
  // removed Event 2 or Event 3, syncMsiEventBlockBeforeRead_() must respect that state.
  if (manuallyHidden) {
    block.classList.add("msi-event-manually-hidden");
    block.dataset.msiHiddenEvent = "1";
    block.setAttribute("aria-hidden", "true");
    block.style.setProperty("display", "none", "important");
    setMsiEventBlockControlsDisabled_(block, true);
    return false;
  }
  //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::


  // Important correction:
  // If the user goes back from the modal, adds Event 2/Event 3,
  // and fills anything, treat that event as open again.
  if (hasAnyValue || actuallyVisible) {
    block.classList.remove("msi-event-manually-hidden");
    block.dataset.msiHiddenEvent = "0";
    block.removeAttribute("aria-hidden");
    block.style.removeProperty("display");
    setMsiEventBlockControlsDisabled_(block, false);
    return true;
  }

  setMsiEventBlockControlsDisabled_(block, true);
  return false;
}

function syncMsiOptionalEventBlocksBeforeRead_() {
  syncMsiEventBlockBeforeRead_(1);
  syncMsiEventBlockBeforeRead_(2);
  syncMsiEventBlockBeforeRead_(3);
}

function isMsiEventBlockOpen_(eventNumber) {
  return syncMsiEventBlockBeforeRead_(eventNumber);
}

function validateMsiOpenEventFields_() {
  syncMsiOptionalEventBlocksBeforeRead_();

  const missing = [];

  const fieldDefs = [
    ["Evt", "people.summary.type", "Type"],
    ["Dt", "people.summary.date", "Date"],
    ["Tm", "people.summary.time", "Time"],
    ["Ctry", "people.events.country", "Country"],
    ["Cty", "people.events.city", "City"],
    ["Adrs", "people.events.address", "Address"]
  ];

  const eventDefs = [
    { number: 1, required: true },
    { number: 2, required: false },
    { number: 3, required: false }
  ];

  for (const eventDef of eventDefs) {
    const isOpen = isMsiEventBlockOpen_(eventDef.number);

    if (!eventDef.required && !isOpen) {
      continue;
    }

    for (const [suffix, fieldKey, fieldFallback] of fieldDefs) {
      const id = `tpy${eventDef.number}${suffix}`;
      const value = getMsiTrimmedValue_(id);

      if (!value) {
        highlightField?.(id);

        const field = msiPeopleT_(fieldKey, fieldFallback);
        const eventField = msiPeopleT_(
          "people.validation.event_field",
          "Event {{number}}: {{field}}",
          { number: eventDef.number, field }
        );

        missing.push(
          msiPeopleT_(
            "people.validation.required_field",
            "{{field}} is required.",
            { field: eventField }
          )
        );
      }
    }
  }

  if (missing.length) {
    return [
      msiPeopleT_(
        "people.validation.complete_open_events",
        "Please complete all open events, or remove Event 2 / Event 3 if they are not needed."
      ),
      ...missing
    ];
  }

  return [];
}

function escapeMsiHtml_(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
//This stops the summary modal from depending on the older external summary helper 
// and makes the modal reflect newly re-added Event 2/Event 3.
function generateMsiOpenEventSummaryRows_() {
  syncMsiOptionalEventBlocksBeforeRead_();

  const rows = [];
  const emptyText = msiPeopleT_("people.summary.empty", "(empty)");

  const labels = {
    type: escapeMsiHtml_(msiPeopleT_("people.summary.type", "Type")),
    date: escapeMsiHtml_(msiPeopleT_("people.summary.date", "Date")),
    time: escapeMsiHtml_(msiPeopleT_("people.summary.time", "Time")),
    country: escapeMsiHtml_(msiPeopleT_("people.events.country", "Country")),
    city: escapeMsiHtml_(msiPeopleT_("people.events.city", "City")),
    address: escapeMsiHtml_(msiPeopleT_("people.events.address", "Address")),
    comment: escapeMsiHtml_(msiPeopleT_("people.events.comment", "Comment"))
  };

  [1, 2, 3].forEach((n) => {
    if (!isMsiEventBlockOpen_(n)) return;

    const evt = getSelectedEventTypeLabel_(n) || emptyText;
    const dt = getMsiTrimmedValue_(`tpy${n}Dt`) || emptyText;
    const tm = getMsiTrimmedValue_(`tpy${n}Tm`) || emptyText;
    const ctry = getMsiTrimmedValue_(`tpy${n}Ctry`) || emptyText;
    const cty = getMsiTrimmedValue_(`tpy${n}Cty`) || emptyText;
    const adrs = getMsiTrimmedValue_(`tpy${n}Adrs`) || emptyText;
    const cmnt = getMsiTrimmedValue_(`tpy${n}Cmnt`);

    const eventHeading = escapeMsiHtml_(
      msiPeopleT_("people.summary.event_number", "Event {{number}}", { number: n })
    );

    rows.push(`
      <div class="mb-2">
        <strong>${eventHeading}</strong>
        <ul>
          <li><strong>${labels.type}:</strong> ${escapeMsiHtml_(evt)}</li>
          <li><strong>${labels.date}:</strong> ${escapeMsiHtml_(dt)}</li>
          <li><strong>${labels.time}:</strong> ${escapeMsiHtml_(tm)}</li>
          <li><strong>${labels.country}:</strong> ${escapeMsiHtml_(ctry)}</li>
          <li><strong>${labels.city}:</strong> ${escapeMsiHtml_(cty)}</li>
          <li><strong>${labels.address}:</strong> ${escapeMsiHtml_(adrs)}</li>
          ${cmnt ? `<li><strong>${labels.comment}:</strong> ${escapeMsiHtml_(cmnt)}</li>` : ""}
        </ul>
      </div>
    `);
  });

  const noDetails = escapeMsiHtml_(
    msiPeopleT_("people.summary.no_event_details", "No event details found.")
  );

  return rows.join("") || `<p class="text-muted">${noDetails}</p>`;
}

//:::::::::::::::::::END::::::::::::::::::::::::::::::::



/*
This sets the picker range dynamically every day:
Earliest selectable date = today
Latest selectable date = today + 1 year
*/

function msiDateToInputValue_(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getMsiAllowedEventDateRange_() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const max = new Date(today);
  max.setFullYear(max.getFullYear() + 1);

  return {
    min: msiDateToInputValue_(today),
    max: msiDateToInputValue_(max)
  };
}

function validateOneMsiEventDate_(el, range = getMsiAllowedEventDateRange_()) {
  if (!el) return true;

  const value = String(el.value || "").trim();
  if (!value) {
    el.classList.remove("is-invalid");
    return true;
  }

  if (value < range.min || value > range.max) {
    el.classList.add("is-invalid");
    alert(
      msiPeopleT_(
        "people.validation.date_range",
        "Please select a date between {{min}} and {{max}}.",
        { min: range.min, max: range.max }
      )
    );
    el.value = "";
    el.focus?.();
    return false;
  }

  el.classList.remove("is-invalid");
  return true;
}

function wireMsiEventDateLimits_() {
  const range = getMsiAllowedEventDateRange_();

  ["tpy1Dt", "tpy2Dt", "tpy3Dt"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;

    if (el.type === "date") {
      el.min = range.min;
      el.max = range.max;
    }

    if (el.dataset.msiDateLimitWired === "1") {
      validateOneMsiEventDate_(el, range);
      return;
    }

    el.dataset.msiDateLimitWired = "1";

    el.addEventListener("change", () => {
      validateOneMsiEventDate_(el, range);
    });

    el.addEventListener("blur", () => {
      validateOneMsiEventDate_(el, range);
    });

    validateOneMsiEventDate_(el, range);
  });
}

function validateMsiEventDateLimits_() {
  const range = getMsiAllowedEventDateRange_();

  for (const id of ["tpy1Dt", "tpy2Dt", "tpy3Dt"]) {
    const el = document.getElementById(id);
    if (!el) continue;

    const ok = validateOneMsiEventDate_(el, range);
    if (!ok) return false;
  }

  return true;
}





/* =================================================
   ID: [POST_JSON_VERBOSE_v1] — detailed CF poster
   ================================================= */
async function postJsonVerbose(url, body, extraHeaders = {}) {
  console.log("[TRACE submit →]", url, "POST");
  const r = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });

  // Read as text first so we can show useful errors even if JSON is invalid
  const status = r.status;
  let raw = "";
  try { raw = await r.text(); } catch { }

  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    // leave non-JSON as plain text in error flow
  }

  if (!r.ok) {
    if (data?.code === "MSI_CREATION_PAUSED") throw new Error(msiCreationMessage_());
    const msg = `[${status} ${r.statusText}] ${data?.error || raw || "(empty body)"}`;
    console.log("[TRACE submit ✖]", msg);
    const err = new Error(msg);
    err.status = status;
    err.responseText = raw;
    err.responseJson = data;
    throw err;
  }

  console.log("[TRACE submit ←]", status);
  return data;
}

// Cache for per-type template maps
const __templateMaps = new Map();

//Make Dropdown + list appear only when “Yes” is selected; otherwise hidden.
document.addEventListener("DOMContentLoaded", () => {
  const radioYes = document.getElementById("radioYesInvtWed");
  const radioNo = document.getElementById("radioNoInvtWed");
  const guestBlock = document.getElementById("guestFormBlockWed"); // wrapper div
  const numDrop = document.getElementById("numDropdownWed");
  const listCont = document.getElementById("listContainerWed");

});

function wireHostAdminLink() {
  const a = document.getElementById("lnkHostAdmin");
  if (!a) return;

  const ticketId =
    new URLSearchParams(location.search).get("ticket") ||
    sessionStorage.getItem("finalTicketId") ||
    "";

  a.href = ticketId
    ? `/admin/hostadmin.html?ticket=${encodeURIComponent(ticketId)}`
    : "/admin/hostadmin.html";
}

function normalizeScopeEntries(raw = {}) {
  return Object.entries(raw).map(([scopeId, scope]) => ({
    scopeId,
    ...(scope || {})
  }));
}

function isScopeActive(scope) {
  const now = Date.now();
  const status = String(scope?.status || "").trim().toLowerCase();
  const validFrom = Number(scope?.validFrom || 0);
  const validTo = Number(scope?.validTo || 0);

  if (status !== "active") return false;
  if (validFrom && now < validFrom) return false;
  if (validTo && now > validTo) return false;

  return true;
}

async function fetchAccessScopesForUid(uid) {
  if (!uid) return [];

  const snap = await get(dbRef(db, `accessScopes/${uid}`));
  if (!snap.exists()) return [];

  const scopes = normalizeScopeEntries(snap.val()).filter(isScopeActive);
  console.log("[MSI] active access scopes:", scopes);
  return scopes;
}

function applyPortalLinks(scopes = []) {
  const hostWrap = document.getElementById("hostAdminWrap");
  const agentWrap = document.getElementById("agentDashboardWrap");
  const scannerWrap = document.getElementById("scannerPortalWrap");

  const hostLink = document.getElementById("lnkHostAdmin");
  const agentLink = document.getElementById("lnkAgentDashboard");
  const scannerLink = document.getElementById("lnkScannerPortal");

  console.log("[MSI] applyPortalLinks scopes:", scopes);

  const hasAdmin = scopes.some(s =>
    String(s.kind || "").toLowerCase() === "admin"
  );

  const hasHost = hasAdmin || scopes.some(s =>
    String(s.kind || "").toLowerCase() === "host"
  );

  const hasAgent = hasAdmin || scopes.some(s =>
    String(s.kind || "").toLowerCase() === "agent"
  );

  const hasScanner = hasAdmin || scopes.some(s =>
    String(s.kind || "").toLowerCase() === "scanner"
  );

  // ADD — A qualifying invitation owner may enter MSI QR to view
  // pricing and purchase scanner service. Scanning remains entitlement-gated.
  const canEnterScannerPortal = hasHost || hasScanner;

  if (hostWrap) hostWrap.style.display = hasHost ? "block" : "none";
  if (agentWrap) agentWrap.style.display = hasAgent ? "block" : "none";
  if (scannerWrap) {
    scannerWrap.style.display = canEnterScannerPortal ? "block" : "none";
  }

  const hostScope =
    scopes.find(s => ["host", "admin"].includes(String(s.kind || "").toLowerCase())) || null;

  const agentScope =
    scopes.find(s => String(s.kind || "").toLowerCase() === "agent") ||
    (hasAdmin ? hostScope : null);

  const scannerScope =
    scopes.find(s => String(s.kind || "").toLowerCase() === "scanner") ||
    (hasAdmin ? hostScope : null);

  if (hostLink && hostScope?.landingUrl) hostLink.href = hostScope.landingUrl;
  if (agentLink && agentScope?.landingUrl) agentLink.href = agentScope.landingUrl;
  if (scannerLink) {
    if (scannerScope?.landingUrl) {
      scannerLink.href = scannerScope.landingUrl;
    } else if (hasHost) {
      const isDevHost =
        location.hostname === "localhost" ||
        location.hostname === "127.0.0.1" ||
        location.hostname.includes("myspecialinvitation-dev");

      scannerLink.href = isDevHost
        ? "https://msiqrcode-dev.web.app/delegates.html"
        : "https://www.msiqrcode.com/delegates.html";
    }
  }
}


function hidePortalLinksImmediately() {
  document.getElementById("hostAdminWrap")?.style.setProperty("display", "none", "important");
  document.getElementById("agentDashboardWrap")?.style.setProperty("display", "none", "important");
  document.getElementById("scannerPortalWrap")?.style.setProperty("display", "none", "important");
}

hidePortalLinksImmediately();

async function hydratePortalLinksForCurrentUser() {
  wireHostAdminLink();

  const user = window.msiUser || auth.currentUser;
  if (!user?.uid) {
    applyPortalLinks([]);
    return;
  }

  try {
    const scopes = await fetchAccessScopesForUid(user.uid);
    applyPortalLinks(scopes);
  } catch (err) {
    console.error("[MSI] failed to load accessScopes:", err);
    // safe fallback: keep host link behavior based on ticket context only
    applyPortalLinks([]);
  }
}





function showGuestsStrong(on) {
  const block = document.getElementById("guestFormBlockWed");
  const num = document.getElementById("numDropdownWed");
  const list = document.getElementById("listContainerWed");
  if (!block) return;

  if (on) {
    // Unhide block and all ancestors up to #section2 (or BODY)
    let n = block;
    while (n && n.nodeType === 1) {
      n.classList?.remove("d-none", "visually-hidden", "collapse", "collapsed");
      n.removeAttribute?.("hidden");
      n.style?.removeProperty?.("display");
      n.style?.setProperty?.("display", "block", "important");
      if (n.id === "section2" || n === document.body) break;
      n = n.parentElement;
    }
    num?.removeAttribute?.("disabled");
  } else {
    block.classList.add("d-none");
    block.style.setProperty("display", "none", "important");
    if (num) { num.value = ""; num.setAttribute("disabled", "true"); }
    list?.replaceChildren?.();
  }
}

/* ID: [LEAVE_GUARD_HELPERS_v1] */
// Global “warn on leave” switch you can flip off during submit/publish
window.__msiWarnOnLeave = true;



function isReturningFromPicker() {
  return (
    sessionStorage.getItem("templateSelected") === "true" &&
    !!sessionStorage.getItem("selectedTemplateId")
  );
}

// Show ONLY the upload Yes/No radios (inside #uploadBlock). Hide everything else in Section 2.
// Generic show/hide helpers (safe for inline style="display:none")
function unhide(el) { if (el) { el.classList.remove("d-none"); el.style.removeProperty("display"); } }
function hide(el) { if (el) { el.classList.add("d-none"); } }


/**
 * Hide everything under `root` except `keepSubtree` and its descendants.
 * Unhides the full ancestor chain of `keepSubtree` so it becomes visible even if nested.
 */
function hideAllExcept(root, keepSubtree) {
  if (!root || !keepSubtree) return;

  // 1) Hide everything under root
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let node;
  while ((node = walker.nextNode())) hide(node);

  // 2) Unhide keepSubtree and its descendants
  const walker2 = document.createTreeWalker(keepSubtree, NodeFilter.SHOW_ELEMENT);
  unhide(keepSubtree);
  while ((node = walker2.nextNode())) unhide(node);

  // 3) Unhide the ancestor chain of keepSubtree up to root (container, center, etc.)
  let p = keepSubtree.parentElement;
  while (p && p !== root.parentElement) { unhide(p); if (p === root) break; p = p.parentElement; }
}

/** Phase 1: Only the upload radios are visible; everything else is hidden/disabled */
function showOnlyUploadRadiosNested(sectionId = "section2", uploadId = "uploadBlock") {
  const section = document.getElementById(sectionId);
  const upload = document.getElementById(uploadId);
  if (!section || !upload) return;

  // Always unhide the containers first (so radios can be seen)
  section.classList.remove("d-none");
  section.style.removeProperty?.("display");
  upload.classList.remove("d-none");
  upload.style?.removeProperty?.("display");

  // --- ensure upload change-handler is bound when upload UI becomes visible ---
  (() => {
    // Only bind on fresh Phase-1 (if you’re *returning* Phase-2 will bind elsewhere)
    if (typeof isReturningFromPicker === "function" && isReturningFromPicker()) return;

    // Bind once to the real input
    const input = document.getElementById("fileInput");
    if (!input) return;                 // no input yet
    if (input.__msi_bound) return;      // already bound from a previous pass

    // Use your existing helper (it sets __msi_bound inside)
    if (typeof addUserImageUploadHandlers === "function") {
      addUserImageUploadHandlers(window.formElements || {});
    } else {
      // minimal inline fallback: preview before upload
      input.addEventListener("change", () => {
        const f = input.files?.[0];
        const prev = document.getElementById("uploadPreview");
        if (!prev) return;
        if (!f) { prev.removeAttribute("src"); prev.style.display = "none"; return; }
        const blob = URL.createObjectURL(f);
        prev.src = blob; prev.style.display = "block";
        prev.onload = () => URL.revokeObjectURL(blob);
      }, { once: false });
    }
  })();


  // If this *really is* a return-from-picker, we shouldn't be in Phase-1 at all
  if (isReturningFromPicker()) {
    // hand off to your Phase-2 helper and stop
    if (typeof showAllFormElementsAfterPicker === "function") {
      showAllFormElementsAfterPicker("section2", "uploadBlock");
    }
    return;
  }
  // end of container unhide


  // Ensure section is shown
  unhide(section);

  // Hide everything under section EXCEPT the upload subtree
  hideAllExcept(section, upload);

  // Inside upload, hide file input + preview/extra bits so ONLY radios show
  upload.querySelectorAll('input[type="file"], label[for="fileInput"], #uploadPreview, .upload-file-row, .upload-controls')
    .forEach(hide);

  // Make sure radios are enabled
  document.getElementById("radioUseImageYes_wed")?.removeAttribute("disabled");
  document.getElementById("radioUseImageNo_wed")?.removeAttribute("disabled");
}


/** Phase 2: After picker return → show everything, but hide the upload radios block */
function showAllFormElementsAfterPicker(sectionId = "section2", uploadId = "uploadBlock") {
  const section = document.getElementById(sectionId);
  const upload = document.getElementById(uploadId);
  if (!section) return;

  // Unhide everything under section
  const walker = document.createTreeWalker(section, NodeFilter.SHOW_ELEMENT);
  let node;
  while ((node = walker.nextNode())) {
    if (isInsideMsiRemovedOptionalEvent_(node)) continue;
    unhide(node);
  }

  forceKeepMsiRemovedOptionalEventsHidden_();

  // Then hide the upload block entirely and disable its radios
  if (upload) {
    hide(upload);
    document.getElementById("radioUseImageYes_wed")?.setAttribute("disabled", "true");
    document.getElementById("radioUseImageNo_wed")?.setAttribute("disabled", "true");
  }
}


/* ID: [OPEN_INLINE_LINK_v1] — show button in the modal body */
/* ID: [OPEN_INLINE_LINK_v3] — show a working button, no raw URL, and lock confirm */

/* ID: [OPEN_INLINE_LINK_v3] — render inline “Open invitation” safely */
/* ID: [OPEN_INLINE_LINK_v4] — render inline “Open invitation” safely with spinner */
function showInlineOpenLink(url) {
  const host = document.querySelector("#summaryModal .modal-body");
  if (!host) return;

  // remove any previous slot
  let slot = host.querySelector("#inline-open-slot");
  if (slot) slot.remove();

  // create slot
  slot = document.createElement("div");
  slot.id = "inline-open-slot";
  slot.style.marginTop = "1rem";
  host.appendChild(slot);

  const readyLabel = escapeMsiHtml_(
    msiPeopleT_("people.status.invitation_ready", "✅ Your invitation is ready.")
  );
  const openLabel = escapeMsiHtml_(
    msiPeopleT_("people.actions.open_invitation", "Open invitation")
  );

  // button layout (no link, no alert)
  slot.innerHTML = `
    <div class="alert alert-success" role="alert" style="margin-bottom:12px">
      ${readyLabel}
    </div>
    <div id="openBtnWrap" class="d-grid gap-2">
      <button id="openInvitationBtn" class="btn btn-primary fw-semibold">
        <span class="spinner-border spinner-border-sm me-2 d-none" role="status" aria-hidden="true"></span>
        <span class="btn-text">${openLabel}</span>
      </button>
    </div>
  `;

  const btn = slot.querySelector("#openInvitationBtn");
  const spinner = btn.querySelector(".spinner-border");
  const btnText = btn.querySelector(".btn-text");

  // Disable Confirm & Cancel buttons in modal footer
  const confirmBtn = document.getElementById("confirmSubmitBtn");
  const cancelBtn = document.getElementById("cancelSubmitBtn");
  if (confirmBtn) confirmBtn.disabled = true;
  if (cancelBtn) cancelBtn.disabled = true;

  // Click handler: show spinner, disable button, navigate same tab
  btn.addEventListener("click", () => {
    btn.disabled = true;
    spinner.classList.remove("d-none");
    btnText.textContent = msiPeopleT_("people.actions.opening", "Opening…");
    btn.classList.add("btn-secondary");

    // Delay a bit to show spinner
    setTimeout(() => {
      try {
        window.location.assign(url); // open in same tab
      } catch {
        window.open(url, "_self", "noopener");
      }
    }, 600);
  });
}



// Guest list validation (global, module-safe)
window.validateGuestList = window.validateGuestList || function validateGuestList() {
  const yes = document.getElementById("radioYesInvtWed")?.checked;
  if (!yes) return true;

  const sel = document.getElementById("numDropdownWed");
  const list = document.getElementById("listContainerWed");

  const count = Number((sel?.value || "").trim());
  if (!Number.isFinite(count) || count <= 0) {
    alert(
      msiPeopleT_(
        "people.validation.select_guest_count",
        "Please select the number of guests."
      )
    );
    sel?.focus?.();
    return false;
  }

  // Be robust: accept ANY input fields inside the container (not only .listItem)
  const inputs = Array.from(list?.querySelectorAll("input, textarea") || []);

  if (inputs.length !== count) {
    alert(
      msiPeopleT_(
        "people.validation.generate_guest_fields",
        "Please generate exactly {{count}} guest fields.",
        { count }
      )
    );
    return false;
  }

  for (let i = 0; i < count; i++) {
    const v = (inputs[i]?.value || "").trim();
    if (!v) {
      alert(
        msiPeopleT_(
          "people.validation.guest_name_required",
          "Guest {{number}} name is required.",
          { number: i + 1 }
        )
      );
      inputs[i]?.focus?.();
      return false;
    }
  }
  return true;
};


function getCurrentGuestCountForPricing_() {
  return Array.from(document.querySelectorAll("#listContainerWed .listItem, #listContainerWed input, #listContainerWed textarea"))
    .filter(el => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA"))
    .map(el => String(el.value || "").trim())
    .filter(Boolean)
    .length;
}

function getSelectedPdfQrQuantity_() {
  const wantsPdfQr = document.getElementById("pdfQrYes")?.checked === true;

  if (!wantsPdfQr) return 0;

  const raw = document.getElementById("pdfQrQuantityInput")?.value || "";
  const n = Number(raw);

  if (!Number.isFinite(n) || n <= 0) return 0;

  return Math.floor(n);
}

function validatePdfQrPackage_() {
  const wantsPdfQr = document.getElementById("pdfQrYes")?.checked === true;
  const input = document.getElementById("pdfQrQuantityInput");
  const guestYes = document.getElementById("radioYesInvtWed");
  const guestBlock = document.getElementById("guestFormBlockWed");

  if (!wantsPdfQr) {
    input?.classList.remove("is-invalid");
    return true;
  }

  // PDF/QR package requires the guest-list workflow.
  if (!guestYes?.checked) {
    alert(
      msiPeopleT_(
        "people.pdf_qr.alert_requires_guest_names",
        "Personalized PDF/QR tickets require guest names. Please select 'Yes' for guest list and add the guest names first."
      )
    );

    try {
      guestBlock?.scrollIntoView({ behavior: "smooth", block: "center" });
      guestYes?.focus?.();
    } catch { }

    return false;
  }

  // Reuse the existing strict guest-list validator.
  if (typeof window.validateGuestList === "function" && !window.validateGuestList()) {
    return false;
  }

  const guestCount = getCurrentGuestCountForPricing_();
  const pdfQrQuantity = getSelectedPdfQrQuantity_();

  if (!pdfQrQuantity || pdfQrQuantity <= 0) {
    input?.classList.add("is-invalid");
    input?.focus?.();
    alert(
      msiPeopleT_(
        "people.pdf_qr.quantity_required",
        "Please enter the number of personalized PDF/QR tickets you want to buy."
      )
    );
    return false;
  }

  if (guestCount <= 0) {
    input?.classList.add("is-invalid");
    alert(
      msiPeopleT_(
        "people.pdf_qr.alert_no_valid_guest_names",
        "No valid guest names were found. Please add guest names before selecting personalized PDF/QR tickets."
      )
    );
    return false;
  }

  // Current PDF engine generates from all valid guest names.
  // Until selective PDF generation exists, billable quantity must match guest names.
  if (pdfQrQuantity !== guestCount) {
    input?.classList.add("is-invalid");
    input?.focus?.();
    alert(
      msiPeopleT_(
        "people.pdf_qr.alert_quantity_mismatch",
        "PDF/QR quantity must match the number of valid guest names for now.\n\nGuest names entered: {{guestCount}}\nPDF/QR quantity selected: {{pdfQrQuantity}}\n\nPlease set PDF/QR quantity to {{guestCount}}, or adjust the guest list.",
        { guestCount, pdfQrQuantity }
      )
    );
    return false;
  }

  input?.classList.remove("is-invalid");
  return true;
}

function syncPdfQrQuantitySuggestion_() {
  const wantsPdfQr = document.getElementById("pdfQrYes")?.checked === true;
  const block = document.getElementById("pdfQrQuantityBlock");
  const input = document.getElementById("pdfQrQuantityInput");
  const hint = document.getElementById("pdfQrQuantityHint");

  if (!block || !input) return;

  block.style.display = wantsPdfQr ? "block" : "none";

  if (!wantsPdfQr) {
    input.value = "";
    input.classList.remove("is-invalid");
    if (hint) {
      hint.textContent = msiPeopleT_(
        "people.pdf_qr.hint_digital_only",
        "PDF/QR tickets are not selected. You will only be charged for the digital invitation."
      );
    }
    return;
  }

  const guestCount = getCurrentGuestCountForPricing_();
  const guestYes = document.getElementById("radioYesInvtWed")?.checked === true;

  if (!input.value && guestCount > 0) {
    input.value = String(guestCount);
  }

  if (hint) {
    if (!guestYes) {
      hint.textContent = msiPeopleT_(
        "people.pdf_qr.hint_requires_guest_names",
        "PDF/QR tickets require guest names. Select 'Yes' for guest list and add the guest names first."
      );
    } else if (guestCount > 0) {
      hint.textContent = msiPeopleT_(
        "people.pdf_qr.hint_guest_count",
        "Guest names detected: {{count}}. For now, PDF/QR ticket quantity must match guest names.",
        { count: guestCount }
      );
    } else {
      hint.textContent = msiPeopleT_(
        "people.pdf_qr.hint_no_guest_names",
        "No guest names detected yet. Add guest names first, then select PDF/QR tickets."
      );
    }
  }

}

function bindPdfQrPackageUiOnce_() {
  const yes = document.getElementById("pdfQrYes");
  const no = document.getElementById("pdfQrNo");
  const input = document.getElementById("pdfQrQuantityInput");
  const guestList = document.getElementById("listContainerWed");

  if (!yes || yes.dataset.msiPdfQrBound === "1") return;
  yes.dataset.msiPdfQrBound = "1";

  yes.addEventListener("change", syncPdfQrQuantitySuggestion_);
  no?.addEventListener("change", syncPdfQrQuantitySuggestion_);
  input?.addEventListener("input", () => input.classList.remove("is-invalid"));
  guestList?.addEventListener("input", syncPdfQrQuantitySuggestion_);

  syncPdfQrQuantitySuggestion_();
}

document.addEventListener("DOMContentLoaded", bindPdfQrPackageUiOnce_);










//Stop spinner on every exit path (validation failure, modal shown, errors).
function setSubmitBusy(on) {
  const submitBtn = document.getElementById("submitWed");
  const spinner = document.getElementById("buttonSpinnerWed");
  const btnText = document.getElementById("buttonTextWed");
  spinner?.classList.toggle("d-none", !on);
  btnText?.classList.toggle("d-none", on);
  if (submitBtn) submitBtn.disabled = on;
}


function showEditLoading(msg = "") {
  if (document.getElementById("msiEditLoading")) return;

  const el = document.createElement("div");
  el.id = "msiEditLoading";
  el.className = "alert alert-info";
  el.style.marginTop = "10px";

  const modeLabel = escapeMsiHtml_(
    msiPeopleT_("people.edit.mode", "EDIT MODE")
  );
  const loadingMessage = escapeMsiHtml_(
    msg || msiPeopleT_("people.edit.loading_draft", "Loading your draft…")
  );

  el.innerHTML = `<strong>${modeLabel}:</strong> ${loadingMessage}`;
  (document.querySelector(".container") || document.body).prepend(el);
}

function hideEditLoading() {
  document.getElementById("msiEditLoading")?.remove();
}




/* ID: [OPEN_STRATEGY_FLAG_v1] — global flag controlling invite opening mode
   true  = immediately navigate to the invitation (auto-open)
   false = stay in modal and show “Open invitation” button
*/
const MSI_AUTO_OPEN = (typeof window.MSI_AUTO_OPEN === "boolean")
  ? window.MSI_AUTO_OPEN
  : false; // default: stay in modal



// --- Phase-2 guards ----------prevents any later Phase-1 code from running-------------------------------------------------
const PHASE_GUARD_KEY = "msi_phase";   // sessionStorage key

function lockPhase2() { sessionStorage.setItem(PHASE_GUARD_KEY, "phase2"); }
function unlockPhase2() { sessionStorage.removeItem(PHASE_GUARD_KEY); }
function isPhase2Locked() {
  return sessionStorage.getItem(PHASE_GUARD_KEY) === "phase2";
}

// Wrap Phase-1 functions so they NO-OP if we’re returning/locked
(function phase1Wrappers() {
  const _showOnlyUploadRadiosNested = window.showOnlyUploadRadiosNested;
  window.showOnlyUploadRadiosNested = function (...args) {
    if (isReturningFromPicker() || isPhase2Locked()) {
      console.warn("[MSI] Phase-1 blocked (return/lock).");
      return;
    }
    return _showOnlyUploadRadiosNested?.(...args);
  };

  const _showOnlyUploadRadios = window.showOnlyUploadRadios;
  window.showOnlyUploadRadios = function (...args) {
    if (isReturningFromPicker() || isPhase2Locked()) {
      console.warn("[MSI] Phase-1 blocked (return/lock).");
      return;
    }
    return _showOnlyUploadRadios?.(...args);
  };

  const _lockFormExceptUpload = window.lockFormExceptUpload;
  window.lockFormExceptUpload = function (...args) {
    if (isReturningFromPicker() || isPhase2Locked()) {
      console.warn("[MSI] lockFormExceptUpload blocked (return/lock).");
      return;
    }
    return _lockFormExceptUpload?.(...args);
  };
})();


// Helper: always build a long, unique idempotency key (≥ 20 chars)
function buildIdempotencyKey() {
  const uid =
    (window.msiUser && window.msiUser.uid) ||
    sessionStorage.getItem("uid") ||
    "anon";
  const ts = Date.now(); // ms since epoch
  const rand = Math.random().toString(36).slice(2); // random suffix

  // Example: "anon-1765971234567-k9x3p5q"
  return `${uid}-${ts}-${rand}`;
}

// A published submission must not be reused when the browser restores people.js
// through Back/Forward Cache. Do not rotate unsent drafts or picker handoffs.
const MSI_LAST_PUBLISHED_IDEMP_KEY = "msi_lastPublishedIdempKey";
function markPublishedTicketSession_() {
  const key = sessionStorage.getItem("idempKey");
  if (key) sessionStorage.setItem(MSI_LAST_PUBLISHED_IDEMP_KEY, key);
}
function rotatePublishedTicketSessionIfNeeded_(reason) {
  const p = new URLSearchParams(location.search);
  if ((p.get("mode") || "").toLowerCase() === "edit") return false;
  // Picker return is part of the same invitation; preserve its idempotency key.
  if (p.has("ts") && p.has("tid")) return false;
  const key = sessionStorage.getItem("idempKey") || "";
  const publishedKey = sessionStorage.getItem(MSI_LAST_PUBLISHED_IDEMP_KEY) || "";
  if (!key || !publishedKey || key !== publishedKey) return false;
  startNewTicketSession();
  console.info("[IDEMP] rotated previously published ticket session:", reason);
  return true;
}

function startNewTicketSession() {
  sessionStorage.setItem("idempKey", buildIdempotencyKey());
  sessionStorage.removeItem("finalTicketId");
  sessionStorage.removeItem("lastPublishedUrl");

  try {
    sessionStorage.removeItem("msi_hidden_event2BlockWed");
    sessionStorage.removeItem("msi_hidden_event3BlockWed");
  } catch { }

  window.__msiDraftSaved = false;
  window.__msiSubmitFinalized = false;
  console.log("[IDEMP] new ticket session started");
}

function updateInvitationPageTitle() {
  const titleEl = document.getElementById("invitationPageTitle");
  if (!titleEl) return;

  const chosenLabel = getSelectedInvitationTypeLabel_("");

  if (!chosenLabel) {
    titleEl.textContent = "";
    titleEl.style.display = "none";
    return;
  }

  const translatedTitle = msiPeopleT_(
    "people.dynamic.page_title",
    "YOU ARE ON {{type}} INVITATION PAGE",
    { type: chosenLabel }
  );

  const language = getCurrentInvitationLanguage_();
  titleEl.textContent = translatedTitle.toLocaleUpperCase(language);
  titleEl.style.display = "block";
}


function setVisible(el, on) {
  if (!el) return;
  el.classList.toggle("d-none", !on);
  el.style.display = on ? "" : "none";
}

function inferTypeBlockCategory(el, typeKey = "") {
  const explicit = String(el?.getAttribute?.("data-invtype-category") || "").toLowerCase().trim();
  if (explicit) return explicit;

  const id = String(el?.id || "").toLowerCase().trim();
  const cls = String(el?.className || "").toLowerCase();

  if (id.includes("private") || id.includes("prvt") || cls.includes("private")) return "private";
  if (id.includes("corporate") || id.includes("corp") || cls.includes("corporate")) return "corporate";

  // Backward-compatible fallback for the duplicate technical key: anniversary.
  // Corporate Anniversary usually has livestream controls; Private Anniversary does not.
  if (String(typeKey || "").toLowerCase().trim() === "anniversary") {
    if (el?.querySelector?.("#livestreamBlock_anniversary, #hasLivestreamYes_anniversary, #hasLivestreamNo_anniversary")) {
      return "corporate";
    }

    if (id === "typefields_corporate_anniversary" || id === "typefields_anniversary") return "corporate";
    if (id === "typefields_private_anniversary") return "private";
  }

  return "";
}

function normalizeUiBlockKey_(sectionOrTypeKey, ctx = null) {
  const raw = String(sectionOrTypeKey || "").toLowerCase().trim();
  if (raw) return raw;
  return String(ctx?.section || ctx?.typeKey || "").toLowerCase().trim();
}

function technicalTypeKeyFromUiKey_(uiKey, ctx = null) {
  const k = String(uiKey || "").toLowerCase().trim();
  const ctxType = String(ctx?.typeKey || "").toLowerCase().trim();
  if (ctxType) return ctxType;

  // UI-only split keys; backend/template typeKey remains "anniversary".
  if (k === "privateanniversary" || k === "corporateanniversary") return "anniversary";

  return k;
}

function applyTypeVisibility(sectionOrTypeKey, categoryKey = "") {
  const ctx = (typeof resolveSelectedContext === "function") ? resolveSelectedContext() : null;
  const uiKey = normalizeUiBlockKey_(sectionOrTypeKey, ctx);
  const technicalKey = technicalTypeKeyFromUiKey_(uiKey, ctx);
  const cat = String(categoryKey || ctx?.categoryKey || sessionStorage.getItem("selectedCategory") || "").toLowerCase().trim();

  const candidateKeys = new Set([uiKey, technicalKey].filter(Boolean));

  const blocks = document.querySelectorAll("[data-invtype-block]");
  if (blocks && blocks.length) {
    blocks.forEach(el => {
      const t = String(el.getAttribute("data-invtype-block") || "").toLowerCase().trim();
      const blockCat = inferTypeBlockCategory(el, technicalKey);

      // If a block has/inferred a category, it must match the active category.
      // If a block has no category, keep previous generic behavior.
      const categoryOk = blockCat ? (blockCat === cat) : true;
      const typeOk = candidateKeys.has(t);

      setVisible(el, typeOk && categoryOk);
    });
    return;
  }

  const idMap = {
    wedding: "typeFields_wedding",
    birthday: "typeFields_birthday",
    privateanniversary: "typeFields_private_anniversary",
    corporateanniversary: "typeFields_corporate_anniversary",
  };

  document.querySelectorAll('[id^="typeFields_"]').forEach(el => setVisible(el, false));

  if (technicalKey === "anniversary") {
    const ids = cat === "private"
      ? ["typeFields_private_anniversary", "typeFields_anniversary"]
      : ["typeFields_corporate_anniversary", "typeFields_anniversary"];

    const el = ids.map(id => document.getElementById(id)).find(Boolean);
    if (el) setVisible(el, true);
    return;
  }

  const id = idMap[uiKey] || idMap[technicalKey] || `typeFields_${uiKey || technicalKey}`;
  const el = document.getElementById(id);
  if (el) setVisible(el, true);
}

let __phase2InitDone = false;

async function initPhase2Once() {
  if (__phase2InitDone) return;
  __phase2InitDone = true;

  // 1) Re-enable controls (lockFormExceptUpload may have disabled them)
  document.querySelectorAll("#phase2Container input, #phase2Container select, #phase2Container textarea, #phase2Container button")
    .forEach(el => { el.disabled = false; });

  document.getElementById("submitWed")?.removeAttribute("disabled");
  document.getElementById("submitWedBtn")?.removeAttribute("disabled");
  document.getElementById("confirmSubmitBtn")?.removeAttribute("disabled");

  // Keep the image-mode radios locked in Phase-2 if you want “one-time choice”
  document.getElementById("radioUseImageYes_wed")?.setAttribute("disabled", "true");
  document.getElementById("radioUseImageNo_wed")?.setAttribute("disabled", "true");

  wireMsiEventDateLimits_();

  // 2) Lightweight Phase-2 setup.
  // Country/city are now free-text inputs, so do not load or populate
  // the old country/city dropdown dataset here.
  try {
    bindGuestListUIOnce();
  } catch (err) {
    console.error("❌ Phase-2 init: guest-list setup failed:", err);
  }

  // 3) Fallback: if guest dropdown still empty, fill it (safe)
  const num = document.getElementById("numDropdownWed");
  if (num && num.options.length <= 1) {
    for (let i = 1; i <= 100; i++) num.add(new Option(String(i), String(i)));
  }

  // 4) Rebind guest behavior (if your module provides it)
  try { bindGuestFormBehavior?.(); } catch { }
}

function bindGuestListUIOnce() {
  const yes = document.getElementById("radioYesInvtWed");
  const no = document.getElementById("radioNoInvtWed");
  const block = document.getElementById("guestFormBlockWed");
  const sel = document.getElementById("numDropdownWed");
  const list = document.getElementById("listContainerWed");

  if (!yes || !no || !block || !sel || !list) return;

  // prevent duplicate binding
  if (block.dataset.guestWired === "1") return;
  block.dataset.guestWired = "1";

  function clearList() {
    list.innerHTML = "";
  }

  function renderList(count) {
    clearList();

    const n = Number(count);
    if (!Number.isFinite(n) || n <= 0) return;

    for (let i = 1; i <= n; i++) {
      const defaultGuestName = msiPeopleT_(
        "people.personalization.default_guest_name",
        "Guest-No.{{number}}",
        { number: i }
      );

      const input = document.createElement("input");
      input.type = "text";
      input.className = "form-control listItem mb-2";

      // Existing UI, now with real default value.
      input.value = defaultGuestName;
      input.placeholder = defaultGuestName;

      // Useful for future checks/debugging.
      input.dataset.defaultGuestName = defaultGuestName;

      input.maxLength = 80;
      list.appendChild(input);
    }

    try {
      syncPdfQrQuantitySuggestion_?.();
    } catch { }
  }

  function applyGuestMode() {
    const on = !!yes.checked;
    block.style.display = on ? "block" : "none";
    sel.disabled = !on;
    if (!on) {
      sel.value = "";
      clearList();
    }
  }

  // bind radios
  yes.addEventListener("change", applyGuestMode);
  no.addEventListener("change", applyGuestMode);

  // bind dropdown
  // This keeps the PDF/QR quantity hint synchronized 
  // immediately after guest fields are generated
  sel.addEventListener("change", () => {
    renderList(sel.value);
    try {
      syncPdfQrQuantitySuggestion_?.();
    } catch { }
  });

  // initial state
  applyGuestMode();
}

function setStage(stage, typeKey) {
  const phase1 = document.getElementById("phase1Container");   // radios container
  const phase2 = document.getElementById("phase2Container");   // full form container
  const section2 = document.getElementById("section2");        // whole section

  if (stage === "chooseType") {
    // Initial landing: ONLY dropdowns visible
    if (section2) {
      section2.classList.add("d-none");
      section2.style.setProperty("display", "none", "important");
    }
    setVisible(phase1, false);
    setVisible(phase2, false);
    // hide type blocks defensively
    document.querySelectorAll("[data-invtype-block]").forEach(el => {
      el.classList.add("d-none");
      el.style.setProperty("display", "none", "important");
    });
    return;
  }

  if (stage === "chooseImage") {
    // Phase-1: show ONLY radios
    if (section2) {
      section2.classList.remove("d-none");
      section2.style.setProperty("display", "block", "important");
      section2.removeAttribute?.("hidden");
    }
    setVisible(phase1, true);
    setVisible(phase2, false);

    // Ensure upload radios are visible (some HTML had display:none)
    const upload = document.getElementById("uploadBlock");
    if (upload) {
      upload.classList.remove("d-none");
      upload.style.removeProperty?.("display");
      upload.removeAttribute?.("hidden");
    }

    // No type block should be visible in Phase-1
    document.querySelectorAll("[data-invtype-block]").forEach(el => {
      el.classList.add("d-none");
      el.style.setProperty("display", "none", "important");
    });

    // Optional: lock everything except upload block
    if (typeof window.lockFormExceptUpload === "function") {
      window.lockFormExceptUpload("section2");

      // ✅ Lock may disable radios — re-enable them explicitly
      document.getElementById("radioUseImageYes_wed")?.removeAttribute("disabled");
      document.getElementById("radioUseImageNo_wed")?.removeAttribute("disabled");


      // ✅ In case DOM moved, ensure listeners are wired
      wirePickerRadios();

    }
    return;
  }

  if (stage === "fillForm") {
    // Phase-2: show full form, hide radios
    if (section2) {
      section2.classList.remove("d-none");
      section2.style.removeProperty?.("display");
      section2.removeAttribute?.("hidden");
    }
    setVisible(phase1, false);
    setVisible(phase2, true);

    // Show correct type block only.
    // Use ctx.section for UI visibility, while ctx.typeKey remains the backend/template key.
    if (typeKey) {
      const activeCtx = (typeof resolveSelectedContext === "function") ? resolveSelectedContext() : {};
      applyTypeVisibility(activeCtx.section || typeKey, activeCtx.categoryKey || "");
    }

    // Optional: unlock
    if (typeof window.unlockFormAll === "function") {
      window.unlockFormAll("section2");
    }

    initPhase2Once().catch(err => console.error("[Phase2 init] failed", err));
    return;
  }

  // Unknown stage: do nothing
}


/* =====================  ID: [STAGE_BOOTSTRAP_v1]  =====================
   Enforce the required initial landing state:
   - Only dropdowns visible (section2 hidden) until a type is selected.
   NOTE: Picker return + edit-mode are handled by DOM #1 bootstrap below.
*/
document.addEventListener("DOMContentLoaded", () => {
  try {
    const privVal = (document.getElementById("privateInvitations")?.value || "").trim();
    const corpVal = (document.getElementById("corporateInvitations")?.value || "").trim();

    const p = new URLSearchParams(location.search);
    const isEdit = (p.get("mode") || "").toLowerCase() === "edit";
    const returning = (sessionStorage.getItem("templateSelected") === "true" && !!sessionStorage.getItem("selectedTemplateId"));

    // Initial landing: if nothing selected and not returning/edit → hide section2 entirely.
    if (!isEdit && !returning && !privVal && !corpVal) {
      setStage("chooseType");
    }
  } catch (e) {
    console.warn("[MSI] stage bootstrap failed:", e);
  }
});



function enableAllInSection2ExceptImageRadios() {
  const section2 = document.getElementById("section2");
  if (!section2) return;

  // enable everything
  section2.querySelectorAll("input, select, textarea, button").forEach(el => {
    el.disabled = false;
  });

  // keep ONLY the image-mode radios locked in Phase-2
  document.getElementById("radioUseImageYes_wed")?.setAttribute("disabled", "true");
  document.getElementById("radioUseImageNo_wed")?.setAttribute("disabled", "true");
}



function updateUploadUI_Simple() {
  const rYes = document.getElementById('radioUseImageYes_wed');
  const rNo = document.getElementById('radioUseImageNo_wed');

  // If returning from picker, honor mode
  const returning = sessionStorage.getItem('templateSelected') === 'true'
    && !!sessionStorage.getItem('selectedTemplateId');
  let mode = sessionStorage.getItem('msi_image_mode');
  if (mode === 'usr') mode = 'user';

  if (returning && (mode === 'user' || mode === 'msi')) {
    setFileControlsVisible(mode === 'user');
    // Keep radios’ visual state consistent
    if (mode === 'user') { rYes && (rYes.checked = true); rNo && (rNo.checked = false); }
    else { rYes && (rYes.checked = false); rNo && (rNo.checked = true); }
    return;
  }

  // Phase-1: radios decide
  setFileControlsVisible(!!rYes?.checked);
}

// Fresh orders enter at the two type selectors. Capture picker parameters
// before the existing handoff code consumes them and cleans the URL.
const msiFreshEntry_ = (() => {
  const q = new URLSearchParams(location.search);
  if ((q.get("mode") || "").toLowerCase() === "edit" ||
      (q.get("ts") === "1" && q.get("tid")?.trim())) return null;
  const form = document.getElementById("customerForm");
  const selectors = ["privateInvitations", "corporateInvitations"].map(id => document.getElementById(id));
  if (!form || selectors.some(el => !el)) return null;

  // Clear only the previous presentation choice before upload initialization.
  // Leave saved files, draft data, language and submission keys alone.
  for (const key of ["templateSelected", "selectedTemplateId", "msi_image_mode", "selectedTemplateGroup"]) {
    sessionStorage.removeItem(key);
  }
  let pending = true;
  function resetChoices() {
    for (const el of selectors) {
      el.value = "";
      el.disabled = false;
    }
    for (const id of ["radioUseImageYes_wed", "radioUseImageNo_wed"]) {
      const radio = document.getElementById(id);
      if (radio) radio.checked = false;
    }
    form.setAttribute("data-msi-choose-type", "");
  }
  resetChoices();
  for (const el of selectors) {
    el.addEventListener("change", () => {
      if (pending) return;
      form.toggleAttribute("data-msi-choose-type", !selectors.some(s => s.value.trim()));
    }, true);
  }
  return function prepareFirstOpen() {
    if (!pending) return;
    pending = false;
    resetChoices();
    setStage("chooseType");
  };
})();

// Wire once
(() => {
  const rYes = document.getElementById('radioUseImageYes_wed');
  const rNo = document.getElementById('radioUseImageNo_wed');
  rYes?.addEventListener('change', updateUploadUI_Simple);
  rNo?.addEventListener('change', updateUploadUI_Simple);
  rYes?.addEventListener('click', updateUploadUI_Simple);
  rNo?.addEventListener('click', updateUploadUI_Simple);
  updateUploadUI_Simple();
})();



// normalizing mis/msi issues correctly
// applyImageMode() expects "user" or "msi", so returning "mis" can create silent UI mismatches.
function currentImageMode() {
  const raw = String(sessionStorage.getItem("msi_image_mode") || "").toLowerCase().trim();

  if (raw === "usr" || raw === "user") return "user";
  if (raw === "mis" || raw === "msi" || raw === "core" || raw === "default") return "msi";

  return raw || null;
}

function applyImageMode(mode) {
  const upload = document.getElementById("uploadBlock");
  const yes = document.getElementById("radioUseImageYes_wed");
  const no = document.getElementById("radioUseImageNo_wed");
  const fileInput = document.getElementById("fileInput");
  if (!upload) return;

  if (mode === "user") {
    upload.classList.remove("d-none");
    upload.style.removeProperty?.("display");
    upload.querySelectorAll('input[type="file"], .upload-file-row, .upload-controls')
      .forEach(el => el.classList.remove("d-none"));
    fileInput?.removeAttribute?.("disabled");
    if (yes) yes.checked = true;
    if (no) no.checked = false;
    return;
  }

  if (mode === "msi") {
    upload.classList.add("d-none");
    upload.style.display = "none";
    upload.querySelectorAll('input[type="file"], .upload-file-row, .upload-controls')
      .forEach(el => el.classList.add("d-none"));
    if (fileInput) fileInput.value = "";
    if (yes) yes.checked = false;
    if (no) no.checked = true;
    return;
  }

  // Phase-1 (no mode yet): radios decide
}


function resolveImageModeFromTicket_(ticket) {
  const form = ticket?.form || {};
  const assets = ticket?.assets || {};

  const raw = String(
    form.imageMode ||
    ticket?.imageMode ||
    sessionStorage.getItem("msi_image_mode") ||
    ""
  ).trim().toLowerCase();

  if (raw === "user" || raw === "usr") return "user";
  if (raw === "msi" || raw === "mis") return "msi";

  // Strong fallback: if an uploaded image exists, this was a user-image invitation.
  const existingImage =
    assets.uploadedImageUrl ||
    assets.userImageUrl ||
    form.uploadedImageUrl ||
    ticket?.uploadedImageUrl ||
    "";

  return existingImage ? "user" : "msi";
}

function applyEditImageModeFromTicket_(ticket) {
  const mode = resolveImageModeFromTicket_(ticket);
  const assets = ticket?.assets || {};
  const form = ticket?.form || {};

  sessionStorage.setItem("msi_image_mode", mode);

  const existingImageUrl = String(
    assets.uploadedImageUrl ||
    assets.userImageUrl ||
    form.uploadedImageUrl ||
    ticket?.uploadedImageUrl ||
    ""
  ).trim();

  if (existingImageUrl) {
    sessionStorage.setItem("uploadedImageUrl", existingImageUrl);
  }

  if (mode === "user") {
    setFileControlsVisible(true);

    // Lock the original mode decision but allow replacing the file.
    const yes = document.getElementById("radioUseImageYes_wed");
    const no = document.getElementById("radioUseImageNo_wed");

    if (yes) {
      yes.checked = true;
      yes.disabled = true;
    }

    if (no) {
      no.checked = false;
      no.disabled = true;
    }

    try {
      if (typeof bindFileUploadOnce === "function") bindFileUploadOnce();
      else if (typeof addUserImageUploadHandlers === "function") addUserImageUploadHandlers();
    } catch (e) {
      console.warn("[EDIT] upload binding failed:", e);
    }

    console.log("[EDIT] user-image upload controls enabled");
    return;
  }

  setFileControlsVisible(false);
  console.log("[EDIT] MSI-image mode; upload controls hidden");
}





function syncTemplateSelectionToField() {
  const tid = sessionStorage.getItem("selectedTemplateId");
  const fieldId = getActiveTemplateTargetFieldId();
  const field = document.getElementById(fieldId);
  if (tid && field) field.value = tid;
}



// Helper (local): wait for Firebase auth currentUser (best effort)

function waitForAuthUser(timeoutMs = 10000) {
  return new Promise((resolve) => {
    let done = false;

    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      try { unsub && unsub(); } catch { }
      resolve(null);
    }, timeoutMs);

    const unsub = onAuthStateChanged(auth, (user) => {
      if (done) return;
      if (user) {
        done = true;
        clearTimeout(timer);
        try { unsub(); } catch { }
        resolve(user);
      }
    });
  });
}


// URL edit detection
function getEditContext() {
  const p = new URLSearchParams(location.search);
  const ticketId = (p.get("ticket") || "").trim() || null;
  const isEditMode = (p.get("mode") || "").toLowerCase() === "edit";
  return { isEditMode, ticketId };
}


function isTicketLockedForHostEdit_(ticket) {
  const accessStatus = String(ticket?.access?.paymentStatus || "").trim().toLowerCase();
  const paymentStatus = String(ticket?.payment?.status || "").trim().toLowerCase();

  const s = accessStatus || paymentStatus || "pending";

  return ["paid", "gifted", "refunded", "cancelled"].includes(s);
}

function getTicketEditLockReason_(ticket) {
  const accessStatus = String(ticket?.access?.paymentStatus || "").trim().toLowerCase();
  const paymentStatus = String(ticket?.payment?.status || "").trim().toLowerCase();
  const s = accessStatus || paymentStatus || "pending";

  if (s === "paid") {
    return msiPeopleT_(
      "people.edit.lock_paid",
      "This invitation has already been paid for and can no longer be modified."
    );
  }

  if (s === "gifted") {
    return msiPeopleT_(
      "people.edit.lock_gifted",
      "This invitation has been gifted/activated and can no longer be modified."
    );
  }

  if (s === "refunded") {
    return msiPeopleT_(
      "people.edit.lock_refunded",
      "This invitation has been refunded and can no longer be modified."
    );
  }

  if (s === "cancelled") {
    return msiPeopleT_(
      "people.edit.lock_cancelled",
      "This invitation has been cancelled and can no longer be modified."
    );
  }

  return msiPeopleT_(
    "people.edit.lock_generic",
    "This invitation can no longer be modified."
  );
}



//secure calls to the new endpoints
//Add helpers (reuse your getFnBase() + postJsonVerbose() pattern). 
//Your submitTicketOnce already tries to send an ID token
async function getIdTokenSafe() {
  try {
    return await auth?.currentUser?.getIdToken?.();
  } catch {
    return null;
  }
}

async function getAppCheckTokenSafe_() {
  try {
    if (!appCheck) return "";

    const result = await getAppCheckToken(appCheck, false);
    return result?.token || "";
  } catch (err) {
    console.warn("[AppCheck] token unavailable:", err?.message || err);
    return "";
  }
}


async function getTicketForEdit(ticketId) {
  const base = getFnBase();

  // Wait for Firebase Auth to restore session (prevents false "Not signed in")
  const user = await requireAuthOrRedirectForEdit();

  const idToken = await user.getIdToken();
  const appCheckToken = await getAppCheckTokenSafe_();

  if (!appCheckToken) {
    throw new Error("Secure validation is not ready. Please refresh and try again.");
  }

  return await postJsonVerbose(
    `${base}/getTicketForEdit`,
    { ticketId },
    {
      Authorization: `Bearer ${idToken}`,
      "X-Firebase-AppCheck": appCheckToken,
    }
  );
}

async function updateTicketFromEditor(ticketId, payload) {
  const base = getFnBase();

  const idToken = await getIdTokenSafe();
  if (!idToken) throw new Error(
    msiPeopleT_("people.errors.not_signed_in", "Not signed in.")
  );

  const appCheckToken = await getAppCheckTokenSafe_();

  if (!appCheckToken) {
    throw new Error("Secure validation is not ready. Please refresh and try again.");
  }

  return await postJsonVerbose(
    `${base}/updateTicketFromEditor`,
    { ticketId, payload },
    {
      Authorization: `Bearer ${idToken}`,
      "X-Firebase-AppCheck": appCheckToken,
    }
  );
}

async function deleteTicketFromEditor(ticketId) {
  const base = getFnBase();

  const user = auth?.currentUser || (typeof waitForAuthUser === "function" ? await waitForAuthUser() : null);
  if (!user) throw new Error(
    msiPeopleT_("people.errors.not_signed_in", "Not signed in.")
  );

  const idToken = await user.getIdToken();
  const appCheckToken = await getAppCheckTokenSafe_();

  if (!appCheckToken) {
    throw new Error("Secure validation is not ready. Please refresh and try again.");
  }

  return await postJsonVerbose(
    `${base}/deleteTicket`,
    { ticketId },
    {
      Authorization: `Bearer ${idToken}`,
      "X-Firebase-AppCheck": appCheckToken,
    }
  );
}


//:::::::::::::::::::::::::::End:::::::::::::::::::::::


async function requireAuthOrRedirectForEdit() {
  const user = auth?.currentUser || await waitForAuthUser?.();
  if (user) return user;

  const returnTo = `${location.pathname}${location.search}`;
  const loginUrl = `/login.html?return=${encodeURIComponent(returnTo)}`;

  console.warn("[EDIT] Not signed in -> redirecting to login:", loginUrl);
  window.location.assign(loginUrl);
  throw new Error(
    msiPeopleT_(
      "people.errors.not_signed_in",
      "Not signed in."
    )
  );
}




function ensureEditBackButtonUrl(editTicketId) {
  const btn = document.getElementById("msiEditBackToViewerBtn");
  if (!btn) return;

  // Compute viewer URL from the currently loaded edit context
  const tid = (window.__msiEditCtx?.ticketId || editTicketId || "").trim();
  const token = window.__msiEditCtx?.invitationToken || null;

  if (!tid) {
    console.warn("[EDIT] ensureEditBackButtonUrl: missing ticket id");
    return;
  }

  const viewerBase = "/invite/prvt-invite.html";
  const viewerUrl = token
    ? `${viewerBase}?ticket=${encodeURIComponent(tid)}&token=${encodeURIComponent(token)}`
    : `${viewerBase}?ticket=${encodeURIComponent(tid)}`;

  const cur = btn.dataset.viewerUrl;

  // If it is missing or still the literal placeholder, overwrite it
  if (!cur || cur.includes("${viewerUrl}") || cur.includes("${")) {
    btn.dataset.viewerUrl = viewerUrl;
    console.log("[EDIT] back button URL repaired →", viewerUrl);
  } else {
    console.log("[EDIT] back button URL OK →", cur);
  }

  // Bind click once (capture) so it always works
  if (btn.dataset.wired !== "1") {
    btn.dataset.wired = "1";
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();

      const url = btn.dataset.viewerUrl || "";
      console.log("[EDIT] back →", url);

      if (!url || url.includes("${")) {
        alert(
          msiPeopleT_(
            "people.validation.back_link_not_ready",
            "Back link is not ready (invalid URL). Please reload."
          )
        );
        return;
      }

      try { window.location.assign(url); }
      catch { try { (window.top || window).location.assign(url); } catch { } }
    }, true);
  }
}


// Only define if not already provided by an imported module / window
if (typeof window.validateGuestList !== "function" && typeof validateGuestList !== "function") {
  function validateGuestList() {
    const yes = document.getElementById("radioYesInvtWed")?.checked;
    if (!yes) return true;

    const sel = document.getElementById("numDropdownWed");
    const list = document.getElementById("listContainerWed");

    const count = Number((sel?.value || "").trim());
    if (!Number.isFinite(count) || count <= 0) {
      alert(
        msiPeopleT_(
          "people.validation.select_guest_count",
          "Please select the number of guests."
        )
      );
      sel?.focus?.();
      return false;
    }

    const inputs = Array.from(list?.querySelectorAll(".listItem") || []);

    // must be exactly the count (prevents bypass if list wasn't generated properly)
    if (inputs.length !== count) {
      alert(
        msiPeopleT_(
          "people.validation.generate_guest_fields",
          "Please generate exactly {{count}} guest fields.",
          { count }
        )
      );
      return false;
    }

    // require ALL guest names
    for (let i = 0; i < count; i++) {
      const v = (inputs[i]?.value || "").trim();
      if (!v) {
        alert(
          msiPeopleT_(
            "people.validation.guest_name_required",
            "Guest {{number}} name is required.",
            { number: i + 1 }
          )
        );
        inputs[i]?.focus?.();
        return false;
      }
    }
    return true;
  }
}

function activateEditorSectionFromTicket(ticket, fallbackType = "wedding") {
  const typeRaw =
    ticket?.typeKey ||
    ticket?.invitationType ||
    ticket?.form?.type ||
    fallbackType ||
    "wedding";

  const typeKey = String(typeRaw).toLowerCase().trim();

  const categoryKey = String(
    ticket?.category ||
    ticket?.access?.category ||
    ticket?.form?.category ||
    "private"
  ).toLowerCase().trim();

  const priv = document.getElementById("privateInvitations");
  const corp = document.getElementById("corporateInvitations");

  if (priv) priv.value = "";
  if (corp) corp.value = "";

  const privateMap = {
    wedding: "Wedding",
    birthday: "Birthday",
    privateparty: "Prvtprty",
    clubparty: "Clbprty",
    anniversary: "Anivsry",
    christian: "Christ",
    muslim: "Muslim",
    jewish: "Judea",
    buddhist: "Buddha",
    graduation: "Grdtn",
    funeral: "Funrl",
    others: "Othrs",
  };

  const corporateMap = {
    event: "Evnt",
    convention: "Cnvtn",
    inauguration: "Ingurtn",
    anniversary: "Anivsry",
    yearendparty: "Yrendprty",
    seminar: "Sminr",
    others: "Othrs",
  };

  if (categoryKey === "corporate") {
    const corpValue = corporateMap[typeKey] || "Evnt";
    if (corp) {
      corp.value = corpValue;
      sessionStorage.setItem("selectedInvitationType", typeKey);
      sessionStorage.setItem("selectedTypeKey", typeKey);
      corp.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (priv) priv.disabled = true;
  } else {
    const privValue = privateMap[typeKey] || "Wedding";
    if (priv) {
      priv.value = privValue;
      sessionStorage.setItem("selectedInvitationType", typeKey);
      sessionStorage.setItem("selectedTypeKey", typeKey);
      priv.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (corp) corp.disabled = true;
  }

  document.getElementById("section1")?.classList.add("d-none");

  const section2 = document.getElementById("section2");
  if (section2) {
    section2.classList.remove("d-none");
    section2.style.display = "";
  }

  setTimeout(() => {
    const focusEl =
      document.querySelector("#section2 input, #section2 select, #section2 textarea") ||
      document.getElementById("section2");

    focusEl?.scrollIntoView({ behavior: "smooth", block: "start" });
    try { focusEl?.focus?.(); } catch { }
  }, 250);

  console.log("[EDIT] activated editor section:", { categoryKey, typeKey });
}





//Hydrate the form generically (by name="")
//Add a generic hydrator (this avoids coupling to invitation-type-specific IDs and scales to your 20+ sections):
function hydrateFormByName(formEl, dataObj) {
  if (!formEl || !dataObj) return;

  const nodes = formEl.querySelectorAll("input[name], select[name], textarea[name]");
  nodes.forEach((el) => {
    const key = el.name;
    if (!key) return;
    if (!(key in dataObj)) return;

    const val = dataObj[key];

    if (el.type === "radio") {
      el.checked = String(el.value) === String(val);
      return;
    }
    if (el.type === "checkbox") {
      el.checked = (val === true || val === "true" || val === "on" || val === 1 || val === "1");
      return;
    }

    el.value = (val == null) ? "" : String(val);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

// Back-to-invitation: capture-phase delegated handler (survives most UI wrappers)
// Back-to-invitation (edit mode): capture-phase delegated handler
// - Prefers explicit return=... (set by invite.js Modify link)
// - Only allows returning to /invite/... (prevents accidental RSVP bounce)
// - Falls back to button's data-viewer-url
document.addEventListener("click", (e) => {
  const btn = e.target.closest("#msiEditBackBtn");
  if (!btn) return;

  e.preventDefault();
  e.stopPropagation();

  const p = new URLSearchParams(window.location.search);
  const returnUrlRaw = p.get("return") || "";

  // Only accept a safe return path back to invitation viewer
  const safeReturn = returnUrlRaw.startsWith("/invite/") ? returnUrlRaw : "";

  // Fallback to whatever the banner computed
  const fallback = btn.dataset.viewerUrl || "";

  const target = safeReturn || fallback;

  console.log("[EDIT] back click captured →", { safeReturn, fallback, target });

  if (!target || target.includes("${")) return;

  try {
    window.location.assign(target);
  } catch (err) {
    try { (window.top || window).location.assign(target); } catch { }
  }
}, true);


/* =====================  B) DOM #1 — RETURN BOOTSTRAP  ===================== */
/*Keep it early in the file; it must run before type-selection tries to apply Phase-1.*/
/* Runs early. Handles picker return & normalizes dropdown. DO NOT bind radios here. */
/*DOM #1 — your early bootstrap (URL handoff → set msi_image_mode, templateSelected, etc., 
then call enforcePhase2() if returning). Keep it.*/

// ===================== DOM #1 — TOP BOOTSTRAP =====================
// ===================== DOM #1 — TOP BOOTSTRAP =====================
document.addEventListener("DOMContentLoaded", async () => {

  // Helper (local): minimal Phase-2 if your helper isn’t available yet
  function phase2NowFallback() {
    const section2 = document.getElementById("section2");
    const upload = document.getElementById("uploadBlock");
    if (!section2) return;

    // Unhide everything in Section 2
    section2.classList.remove("d-none");
    section2.style.removeProperty?.("display");
    section2.querySelectorAll("*").forEach(el => {
      if (isInsideMsiRemovedOptionalEvent_(el)) return;

      el.classList?.remove("d-none");
      el.style?.removeProperty?.("display");
    });

    forceKeepMsiRemovedOptionalEventsHidden_();

    // Hide/disable the radios block
    upload?.classList.add("d-none");
    document.getElementById("radioUseImageYes_wed")?.setAttribute("disabled", "true");
    document.getElementById("radioUseImageNo_wed")?.setAttribute("disabled", "true");
  }

  // Helper (local): edit context
  //Do not use ticketId: editTicketId destructuring 
  // anywhere unless your function returns ticketId.
  function getEditContextFromUrl() {
    const p = new URLSearchParams(location.search);
    const isEditMode = (p.get("mode") || "").toLowerCase() === "edit";

    // Accept both names to be resilient
    const editTicketId =
      (p.get("ticket") || "").trim() ||
      (p.get("ticketId") || "").trim() ||
      null;

    return { isEditMode, editTicketId };
  }



  // Helper (local): hydrate by "name" attributes (scalable across sections/types)
  function hydrateFormByName(formEl, dataObj) {
    if (!formEl || !dataObj || typeof dataObj !== "object") return;

    const nodes = formEl.querySelectorAll("input[name], select[name], textarea[name]");
    nodes.forEach((el) => {
      const key = el.name;
      if (!key) return;
      if (!(key in dataObj)) return;

      const val = dataObj[key];

      // Radios: set checked on the matching value; ensure others are unchecked
      if (el.type === "radio") {
        const group = formEl.querySelectorAll(`input[type="radio"][name="${CSS.escape(key)}"]`);
        group.forEach(r => { r.checked = (String(r.value) === String(val)); });
        return;
      }

      // Checkboxes: treat common "truthy" formats as checked
      if (el.type === "checkbox") {
        el.checked = (val === true || val === "true" || val === "on" || val === 1 || val === "1");
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }

      // Everything else
      el.value = (val == null) ? "" : String(val);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  /*
  Edit-mode forms sometimes appear slowly — guide the user (cheap UX win)
  This is not “heavy tuning.” It’s usually:
  waiting for auth restoration,
  waiting for dropdowns/event binders to load,
  re-hydration timing.
  The fastest fix is to add a small edit-mode loading overlay and remove 
  it once hydration + activateEditorSection completes.
  */


  //::::::::::::::::::::::End:::::::::::::::::::::::::::::::::


  // Helper (local): best-effort fetch ticket in edit mode
  async function fetchTicketForEdit(ticketId) {
    if (!ticketId) {
      throw new Error(
        msiPeopleT_(
          "people.errors.ticket_id_missing",
          "The ticket ID is missing."
        )
      );
    }

    // 1) Prefer your dedicated helper if it exists
    if (typeof getTicketForEdit === "function") {
      return await getTicketForEdit(ticketId);
    }

    // 2) Fallback to existing infra: getFnBase + postJsonVerbose + getIdTokenSafe
    if (typeof getFnBase !== "function" || typeof postJsonVerbose !== "function") {
      throw new Error(
        msiPeopleT_(
          "people.errors.editor_unavailable",
          "The invitation editor could not be initialized."
        )
      );
    }
    if (typeof getIdTokenSafe !== "function") {
      throw new Error(
        msiPeopleT_(
          "people.errors.editor_unavailable",
          "The invitation editor could not be initialized."
        )
      );
    }

    const idToken = await getIdTokenSafe();
    if (!idToken) throw new Error(
      msiPeopleT_("people.errors.not_signed_in", "Not signed in.")
    );

    const base = getFnBase();

    return await postJsonVerbose(
      `${base}/getTicketForEdit`,
      { ticketId },
      { Authorization: `Bearer ${idToken}` }
    );
  }


  const qs = new URLSearchParams(location.search);
  const { isEditMode, editTicketId } = getEditContextFromUrl();
  console.log("[EDIT-TRACE] href:", location.href);
  console.log("[EDIT-TRACE] isEditMode:", isEditMode, "editTicketId:", editTicketId);


  // 0) Fresh-visit cleanup (prevents stale "return" state when no handoff present)
  // IMPORTANT: in EDIT MODE we do NOT clear these, because edit-mode loads templateId
  // from the ticket and repopulates the same session keys.
  const hasHandoff = qs.get("ts") === "1" && !!qs.get("tid")?.trim();
  if (!isEditMode && !hasHandoff) {
    rotatePublishedTicketSessionIfNeeded_("fresh page initialization");
    sessionStorage.removeItem("templateSelected");
    sessionStorage.removeItem("selectedTemplateId");
    sessionStorage.removeItem("selectedTemplateHtml");
    sessionStorage.removeItem("templateTargetFieldId");

    // clear stale type selection from an older unrelated run
    sessionStorage.removeItem("selectedInvitationType");
    sessionStorage.removeItem("selectedTypeKey");
    sessionStorage.removeItem("selectedCategory");
    sessionStorage.removeItem("msi_phase");

    // clear stale publish context from an older unrelated run
    sessionStorage.removeItem("finalTicketId");
    sessionStorage.removeItem("lastPublishedUrl");

    window.__msiDraftSaved = false;
    window.__msiSubmitFinalized = false;
  }

  // 1) Normalize dropdown from ?section=... (picker return / deep link)
  (function applySectionParamToDropdowns() {
    const secRaw = (qs.get("section") || "").toLowerCase().trim();
    if (!secRaw || msiFreshEntry_) return;

    const priv = document.getElementById("privateInvitations");
    const corp = document.getElementById("corporateInvitations");

    // section/typeKey -> dropdown option value (people.html)
    const PRIV = {
      wedding: "Wedding",
      birthday: "Birthday",
      privateparty: "Prvtprty",
      clubparty: "Clbprty",
      anniversary: "Anivsry",
      christian: "Christ",
      muslim: "Muslim",
      jewish: "Judea",
      buddhist: "Buddha",
      graduation: "Grdtn",
      funeral: "Funrl",
      others: "Othrs",
    };

    const CORP = {
      event: "Evnt",
      convention: "Cnvtn",
      inauguration: "Ingurtn",
      anniversary: "Anivsry",
      yearendparty: "Yrendprty",
      seminar: "Sminr",
      others: "Othrs",
    };

    if (PRIV[secRaw] && priv) {
      priv.value = PRIV[secRaw];
      if (corp) { corp.value = ""; corp.disabled = true; }
    } else if (CORP[secRaw] && corp) {
      corp.value = CORP[secRaw];
      if (priv) { priv.value = ""; priv.disabled = true; }
    } else {
      // Unknown section; do nothing
      return;
    }

    // Persist canonical selection
    try {
      const ctx = resolveSelectedContext();
      setSessionTypeContext(ctx);
      if (!sessionStorage.getItem("templateTargetFieldId")) {
        sessionStorage.setItem("templateTargetFieldId", ctx.targetFieldId);
      }
    } catch (e) {
      console.warn("[section] applySectionParamToDropdowns failed:", e);
    }
  })();


  // ===== DOM #1: session idempotency bootstrap (run once per tab) =====
  (function ensureIdempotencyKey() {
    try {
      let k = sessionStorage.getItem("idempKey");
      if (!k) {
        k = (self.crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()));
        sessionStorage.setItem("idempKey", k);
        console.log("[IDEMP] generated:", k);
      } else {
        console.log("[IDEMP] reuse existing:", k);
      }
    } catch (e) {
      console.warn("[IDEMP] sessionStorage unavailable; idempotency disabled");
    }
  })();

  // 2) Import URL handoff flags (if present) BEFORE any Phase-1 logic runs
  const ts = qs.get("ts");
  const tid = qs.get("tid");
  const handoffMode = qs.get("mode");
  // NOTE: when ts=1&tid=... are present, "mode" here is picker handoff mode (image mode),
  // but we must not delete mode=edit if it’s present for edit context.

  if (ts === "1" && tid) {
    sessionStorage.setItem("templateSelected", "true");
    sessionStorage.setItem("selectedTemplateId", tid);

    // Only store image mode if it is one of expected values
    if (handoffMode && (handoffMode === "user" || handoffMode === "msi" || handoffMode === "mis")) {
      sessionStorage.setItem("msi_image_mode", handoffMode);
    }

    // Clean the URL (only after we import)
    const clean = new URL(location.href);
    clean.searchParams.delete("ts");
    clean.searchParams.delete("tid");

    // Delete mode ONLY if it is NOT edit mode
    if ((clean.searchParams.get("mode") || "").toLowerCase() !== "edit") {
      clean.searchParams.delete("mode");
    }

    history.replaceState(null, "", clean.toString());
  }


  // 2.5) EDIT MODE: load ticket, import template selection + image mode, and hydrate form
  // This must run BEFORE Phase-2 decision, so Phase-2 triggers automatically for editors.
  let editTicketForm = null;

  if (isEditMode && editTicketId) {
    // Show spinner BEFORE first await (correct place)
    if (typeof showEditLoading === "function") {
      showEditLoading(
        msiPeopleT_(
          "people.edit.loading_editor",
          "Loading your ticket and preparing the editor…"
        )
      );
    }

    try {
      const resp = await fetchTicketForEdit(editTicketId);

      // Support both return shapes:
      // - { ticket: {...} }
      // - {...} (ticket directly)
      const ticket = (resp && typeof resp === "object" && "ticket" in resp)
        ? resp.ticket
        : resp;

      if (!ticket || typeof ticket !== "object") {
        throw new Error(
          msiPeopleT_(
            "people.errors.ticket_payload_invalid",
            "Ticket payload missing or invalid."
          )
        );
      }

      //
      //This makes the edit page fail closed for already-paid tickets.
      if (isTicketLockedForHostEdit_(ticket)) {
        const msg = getTicketEditLockReason_(ticket);

        alert(msg);

        const p = new URLSearchParams(location.search);
        const ret = String(p.get("return") || "").trim();

        if (ret) {
          window.location.assign(ret);
        } else {
          window.location.assign(`/admin/hostadmin.html?ticket=${encodeURIComponent(editTicketId)}`);
        }

        return;
      }

      //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

      const access = (ticket.access && typeof ticket.access === "object") ? ticket.access : {};
      const form = (ticket.form && typeof ticket.form === "object") ? ticket.form : {};

      const templateId = String(ticket.templateId || "").trim();

      // Keep a short-lived edit context for UI (banner/back-link)
      window.__msiEditCtx = {
        ticketId: editTicketId,
        invitationToken: access.invitationToken || access.token || null,
        invitationType: String(ticket.invitationType || "wedding"),
        templateId: templateId || null,
        raw: ticket
      };


      try {
        scheduleUsrUploadUiRestoreForEdit_();
      } catch (e) {
        console.warn("[EDIT-UPLOAD] schedule after edit ticket load failed:", e);
      }




      // Store ticket id for your submit/publish pipeline to reuse
      sessionStorage.setItem("finalTicketId", editTicketId);

      // Import template selection into the same mechanism as picker return
      if (templateId) {
        sessionStorage.setItem("templateSelected", "true");
        sessionStorage.setItem("selectedTemplateId", templateId);
      }

      // Import image mode if ticket.form contains it (optional, keep consistent with picker)
      // Canonical values expected elsewhere: "user" or "mis"
      const rawMode = String(form.imageMode ?? "").toLowerCase().trim();
      const normalizedMode =
        (rawMode === "user" || rawMode === "usr") ? "user" :
          (rawMode === "mis" || rawMode === "msi" || rawMode === "core" || rawMode === "default") ? "mis" :
            "";

      if (normalizedMode) {
        sessionStorage.setItem("msi_image_mode", normalizedMode);

        // MSI/default-image tickets must not inherit stale uploaded image state
        // from a previously edited USR/user-image ticket.
        if (normalizedMode === "mis" || normalizedMode === "msi") {
          sessionStorage.removeItem("uploadedImageUrl");
        }
      }

      try {
        if (typeof forceUsrUploadUiForEdit_ === "function") {
          forceUsrUploadUiForEdit_();
        }
        if (typeof scheduleUsrUploadUiRestoreForEdit_ === "function") {
          scheduleUsrUploadUiRestoreForEdit_();
        }
      } catch (e) {
        console.warn("[EDIT-UPLOAD] restore after image-mode import failed:", e);
      }

      // Capture form snapshot for hydration after Phase-2 is forced (clone to avoid accidental mutation)
      editTicketForm = { ...form };

      console.log("[EDIT] loaded ticket for editor:", editTicketId);
    } catch (e) {
      console.error("[EDIT] failed to load ticket:", editTicketId, e);
      editTicketForm = null;
      alert(
        msiPeopleT_(
          "people.edit.load_failed",
          "Failed to load ticket for editing:\n{{error}}",
          { error: e?.message || e }
        )
      );
    } finally {
      // Always hide spinner, success or failure
      if (typeof hideEditLoading === "function") {
        hideEditLoading();
      }
    }
  }


  // 3.5) If edit mode loaded a form snapshot, hydrate now (after Phase-2 unlock)
  if (editTicketForm) {
    try {
      const formEl = document.getElementById("customerForm");
      if (!formEl) {
        console.warn("[EDIT] customerForm not found; cannot hydrate.");
      } else {
        hydrateFormByName(formEl, editTicketForm);
        console.log("[EDIT] hydrated form from ticket snapshot");
      }

      // Backstop: re-hydrate after dropdowns/events finish binding (best-effort)
      setTimeout(() => {
        try {
          const fe = document.getElementById("customerForm");
          if (fe) hydrateFormByName(fe, editTicketForm);
        } catch (e) {
          console.warn("[EDIT] re-hydrate failed:", e);
        }

        // After the page has had a tick to build banner/buttons, repair back URL if needed
        try {
          if (typeof ensureEditBackButtonUrl === "function") {
            ensureEditBackButtonUrl(editTicketId);
          }
        } catch (e) {
          console.warn("[EDIT] ensureEditBackButtonUrl failed:", e);
        }
      }, 250);

    } catch (e) {
      console.error("[EDIT] hydrate failed:", e);
    }
  }

  // ✅ RIGHT PLACE: activate editor UI on load
  // ✅ Activate editor UI on load (ONLY after edit ticket is loaded + hydrated)
  if (isEditMode && editTicketId && editTicketForm) {
    try {
      if (typeof activateEditorSectionFromTicket === "function") {
        activateEditorSectionFromTicket(
          window.__msiEditCtx?.raw || { form: editTicketForm },
          (window.__msiEditCtx?.raw?.invitationType || "wedding")
        );

        console.log("[EDIT] activateEditorSectionFromTicket executed");

        try {
          if (typeof forceUsrUploadUiForEdit_ === "function") {
            forceUsrUploadUiForEdit_();
          }
          if (typeof scheduleUsrUploadUiRestoreForEdit_ === "function") {
            scheduleUsrUploadUiRestoreForEdit_();
          }
        } catch (e) {
          console.warn("[EDIT-UPLOAD] restore after activate editor failed:", e);
        }

      } else {
        console.warn("[EDIT] activateEditorSectionFromTicket missing; editor section may stay collapsed.");
      }
    } catch (e) {
      console.warn("[EDIT] activateEditorSectionFromTicket failed:", e);
    }
  }



  ////::::::::::::::::::::::::::::::::::::::::::::::::::::::::::



  //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
  // Edit-mode landing UX: banner + hide section1 + back link
  //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
  // Edit-mode landing UX: banner + hide section1 + back link
  //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

  //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
  // Edit-mode landing UX: banner + hide section1 + back link
  //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

  try {
    const { isEditMode } = getEditContextFromUrl();

    // Always compute tid from the most reliable sources in scope
    const tid = (editTicketId || window.__msiEditCtx?.ticketId || "").trim();

    // ✅ HARD ERROR (only in edit mode)
    if (isEditMode && !tid) {
      console.error("[EDIT] Missing ticket id in edit mode. URL=", location.href);

      alert(
        msiPeopleT_(
          "people.edit.missing_ticket_link",
          "Edit mode link is missing the ticket id.\n\nPlease reopen the invitation and click Modify again."
        )
      );

      // Optional: if invite.js sent ?return=/invite/... go back there
      try {
        const p = new URLSearchParams(location.search);
        const ret = (p.get("return") || "").trim();
        if (ret.startsWith("/invite/") || ret.startsWith("/rsvp/")) {
          window.location.assign(ret);
        }
      } catch { }

    } else if (!tid) {
      // Non-edit mode with no tid → keep it quiet (normal page load)
      console.debug("[EDIT] No ticket id (normal create flow); skipping edit banner.");

    } else if (typeof applyEditModeUi === "function") {
      // Has tid: use applyEditModeUi if available
      applyEditModeUi(tid, window.__msiEditCtx?.raw);

    } else {
      // Fallback banner path
      const section1 = document.getElementById("section1");
      if (section1) section1.classList.add("d-none");

      // Create banner only once
      if (!document.getElementById("msiEditBanner")) {
        const token = window.__msiEditCtx?.invitationToken || null;

        const viewerBase = "/invite/prvt-invite.html";
        const viewerUrl = token
          ? `${viewerBase}?ticket=${encodeURIComponent(tid)}&token=${encodeURIComponent(token)}`
          : `${viewerBase}?ticket=${encodeURIComponent(tid)}`;

        const banner = document.createElement("div");
        banner.id = "msiEditBanner";
        banner.className = "alert alert-warning d-flex justify-content-between align-items-center";
        banner.style.marginTop = "10px";

        // Left side
        const left = document.createElement("div");
        const editModeLabel = escapeMsiHtml_(
          msiPeopleT_("people.edit.mode", "EDIT MODE")
        );
        const ticketLabel = escapeMsiHtml_(
          msiPeopleT_("people.edit.ticket_label", "Ticket")
        );
        const editHelp = escapeMsiHtml_(
          msiPeopleT_(
            "people.edit.banner_help",
            "Save Draft stores changes. Publish Invitation makes them live for guests and enables RSVP."
          )
        );

        left.innerHTML = `
        <strong>${editModeLabel}</strong> — ${ticketLabel}:
        <span style="font-family: monospace;">${escapeMsiHtml_(tid)}</span>
        <div style="font-size: 0.9em; opacity: 0.9;">
          ${editHelp}
        </div>
      `;

        // Right side
        const right = document.createElement("div");
        right.className = "d-flex gap-2";

        // Back button
        const backBtn = document.createElement("button");
        backBtn.id = "msiEditBackBtn";
        backBtn.type = "button";
        backBtn.className = "btn btn-outline-secondary";
        backBtn.textContent = msiPeopleT_(
          "people.edit.back_to_invitation",
          "Back to invitation"
        );
        backBtn.dataset.viewerUrl = viewerUrl;

        // Delete button (EDIT MODE ONLY)
        const delBtn = document.createElement("button");
        delBtn.id = "msiEditDeleteBtn";
        delBtn.type = "button";
        delBtn.className = "btn btn-danger";
        delBtn.textContent = msiPeopleT_(
          "people.edit.delete_invitation",
          "Delete invitation"
        );
        delBtn.dataset.ticketId = tid;

        right.appendChild(backBtn);
        right.appendChild(delBtn);

        banner.appendChild(left);
        banner.appendChild(right);

        (document.querySelector(".container") || document.body).prepend(banner);

        // Disable nav guard best-effort (keep this)
        try { window.__navGuardDisable?.(); } catch { }

        // Bind Back (capture to beat blockers)
        backBtn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          try { window.__navGuardDisable?.(); } catch { }

          const target = backBtn.dataset.viewerUrl || "";
          console.log("[EDIT] back →", target);
          if (!target) return;

          try { window.location.assign(target); }
          catch (e) { try { (window.top || window).location.assign(target); } catch { } }
        }, true);

        // Bind Delete (owner-only enforced server-side)
        delBtn.addEventListener("click", async (ev) => {
          ev.preventDefault();
          ev.stopPropagation();

          const ticketIdToDelete = (delBtn.dataset.ticketId || "").trim();
          if (!ticketIdToDelete) {
            alert(
              msiPeopleT_(
                "people.edit.missing_ticket_delete",
                "Missing ticket id; cannot delete."
              )
            );
            return;
          }

          const ok1 = confirm(
            msiPeopleT_(
              "people.edit.delete_confirm",
              "Delete this invitation?\n\nThis will withdraw the invitation and disable RSVP for all guests."
            )
          );
          if (!ok1) return;

          const ok2 = confirm(
            msiPeopleT_(
              "people.edit.delete_final_confirm",
              "Final confirmation: this action cannot be undone. Continue?"
            )
          );
          if (!ok2) return;

          delBtn.disabled = true;
          const old = delBtn.textContent;
          delBtn.textContent = msiPeopleT_(
            "people.edit.deleting",
            "Deleting…"
          );

          try {
            await deleteTicketFromEditor(ticketIdToDelete);
            alert(
              msiPeopleT_(
                "people.edit.deleted",
                "Invitation deleted (withdrawn)."
              )
            );

            // Redirect to viewer so the host sees the withdrawn message
            window.location.assign(`${viewerBase}?ticket=${encodeURIComponent(ticketIdToDelete)}`);
          } catch (e) {
            console.error("[EDIT] delete failed:", e);
            alert(
              msiPeopleT_(
                "people.edit.delete_failed",
                "Delete failed:\n{{error}}",
                { error: e?.message || e }
              )
            );
            delBtn.disabled = false;
            delBtn.textContent = old;
          }
        }, true);
      }
    }
  } catch (e) {
    console.warn("[EDIT] applyEditModeUi failed:", e);
  }



  // Keep your current flow unchanged
  applyImageMode(currentImageMode());
  syncTemplateSelectionToField();

  // 4) Backstop (end-of-tick) to win any late Phase-1 flips
  setTimeout(() => {
    if (!(isReturningFromPicker() || (isEditMode && editTicketId))) return;
    if (typeof enforcePhase2 === "function") {
      enforcePhase2();
    } else if (typeof showAllFormElementsAfterPicker === "function") {
      (showAllFormElementsAfterPicker.length >= 2)
        ? showAllFormElementsAfterPicker("section2", "uploadBlock")
        : showAllFormElementsAfterPicker("section2");
    } else {
      phase2NowFallback();
    }

    // Ensure UI is in Phase-2 stage and only the selected type fields are visible
    try {
      const ctx2 = resolveSelectedContext();
      setStage("fillForm", ctx2.typeKey);
    } catch (e) {
      console.warn("[MSI] setStage(fillForm) failed:", e);
    }

    if (isEditMode && editTicketId) {
      try {
        if (typeof forceUsrUploadUiForEdit_ === "function") {
          forceUsrUploadUiForEdit_();
        }
        if (typeof scheduleUsrUploadUiRestoreForEdit_ === "function") {
          scheduleUsrUploadUiRestoreForEdit_();
        }
      } catch (e) {
        console.warn("[EDIT-UPLOAD] final post-phase2 restore failed:", e);
      }
    }

  }, 0);
});





// =================== END DOM #1 — TOP BOOTSTRAP ====================

// =================== END DOM #1 — TOP BOOTSTRAP ====================


//::::::::::::::::::::Reference Registration::::::::::::::::::::::::::
const formElements = {
  radioYes: document.getElementById("radioUseImageYes_wed"),
  radioNo: document.getElementById("radioUseImageNo_wed"),
  section2: document.getElementById("section2"),
  privateInvitations: document.getElementById("privateInvitations"),
  corporateInvitations: document.getElementById("corporateInvitations"),
  uploadBlock: document.getElementById("uploadBlock"),
  fileInput: document.getElementById("fileInput"),
  customerForm: document.getElementById("customerForm"),
  BrideNm: document.getElementById("BrideNm"),
  BridegrmNm: document.getElementById("BridegrmNm"),
  weddingStry: document.getElementById("weddingStry"),
  weddingselectedTemplateInput: document.getElementById(getActiveTemplateTargetFieldId()),
  wedprmocd: document.getElementById("wedprmocd"),
  listContainerWed: document.getElementById("listContainerWed"),
  numDropdownWed: document.getElementById("numDropdownWed"),
  confirmBtn: document.getElementById("confirmSubmitBtn"),
  cancelBtn: document.getElementById("cancelSummaryBtn"),
  summaryBody: document.getElementById("summaryModalBody"),
  modalEl: document.getElementById("submissionSummaryModal"),
  tncCheckbox: document.getElementById("tncCheckbox"),
  launchTemplateSelector: document.getElementById("launchTemplateSelector"),
  summaryBody: document.getElementById("summaryBody"),
  sections: {
    section2: document.getElementById("section2"),
    section3: document.getElementById("section3"),
    section4: document.getElementById("section4"),
    section5: document.getElementById("section5")
  },

};

//const submitBtn = document.getElementById("submitWed");
const spinner = document.getElementById("buttonSpinnerWed");
const btnText = document.getElementById("buttonTextWed");


// (optional) If the page loads with Wedding already selected, trigger once
(function bootstrapTypeOnce() {
  if (formElements.privateInvitations?.value === "Wedding") {
    const evt = new Event("change", { bubbles: true });
    formElements.privateInvitations.dispatchEvent(evt);
  }
})();

// Force Phase-2: show everything in section2, hide the upload radios block
// Enforce Phase-2 (idempotent) + auto-repair if something re-hides
// Strong Phase-2: show everything in Section 2, hide radios block, lock radios.

/**
 * What changed vs your version
 * Removed the lines that force-hide #uploadBlock.
 * Phase-2 shouldn’t decide that; applyImageMode() will:
 * show it in user mode (so the user can upload),
 * hide it in msi mode.
 * Calls syncTemplateSelectionToField() and then applyImageMode(currentImageMode()) 
 * at the very end so nothing later re-hides the upload area.
 * Keeps the radios disabled (so users don’t bounce back to the picker).
 * 
 * 
 */
function enforcePhase2() {
  const section2 = document.getElementById("section2");
  if (!section2) return;

  // Mark phase (diagnostics)
  try { sessionStorage.setItem("msi_phase", "phase2"); } catch { }

  // 1) Show Section 2 container
  section2.classList.remove("d-none");
  section2.style.removeProperty?.("display");
  section2.removeAttribute?.("hidden");
  section2.setAttribute?.("data-msi-phase", "2");

  // 2) Carefully unhide descendants, but DO NOT:
  //    - unhide the spinner (#buttonSpinnerWed)
  //    - touch the guest block (#guestFormBlockWed) or anything inside it
  const guestBlock = document.getElementById("guestFormBlockWed");
  section2.querySelectorAll("*").forEach(el => {
    if (el.id === "buttonSpinnerWed") return;                    // keep spinner hidden
    if (guestBlock && (el === guestBlock || guestBlock.contains(el))) return; // guest block handled later
    if (isInsideMsiRemovedOptionalEvent_(el)) return;             // keep removed Event 2 / Event 3 hidden

    el.classList?.remove("visually-hidden", "collapse", "collapsed");
    el.style?.removeProperty?.("display");
    el.removeAttribute?.("hidden");
  });

  forceKeepMsiRemovedOptionalEventsHidden_();

  // 3) Unlock entire form for Phase-2, except the image radios
  //    (this should enable *everything*, then re-disable the image YES/NO radios)
  if (typeof enableAllInSection2ExceptImageRadios === "function") {
    enableAllInSection2ExceptImageRadios();
  } else {
    // minimal fallback: enable all controls
    section2.querySelectorAll("input, select, textarea, button").forEach(el => el.disabled = false);
    // and explicitly lock the image mode radios
    document.getElementById("radioUseImageYes_wed")?.setAttribute("disabled", "true");
    document.getElementById("radioUseImageNo_wed")?.setAttribute("disabled", "true");
  }

  // --- enforcePhase2 tail (paste to REPLACE your current tail) ---
  // 4) Sync selected template into hidden field (so validation sees it)
  syncTemplateSelectionToField?.();

  // 5) Decide/upload UI via mode ('user' shows upload, 'msi' hides it)
  applyImageMode?.(currentImageMode?.());

  try {
    const mode = (typeof currentImageMode === "function") ? currentImageMode() : sessionStorage.getItem("msi_image_mode");
    if (mode === "user") {
      addUserImageUploadHandlers(window.formElements || {});
    }
  } catch { }

  // 6) Guest block: keep it in sync with current YES/NO
  //    - If you still need showGuestsStrong for initial hide, keep it first:
  showGuestsStrong?.(!!document.getElementById("radioYesInvtWed")?.checked);
  //    - Body-class enforcer (footer) re-applies and wins against late code:
  window.__msiGuestApply?.();


  // 7) upload (final pass)
  updateUploadUI_Simple?.();


  // 8) Keep submit UI idle after Phase-2 setup
  setSubmitBusy?.(false);
  forceKeepMsiRemovedOptionalEventsHidden_();


  console.log("[MSI] Phase-2 enforced (mode:", currentImageMode?.(), ").");
}
// --- end enforcePhase2 tail ---



// :::::::::::::::::Helper to prevent duplicate bindings::::::::
function wireOnce(el, event, handler, flag = 'wiredChange') {
  if (!el) return;
  const key = `data-${flag}`;
  if (el.getAttribute(key) === '1') return;      // already wired
  el.addEventListener(event, handler);
  el.setAttribute(key, '1');
}



/** Read the selected invitation type that you already store. */
function getInvitationType() {
  return (sessionStorage.getItem("selectedTypeKey") || sessionStorage.getItem("selectedInvitationType") || "wedding").toLowerCase();
}

/** Map a long type -> short folder prefix you use in Storage paths. */
const TYPE_PREFIX = {
  wedding: "wed",
  birthday: "bday",
  corporate: "corp",
  event: "evnt",
  // add more as you add folders
};

/** Construct the GCS folder for a given type + group (“mis”|“usr”). */
function buildSourcePath(typeKey, group, htmlFile) {
  const short = TYPE_PREFIX[typeKey] || typeKey.slice(0, 3); // safe fallback
  // public/htmltmplts/privateinvis/<short>tmplts/coretmplts/<group>/<file.html>
  return `public/htmltmplts/privateinvis/${short}tmplts/coretmplts/${group}/${htmlFile}`;
}



// 🔧 Explicit opt-in for the Auth Emulator (no automatic behavior):
// set this in DevTools console when you WANT to use the emulator:
//   localStorage.setItem('msi_use_auth_emulator','1')
const USE_AUTH_EMU = IS_LOCAL && localStorage.getItem("msi_use_auth_emulator") === "1";
if (USE_AUTH_EMU) {
  try {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    console.log("[auth] using emulator @ 127.0.0.1:9099");
  } catch (e) {
    console.warn("[auth] emulator connect failed:", e?.message || e);
  }
}

// Optional helpers you can call from console while testing:
//   await window.__msi_useEmu(1)   // start targeting emulator (refresh recommended)
//   await window.__msi_useEmu(0)   // stop targeting emulator
window.__msi_useEmu = async (on = 1) => {
  localStorage.setItem("msi_use_auth_emulator", on ? "1" : "0");
  console.log(`Auth emulator flag set to ${on ? "ON" : "OFF"} — reload the page.`);
};

// when building the payload:
//const uid = (window.msiUser?.uid) || (auth.currentUser?.uid) || (DEV ? "dev-local" : "anon");

// enable buttons in DEV even if not signed in
function setUiEnabled(enabled) {
  const ids = ["confirmSubmitBtn", "submitWed"];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = !enabled;
  });
}



// Single source of truth: no auto-login, no dev bypass
onAuthStateChanged(auth, async (user) => {
  window.msiUser = user || null;
  setUiEnabled(!!user);
  console.log("[auth] user:", user ? user.uid : "(none)");

  try {
    await hydratePortalLinksForCurrentUser();
  } catch (err) {
    console.error("[MSI] portal link hydration failed:", err);
  }
});



// Optional helpers you can call from console while testing:
//   await window.__msi_useEmu(1)   // start targeting emulator (refresh recommended)
//   await window.__msi_useEmu(0)   // stop targeting emulator
window.__msi_useEmu = async (on = 1) => {
  localStorage.setItem("msi_use_auth_emulator", on ? "1" : "0");
  console.log(`Auth emulator flag set to ${on ? "ON" : "OFF"} — reload the page.`);
};

function getOrCreateUploadProgressUI() {
  const host = document.getElementById("uploadBlock");
  if (!host) return null;

  let ui = host.querySelector(".msi-upload-progress");
  if (!ui) {
    ui = document.createElement("div");
    ui.className = "msi-upload-progress";
    ui.style.marginTop = "8px";
    ui.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;">
        <progress id="msiUploadProgress" max="100" value="0" style="width:220px;"></progress>
        <span id="msiUploadLabel" style="font:12px system-ui;">${escapeMsiHtml_(
      msiPeopleT_("people.upload.waiting_for_file", "Waiting for file…")
    )}</span>
      </div>
    `;
    // host.appendChild(ui);
  }
  return {
    root: ui,
    bar: ui.querySelector("#msiUploadProgress"),
    label: ui.querySelector("#msiUploadLabel"),
    show() { ui.style.display = "block"; },
    hide() { ui.style.display = "none"; },
    set(pct, text) {
      if (this.bar) this.bar.value = Math.max(0, Math.min(100, pct));
      if (this.label) this.label.textContent = text ?? `${pct}%`;
    }
  };
}


/** Loads and caches WeddingTemplateMap.json */
async function loadTemplateMap(categoryKey, typeKey, groupKey) {
  const cacheKey = `${categoryKey}:${typeKey}:${groupKey}`;
  if (__templateMaps.has(cacheKey)) return __templateMaps.get(cacheKey);

  const res = await fetch("/databases/TemplateMap-All.json", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(
      msiPeopleT_(
        "people.errors.template_map_load_failed",
        "Failed to load the template map."
      )
    );
  }

  const all = await res.json();
  const rows = all?.[categoryKey]?.[typeKey]?.[groupKey] || [];

  const byImage = new Map();
  const byHtml = new Map();
  const byId = new Map();

  rows.forEach((r) => {
    const img = String(r["Template-Image"] || "").trim();
    const html = String(r["Template-html"] || "").trim();
    const id = String(r["templateId"] || "").trim();

    if (img) byImage.set(img.toLowerCase(), r);
    if (html) byHtml.set(html.toLowerCase(), r);
    if (id) byId.set(id.toLowerCase(), r);
  });

  const map = { rows, byImage, byHtml, byId };
  __templateMaps.set(cacheKey, map);
  return map;
}


function showOnlyUploadRadios(sectionId = "section2") {
  const section = document.getElementById(sectionId);
  const upload = document.getElementById("uploadBlock");
  if (!section || !upload) return;

  // Hide all direct children of section except upload block
  section.querySelectorAll(":scope > *").forEach(el => {
    if (el === upload) unhide(el);
    else hide(el);
  });

  // If you have a radios-only wrapper inside upload, prefer that
  const radiosOnly = document.getElementById("uploadRadios") || upload;
  unhide(radiosOnly);

  // Hide any file inputs/extra controls during Phase 1
  upload.querySelectorAll('input[type="file"], .upload-file-row, .upload-controls').forEach(hide);

  // Ensure radios are enabled
  const yes = document.getElementById("radioUseImageYes_wed");
  const no = document.getElementById("radioUseImageNo_wed");
  if (yes) yes.disabled = false;
  if (no) no.disabled = false;
}


/** Get the currently selected template image or html “id” we stored from the gallery page. */
function getSelectedTemplateIdFromUI() {
  // Prefer a value written by the gallery page into sessionStorage
  // (Update your template picker to set this on click)
  const imgFromSession = sessionStorage.getItem("selectedTemplateImage"); // e.g. "wedtpltmsit1.png"
  const htmlFromSession = sessionStorage.getItem("selectedTemplateHtml");  // e.g. "wedtpltmsit1.html"

  // Or, if you pipe something into the hidden input, read it here:
  //  - If it looks like *.png, treat as image.
  //  - If it looks like *.html, treat as html.
  const rawFieldId = resolveTemplateTargetFieldIdSync();
  const raw = rawFieldId ? (document.getElementById(rawFieldId)?.value?.trim() || "") : "";

  return {
    img: (imgFromSession || (/\.(png|webp|jpg|jpeg)$/i.test(raw) ? raw : "")) || null,
    html: (htmlFromSession || (/\.html$/i.test(raw) ? raw : "")) || null,
  };
}

/**
 * Resolve the selected template for the current type and image-group.
 * @param {string} typeKey  e.g. "wedding", "birthday", ...
 * @param {"mis"|"usr"} group
 * @returns {Promise<{templateId:string, htmlFile:string, localPath:string, sourcePath:string}>}
 */
async function resolveTemplateForMerge(typeKey, group = "mis") {
  const ctx = resolveSelectedContext();
  const map = await loadTemplateMap(ctx.categoryKey, typeKey, group);

  // Read selection from session / hidden input
  const imgFromSession = sessionStorage.getItem("selectedTemplateImage");
  const htmlFromSession = sessionStorage.getItem("selectedTemplateHtml");
  const rawFieldId = resolveTemplateTargetFieldIdSync();
  const raw = rawFieldId ? (document.getElementById(rawFieldId)?.value?.trim() || "") : "";

  const sel = {
    img: (imgFromSession || (/\.(png|webp|jpg|jpeg)$/i.test(raw) ? raw : "")) || null,
    html: (htmlFromSession || (/\.html$/i.test(raw) ? raw : "")) || null,
  };

  let row, htmlFile;
  if (sel.img) {
    row = map.byImage.get(sel.img.toLowerCase());
    if (!row) {
      throw new Error(
        msiPeopleT_(
          "people.errors.template_image_not_found",
          "Template image was not found in the template map: {{image}}",
          { image: sel.img }
        )
      );
    }
    htmlFile = (row["Template-html"] || "").trim();
    if (!htmlFile) {
      throw new Error(
        msiPeopleT_(
          "people.errors.template_html_missing",
          "No template HTML was found for image: {{image}}",
          { image: sel.img }
        )
      );
    }
  } else if (sel.html) {
    row = map.byHtml.get(sel.html.toLowerCase());
    if (!row) {
      throw new Error(
        msiPeopleT_(
          "people.errors.template_html_not_found",
          "Template HTML was not found in the template map: {{html}}",
          { html: sel.html }
        )
      );
    }
    htmlFile = sel.html.trim();
  } else {
    throw new Error(
      msiPeopleT_(
        "people.errors.template_not_selected",
        "No template image or HTML is selected. Please choose a template."
      )
    );
  }

  const templateId = htmlFile.replace(/\.html$/i, "");
  const localPath = (row && row["html-Local-Path"] ? String(row["html-Local-Path"]).trim() : "");

  // Prefer precise localPath if provided in the map, otherwise synthesize the standard path
  const sourcePath = localPath || buildSourcePath(typeKey, group, htmlFile);

  return { templateId, htmlFile, localPath, sourcePath };
}

// ✅ Fully unlock Section 2 after a template has been chosen
function unlockSection2All() {
  const sec = document.getElementById("section2");
  if (!sec) return;
  sec.querySelectorAll("input, select, textarea, button").forEach((el) => {
    el.disabled = false;
  });
}



async function isAuthEmulatorUp() {
  try {
    // a cheap probe; any response means the port is listening
    await fetch("http://127.0.0.1:9099/", { mode: "no-cors" });
    return true;
  } catch {
    return false;
  }
}

(async () => {
  try {
    await setPersistence(auth, browserLocalPersistence);
    try { await getRedirectResult(auth); } catch { }
  } catch { }

  if (DEV) {
    // Local dev: don't block UI if no user; use a stub uid
    window.msiUser = { uid: "dev-local" };
    setUiEnabled(true);
  } else {
    // Prod: enable only when a real user is present
    setUiEnabled(false);
    onAuthStateChanged(auth, (user) => {
      window.msiUser = user || null;
      setUiEnabled(!!window.msiUser);
    });
  }
})();




// This was esterblished to solve iOS invitation page creation issue
// Pop-up timing: iOS only allows a new window/tab 
// if it’s opened synchronously from the user click. 
// If you window.open() later (after async awaits), it gets blocked or stays blank.

// --- iOS/desktop safe navigation via postMessage ---
// --- iOS/desktop safe navigation via postMessage ---
// ---------- Robust child window open + navigate (desktop & iOS) ----------
// ---------- Robust child window open + navigate (desktop & iOS) ----------
function isIOS() {
  return /iP(ad|hone|od)/i.test(navigator.userAgent);
}

//This keeps backward compatibility with the existing HTML onclick="hideEventBlock(...)", 
// but makes the button use your stable remover.
window.hideEventBlock = function (...args) {
  if (typeof window.msiHideEventBlockStable === "function") {
    return window.msiHideEventBlockStable(...args);
  }

  return hideEventBlock?.(...args);
};
//::::::::::::::::::::::::::::::::::::::::::::::::

window.addNextEventRow = addNextEventRow;
window.removeEventRow = removeEventRow;
window.msiUser = auth.currentUser || null;
window.appCheck = window.appCheck || appCheck;

function clearMsiEventBlockValues_(block) {
  if (!block) return;

  block.querySelectorAll("input, select, textarea").forEach((el) => {
    if (!el) return;

    const tag = String(el.tagName || "").toLowerCase();
    const type = String(el.type || "").toLowerCase();

    if (type === "checkbox" || type === "radio") {
      el.checked = false;
    } else if (tag === "select") {
      el.selectedIndex = 0;
    } else {
      el.value = "";
    }

    el.classList.remove("is-invalid");
  });
}

window.msiHideEventBlockStable = function (eventNumber, suffix = "Wed") {
  const n = String(eventNumber || "").trim();
  const s = String(suffix || "Wed").trim();

  const block = document.getElementById(`event${n}Block${s}`);

  if (!block) {
    console.warn("[MSI] Event block not found for remove:", { eventNumber: n, suffix: s });
    return false;
  }

  clearMsiEventBlockValues_(block);

  // Mark this optional event as deliberately removed.
  // This must survive submit-time synchronization.
  block.style.display = "none";
  block.classList.add("msi-event-manually-hidden");
  block.dataset.msiHiddenEvent = "1";
  block.setAttribute("aria-hidden", "true");
  setMsiEventBlockControlsDisabled_(block, true);

  // Re-enable Add Event button after removing Event 2 or Event 3.
  const addBtn = document.getElementById("addEventBtn");
  if (addBtn) {
    addBtn.disabled = false;
    addBtn.removeAttribute("disabled");
    addBtn.textContent = msiPeopleT_(
      "people.actions.add_event",
      "➕ Add Another Event"
    );
    addBtn.style.pointerEvents = "auto";
    addBtn.style.opacity = "1";
  }

  return false;
};

// --- image upload wiring (only when input exists & only once)
function wireImageUploadIfReady(els = formElements) {
  if (!els.fileInput) els.fileInput = document.getElementById("fileInput");
  if (!els.fileInput) return;
  bindFileUploadOnce();
}


/**
window.closeTemplatePanel = function () {
  const panel = document.getElementById("templatePanelContainer");
  if (panel) panel.style.display = "none";
};
 */


document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("customerForm");
  if (form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
});




// put this near your other helpers (above DOMContentLoaded)

//Update bindUploadIfNeeded to use uploadStorage
//but swap storage → uploadStorage:
function bindUploadIfNeeded() {
  return bindFileUploadOnce();
}




// --- TEMP NAV GUARD: block unexpected navigation while confirming ---
(function () {
  const guard = { active: false };

  window.__navGuardEnable = (reason = "") => {
    if (guard.active) return;
    guard.active = true;
    // Trap clicks on anchors & submit buttons
    document.addEventListener("click", guard.onClick = (e) => {

      // Allow Edit Mode banner back button no matter what
      if (e.target.closest("#msiEditBackBtn")) return; // <-- ADD THIS LINE FIRST

      const a = e.target.closest("a[href]");
      const submit = e.target.closest("button[type='submit'],input[type='submit']");

      if (a || submit) {
        console.warn("[NAV-GUARD] blocked click nav", { href: a?.href || null, reason });
        e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
      }
    }, true);

    // Freeze history back/forward
    guard._push = history.pushState;
    guard._replace = history.replaceState;
    history.pushState = function () { console.warn("[NAV-GUARD] pushState blocked"); };
    history.replaceState = function () { console.warn("[NAV-GUARD] replaceState blocked"); };

    window.addEventListener("popstate", guard.onPop = (ev) => {
      console.warn("[NAV-GUARD] blocked popstate");
      try { history.pushState(history.state, "", location.href); } catch { }
    }, true);
  };

  window.__navGuardDisable = () => {
    if (!guard.active) return;
    guard.active = false;
    document.removeEventListener("click", guard.onClick, true);
    window.removeEventListener("popstate", guard.onPop, true);
    if (guard._push) history.pushState = guard._push;
    if (guard._replace) history.replaceState = guard._replace;
  };
})();

function enableActionButtons(enabled) {
  const confirmBtn = document.getElementById("confirmSubmitBtn");
  const sendBtn = document.getElementById("submitWed");
  [confirmBtn, sendBtn].forEach(b => b && (b.disabled = !enabled));
}

// Enable/disable your key buttons
function setEnabled(enabled) {
  ["confirmSubmitBtn", "submitWed"].forEach(id => {
    const b = document.getElementById(id);
    if (b) b.disabled = !enabled;
  });
}


/*
 * Try to use the Auth Emulator locally.
 * If it fails (emulator not started), fall back to a stub user so the UI remains usable.

// Minimal, quiet, and robust
(async function bootstrapAuth() {
  await setPersistence(auth, browserLocalPersistence).catch(() => { });
  let usingEmu = false;

  if (DEV) {
    // Try to *attach* to the emulator; if it isn't running, this still succeeds,
    // but signInAnonymously will fail with network error — we’ll catch & ignore.
    try {
      connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
      usingEmu = true;
      console.log("[auth] emulator wiring attempted");
    } catch (_) 
  }
  onAuthStateChanged(auth, async (user) => {
    // DEV: keep UI usable even with no user or offline emulator
    if (!user && usingEmu) {
      try {
        await signInAnonymously(auth); // works only if emulator is actually running
        return;                        // will re-fire with a user
      } catch {
        // Emulator not running -> don’t retry, just proceed in DEV
        usingEmu = false;
      }
    }

    // Single source of truth
    window.msiUser = auth.currentUser || null;

  });
})();

 */

// Boot auth, wait until ready, THEN enable UI & attach listeners
/*
(async () => {
  try {
    await setPersistence(auth, browserLocalPersistence);
    // if you used signInWithRedirect anywhere, this prevents transient “no user” states from bouncing you
    try { await getRedirectResult(auth); } catch { }
  } catch { }

  setUiEnabled(false);

  onAuthStateChanged(auth, (user) => {
    //    AUTH_READY = true;
    if (!user) {
      // If user is truly not logged in, send to login (your choice)
      // location.href = "/login.html";
      return;
    }
    // Now safe: enable UI
    setUiEnabled(true);
    // If your code attaches listeners inside DOMContentLoaded, it’s fine.
    // Just make sure any code that reads auth.currentUser happens after AUTH_READY === true.
  });
})();
*/

function _dbgDumpLocks() {
  const ids = ["launchTemplateSelector", "radioUseImageYes_wed", "radioUseImageNo_wed", "radioYesInvtWed", "radioNoInvtWed", "numDropdownWed", "submitWed", "confirmSubmitBtn"];
  console.log("[LOCK-DUMP]",
    Object.fromEntries(ids.map(id => [id, !!document.getElementById(id)?.disabled])));
}



// ✅ Lock most of Section 2, but KEEP template/guest controls usable
//everything is disabled except the two image radio buttons and anything inside #uploadBlock:
function lockFormExceptUpload(sectionId) {
  const section = document.getElementById(sectionId);
  const upload = document.getElementById("uploadBlock");
  if (!section) return;

  const all = section.querySelectorAll("input, select, textarea, button");
  all.forEach((el) => {
    const isImageRadio = el.id === "radioUseImageYes_wed" || el.id === "radioUseImageNo_wed";
    const isInUpload = upload ? upload.contains(el) : false;

    // keep radios + everything inside the upload block enabled
    el.disabled = !(isImageRadio || isInUpload);
  });
}


/* =============================================================================
   ID: [SUBMIT_SINGLETON_v1] — one submit per click-burst + idempotency + auth

   Key points:

- We keep your session-based idempotency behaviour, but add a safety check: 
if the stored key is missing or shorter than 20 characters, 
we rebuild it with buildIdempotencyKey().
- The request body now always has the correct shape:
   ============================================================================= */
async function submitTicketOnce(payload) {
  // Consent is checked in the caller — this function just performs the submit
  if (!payload || !payload.templateId) {
    throw new Error(
      msiPeopleT_(
        "people.errors.template_id_missing",
        "The selected template ID is missing."
      )
    );
  }

  // Stable idempotency key per session, but ensure it is long enough
  let idempKey = sessionStorage.getItem("idempKey");

  // (Re)generate if missing or too short for the backend rule (>= 20 chars)
  if (!idempKey || idempKey.length < 20) {
    idempKey = buildIdempotencyKey();
    sessionStorage.setItem("idempKey", idempKey);
  }

  const user = auth.currentUser;
  if (!user?.uid || user.uid !== payload.uid) {
    throw new Error(msiPeopleT_("people.errors.not_signed_in", "Not signed in."));
  }
  const idToken = await user.getIdToken();

  const base = getFnBase();

  // Wrap your form payload into the expected envelope
  const body = {
    idempotencyKey: idempKey,
    payload, // your existing form data object
  };

  const appCheckToken = await getAppCheckTokenSafe_();

  if (!appCheckToken) {
    throw new Error("Secure validation is not ready. Please refresh and try again.");
  }

  const headers = {
    ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    "X-Firebase-AppCheck": appCheckToken,
  };

  const data = await postJsonVerbose(
    `${base}/submitTicketIdempotentV2`,
    body,
    headers
  );

  if (!data || (!data.ticketId && !data.duplicateOf)) {
    throw new Error(
      msiPeopleT_(
        "people.errors.server_ticket_id_missing",
        "The server did not return a ticket ID."
      )
    );
  }

  return data; // { created: boolean, ticketId?:..., duplicateOf?:... }
}


/* ======================================================
   ID: [MODAL:HELPERS_v2] — safe modal show/hide helpers
   ====================================================== */
function getSummaryModalEls() {
  const modalEl = (window.formElements?.modalEl) || document.getElementById("summaryModal");
  const bodyEl = (window.formElements?.summaryBody) || (modalEl ? modalEl.querySelector(".modal-body") : null);
  const confirm = (window.formElements?.confirmBtn) || document.getElementById("confirmSubmitBtn");
  return { modalEl, bodyEl, confirm };
}

function safeShowSummaryModal(summaryHTML) {
  const { modalEl, bodyEl } = getSummaryModalEls();
  if (!modalEl || !bodyEl) {
    console.error("❌ summary modal elements missing");
    return false;
  }
  bodyEl.innerHTML = summaryHTML;

  const publishBtn = document.getElementById("publishInvitationBtn");
  if (publishBtn && !window.__msiSubmitFinalized) {
    const publishLabel = msiPeopleT_(
      "people.actions.publish_invitation",
      "Publish Invitation"
    );
    publishBtn.dataset.originalLabel = publishLabel;
    publishBtn.textContent = publishLabel;
  }

  const ModalCtor = window.bootstrap?.Modal;
  if (!ModalCtor) {
    console.error("❌ bootstrap.Modal not available");
    return false;
  }
  ModalCtor.getOrCreateInstance(modalEl, { backdrop: true, keyboard: true })?.show();
  return true;
}

function safeHideSummaryModal() {
  const { modalEl } = getSummaryModalEls();
  if (!modalEl) return;
  try { window.bootstrap?.Modal?.getOrCreateInstance(modalEl)?.hide(); } catch { }
}



function resetAndPrepareForm(sections, uploadBlock, privateInvitations, corporateInvitations) {
  Object.values(sections).forEach(sec => { if (sec) sec.style.display = "none"; });
  if (privateInvitations) privateInvitations.disabled = false;
  if (corporateInvitations) corporateInvitations.disabled = false;
  if (uploadBlock) uploadBlock.style.display = "none";
}



function ensureUploadVisibility() {
  const imgMode = sessionStorage.getItem("msi_image_mode"); // "user" | "msi" | null
  const upload = document.getElementById("uploadBlock");    // <-- verify this id exists

  if (imgMode === "user") {
    if (formElements.uploadBlock) {
      formElements.uploadBlock.style.display = "block";
      bindFileUploadOnce();      // ← add this line
    }
  } else {
    if (formElements.uploadBlock) formElements.uploadBlock.style.display = "none";
    sessionStorage.removeItem("uploadedImageUrl");
  }
}

// --- User image upload wiring (uses Firebase Storage) ---
// This helper will be called only when mode is "user" and only once.
function addUserImageUploadHandlers() {
  return bindFileUploadOnce();
}


function getQueryParam(name) {
  const m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
  return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
}

function getPrivatePickerContext() {
  // Back-compat wrapper used by older code paths
  const ctx = resolveSelectedContext();
  return { type: ctx.typeKey, section: ctx.section, target: ctx.targetFieldId, category: ctx.categoryKey };
}




/* =====================  E) onPick HANDLER (define once; don’t bind here)  ===================== */
function onPick(ev) {
  const yes = formElements.radioYes;
  const el = ev?.currentTarget;
  if (!el || el.disabled) return;

  const mode = (el === yes) ? "user" : "msi";
  const group = mode === "user" ? "usr" : "mis";

  const ctx = resolveSelectedContext();
  setSessionTypeContext(ctx);

  sessionStorage.setItem("msi_image_mode", mode);
  sessionStorage.setItem("selectedTemplateGroup", group);

  // Reset selection for this new picker run
  sessionStorage.removeItem("selectedTemplateId");
  sessionStorage.removeItem("selectedTemplateHtml");
  sessionStorage.removeItem("selectedTemplateImage");
  sessionStorage.setItem("templateSelected", "false");

  // Tell picker which hidden field to write
  sessionStorage.setItem("templateTargetFieldId", ctx.targetFieldId);

  try { typeof applyImageMode === "function" && applyImageMode(mode); } catch { }

  if (typeof showOnlyUploadRadiosNested === "function") {
    showOnlyUploadRadiosNested("section2", "uploadBlock");
  } else if (typeof showOnlyUploadRadios === "function") {
    showOnlyUploadRadios("section2");
  }
  if (typeof lockFormExceptUpload === "function") lockFormExceptUpload("section2");

  const url = new URL("/templates/template-picker.html", location.origin);
  url.searchParams.set("category", ctx.categoryKey);
  url.searchParams.set("type", ctx.typeKey);
  url.searchParams.set("group", group);
  url.searchParams.set("mode", mode);
  url.searchParams.set("section", ctx.section);
  url.searchParams.set("target", ctx.targetFieldId);

  window.location.assign(url.toString());
}

// ✅ Always wire the picker radios (works even if DOM is moved/rehydrated)
function wirePickerRadios() {
  const upload = document.getElementById("uploadBlock");
  if (!upload) return;

  if (upload.dataset.pickerWired === "1") return; // prevent duplicate bindings
  upload.dataset.pickerWired = "1";

  upload.addEventListener("change", (e) => {
    const t = e.target;
    if (!t || t.disabled) return;
    if (t.id === "radioUseImageYes_wed" || t.id === "radioUseImageNo_wed") {
      onPick({ currentTarget: t });
    }
  });

  upload.addEventListener("click", (e) => {
    const t = e.target?.closest?.('input[type="radio"]');
    if (!t || t.disabled) return;
    if (t.id === "radioUseImageYes_wed" || t.id === "radioUseImageNo_wed") {
      onPick({ currentTarget: t });
    }
  });

  // ✅ Direct fallback binding (works even if event delegation misses)
  ["radioUseImageYes_wed", "radioUseImageNo_wed"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("change", () => onPick({ currentTarget: el }));
    el.addEventListener("click", () => onPick({ currentTarget: el }));
  });


}

function forceEnableButton(btn) {
  if (!btn) return;
  btn.disabled = false;
  btn.removeAttribute("disabled");
  btn.removeAttribute("aria-disabled");
  btn.classList.remove("disabled");
  btn.style.pointerEvents = "auto";
  btn.style.cursor = "pointer";
}

function getSubmitButton() {
  return (
    formElements?.confirmSubmitBtn ||
    formElements?.submitWedBtn ||
    document.getElementById("confirmSubmitBtn") ||
    document.getElementById("submitWedBtn") ||
    document.getElementById("submitWed")
  );
}

// Bind once directly + add delegation fallback
function wireSubmitButtonOnce() {
  const btn = getSubmitButton();
  if (btn && btn.dataset.submitWired === "1") return;

  if (btn) {
    btn.dataset.submitWired = "1";
    forceEnableButton(btn);

    // direct bind
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      // call your existing submit logic entry point:
      // If you already have a function, call it. Otherwise, we trigger the same handler by dispatching.
      handleSubmitClick(e);
    });
  }

  // delegation fallback (covers cases where the DOM is replaced or another id is used)
  if (document.body.dataset.submitDelegationWired === "1") return;
  document.body.dataset.submitDelegationWired = "1";

  document.addEventListener(
    "click",
    (e) => {
      const t = e.target?.closest?.("#submitWed,#submitWedBtn,#confirmSubmitBtn");
      if (!t) return;
      forceEnableButton(t);
      e.preventDefault();
      e.stopPropagation();
      handleSubmitClick(e);
    },
    true // capture: beats other handlers that might stop propagation
  );
}


/* =====================  G) YOUR EXISTING LOGIC  ===================== */
/* Keep your working code unchanged; just ensure it lives after the blocks above. */

// 1) Validation helpers (validateEventType1Fields, validateImageUpload, etc.)

// 2) Submit handler (your current working submit & summary code)
/* =====================  G) YOUR EXISTING LOGIC  ===================== */
/* Keep your working code unchanged; just ensure it lives after the blocks above. */


// 2) Submit handler (single, safe binding)
// ===================== SUBMIT + SUMMARY (single, correct block) =====================

// Keep this variable for compatibility (some code elsewhere may reference it)
const submitBtn =
  formElements?.confirmSubmitBtn ||
  formElements?.submitWedBtn ||
  document.getElementById("confirmSubmitBtn") ||
  document.getElementById("submitWedBtn") ||
  document.getElementById("submitWed");

// Strict guest list validation (global, module-safe)
window.validateGuestList = window.validateGuestList || function validateGuestList() {
  const yes = document.getElementById("radioYesInvtWed")?.checked;
  if (!yes) return true;

  const sel = document.getElementById("numDropdownWed");
  const list = document.getElementById("listContainerWed");

  const count = Number((sel?.value || "").trim());
  if (!Number.isFinite(count) || count <= 0) {
    alert(
      msiPeopleT_(
        "people.validation.select_guest_count",
        "Please select the number of guests."
      )
    );
    sel?.focus?.();
    return false;
  }

  // Accept both .listItem and generic input fields
  const inputs = Array.from(
    list?.querySelectorAll(".listItem, input, textarea") || []
  ).filter(el => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA"));

  if (inputs.length !== count) {
    alert(
      msiPeopleT_(
        "people.validation.generate_guest_fields",
        "Please generate exactly {{count}} guest fields.",
        { count }
      )
    );
    return false;
  }

  for (let i = 0; i < count; i++) {
    const v = (inputs[i]?.value || "").trim();
    if (!v) {
      alert(
        msiPeopleT_(
          "people.validation.guest_name_required",
          "Guest {{number}} name is required.",
          { number: i + 1 }
        )
      );
      inputs[i]?.focus?.();
      return false;
    }
  }

  return true;
};

function getMsiFirstExistingElement_(ids = []) {
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) return el;
  }
  return null;
}

function getMsiActiveInvitationValidationKey_() {
  const ctx = resolveSelectedContext?.() || {};

  const categoryKey = String(ctx.categoryKey || "").toLowerCase().trim();
  const typeKey = String(ctx.typeKey || "").toLowerCase().trim();
  const section = String(ctx.section || "").toLowerCase().trim();

  // Prefer section because it distinguishes private anniversary from corporate anniversary.
  if (section) return section;

  if (typeKey === "anniversary") {
    return categoryKey === "corporate" ? "corporateanniversary" : "privateanniversary";
  }

  return typeKey;
}

function validateMsiInvitationMainFields_() {
  const key = getMsiActiveInvitationValidationKey_();

  const required = (ids, fieldKey, fieldFallback) => ({
    ids,
    label: msiPeopleRequired_(fieldKey, fieldFallback)
  });

  const requiredByType = {
    wedding: [
      required(["BrideNm"], "people.private.wedding.bride_placeholder", "Bride Name"),
      required(["BridegrmNm"], "people.private.wedding.groom_placeholder", "Bridegroom Name"),
      required(["weddingStry"], "people.validation.invitation_statement", "Invitation statement")
    ],

    birthday: [
      required(["BdayNm"], "people.private.birthday.name_placeholder", "Celebrant Name"),
      required(["bdaycmnt"], "people.summary.message", "Message")
    ],

    privateparty: [
      required(["PrivatePartyNm"], "people.private.private_party.name_placeholder", "Private Party Name"),
      required(["privatepartycmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    clubparty: [
      required(["ClubPartyNm"], "people.private.club_party.name_placeholder", "Club Party Name"),
      required(["clubpartycmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    privateanniversary: [
      required(["PrivateAnniversaryNm"], "people.private.anniversary.name_placeholder", "Anniversary Name"),
      required(["privateanniversarycmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    christian: [
      required(["ChristianNm"], "people.private.christian.name_placeholder", "Christian Invitation Name"),
      required(["christiancmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    muslim: [
      required(["MuslimNm"], "people.private.muslim.name_placeholder", "Muslim Invitation Name"),
      required(["muslimcmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    jewish: [
      required(["JewishNm"], "people.private.jewish.name_placeholder", "Jewish Invitation Name"),
      required(["jewishcmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    buddhist: [
      required(["BuddhistNm"], "people.private.buddhist.name_placeholder", "Buddhist Invitation Name"),
      required(["buddhistcmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    graduation: [
      required(["GraduationNm"], "people.private.graduation.name_placeholder", "Graduation Name"),
      required(["graduationcmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    funeral: [
      required(["FuneralNm"], "people.private.funeral.name_placeholder", "Funeral-Memorial Name"),
      required(["funeralcmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    others: [
      required(
        ["otherInvitationLabel"],
        "people.validation.other_invitation_title",
        "Other invitation type / title"
      )
      // otherInvitationDescription stays optional.
    ],

    event: [
      required(["EvntNm"], "people.corporate.event.name_placeholder", "Event Name"),
      required(["evntcmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    convention: [
      required(["ConventionNm"], "people.corporate.convention.name_placeholder", "Convention Name"),
      required(["conventioncmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    inauguration: [
      required(["InaugurationNm"], "people.corporate.inauguration.name_placeholder", "Inauguration Name"),
      required(["inaugurationcmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    corporateanniversary: [
      required(["CorporateAnniversaryNm"], "people.corporate.anniversary.name_placeholder", "Anniversary Name"),
      required(["corporateanniversarycmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    yearendparty: [
      required(["YearEndPartyNm"], "people.corporate.year_end_party.name_placeholder", "Year End Party Name"),
      required(["yearendpartycmnt"], "people.validation.invitation_note", "Invitation note")
    ],

    seminar: [
      required(["SeminarNm"], "people.corporate.seminar.name_placeholder", "Seminar Name"),
      required(["seminarcmnt"], "people.validation.invitation_note", "Invitation note")
    ]
  };

  const rules = requiredByType[key] || [];
  const missing = [];
  let firstMissingEl = null;

  for (const rule of rules) {
    const el = getMsiFirstExistingElement_(rule.ids);
    const value = String(el?.value || "").trim();

    if (!value) {
      if (el?.id) highlightField?.(el.id);
      if (!firstMissingEl) firstMissingEl = el || null;
      missing.push(rule.label);
    }
  }

  if (firstMissingEl) {
    firstMissingEl.focus?.();
  }

  return missing;
}

// Send button handler — build summary + open modal ONLY
const sendBtn =
  formElements?.submitWedBtn ||
  document.getElementById("submitWed") ||
  document.getElementById("submitWedBtn");

sendBtn?.addEventListener("click", async (e) => {
  e.preventDefault();
  e.stopPropagation();

  if (!await requireInvitationUser()) return;

  syncMsiOptionalEventBlocksBeforeRead_();

  if (!validateMsiEventDateLimits_()) {
    return;
  }

  // If the button sits inside a <form>, block native submit/navigation.
  try {
    sendBtn.closest("form")?.addEventListener(
      "submit",
      (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      },
      { capture: true, once: true }
    );
  } catch { }

  setSubmitBusy(true);
  const done = () => setSubmitBusy(false);

  try {
    const missing = [];

    const ctx = resolveSelectedContext();
    const ctxType = String(ctx?.typeKey || "").toLowerCase().trim();

    const hasLivestream = ["event", "convention", "inauguration"].includes(ctxType)
      ? (document.getElementById(`hasLivestreamYes_${ctxType}`)?.checked === true)
      : false;

    // Type-specific required checks are handled by the single global validator.
    // This covers wedding, birthday, private types, corporate types, and others.
    const mainFieldMissing = validateMsiInvitationMainFields_();

    for (const msg of mainFieldMissing) {
      if (!missing.includes(msg)) {
        missing.push(msg);
      }
    }

    const inviteYes = document.getElementById("radioYesInvtWed")?.checked;
    const guestCount = (formElements.numDropdownWed?.value || "").trim();

    if (inviteYes && (!guestCount || guestCount === "0")) {
      missing.push(
        msiPeopleT_(
          "people.validation.select_guest_count",
          "Please select the number of guests."
        )
      );
    }

    const templateFieldId =
      getActiveTemplateTargetFieldId?.() ||
      resolveTemplateTargetFieldIdSync?.();

    const templateVal = templateFieldId
      ? (document.getElementById(templateFieldId)?.value || "").trim()
      : "";

    if (!templateVal) {
      if (templateFieldId) highlightField?.(templateFieldId);
      missing.push(
        msiPeopleRequired_(
          "people.summary.selected_template",
          "Selected Template"
        )
      );
    }

    if (!formElements.tncCheckbox?.checked) {
      highlightField?.("tncCheckbox");
      missing.push(
        msiPeopleT_(
          "people.terms.required",
          "You must agree before submitting."
        )
      );
    }

    const eventMissing = validateMsiOpenEventFields_();
    if (eventMissing.length) {
      missing.push(...eventMissing);
    }

    // Strict guest enforcement.
    // This is now safely inside the click handler, so return is legal.
    if (!window.validateGuestList()) {
      done();
      return;
    }

    const fileInputEl = document.getElementById("fileInput");
    const editTicket = window.__msiEditCtx?.raw || null;

    const isEditMode =
      (new URLSearchParams(location.search).get("mode") || "").toLowerCase() === "edit";

    const isUsrEdit =
      isEditMode &&
      editTicket &&
      (
        typeof isUserImageTicket_ === "function"
          ? isUserImageTicket_(editTicket)
          : false
      );

    const existingUsrImageUrl =
      isUsrEdit && typeof getExistingUserImageUrlFromTicket_ === "function"
        ? getExistingUserImageUrlFromTicket_(editTicket)
        : "";

    const fileUploadVisible =
      fileInputEl &&
      fileInputEl.disabled !== true &&
      fileInputEl.offsetParent !== null;

    const hasNewUpload = !!fileInputEl?.files?.length;

    const wantsUpload =
      (
        formElements.radioYes?.checked === true ||
        isUsrEdit
      ) &&
      fileUploadVisible;

    if (isUsrEdit && !existingUsrImageUrl && !hasNewUpload) {
      missing.push(
        msiPeopleT_(
          "people.validation.user_image_required",
          "User image upload is required for this user-image invitation."
        )
      );
    } else {
      validateImageUpload?.(fileInputEl, wantsUpload && !existingUsrImageUrl, missing);
    }

    const uniqueMissing = [
      ...new Set(
        missing
          .map((msg) => String(msg || "").trim())
          .filter(Boolean)
      )
    ];

    if (uniqueMissing.length) {
      alert(
        msiPeopleT_(
          "people.validation.complete_before_submit",
          "⚠️ Please complete the following before submitting:\n\n{{items}}",
          { items: uniqueMissing.join("\n") }
        )
      );
      done();
      return;
    }

    if (!validatePdfQrPackage_()) {
      done();
      return;
    }

    const submissionType = (
      sessionStorage.getItem("selectedTypeKey") ||
      sessionStorage.getItem("selectedInvitationType") ||
      "unknown"
    ).toLowerCase();

    const technicalTypeFallback =
      submissionType.charAt(0).toUpperCase() + submissionType.slice(1);

    const readableType = getSelectedInvitationTypeLabel_(technicalTypeFallback);

    const imgMode = currentImageMode?.();

    const pdfQrQuantity = getSelectedPdfQrQuantity_();
    const guestCountForPricing = getCurrentGuestCountForPricing_();

    const uploadedName =
      (imgMode === "user" && formElements.fileInput?.files?.[0]?.name)
        ? formElements.fileInput.files[0].name
        : null;

    const noneText = msiPeopleT_("people.summary.none", "(none)");
    const notSelectedText = msiPeopleT_("people.summary.not_selected", "(not selected)");
    const yesText = msiPeopleT_("people.common.yes", "Yes");
    const noText = msiPeopleT_("people.common.no", "No");
    const digitalOnlyText = msiPeopleT_("people.summary.digital_only", "No — digital only");

    const label = (key, fallback) => escapeMsiHtml_(msiPeopleT_(key, fallback));
    const value = (raw, fallback = noneText) => escapeMsiHtml_(String(raw || "").trim() || fallback);

    const birthdayBlock = (ctxType === "birthday") ? `
      <li><strong>${label("people.private.birthday.name_placeholder", "Celebrant Name")}:</strong> ${value(document.getElementById("BdayNm")?.value)}</li>
      <li><strong>${label("people.summary.message", "Message")}:</strong> ${value(document.getElementById("bdaycmnt")?.value)}</li>
    ` : "";

    const eventBlock = (ctxType === "event") ? `
      <li><strong>${label("people.corporate.event.name_placeholder", "Event Name")}:</strong> ${value(document.getElementById("EvntNm")?.value)}</li>
      <li><strong>${label("people.summary.event_comment", "Event Comment")}:</strong> ${value(document.getElementById("evntcmnt")?.value)}</li>
      <li><strong>${label("people.livestream.label", "With livestream")}:</strong> ${escapeMsiHtml_(hasLivestream ? yesText : noText)}</li>
    ` : "";

    const conventionBlock = (ctxType === "convention") ? `
      <li><strong>${label("people.corporate.convention.name_placeholder", "Convention Name")}:</strong> ${value(document.getElementById("ConventionNm")?.value)}</li>
      <li><strong>${label("people.summary.convention_note", "Convention Note")}:</strong> ${value(document.getElementById("conventioncmnt")?.value)}</li>
      <li><strong>${label("people.livestream.label", "Livestream")}:</strong> ${escapeMsiHtml_(hasLivestream ? yesText : noText)}</li>
    ` : "";

    const inaugurationBlock = (ctxType === "inauguration") ? `
      <li><strong>${label("people.corporate.inauguration.name_placeholder", "Inauguration Name")}:</strong> ${value(document.getElementById("InaugurationNm")?.value)}</li>
      <li><strong>${label("people.summary.inauguration_note", "Inauguration Note")}:</strong> ${value(document.getElementById("inaugurationcmnt")?.value)}</li>
      <li><strong>${label("people.livestream.label", "Livestream")}:</strong> ${escapeMsiHtml_(hasLivestream ? yesText : noText)}</li>
    ` : "";

    const weddingBlock = (ctxType === "wedding") ? `
      <li><strong>${label("people.private.wedding.bride_placeholder", "Bride Name")}:</strong> ${value(formElements.BrideNm?.value)}</li>
      <li><strong>${label("people.private.wedding.groom_placeholder", "Bridegroom Name")}:</strong> ${value(formElements.BridegrmNm?.value)}</li>
      <li><strong>${label("people.summary.story", "Story")}:</strong> ${value(formElements.weddingStry?.value)}</li>
    ` : "";

    const summaryHTML = `
      <ul>
        <li><strong>${label("people.summary.invitation_type", "Invitation Type")}:</strong> ${value(readableType, notSelectedText)}</li>
        ${weddingBlock}
        ${birthdayBlock}
        ${eventBlock}
        ${conventionBlock}
        ${inaugurationBlock}
        <li><strong>${label("people.summary.selected_template", "Selected Template")}:</strong> ${value(templateVal)}</li>
        <li><strong>${label("people.summary.promo_code", "Promo Code")}:</strong> ${value(formElements.wedprmocd?.value)}</li>
        <li><strong>${label("people.summary.guest_names_entered", "Guest names entered")}:</strong> ${guestCountForPricing}</li>
        <li><strong>${label("people.summary.pdf_qr_package", "PDF/QR package")}:</strong> ${escapeMsiHtml_(pdfQrQuantity > 0 ? yesText : digitalOnlyText)}</li>
        <li><strong>${label("people.summary.pdf_qr_ticket_quantity", "PDF/QR ticket quantity")}:</strong> ${pdfQrQuantity}</li>
        <li><strong>${label("people.summary.image_mode", "Image mode")}:</strong> ${escapeMsiHtml_(getMsiImageModeSummaryLabel_(imgMode))}</li>
        ${uploadedName ? `<li><strong>${label("people.summary.uploaded_file", "Uploaded file")}:</strong> ${escapeMsiHtml_(uploadedName)}</li>` : ""}
      </ul>
      <hr/>
      <h5>${label("people.events.section_title", "Event Details")}</h5>
      ${generateMsiOpenEventSummaryRows_()}
      <hr/>
      <h5>${label("people.summary.guest_list", "Guest List")}</h5>
      <ul>${Array.from(formElements.listContainerWed?.querySelectorAll(".listItem, input, textarea") || [])
        .filter(el => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA"))
        .map((el, i) => `<li>${i + 1}. ${escapeMsiHtml_(el.value || msiPeopleT_("people.summary.empty", "(empty)"))}</li>`)
        .join("")}
      </ul>
    `;

    if (!safeShowSummaryModal?.(summaryHTML)) {
      alert(
        msiPeopleT_(
          "people.validation.summary_open_failed",
          "Could not open the summary. Please refresh and try again."
        )
      );
      done();
      return;
    }

    done();
  } catch (err) {
    console.error("[sendBtn] handler failed:", err);
    done();
    alert(
      msiPeopleT_(
        "people.validation.summary_prepare_failed",
        "Unexpected error while preparing the summary. Please refresh and try again."
      )
    );
  }
});



// Ensure spinner is idle when modal shows
document.getElementById("summaryModal")
  ?.addEventListener("shown.bs.modal", () => setSubmitBusy(false));

/**
 * Confirm button guard (capture phase): prevents ANY confirm-submit pipeline from proceeding
 * when guest list is invalid. Works even if confirm handler is defined elsewhere.
 */
(function guardConfirmSubmitGuestList() {
  const btn = document.getElementById("confirmSubmitBtn") || formElements?.confirmSubmitBtn;
  if (!btn) return;
  if (btn.dataset.guestGuard === "1") return;
  btn.dataset.guestGuard = "1";

  btn.addEventListener("click", (e) => {
    syncMsiOptionalEventBlocksBeforeRead_();  /*This prevents a stale modal from saving if the user changed Event 2/Event 3 after the previous review. */

    const eventMissing = validateMsiOpenEventFields_();

    if (eventMissing.length) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();

      alert(eventMissing.join("\n"));
      return;
    }

    //:::::Also block final Save Draft, for safety
    /*
     So the confirm guard should now check:
      1. Main invitation fields
      2. Open event fields
      3. Guest list
      4. PDF/QR package
    */
    const mainFieldMissing = validateMsiInvitationMainFields_();

    if (mainFieldMissing.length) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();

      alert(mainFieldMissing.join("\n"));
      return;
    }
    //:::::::::::::::::::::::::::::::::::::::::::::::::::
    //:::::::::::::::::::::::::::::::::::::::::::::::::::

    if (!window.validateGuestList() || !validatePdfQrPackage_()) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
    }
  }, true);
})();

///:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

// single source of truth for current user (NEW)
function getCurrentUser() {
  // prefer the warmed user mirror if you keep one
  return (window.msiUser) ||
    (window.firebaseAuth && window.firebaseAuth.currentUser) ||
    (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) ||
    null;
}
// safe UID resolution for dev/prod (NEW)
function resolveUid(user) {
  const DEV = ["localhost", "127.0.0.1"].includes(location.hostname);
  return (user && user.uid) || (DEV ? "dev-local" : "anon");
}




/**
 * Generic template resolver
 * @param {string} typeKey  e.g. "wedding", "birthday", "event"
 * @param {"mis"|"usr"} group
 * @returns { templateId, htmlFile, sourcePath, localPath? }
 * It’s generic for any typeKey (“wedding”, “birthday”, “event”, …) 
 * and any group (“mis” or “usr”). It tries a map first 
 * (e.g. WeddingTemplateMap.json, BirthdayTemplateMap.json). 
 * If not found, it falls back to a predictable folder
 * 
 */

// people.js — helper to produce a definitive sourcePath for the template
async function resolveTemplateForMergeGeneric(typeKey, group) {
  const ctx = resolveSelectedContext();
  const categoryKey = ctx.categoryKey || "private";

  const hiddenId = resolveTemplateTargetFieldIdSync() || ctx.targetFieldId;
  const raw = hiddenId ? (document.getElementById(hiddenId)?.value || "").trim() : "";
  if (!raw) {
    throw new Error(
      msiPeopleT_(
        "people.validation.choose_template_first",
        "Please choose a template first."
      )
    );
  }

  const baseId = raw.replace(/\.(html|png|jpg|jpeg|webp)$/i, "").trim();
  const htmlFile = `${baseId}.html`;

  // Prefer TemplateMap-All if entry exists
  try {
    const map = await loadTemplateMap(categoryKey, typeKey, group);
    const row = map.byHtml.get(htmlFile.toLowerCase()) || map.byId.get(baseId.toLowerCase());
    if (row) {
      const localDir = String(row["html-Local-Path"] || "").trim();
      const mappedHtml = String(row["Template-html"] || "").trim() || htmlFile;
      const srcPath = localDir ? `${localDir.replace(/\/$/, "")}/${mappedHtml}` : buildSourcePath(typeKey, group, mappedHtml);
      return { templateId: baseId, htmlFile: mappedHtml, localPath: localDir, sourcePath: srcPath };
    }
  } catch (_) { }

  // Fallback by convention (privateinvis/corporateinvis + family mapping)
  const categoryFolder = (categoryKey === "corporate") ? "corporateinvis" : "privateinvis";
  const typeToFamily = (categoryKey === "corporate")
    ? { anniversary: "annitmplts", convention: "convtmplts", event: "eventmplts", inauguration: "inagtmplts", seminar: "smnrtmplts", yearendparty: "yendptytmplts", others: "othstmplts" }
    : { anniversary: "annitmplts", birthday: "bdaytmplts", buddhist: "buddtmplts", christian: "christmplts", clubparty: "clbptytmplts", funeral: "funrtmplts", graduation: "gradtmplts", jewish: "jwishtmplts", muslim: "musltmplts", privateparty: "prvtptytmplts", wedding: "wedtmplts", others: "othstmplts" };

  const fam = typeToFamily[String(typeKey || "").toLowerCase()] || `${String(typeKey || "").toLowerCase()}tmplts`;
  const dir = `public/htmltmplts/${categoryFolder}/${fam}/coretmplts/${group}`;
  return { templateId: baseId, htmlFile, localPath: dir, sourcePath: `${dir}/${htmlFile}` };
}


//:::::::::::::::::::::::::::::::End Point to submitTicketIdempotent function::::::::::::::::::::::::::::::::::::::


/////////////END CONFIRM BUTTON NEW VERSION/////////////////////

// ---- Cancel simply closes the modal (Bootstrap handles the dismiss) ----
formElements.cancelBtn?.addEventListener("click", () => {
  console.log("✋ Cancel clicked");
  // hard stop any pending submit flow
  window.__msiAllowSubmit = false;
  window.__msiBusySubmit = false;
  window.__msiWarnOnLeave = true; // restore normal navigation prompts
});
// at the end of your existing DOMContentLoaded callback:







/**::::::::::::::::::::START::::::::::::::::::::::::::::::
 * Front-end — disable/ debounce + idempotency key 
 * ::::::::::::::::::::::::::::::::::::::::::::::::::
 * */

// Disable/enable Confirm button + show/hide little spinner
function hardDisableConfirm(on = true) {
  const btn = document.getElementById('confirmSubmitBtn');
  const spn = document.getElementById('confirmSpinner');
  if (!btn) return;
  btn.disabled = !!on;
  spn?.classList.toggle('d-none', !on);
}

// Short cooldown to prevent fast double taps across reloads
function setCooldown(ms = 15_000) {
  sessionStorage.setItem('msi_submit_cooldown_until', String(Date.now() + ms));
}
function isCoolingDown() {
  const until = Number(sessionStorage.getItem('msi_submit_cooldown_until') || 0);
  return Date.now() < until;
}

// Generate an idempotency key for this submission
function makeIdemKey(payload) {
  if (crypto?.randomUUID) return crypto.randomUUID();
  // fallback: stable enough for our purpose
  return btoa(JSON.stringify({
    t: Date.now(),
    uid: payload.userId || '',
    tid: payload.templateId || ''
  })).replace(/=+$/, '');
}

/**::::::::::::::::::::::END::::::::::::::::::::::::::::
   * Front-end — disable/ debounce + idempotency key 
   * ::::::::::::::::::::::::::::::::::::::::::::::::::
   * */





/* =====================  F) DOM #2 — RADIO BINDING  ===================== */
/* Bind Yes/No → onPick only on fresh visit. Disable on return. 
This way:
You replace the old addEventListener blocks.
You guarantee each element only wires one listener.
The return-guard logic inside each function prevents 
Phase-1 from re-hiding Section 2 when you come back from the picker.
DOM #2 — your form wiring (type selection, submit button, guest radio wiring, 
upload radios wiring if Phase-1). Keep it, but only one instance.
*/
// ===================== DOM #2 — TYPE SELECTION & RADIO BINDINGS =====================
// =========================== BEGIN DOM #2 — FORM WIRING ===========================

// =========================== BEGIN DOM #2 — FORM WIRING (CLEAN) ===========================
document.addEventListener("DOMContentLoaded", () => {
  // --- Safe refs (prefer your existing formElements if present) ---
  const privSel = (window.formElements?.privateInvitations) || document.getElementById("privateInvitations");
  const corpSel = (window.formElements?.corporateInvitations) || document.getElementById("corporateInvitations");

  // Upload/Picker nodes (ALL defined up-front so helpers can use them)
  const uploadBlock = (window.formElements?.uploadBlock) || document.getElementById("uploadBlock");
  const fileInput = (window.formElements?.fileInput) || document.getElementById("fileInput");
  const preview = document.getElementById("uploadPreview");
  // Find ALL labels that target the file input (some templates have more than one)
  //That change turns fileLabel → fileLabels (plural) and allows for multiple matches, 
  // not just one.
  wirePickerRadios();
  var fileLabels = (function () {
    var list = [];
    if (uploadBlock) list = Array.prototype.slice.call(uploadBlock.querySelectorAll('label[for="fileInput"]'));
    if (!list.length) list = Array.prototype.slice.call(document.querySelectorAll('label[for="fileInput"]'));
    return list; // array (may be empty)
  })();

  ///////////////////PageHeader:::::::::::::::::::

  if (privSel) {
    privSel.addEventListener("change", updateInvitationPageTitle);
  }

  if (corpSel) {
    corpSel.addEventListener("change", updateInvitationPageTitle);
  }

  updateInvitationPageTitle();

  if (window.i18next?.on && !window.__msiInvitationPageTitleI18nBound) {
    window.__msiInvitationPageTitleI18nBound = true;
    const refreshInvitationPageTitle = () => setTimeout(updateInvitationPageTitle, 0);
    window.i18next.on("languageChanged", refreshInvitationPageTitle);
    window.i18next.on("loaded", refreshInvitationPageTitle);
  }
  ///////////////////End PageHeader:::::::::::::::::::





  const rYes = (window.formElements?.radioYes) || document.getElementById("radioUseImageYes_wed");
  const rNo = (window.formElements?.radioNo) || document.getElementById("radioUseImageNo_wed");

  // Guests
  const guestYes = document.getElementById("radioYesInvtWed");
  const guestNo = document.getElementById("radioNoInvtWed");
  const guestBlock = document.getElementById("guestFormBlockWed");
  const guestNum = document.getElementById("numDropdownWed");
  const guestList = document.getElementById("listContainerWed");

  // Helper: bind an event ONCE (prevents duplicate listeners)
  function wireOnce(el, event, handler, flagAttr = "data-wired") {
    if (!el) return;
    if (el.getAttribute(flagAttr) === "1") return;
    el.addEventListener(event, handler);
    el.setAttribute(flagAttr, "1");
  }

  // ---------------- Add Event button (Event 2/3) ----------------
  const addEventBtn = document.getElementById("addEventBtn");
  wireOnce(addEventBtn, "click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    // call your module function (preferred)
    if (typeof addNextEventRow === "function") {
      addNextEventRow();
    } else if (typeof window.addNextEventRow === "function") {
      window.addNextEventRow();
    } else {
      console.warn("[AddEvent] addNextEventRow not found (module not loaded?)");
    }
  }, "data-wired-addevent");

  // Helper: quick “returning from picker?” check
  function isReturningFromPicker() {
    return sessionStorage.getItem("templateSelected") === "true" &&
      !!sessionStorage.getItem("selectedTemplateId");
  }

  // Optional: strong Phase-2 fallback (only if your main helper isn’t available)
  function phase2Fallback() {
    const section2 = document.getElementById("section2");
    if (!section2) return;
    section2.classList.remove("d-none");
    section2.style.removeProperty?.("display");
    section2.removeAttribute?.("hidden");
    section2.querySelectorAll("*").forEach(el => {
      if (isInsideMsiRemovedOptionalEvent_(el)) return;

      el.classList?.remove("d-none", "visually-hidden", "collapse", "collapsed");
      el.style?.removeProperty?.("display");
      el.removeAttribute?.("hidden");
    });

    forceKeepMsiRemovedOptionalEventsHidden_();

    document.getElementById("radioUseImageYes_wed")?.setAttribute("disabled", "true");
    document.getElementById("radioUseImageNo_wed")?.setAttribute("disabled", "true");
  }

  // ---------- Upload UI: show/hide only file controls (NOT the radios) ----------// Show/hide only the file controls (label(s), input, preview) — not the radios.
  // Works even if there are multiple labels that point to the file input.
  function setFileControlsVisible(on) {
    const section2 = document.getElementById("section2");
    const phase2 = document.getElementById("phase2Container");

    const wrapper = document.getElementById("fileUploadWrapper");
    const row = document.getElementById("fileInputRow");
    const guide = document.getElementById("uploadGuideText");

    const input = document.getElementById("fileInput");
    const preview = document.getElementById("uploadPreview");
    const label = document.querySelector('label[for="fileInput"]');
    const spinner = document.getElementById("uploadSpinner");

    if (on) {
      [section2, phase2].filter(Boolean).forEach(el => {
        el.classList.remove("d-none");
        el.removeAttribute?.("hidden");
        el.style.setProperty("display", "block", "important");
      });
    }

    // Do NOT include spinner here.
    // Spinner should only be shown during actual upload.
    const parts = [wrapper, row, guide, label, input, preview].filter(Boolean);

    parts.forEach(el => {
      el.classList.toggle("d-none", !on);
      el.removeAttribute?.("hidden");
      el.style.setProperty("display", on ? "block" : "none", "important");
    });

    if (spinner) {
      spinner.classList.add("d-none");
      spinner.style.setProperty("display", "none", "important");
    }

    if (input) {
      const isEditMode =
        (new URLSearchParams(location.search).get("mode") || "").toLowerCase() === "edit";

      const hasExistingImage =
        !!String(sessionStorage.getItem("uploadedImageUrl") || "").trim();

      input.disabled = !on;

      // In edit mode, replacing the image is optional.
      input.required = !!on && !isEditMode && !hasExistingImage;

      if (!on) input.value = "";
    }

    console.log("[UPLOAD-UI] setFileControlsVisible:", {
      on,
      hasWrapper: !!wrapper,
      hasInput: !!input,
      inputDisabled: input?.disabled,
      inputRequired: input?.required,
      spinnerHidden: true,
    });
  }


  function currentMode() {
    const raw = sessionStorage.getItem("msi_image_mode");
    return raw === "usr" ? "user" : raw; // normalize legacy
  }

  function setUploadGuideMode(showUploadStep) {
    const guideWrap = document.getElementById("uploadGuideText");
    if (!guideWrap) return;

    const uploadStep = escapeMsiHtml_(
      msiPeopleT_(
        "people.upload.step_1",
        "STEP-1: Proceed with uploading your image here"
      )
    );
    const formStep = escapeMsiHtml_(
      msiPeopleT_(
        "people.upload.step_2",
        "STEP-2: Fill out the form below and submit"
      )
    );
    const formOnlyStep = escapeMsiHtml_(
      msiPeopleT_(
        "people.upload.form_step_1",
        "STEP-1: Fill out the form below and submit"
      )
    );

    guideWrap.innerHTML = showUploadStep
      ? `
        <h4 id="guideStepUpload" class="mb-3">${uploadStep}</h4>
        <h4 id="guideStepForm" class="mb-3">${formStep}</h4>
      `
      : `
        <h4 id="guideStepForm" class="mb-3">${formOnlyStep}</h4>
      `;
  }

  // Cooperates with Phase-1/Phase-2 + MSI/USER mode
  function updateUploadUI() {
    if (!uploadBlock) return;

    // Make the actual radio choice authoritative first
    let mode = null;

    if (rYes?.checked) {
      mode = "user";
    } else if (rNo?.checked) {
      mode = "msi";
    } else if (isReturningFromPicker()) {
      mode = currentMode();
    }

    if (mode === "user") {           // Phase-2 / user uploads
      setFileControlsVisible(true);
      setUploadGuideMode(true);
      if (rYes) rYes.checked = true;
      if (rNo) rNo.checked = false;
      return;
    }

    if (mode === "msi") {            // Phase-2 / MSI image → no upload
      setFileControlsVisible(false);
      setUploadGuideMode(false);
      if (rYes) rYes.checked = false;
      if (rNo) rNo.checked = true;
      return;
    }

    // True fresh visit: nothing selected yet
    setFileControlsVisible(false);
    setUploadGuideMode(false)
  }

  wireOnce(rYes, "change", updateUploadUI, "data-wired-up1");
  wireOnce(rNo, "change", updateUploadUI, "data-wired-up2");
  wireOnce(rYes, "click", updateUploadUI, "data-wired-up3");
  wireOnce(rNo, "click", updateUploadUI, "data-wired-up4");
  updateUploadUI();

  // ---------- One-time upload CSS injector (keep) ----------
  (function ensureUploadCSS() {
    if (document.getElementById("msi-upload-css")) return;
    const st = document.createElement("style");
    st.id = "msi-upload-css";
    st.textContent = `
      /* Hide the entire uploadBlock in MSI mode if you ever use a data-mode or body class
         (safe to keep; your JS above already hides the file controls precisely) */
      #uploadBlock[data-mode="msi"],
      #uploadBlock.hide-upload,
      body.msi-mode #uploadBlock {
        display: none !important;
        visibility: hidden !important;
      }
      /* If a "No" radio elsewhere tries to hide block via CSS sibling selector */
      input[type="radio"][id*="radioUseImageNo"]:checked ~ #uploadBlock {
        display: none !important;
        visibility: hidden !important;
      }
    `;
    //document.head.appendChild(st);
  })();

  // ---------- Guest dropdown: authoritative toggle ----------
  // Tiny CSS to force visibility when ON
  (function ensureGuestCSS() {
    if (document.getElementById("msi-guest-css")) return;
    const st = document.createElement("style");
    st.id = "msi-guest-css";
    st.textContent = `
      body.msi-guests-on #guestFormBlockWed { display: block !important; }
      body.msi-guests-on #guestFormBlockWed.d-none { display: block !important; }
    `;
    //document.head.appendChild(st);
  })();




  function applyGuestViaBodyClass() {
    const on = !!guestYes?.checked;
    document.body.classList.toggle("msi-guests-on", on);
    if (on) {
      guestNum?.removeAttribute("disabled");
    } else {
      if (guestNum) { guestNum.value = ""; guestNum.setAttribute("disabled", "true"); }
      guestList?.replaceChildren?.();
    }
  }

  wireOnce(guestYes, "change", applyGuestViaBodyClass, "data-wired-guest1");
  wireOnce(guestNo, "change", applyGuestViaBodyClass, "data-wired-guest2");
  wireOnce(guestYes, "click", applyGuestViaBodyClass, "data-wired-guest3");
  wireOnce(guestNo, "click", applyGuestViaBodyClass, "data-wired-guest4");
  applyGuestViaBodyClass();                // initial
  setTimeout(applyGuestViaBodyClass, 0);   // post-paint
  requestAnimationFrame(applyGuestViaBodyClass);

  // ---------- Type selection with edit/return guard ----------
  function keepCurrentSelectionInPhase2(ctx, source = "type-handler") {
    if (typeof enforcePhase2 === "function") {
      enforcePhase2();
    } else if (typeof showAllFormElementsAfterPicker === "function") {
      (showAllFormElementsAfterPicker.length >= 2)
        ? showAllFormElementsAfterPicker("section2", "uploadBlock")
        : showAllFormElementsAfterPicker("section2");
    } else {
      phase2Fallback();
    }

    setStage("fillForm", ctx.typeKey);

    try {
      if (typeof scheduleUsrUploadUiRestoreForEdit_ === "function") {
        scheduleUsrUploadUiRestoreForEdit_();
      }
    } catch (e) {
      console.warn("[EDIT-UPLOAD] schedule from type handler failed:", e);
    }
  }

  function isEditFlowActive_() {
    const p = new URLSearchParams(location.search);

    return (
      String(p.get("mode") || "").toLowerCase() === "edit" ||
      !!String(p.get("ticket") || p.get("ticketId") || "").trim() ||
      !!window.__msiEditCtx?.ticketId
    );
  }



  function resetInvitationSelection(ctx) {
    sessionStorage.setItem("templateSelected", "false");
    sessionStorage.removeItem("selectedTemplateId");
    sessionStorage.removeItem("selectedTemplateHtml");
    sessionStorage.removeItem("selectedTemplateImage");
    sessionStorage.removeItem("selectedTemplateGroup");
    sessionStorage.removeItem("msi_image_mode");
    sessionStorage.removeItem("uploadedImageUrl");
    sessionStorage.removeItem("uploadedImageMeta");
    const field = document.getElementById(ctx.targetFieldId);
    if (field) field.value = "";
    const fileInput = document.getElementById("fileInput");
    if (fileInput) fileInput.value = "";
    const preview = document.getElementById("uploadPreview");
    if (preview) {
      preview.removeAttribute("src");
      preview.style.display = "none";
    }
    document.querySelectorAll('#uploadBlock input[type="radio"]').forEach(radio => {
      radio.checked = false;
    });
    const publish = document.getElementById("publishInvitationBtn");
    if (publish) publish.disabled = true;
    safeHideSummaryModal();
  }

  function onPrivateInvitationsChange() {
    const selected = (window.formElements?.privateInvitations?.value) || privSel?.value;
    if (!selected) return;

    const ctx = resolveSelectedContext();
    if (ctx.categoryKey !== "private") return;

    const samePickerContext =
      sessionStorage.getItem("selectedCategory") === ctx.categoryKey &&
      sessionStorage.getItem("selectedTypeKey") === ctx.typeKey &&
      sessionStorage.getItem("templateTargetFieldId") === ctx.targetFieldId;

    setSessionTypeContext(ctx);

    if (corpSel) corpSel.disabled = true;

    // EDIT MODE: never reset template/session state and never go back to Phase-1.
    if (isEditFlowActive_()) {
      keepCurrentSelectionInPhase2(ctx, "Private handler edit guard");
      console.log("[MSI] Private handler: edit guard → Phase-2 kept", ctx);
      return;
    }

    // PICKER RETURN: keep Phase-2 and only ensure the correct type block is visible.
    if (samePickerContext && isReturningFromPicker()) {
      keepCurrentSelectionInPhase2(ctx, "Private handler return guard");
      console.log("[MSI] Private handler: return guard → Phase-2 kept", ctx);
      return;
    }

    // FRESH SELECTION: reset picker/template state for a new invitation run.
    try {
      sessionStorage.setItem("selectedCategory", ctx.categoryKey);
      sessionStorage.setItem("selectedTypeKey", ctx.typeKey);
      sessionStorage.setItem("selectedInvitationType", ctx.typeKey);
      sessionStorage.setItem("templateTargetFieldId", ctx.targetFieldId);

      if (typeof startNewTicketSession === "function") {
        startNewTicketSession();
      }

      resetInvitationSelection(ctx);
    } catch (e) {
      console.warn("[MSI] Private handler: session reset failed", e);
    }

    setStage("chooseImage");
    console.log("[MSI] Private handler: Phase-1 applied", ctx);
  }

  function onCorporateInvitationsChange() {
    const selected = (window.formElements?.corporateInvitations?.value) || corpSel?.value;
    if (!selected) return;

    const ctx = resolveSelectedContext();
    if (ctx.categoryKey !== "corporate") return;

    const samePickerContext =
      sessionStorage.getItem("selectedCategory") === ctx.categoryKey &&
      sessionStorage.getItem("selectedTypeKey") === ctx.typeKey &&
      sessionStorage.getItem("templateTargetFieldId") === ctx.targetFieldId;

    setSessionTypeContext(ctx);

    if (privSel) privSel.disabled = true;

    // EDIT MODE: never reset template/session state and never go back to Phase-1.
    if (isEditFlowActive_()) {
      keepCurrentSelectionInPhase2(ctx, "Corporate handler edit guard");
      console.log("[MSI] Corporate handler: edit guard → Phase-2 kept", ctx);
      return;
    }

    // PICKER RETURN: keep Phase-2 and only ensure the correct type block is visible.
    if (samePickerContext && isReturningFromPicker()) {
      keepCurrentSelectionInPhase2(ctx, "Corporate handler return guard");
      console.log("[MSI] Corporate handler: return guard → Phase-2 kept", ctx);
      return;
    }

    // FRESH SELECTION: reset picker/template state for a new invitation run.
    try {
      sessionStorage.setItem("selectedCategory", ctx.categoryKey);
      sessionStorage.setItem("selectedTypeKey", ctx.typeKey);
      sessionStorage.setItem("selectedInvitationType", ctx.typeKey);
      sessionStorage.setItem("templateTargetFieldId", ctx.targetFieldId);

      if (typeof startNewTicketSession === "function") {
        startNewTicketSession();
      }

      resetInvitationSelection(ctx);
    } catch (e) {
      console.warn("[MSI] Corporate handler: session reset failed", e);
    }

    setStage("chooseImage");
    console.log("[MSI] Corporate handler: Phase-1 applied", ctx);
  }

  wireOnce(privSel, "change", onPrivateInvitationsChange, "data-wired-private");
  wireOnce(corpSel, "change", onCorporateInvitationsChange, "data-wired-corporate");

  // Optional: confirm only one listener is wired
  try {
    const lst = getEventListeners?.(privSel)?.change || [];
    console.log("[MSI] privateInvitations change listeners:", lst.length);
  } catch { }
});
// ============================ END DOM #2 — FORM WIRING (CLEAN) ============================




// ============================ Begin DOM #3 — Confirm Click + Spinner reset ============================

// ====================== DOM #3 — SUMMARY / FINAL SUBMIT ======================
// ====================== DOM #3 — FINAL CONFIRM SUBMIT ======================
// =========================== DOM #3 — SUMMARY MODAL SUBMIT ===========================
// Place this after DOM #2 and after you define formElements.modalEl / confirmSubmitBtn.

// ===== DOM #3: Confirm & Submit (the ONLY place that calls the function) =====
// ===== DOM #3: Confirm & Submit (the ONLY place that calls the function) =====
// ===== DOM #3: Confirm & Submit (idempotent; single publisher call) =====
/* ID: [DOM3_CONFIRM_HANDLER_v3] — single, gated Confirm button */

/* ========================== MSI CONFIRM STACK (CONSOLIDATED) =========================== */

/* ID: [LEAVE_SUPPRESSOR_v1] — single master switch for native leave dialog
   - Set window.__msiWarnOnLeave = false to silence browser "Leave site?" prompts.
   - We restore it to true in the handler finally{}.
*/


/** 
window.__msiWarnOnLeave = window.__msiWarnOnLeave ?? true;
window.addEventListener('beforeunload', function (e) {
  if (!window.__msiWarnOnLeave) {
    e.stopImmediatePropagation?.();
    try { delete e.returnValue; } catch {}
  }
}, { capture: true });
*/


/* ===========================================================================
   ID: [NAVIGATE_SAME_TAB_v1] — open final URL without popups (desktop + iOS)
   =========================================================================== */
function navigateSameTabOrInline(url) {
  // Prefer same-tab navigation to avoid popup issues
  try { window.location.assign(url); }
  catch {
    // Fallback: inline button inside modal (if still visible)
    const host = document.querySelector("#summaryModal .modal-body");
    if (!host) { window.location.href = url; return; }
    let slot = host.querySelector("#inline-open-slot");
    if (!slot) {
      slot = document.createElement("div");
      slot.id = "inline-open-slot";
      slot.style.marginTop = "1rem";
      host.appendChild(slot);
    }
    const readyMessage = escapeMsiHtml_(
      msiPeopleT_(
        "people.status.invitation_ready_open_below",
        "Your invitation is ready. Click below to open it."
      )
    );
    const openLabel = escapeMsiHtml_(
      msiPeopleT_("people.actions.open_invitation", "Open invitation")
    );

    slot.innerHTML = `
      <div class="alert alert-info" role="alert" style="margin-bottom:12px">
        ${readyMessage}
      </div>
      <a class="btn btn-primary" href="${url}" target="_self" rel="noreferrer">${openLabel}</a>
    `;
  }
}

//Database writer for form.events
//Send events from people.html → payload → RTDB (form.events).
//Step 1 – Include events in the payload (people.js)
/* 
function collectEventFromDom(idx) {
    // Adjust these IDs if your actual ones differ
  const typeEl    = document.getElementById(`tpy${idx}Evt`);
  const dateEl    = document.getElementById(`tpy${idx}Dt`);
  const timeEl    = document.getElementById(`tpy${idx}Tm`);
  const countryEl = document.getElementById(`tpy${idx}Ctry`);
  const cityEl    = document.getElementById(`tpy${idx}City`);
  const addrEl    = document.getElementById(`tpy${idx}Adrsnm`);
  const cmtEl     = document.getElementById(`tpy${idx}Cmnt`);

  const type    = typeEl?.value?.trim() || "";
  const date    = dateEl?.value?.trim() || "";
  const time    = timeEl?.value?.trim() || "";
  const country = countryEl?.value?.trim() || "";
  const city    = cityEl?.value?.trim() || "";
  const address = addrEl?.value?.trim() || "";
  const comment = cmtEl?.value?.trim() || "";

  // If everything is empty, skip this event
  if (!type && !date && !time && !country && !city && !address && !comment) {
    return null;
  }

  return {
    Type: type,
    Date: date,
    Time: time,
    Country: country,
    City: city,
    Address: address,
    Comment: comment
  };
}

**/



/* ID: [DISPLAY_CONTRACT_HELPERS_v2]
   Stable contract:
   - typeKey remains technical/backend/template key.
   - section is UI-only and may be unique, e.g. privateanniversary/corporateanniversary.
   - form.name1/form.name2/form.comment/displayName are normalized display fields used by viewer/admin.
   - Extra aliases are backward-compatible only; do not route logic from them.
*/
function msiFirstNonEmpty_(...values) {
  for (const value of values) {
    const text = String(value ?? "").trim();
    if (text) return text;
  }
  return "";
}

function msiGetByIdInScope_(scope, id) {
  if (!id) return null;
  if (scope?.querySelector) {
    try {
      const local = scope.querySelector(`#${CSS.escape(id)}`);
      if (local) return local;
    } catch {
      try {
        const local = scope.querySelector(`[id="${String(id).replace(/"/g, '\\"')}"]`);
        if (local) return local;
      } catch { }
    }
  }
  return document.getElementById(id);
}

function msiPickDomValue_(scope, ids = []) {
  for (const id of ids.flat()) {
    const el = msiGetByIdInScope_(scope, id);
    const value = String(el?.value ?? el?.textContent ?? "").trim();
    if (value) return value;
  }
  return "";
}

function getActiveTypeBlockForDisplay_(typeKey, categoryKey = "") {
  const ctx = (typeof resolveSelectedContext === "function") ? resolveSelectedContext() : {};
  const section = String(ctx?.section || "").toLowerCase().trim();
  const technicalKey = String(typeKey || ctx?.typeKey || "").toLowerCase().trim();
  const cat = String(categoryKey || ctx?.categoryKey || sessionStorage.getItem("selectedCategory") || "").toLowerCase().trim();
  const candidateKeys = new Set([section, technicalKey].filter(Boolean));

  const blocks = Array.from(document.querySelectorAll("[data-invtype-block]"));
  if (!blocks.length) return null;

  const visibleMatch = blocks.find(el => {
    const t = String(el.getAttribute("data-invtype-block") || "").toLowerCase().trim();
    const blockCat = inferTypeBlockCategory?.(el, technicalKey) || "";
    const categoryOk = blockCat ? blockCat === cat : true;
    const isVisible = !el.classList.contains("d-none") && getComputedStyle(el).display !== "none";
    return candidateKeys.has(t) && categoryOk && isVisible;
  });
  if (visibleMatch) return visibleMatch;

  return blocks.find(el => {
    const t = String(el.getAttribute("data-invtype-block") || "").toLowerCase().trim();
    const blockCat = inferTypeBlockCategory?.(el, technicalKey) || "";
    const categoryOk = blockCat ? blockCat === cat : true;
    return candidateKeys.has(t) && categoryOk;
  }) || null;
}

function resolveInvitationMetaFromDom_(typeKey, categoryKey = "") {
  const key = String(typeKey || "").toLowerCase().trim();
  const cat = String(categoryKey || "").toLowerCase().trim();
  const block = getActiveTypeBlockForDisplay_(key, cat);

  const metaMap = {
    wedding: { nameIds: ["BrideNm"], name2Ids: ["BridegrmNm"], noteIds: ["weddingStry"] },
    birthday: { nameIds: ["BdayNm"], noteIds: ["bdaycmnt"] },
    privateparty: { nameIds: ["PrivatePartyNm", "privatepartyNm", "privatePartyNm", "PrvtprtyNm"], noteIds: ["privatepartycmnt", "privatePartyCmnt", "privatepartyNote", "Prvtprtycmnt"] },
    clubparty: { nameIds: ["ClubPartyNm", "clubpartyNm", "clubPartyNm", "ClbprtyNm"], noteIds: ["clubpartycmnt", "clubPartyCmnt", "clubpartyNote", "Clbprtycmnt"] },
    anniversary: cat === "private"
      ? { nameIds: ["PrivateAnniversaryNm", "privateanniversaryNm", "AnniversaryNm"], noteIds: ["privateanniversarycmnt", "privateAnniversaryCmnt", "anniversarycmnt"] }
      : { nameIds: ["CorporateAnniversaryNm", "AnniversaryNm"], noteIds: ["corporateanniversarycmnt", "anniversarycmnt"] },
    christian: { nameIds: ["ChristianNm", "christianNm", "ChristNm"], noteIds: ["christiancmnt", "christianCmnt", "christianNote", "Christcmnt"] },
    muslim: { nameIds: ["MuslimNm", "muslimNm"], noteIds: ["muslimcmnt", "muslimCmnt", "muslimNote"] },
    jewish: { nameIds: ["JewishNm", "JudeaNm", "jewishNm", "judeaNm"], noteIds: ["jewishcmnt", "judeacmnt", "jewishCmnt", "jewishNote"] },
    buddhist: { nameIds: ["BuddhistNm", "BuddhaNm", "buddhistNm", "buddhaNm"], noteIds: ["buddhistcmnt", "buddhacmnt", "buddhistCmnt", "buddhistNote"] },
    graduation: { nameIds: ["GraduationNm", "GrdtnNm", "graduationNm"], noteIds: ["graduationcmnt", "grdtncmnt", "graduationCmnt", "graduationNote"] },
    funeral: { nameIds: ["FuneralNm", "FunrlNm", "funeralNm"], noteIds: ["funeralcmnt", "funrlcmnt", "funeralCmnt", "funeralNote"] },
    event: { nameIds: ["EvntNm"], noteIds: ["evntcmnt"] },
    convention: { nameIds: ["ConventionNm"], noteIds: ["conventioncmnt"] },
    inauguration: { nameIds: ["InaugurationNm"], noteIds: ["inaugurationcmnt"] },
    yearendparty: { nameIds: ["YearEndPartyNm"], noteIds: ["yearendpartycmnt"] },
    seminar: { nameIds: ["SeminarNm"], noteIds: ["seminarcmnt"] },
    others: { nameIds: ["otherInvitationLabel"], noteIds: ["otherInvitationDescription"] },
  };

  const cfg = metaMap[key] || {};
  return {
    name: msiPickDomValue_(block, cfg.nameIds || []),
    name2: msiPickDomValue_(block, cfg.name2Ids || []),
    note: msiPickDomValue_(block, cfg.noteIds || []),
  };
}

function applyDisplayContractToPayload_(payload, meta = {}) {
  if (!payload || typeof payload !== "object") return payload;

  const name = msiFirstNonEmpty_(meta.name, payload.name1, payload.birthdayName, payload.eventName, payload.conventionName, payload.inaugurationName, payload.anniversaryName, payload.yearendpartyName, payload.seminarName, payload.otherInvitationLabel, payload.bride);
  const name2 = msiFirstNonEmpty_(meta.name2, payload.name2, payload.groom);
  const note = msiFirstNonEmpty_(meta.note, payload.comment, payload.story, payload.birthdayMessage, payload.eventComment, payload.conventionComment, payload.inaugurationComment, payload.anniversaryComment, payload.yearendpartyComment, payload.seminarComment, payload.otherInvitationDescription);
  const displayName = (name && name2) ? `${name} & ${name2}` : name;

  // Canonical display contract for viewer/admin/new integrations.
  if (name) payload.name1 = name;
  if (name2) payload.name2 = name2;
  if (displayName) payload.displayName = displayName;
  if (note) payload.comment = note;

  // Compatibility aliases for older viewer/admin/email/PDF code paths.
  if (name) {
    payload.name = payload.name || name;
    payload.primaryName = payload.primaryName || name;
    payload.hostName = payload.hostName || displayName || name;
    payload.invitationTitle = payload.invitationTitle || displayName || name;
    payload.eventTitle = payload.eventTitle || name;
    payload.title = payload.title || displayName || name;
  }

  if (note) {
    payload.story = payload.story || note;
    payload.note = payload.note || note;
    payload.description = payload.description || note;
  }

  const typeKey = String(payload.typeKey || payload.invitationType || payload.type || "").toLowerCase().trim();
  if (typeKey && name && !payload[`${typeKey}Name`]) payload[`${typeKey}Name`] = name;
  if (typeKey && note && !payload[`${typeKey}Comment`]) payload[`${typeKey}Comment`] = note;

  return payload;
}

//event collector helper
function collectEventFromDom(idx) {
  if (!syncMsiEventBlockBeforeRead_(idx)) {
    return null;
  }

  // 🔧 Adjust these ID patterns if your real IDs differ
  const typeEl = document.getElementById(`tpy${idx}Evt`);
  const dateEl = document.getElementById(`tpy${idx}Dt`);
  const timeEl = document.getElementById(`tpy${idx}Tm`);
  const countryEl = document.getElementById(`tpy${idx}Ctry`);
  const cityEl = document.getElementById(`tpy${idx}Cty`);
  const addrEl = document.getElementById(`tpy${idx}Adrs`);
  const cmtEl = document.getElementById(`tpy${idx}Cmnt`);

  // --- DEBUG: log what we see in the DOM ---
  console.log("[EVENT DEBUG] idx:", idx, {
    typeId: typeEl?.id,
    dateId: dateEl?.id,
    timeId: timeEl?.id,
    countryId: countryEl?.id,
    cityId: cityEl?.id,
    addrId: addrEl?.id,
    cityVal: cityEl?.value,
    addrVal: addrEl?.value
  });

  // --- Type: we’ll fix the label separately (see section 2) ---
  const typeCode = typeEl?.value?.trim() || "";

  const date = dateEl?.value?.trim() || "";
  const time = timeEl?.value?.trim() || "";
  const country = countryEl?.value?.trim() || "";
  const city = cityEl?.value?.trim() || "";
  const address = addrEl?.value?.trim() || "";
  const comment = cmtEl?.value?.trim() || "";

  if (
    !typeCode &&
    !date && !time &&
    !country && !city && !address && !comment
  ) {
    return null;
  }

  return {
    Type: typeCode,   // we’ll prettify this in invite.js
    Date: date,
    Time: time,
    Country: country,
    City: city,
    Address: address,
    Comment: comment
  };
}



/* ==========================================================================================
   ID: [DOM3_CONFIRM_v3] — single consent prompt, no native Leave dialog, singleton submit
   ========================================================================================== */

(function wireConfirmSubmitOnce() {
  const confirmBtn = document.getElementById("confirmSubmitBtn");
  if (!confirmBtn) { console.warn("[DOM3] confirmSubmitBtn missing"); return; }
  if (confirmBtn.dataset.wired === "1") return;
  confirmBtn.dataset.wired = "1";

  // master flags
  window.__msiAllowSubmit = false;      // consent granted after confirm()
  window.__msiBusySubmit = false;       // simple in-flight guard
  window.__msiSubmitFinalized = false;  // publish completed
  window.__msiDraftSaved = false;       // draft has been saved at least once

  // --- Ensure we have a Publish button in the same modal footer ---
  const footer = confirmBtn.closest(".modal-footer") || confirmBtn.parentElement;
  let publishBtn = document.getElementById("publishInvitationBtn");

  if (!publishBtn) {
    publishBtn = document.createElement("button");
    publishBtn.id = "publishInvitationBtn";
    publishBtn.type = "button";
    publishBtn.className = "btn btn-success ms-2"; // Bootstrap-friendly
    publishBtn.textContent = msiPeopleT_("people.actions.publish_invitation", "Publish Invitation");
    publishBtn.disabled = true;
    footer?.appendChild(publishBtn);
  }

  // Store original publish label once
  if (publishBtn && !publishBtn.dataset.originalLabel) {
    publishBtn.dataset.originalLabel = publishBtn.textContent || msiPeopleT_("people.actions.publish_invitation", "Publish Invitation");
  }

  // Helper: edit context
  function getEditContextFromUrl() {
    const p = new URLSearchParams(location.search);
    const isEditMode = (p.get("mode") || "").toLowerCase() === "edit";
    const editTicketId = (p.get("ticket") || "").trim() || null;
    return { isEditMode, editTicketId };
  }

  // ===== Publish once → get URL → same-tab nav =====
  async function publishOnceSameTicket(ticketId) {
    const typeKey = (sessionStorage.getItem("selectedTypeKey") || sessionStorage.getItem("selectedInvitationType") || "wedding").toLowerCase();
    const group = (sessionStorage.getItem("msi_image_mode") === "user") ? "usr" : "mis";

    const resolved = await resolveTemplateForMergeGeneric(typeKey, group);
    const baseId = resolved.templateId.replace(/\.html$/i, "");
    const sourcePath = resolved.sourcePath;

    const { tokens, doNotEscape, usedKeys } = await updatePlcholderFromMapping(baseId, formElements);

    // DEBUG
    console.log("[publish] template baseId:", baseId);
    console.log("[publish] token keys:", Object.keys(tokens));
    console.log("[publish] cell4a raw:", tokens["{{cell4a}}"]);

    const fixedTokens = {};
    for (const [k, v] of Object.entries(tokens)) {
      fixedTokens[k.replace(/^\{\{\{([\s\S]+?)\}\}\}$/, "{{$1}}")] = v;
    }

    const user = auth?.currentUser || null;
    if (!user) throw new Error(
      msiPeopleT_("people.errors.not_signed_in", "Not signed in.")
    );

    const uid = user.uid;
    const idToken = await user.getIdToken();

    const invitationLanguage = getCurrentInvitationLanguage_();

    const appCheckToken = await getAppCheckTokenSafe_();

    if (!appCheckToken) {
      throw new Error("Secure validation is not ready. Please refresh and try again.");
    }

    const result = await handleFinalSubmission({
      ticketId,
      templateId: baseId,
      uid,
      language: invitationLanguage,
      preferredLanguage: invitationLanguage,
      placeholders: fixedTokens,
      doNotEscape,
      usedKeys,
      sourcePath,
      debugNoScripts: true,
      group,
      idToken,
      appCheckToken,
    });

    const publishedUrl = typeof result === "string"
      ? result
      : (result && (result.publicUrl || result.url));

    const publishedPath = (result && (result.path || result.invitationPath)) || "";
    const publishOk = (typeof result === "string") ? true : !!result?.ok;
    const invitationToken = result && result.invitationToken;

    if (!publishOk) {
      console.error("[publish] merge failed:", result);
      throw new Error(
        result?.error ||
        result?.message ||
        msiPeopleT_(
          "people.publish.merge_failed",
          "The invitation could not be merged and published."
        )
      );
    }

    if (!publishedUrl || !publishedPath) {
      console.error("[publish] merge incomplete (missing url/path):", result);
      throw new Error(
        msiPeopleT_(
          "people.publish.assets_missing",
          "Publish failed because the merged invitation assets were not created."
        )
      );
    }

    sessionStorage.setItem("lastPublishedUrl", publishedUrl);
    sessionStorage.setItem(`msi_assets_done_${ticketId}`, "1");
    // Record the completed submission before any same-tab navigation.
    // The caller may not resume if navigation starts immediately.
    markPublishedTicketSession_();
    console.log("[publish] done →", { publishedUrl, invitationToken });

    const viewerBase = "/invite/prvt-invite.html";
    const viewerUrl = invitationToken
      ? `${viewerBase}?ticket=${encodeURIComponent(ticketId)}&token=${encodeURIComponent(invitationToken)}`
      : `${viewerBase}?ticket=${encodeURIComponent(ticketId)}`;

    if (MSI_AUTO_OPEN) {
      try {
        window.location.assign(viewerUrl);
        return true;
      } catch (e) {
        console.warn("[publish] auto-open failed, falling back to inline button:", e);
        showInlineOpenLink(viewerUrl);
      }
    } else {
      showInlineOpenLink(viewerUrl);
    }

    return true;
  }

  // ===== Publish disabled until draft saved; mark dirty on any change after save =====
  publishBtn.disabled = !window.__msiDraftSaved;

  if (!window.__msiPublishDirtyBound) {
    window.__msiPublishDirtyBound = true;

    const formEl = document.getElementById("customerForm");
    const markDraftDirty = () => {
      if (!window.__msiDraftSaved) return;
      if (window.__msiSubmitFinalized) return;

      window.__msiDraftSaved = false;
      publishBtn.disabled = true;

      const pubLabel = publishBtn.dataset.originalLabel || msiPeopleT_("people.actions.publish_invitation", "Publish Invitation");
      publishBtn.textContent = pubLabel;

      console.log("[DRAFT] changes detected → draft dirty; publish disabled");
    };

    formEl?.addEventListener("input", markDraftDirty, true);
    formEl?.addEventListener("change", markDraftDirty, true);
  }

  // ===== A) SAVE DRAFT (Confirm button) =====
  confirmBtn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();

    const user = await requireInvitationUser();
    if (!user || confirmBtn.disabled) return;

    const okGuest = (typeof validateGuestList === "function") ? validateGuestList() : ((typeof window.validateGuestList === "function") ? window.validateGuestList() : true);


    if (!okGuest) return;

    // If already published, just open viewer
    if (window.__msiSubmitFinalized) {
      const finalId = sessionStorage.getItem("finalTicketId");
      if (finalId) {
        const viewerUrl = `/invite/prvt-invite.html?ticket=${encodeURIComponent(finalId)}`;
        try { safeHideSummaryModal(); } catch { }
        navigateSameTabOrInline(viewerUrl);
      }
      return;
    }

    window.__msiAllowSubmit = true;
    window.__msiWarnOnLeave = false;

    const originalLabel = confirmBtn.textContent;
    confirmBtn.disabled = true;
    confirmBtn.textContent = msiPeopleT_(
      "people.actions.saving_draft",
      "Saving draft…"
    );

    // BFCache restoration may skip normal page bootstrap; never reuse a
    // previously published request identity on a new Save Draft action.
    if (rotatePublishedTicketSessionIfNeeded_("Save Draft after previous publication")) {
      alert(msiPeopleT_(
        "people.draft.restart_after_publish",
        "The previous invitation has already been published. Please start a new invitation."
      ));
      window.location.replace(location.pathname);
      return;
    }

    let draftSessionKey = sessionStorage.getItem("idempKey");
    if (!draftSessionKey || draftSessionKey.length < 20) {
      draftSessionKey = buildIdempotencyKey();
      sessionStorage.setItem("idempKey", draftSessionKey);
    }
    let success = false;

    try {
      syncMsiOptionalEventBlocksBeforeRead_(); /*The final Save Draft handler currently builds events directly from collectEventFromDom(1), (2), and (3). This makes sure the event state is repaired immediately before payload creation. */

      // Build events
      const events = [];
      const e1 = collectEventFromDom(1); if (e1) events.push(e1);
      const e2 = collectEventFromDom(2); if (e2) events.push(e2);
      const e3 = collectEventFromDom(3); if (e3) events.push(e3);

      const uid = user.uid;
      const email = user.email || null;

      const ctx = resolveSelectedContext();                 // { categoryKey, typeKey, ... }

      const typeKey = (ctx.typeKey || (sessionStorage.getItem("selectedTypeKey") || "")).toLowerCase();

      const bdayName = (typeKey === "birthday")
        ? (document.getElementById("BdayNm")?.value?.trim() || "")
        : "";

      const bdayNote = (typeKey === "birthday")
        ? (document.getElementById("bdaycmnt")?.value?.trim() || "")
        : "";

      const eventName = (typeKey === "event")
        ? (document.getElementById("EvntNm")?.value?.trim() || "")
        : "";

      const eventNote = (typeKey === "event")
        ? (document.getElementById("evntcmnt")?.value?.trim() || "")
        : "";

      const conventionName = (typeKey === "convention")
        ? (document.getElementById("ConventionNm")?.value?.trim() || "")
        : "";

      const conventionNote = (typeKey === "convention")
        ? (document.getElementById("conventioncmnt")?.value?.trim() || "")
        : "";

      const inaugurationName = (typeKey === "inauguration")
        ? (document.getElementById("InaugurationNm")?.value?.trim() || "")
        : "";

      const inaugurationNote = (typeKey === "inauguration")
        ? (document.getElementById("inaugurationcmnt")?.value?.trim() || "")
        : "";

      const hasLivestream = ["event", "convention", "inauguration"].includes(typeKey)
        ? (document.getElementById(`hasLivestreamYes_${typeKey}`)?.checked === true)
        : false;

      // TEMP PRICING FIX (remove when real pricing engine is implemented)
      // Temporary base price used only so promo discount, finalAmount,
      // and agent commission calculations produce meaningful values.
      // Discount is applied first, then commission is calculated on finalAmount.

      const pdfQrQuantity = getSelectedPdfQrQuantity_();
      const invitationLanguage = getCurrentInvitationLanguage_();

      const payload = {

        uid,
        email,

        language: invitationLanguage,
        preferredLanguage: invitationLanguage,

        category: ctx.categoryKey || "private",
        invitationType: typeKey,

        pricingPlanKey:
          document.getElementById("pricingPlanKey")?.value ||
          sessionStorage.getItem("msi_pricing_plan_key") ||
          "one_off",

        templateId: (() => {
          const fid = getActiveTemplateTargetFieldId();
          const el = fid ? document.getElementById(fid) : null;
          return (el?.value || "").trim();
        })(),

        // keep legacy "type" field, but also add canonical typeKey for new renderers
        type: (
          sessionStorage.getItem("selectedTypeKey") ||
          sessionStorage.getItem("selectedInvitationType") ||
          typeKey ||
          "wedding"
        ),

        typeKey,

        // Wedding-specific fields
        bride: (typeKey === "wedding") ? (formElements.BrideNm?.value?.trim() || "") : "",
        groom: (typeKey === "wedding") ? (formElements.BridegrmNm?.value?.trim() || "") : "",
        story: (typeKey === "wedding") ? (formElements.weddingStry?.value?.trim() || "") : "",

        // Birthday-specific fields
        birthdayName: bdayName,
        birthdayMessage: bdayNote,

        // Event-specific fields
        eventName,
        eventComment: eventNote,
        hasLivestream,

        conventionName,
        conventionComment: conventionNote,

        inaugurationName,
        inaugurationComment: inaugurationNote,

        // normalized fields for all invitation types
        name1:
          (typeKey === "event") ? eventName :
            (typeKey === "convention") ? conventionName :
              (typeKey === "inauguration") ? inaugurationName :
                (typeKey === "birthday") ? bdayName :
                  (typeKey === "wedding") ? (formElements.BrideNm?.value?.trim() || "") :
                    "",

        name2:
          (typeKey === "wedding") ? (formElements.BridegrmNm?.value?.trim() || "") :
            "",

        comment:
          (typeKey === "event") ? eventNote :
            (typeKey === "convention") ? conventionNote :
              (typeKey === "inauguration") ? inaugurationNote :
                (typeKey === "birthday") ? bdayNote :
                  (typeKey === "wedding") ? (formElements.weddingStry?.value?.trim() || "") :
                    "",


        promo: formElements.wedprmocd?.value?.trim() || "",
        pdfQrQuantity,
        pdfQrPackage: pdfQrQuantity > 0 ? "digital_with_pdf_qr" : "digital_only",
        imageMode: (typeof currentImageMode === "function") ? currentImageMode() : null,
        uploadedImageUrl: sessionStorage.getItem("uploadedImageUrl") || "",

        guestList: Array.from(
          formElements.listContainerWed?.querySelectorAll(".listItem, input, textarea") || []
        )
          .filter(el => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA"))
          .map(el => (el.value || "").trim())
          .filter(Boolean),

        events
      };

      const displayMeta = resolveInvitationMetaFromDom_(typeKey, ctx.categoryKey || "");
      applyDisplayContractToPayload_(payload, displayMeta);

      if (!payload.templateId) {
        alert(
          msiPeopleT_(
            "people.validation.choose_template_first",
            "Please choose a template first."
          )
        );
        return;
      }

      // In-flight guard
      if (window.__msiBusySubmit) {
        console.warn("[confirm] already submitting; ignoring click");
        return;
      }
      window.__msiBusySubmit = true;

      // Save draft (create/update) ONLY
      if (!window.__msiAllowSubmit) {
        console.warn("⛔️ No user consent — skipping ticket creation/update.");
        return;
      }

      const { isEditMode, editTicketId } = getEditContextFromUrl();

      let ticketId = null;
      if (isEditMode && editTicketId) {
        await updateTicketFromEditor(editTicketId, payload);
        ticketId = editTicketId;
      } else {
        const data = await submitTicketOnce(payload);
        ticketId = data.ticketId || data.duplicateOf;
      }

      if (!ticketId) throw new Error(
        msiPeopleT_(
          "people.draft.ticket_id_missing",
          "No ticket ID was returned or stored after saving the draft."
        )
      );

      if (sessionStorage.getItem("idempKey") !== draftSessionKey ||
          auth.currentUser?.uid !== user.uid) return;

      sessionStorage.setItem("finalTicketId", ticketId);

      // Mark draft saved and enable publish
      window.__msiDraftSaved = true;
      publishBtn.disabled = false;

      const pubLabel = publishBtn.dataset.originalLabel || publishBtn.textContent || msiPeopleT_("people.actions.publish_invitation", "Publish Invitation");
      publishBtn.dataset.originalLabel = pubLabel;
      publishBtn.textContent = pubLabel;

      // UX
      confirmBtn.textContent = msiPeopleT_(
        "people.actions.draft_saved",
        "Draft Saved"
      );
      setTimeout(() => {
        confirmBtn.textContent =
          originalLabel ||
          msiPeopleT_("people.actions.save_draft", "Save Draft");
        confirmBtn.disabled = false;
      }, 600);

      alert(
        msiPeopleT_(
          "people.draft.saved_message",
          "Draft saved (Ticket: {{ticketId}}). Click “Publish Invitation” after reviewing your entries.",
          { ticketId }
        )
      );

      success = true;

    } catch (err) {
      console.error("[confirmSubmit] draft save failed:", err);
      alert(
        msiPeopleT_(
          "people.draft.save_failed",
          "Draft save failed:\n{{error}}",
          { error: err?.message || err }
        )
      );
      confirmBtn.disabled = false;
      confirmBtn.textContent = originalLabel;

    } finally {
      window.__msiAllowSubmit = false;
      window.__msiBusySubmit = false;
      window.__msiWarnOnLeave = true;
      if (!success) {
        // ensure publish remains disabled unless draft truly saved
        publishBtn.disabled = !window.__msiDraftSaved;
      }
    }
  });

  // ===== B) PUBLISH =====
  publishBtn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!await requireInvitationUser() || publishBtn.disabled) return;

    // If already published, open viewer
    if (window.__msiSubmitFinalized) {
      const finalId = sessionStorage.getItem("finalTicketId");
      if (finalId) {
        const viewerUrl = `/invite/prvt-invite.html?ticket=${encodeURIComponent(finalId)}`;
        try { safeHideSummaryModal(); } catch { }
        navigateSameTabOrInline(viewerUrl);
      }
      return;
    }

    // Must save draft first
    if (!window.__msiDraftSaved) {
      alert(
        msiPeopleT_(
          "people.draft.save_first",
          "Please click “Save Draft” first. Your latest changes are not saved yet."
        )
      );
      return;
    }

    const ticketId = sessionStorage.getItem("finalTicketId");
    if (!ticketId) {
      alert(
        msiPeopleT_(
          "people.draft.not_found",
          "No draft ticket was found. Please click “Save Draft” first."
        )
      );
      window.__msiDraftSaved = false;
      publishBtn.disabled = true;
      return;
    }

    const ok = confirm(
      msiPeopleT_(
        "people.publish.confirm",
        "Publish this invitation now?\n\nAfter publishing:\n- Guests can access the invitation homepage\n- The RSVP page becomes available\n\nYou can still edit the invitation later from your admin page.\nThe invitation will be hidden after the preview period ends and unlocked once payment is made."
      )
    );
    if (!ok) return;

    publishBtn.disabled = true;
    const original = publishBtn.textContent;
    publishBtn.textContent = msiPeopleT_("people.actions.publishing", "Publishing…");

    try {
      const success = await publishOnceSameTicket(ticketId);
      if (!success) {
        publishBtn.disabled = false;
        publishBtn.textContent = original;
        return;
      }

      markPublishedTicketSession_();
      window.__msiSubmitFinalized = true;

      // Optional: disable re-entry
      confirmBtn.disabled = true;
      formElements.submitWedBtn && (formElements.submitWedBtn.disabled = true);

      publishBtn.textContent = msiPeopleT_("people.actions.published", "Published");
      alert(
        msiPeopleT_(
          "people.publish.success",
          "Published successfully (Ticket: {{ticketId}}).",
          { ticketId }
        )
      );

    } catch (err) {
      console.error("[publish] failed:", err);

      const msg = String(err?.message || err || "");
      const status = Number(err?.status || err?.code || 0);

      const isAlreadyFinalized =
        status === 409 || /invitation finalized/i.test(msg);

      if (isAlreadyFinalized) {
        markPublishedTicketSession_();
        window.__msiSubmitFinalized = true;

        const finalId = sessionStorage.getItem("finalTicketId") || ticketId;
        const lastPublishedUrl = sessionStorage.getItem("lastPublishedUrl") || "";

        publishBtn.textContent = msiPeopleT_("people.actions.published", "Published");
        publishBtn.disabled = false;

        // Optional: keep the draft button from being used as a re-publish path
        confirmBtn.disabled = true;
        formElements.submitWedBtn && (formElements.submitWedBtn.disabled = true);

        try { safeHideSummaryModal(); } catch { }

        alert(
          msiPeopleT_(
            "people.publish.already_published",
            "This invitation was already published earlier.\n\nThe existing published invitation will now be opened."
          )
        );

        if (lastPublishedUrl) {
          navigateSameTabOrInline(lastPublishedUrl);
          return;
        }

        if (finalId) {
          const viewerUrl = `/invite/prvt-invite.html?ticket=${encodeURIComponent(finalId)}`;
          navigateSameTabOrInline(viewerUrl);
          return;
        }

        return;
      }

      alert(
        msiPeopleT_(
          "people.publish.failed",
          "Publish failed:\n{{error}}",
          { error: msg }
        )
      );
      publishBtn.disabled = !window.__msiDraftSaved;
      publishBtn.textContent = original;
    }
  });
})();



// ==================== END DOM #3 — FINAL CONFIRM SUBMIT ====================
// ==================== END DOM #3 — SUMMARY / FINAL SUBMIT ====================




/* ============================================================================
   UPLOAD: single binding + spinner + progress (v9 modular, same app instance)
   What this does:
   - Binds #fileInput exactly once (guards with __msi_bound).
   - Uses your initialized Firebase app from /modules/firebase-init.js.
   - Starts the tiny inline spinner next to the file box while uploading.
   - Streams progress to the optional <progress> + label.
   - On success: saves the download URL in sessionStorage + updates #uploadPreview.
   - On any error: shows alert, stops spinner, leaves UI usable.
   ============================================================================ */

// Small helper to toggle the tiny inline spinner beside the file input
function setUploadSpinnerVisible(on) {
  const sp = document.getElementById("uploadSpinner");
  if (!sp) return;
  sp.classList.toggle("d-none", !on);
}

// Small helper for the optional progress UI (safe if missing)
function getUploadProgressUI() {
  const root = document.querySelector(".msi-upload-progress");
  const bar = document.getElementById("msiUploadProgress");
  const label = document.getElementById("msiUploadLabel");
  return root ? {
    show: () => { root.style.display = "block"; },
    hide: () => { root.style.display = "none"; },
    set: (pct, text) => {
      if (bar) bar.value = Math.max(0, Math.min(100, pct | 0));
      if (label) label.textContent = text ?? `${pct | 0}%`;
    }
  } : { show() { }, hide() { }, set() { } };
}

/* ::::::::::: UPLOAD IMAGE TREATMENT :::::::::::
fetches the uploaded hero image URL again,
turns it into a buffer/base64 payload,
and passes it into the Slides/GAS renderer, 
which makes large or awkward images expensive even when the file size looks “reasonable.

This solves real image size issue at the source:
large/high-dimension images no longer reach Storage unchanged
the backend receives much smaller, more renderer-friendly image inputs
your PDF worker no longer has to fetch and base64-encode oversized hero images for GAS as often
*/

function loadImageFromFile_(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(
        new Error(
          msiPeopleT_(
            "people.upload.read_failed",
            "Could not read the image."
          )
        )
      );
    };

    img.src = url;
  });
}

const MSI_UPLOAD_IMAGE_RULES_ = Object.freeze({
  /*
   * User-uploaded hero images are normalized before Storage upload.
   *
   * Why:
   * - templates can display smaller than the source image
   * - large images slow PDF/GAS generation
   * - Storage should receive a predictable, renderer-friendly asset
   */
  maxOriginalMB: 10,

  // Reject extremely huge camera/design files before canvas processing gets risky.
  maxSourceMegapixels: 36,

  // Final uploaded image: longest side will not exceed this.
  // 1200px is enough for invitation display and PDF while staying fast.
  maxDimension: 1200,

  // Final Storage object should normally stay below this.
  maxFinalBytes: 700 * 1024,

  outputType: "image/jpeg",

  // Start high, reduce only if needed.
  startQuality: 0.84,
  minQuality: 0.58,
  qualityStep: 0.08,

  // Transparent PNG/WebP areas become white in JPG.
  background: "#ffffff",
});

async function normalizeInvitationImage_(file, opts = {}) {
  const cfg = {
    ...MSI_UPLOAD_IMAGE_RULES_,
    ...(opts || {}),
  };

  if (!file) {
    throw new Error(
      msiPeopleT_(
        "people.upload.no_file_selected",
        "No image file was selected."
      )
    );
  }

  if (file.size > cfg.maxOriginalMB * 1024 * 1024) {
    throw new Error(
      msiPeopleT_(
        "people.upload.original_too_large",
        "The image must be under {{maxMB}} MB before processing.",
        { maxMB: cfg.maxOriginalMB }
      )
    );
  }

  const img = await loadImageFromFile_(file);

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  if (!srcW || !srcH) {
    throw new Error(
      msiPeopleT_(
        "people.upload.dimensions_unknown",
        "The image dimensions could not be determined."
      )
    );
  }

  const sourceMegapixels = (srcW * srcH) / 1_000_000;

  if (sourceMegapixels > cfg.maxSourceMegapixels) {
    throw new Error(
      msiPeopleT_(
        "people.upload.megapixels_too_large",
        "The image is too large to process safely. Please use an image below {{maxMegapixels}} megapixels.",
        { maxMegapixels: cfg.maxSourceMegapixels }
      )
    );
  }

  /*
   * Shrink-to-fit rule:
   * - never stretch small images upward
   * - only shrink images whose longest side is above maxDimension
   * - preserve original aspect ratio
   */
  const scale = Math.min(1, cfg.maxDimension / Math.max(srcW, srcH));
  const outW = Math.max(1, Math.round(srcW * scale));
  const outH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    throw new Error(
      msiPeopleT_(
        "people.upload.canvas_failed",
        "Could not create the image-processing canvas."
      )
    );
  }

  // Good downscaling quality in browsers that support it.
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // JPEG has no transparency. Fill transparent areas with white.
  ctx.fillStyle = cfg.background;
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(img, 0, 0, outW, outH);

  async function canvasToBlob_(quality) {
    return await new Promise((resolve) => {
      canvas.toBlob(resolve, cfg.outputType, quality);
    });
  }

  let quality = cfg.startQuality;
  let blob = null;

  while (quality >= cfg.minQuality) {
    blob = await canvasToBlob_(quality);

    if (!blob) {
      throw new Error(
        msiPeopleT_(
          "people.upload.processing_failed",
          "Image processing failed."
        )
      );
    }

    if (blob.size <= cfg.maxFinalBytes) {
      break;
    }

    quality = Number((quality - cfg.qualityStep).toFixed(2));
  }

  if (!blob) {
    throw new Error(
      msiPeopleT_(
        "people.upload.processing_failed",
        "Image processing failed."
      )
    );
  }

  if (blob.size > cfg.maxFinalBytes) {
    throw new Error(
      msiPeopleT_(
        "people.upload.processed_too_large",
        "The processed image is still too large ({{sizeKB}} KB). Please use a smaller image.",
        { sizeKB: Math.round(blob.size / 1024) }
      )
    );
  }

  return {
    blob,
    width: outW,
    height: outH,
    mime: cfg.outputType,
    ext: "jpg",
    size: blob.size,
    originalWidth: srcW,
    originalHeight: srcH,
    originalSize: file.size,
    qualityUsed: quality,
    wasResized: outW !== srcW || outH !== srcH,
  };
}


/**
 * Bind file upload once.
 * - Requires your /modules/firebase-init.js to export { app } with the same config (appspot.com bucket).
 * - Does NOT attempt auth; we assume you’re already signed in (as you said).
 */
async function bindFileUploadOnce() {
  const input = document.getElementById("fileInput");
  const preview = document.getElementById("uploadPreview");
  if (!input || input.__msi_bound) return;
  input.__msi_bound = true;

  // Import Firebase pieces only when needed (saves a little time on first paint)
  const [{ app }] = await Promise.all([
    import("/modules/firebase-init.js")
  ]);
  const { getStorage, ref, uploadBytesResumable, getDownloadURL } =
    await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js");

  // Use the default bucket from your app config (appspot.com). Don’t override with firebasestorage.app
  const storage = getStorage(app);

  input.addEventListener("change", async (e) => {


    const file = e.target.files?.[0];
    if (!file) return;
    const user = await requireInvitationUser();
    if (!user) {
      input.value = "";
      return;
    }
    if (input.files?.[0] !== file) return;

    const fileName = String(file.name || "").toLowerCase().trim();
    const mime = String(file.type || "").toLowerCase().trim();

    const allowedMime = /^image\/(png|jpe?g|webp)$/i.test(mime);
    const allowedExt = /\.(png|jpe?g|webp)$/i.test(fileName);
    const isSvg = mime === "image/svg+xml" || /\.svg$/i.test(fileName);
    const isGif = mime === "image/gif" || /\.gif$/i.test(fileName);

    if (isSvg || isGif || !allowedMime || !allowedExt) {
      input.value = "";
      if (preview) {
        preview.removeAttribute("src");
        preview.style.display = "none";
      }
      alert(
        msiPeopleT_(
          "people.upload.invalid_format",
          "Please upload a PNG, JPG, JPEG, or WEBP image. GIF and SVG are not supported."
        )
      );
      return;
    }

    let processed;
    try {
      processed = await normalizeInvitationImage_(file);
    } catch (err) {
      input.value = "";
      sessionStorage.removeItem("uploadedImageUrl");
      sessionStorage.removeItem("uploadedImageMeta");

      if (preview) {
        preview.removeAttribute("src");
        preview.style.display = "none";
      }

      alert(
        err.message ||
        msiPeopleT_(
          "people.upload.processing_failed",
          "Image processing failed."
        )
      );
      return;
    }

    console.log("[UPLOAD] image normalized:", {
      originalWidth: processed.originalWidth,
      originalHeight: processed.originalHeight,
      originalKB: Math.round(processed.originalSize / 1024),
      finalWidth: processed.width,
      finalHeight: processed.height,
      finalKB: Math.round(processed.size / 1024),
      qualityUsed: processed.qualityUsed,
      wasResized: processed.wasResized,
    });

    if (preview) {
      const previewUrl = URL.createObjectURL(processed.blob);
      preview.onload = () => {
        try {
          URL.revokeObjectURL(previewUrl);
        } catch { }
      };
      preview.src = previewUrl;
      preview.style.display = "block";
    }

    if (auth.currentUser?.uid !== user.uid || input.files?.[0] !== file) return;

    // Safer filename (optional)
    const baseName = String(file.name || "upload").replace(/\.[^.]+$/, "");
    const safeBaseName = baseName.replace(/[^\w.\-() ]+/g, "_") || "upload";
    const safeName = `${safeBaseName}-${processed.width}x${processed.height}.jpg`;

    const objectPath = `private/customer-img-upld/${user.uid}/${Date.now()}-${safeName}`;

    const storageRef = ref(storage, objectPath);

    //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

    // Visuals on
    const ui = getUploadProgressUI();
    ui.show();
    ui.set(
      0,
      msiPeopleT_("people.upload.starting", "Starting…")
    );
    setUploadSpinnerVisible(true);

    try {
      // Stream upload with progress
      await new Promise((resolve, reject) => {
        // upload the normalized image, not the user’s original file.
        const task = uploadBytesResumable(storageRef, processed.blob, { contentType: processed.mime });

        task.on("state_changed",
          snap => {
            const pct = Math.round(100 * snap.bytesTransferred / (snap.totalBytes || 1));
            ui.set(
              pct,
              msiPeopleT_(
                "people.upload.uploading_progress",
                "Uploading… {{percent}}%",
                { percent: pct }
              )
            );
          },
          err => reject(err),
          () => resolve()
        );
      });

      // Get the final URL
      const url = await getDownloadURL(storageRef);

      if (auth.currentUser?.uid !== user.uid || input.files?.[0] !== file) return;

      // Persist for your later use (summary/modal/sheet)
      sessionStorage.setItem("uploadedImageUrl", url);

      sessionStorage.setItem(
        "uploadedImageMeta",
        JSON.stringify({
          width: processed.width,
          height: processed.height,
          size: processed.size,
          mime: processed.mime,
          originalWidth: processed.originalWidth,
          originalHeight: processed.originalHeight,
          originalSize: processed.originalSize,
          qualityUsed: processed.qualityUsed,
          wasResized: processed.wasResized,
        })
      );

      // Show preview
      if (preview) {
        preview.src = url;
        preview.style.display = "block";
      }

      ui.set(
        100,
        msiPeopleT_("people.upload.uploaded", "Uploaded ✓")
      );
    } catch (err) {
      console.log("UPLOAD uid=", user?.uid, "bucket=", storage.app?.options?.storageBucket, "path=", objectPath);
      console.error("[Upload] Failed:", err);
      alert(
        msiPeopleT_(
          "people.upload.upload_failed",
          "Upload failed. Please try again."
        )
      );
    } finally {
      // Always stop the small spinner and leave UI in a sane state
      setUploadSpinnerVisible(false);
      // Keep the progress visible for a moment; optional auto-hide:
      // setTimeout(() => ui.hide(), 1200);
    }
  });
}

// Call once after the DOM exists. Put this near the end of people.js (or in DOM #2 after nodes exist).
document.addEventListener("DOMContentLoaded", () => {
  // Hard reset the tiny spinner on every load
  setUploadSpinnerVisible(false);
  // Bind the upload once
  bindFileUploadOnce();
});

///::::::::::::::::::::End  single binding + spinner + progress (v9 modular, same app instance)  ::::::::::::::::

//::::::::::so the red border clears when users type:
document.getElementById("listContainerWed")?.addEventListener("input", (e) => {
  const t = e.target;
  if (t && t.classList && t.classList.contains("is-invalid")) {
    if (String(t.value || "").trim()) t.classList.remove("is-invalid");
  }
});
//::::::::::::::::::::::::::::::::::::::::::::::

// Show/hide ONLY the file controls, not the radios
// Show/hide ONLY the file-upload controls (and the "Upload your image" label),
// not the image-upload Yes/No radios.

function setFileControlsVisible(on) {
  const section2 = document.getElementById("section2");
  const phase2 = document.getElementById("phase2Container");

  const wrapper = document.getElementById("fileUploadWrapper");
  const row = document.getElementById("fileInputRow");
  const guide = document.getElementById("uploadGuideText");

  const input = document.getElementById("fileInput");
  const preview = document.getElementById("uploadPreview");
  const label = document.querySelector('label[for="fileInput"]');
  const spinner = document.getElementById("uploadSpinner");

  if (on) {
    [section2, phase2].filter(Boolean).forEach(el => {
      el.classList.remove("d-none");
      el.removeAttribute?.("hidden");
      el.style.setProperty("display", "block", "important");
    });
  }

  // Important: spinner is NOT part of the upload controls visibility.
  // It should only show during actual upload.
  const parts = [wrapper, row, guide, label, input, preview].filter(Boolean);

  parts.forEach(el => {
    el.classList.toggle("d-none", !on);
    el.removeAttribute?.("hidden");
    el.style.setProperty("display", on ? "block" : "none", "important");
  });

  if (spinner) {
    spinner.classList.add("d-none");
    spinner.style.setProperty("display", "none", "important");
  }

  if (input) {
    const isEditMode =
      (new URLSearchParams(location.search).get("mode") || "").toLowerCase() === "edit";

    const hasExistingImage =
      !!String(sessionStorage.getItem("uploadedImageUrl") || "").trim();

    input.disabled = !on;
    input.required = !!on && !isEditMode && !hasExistingImage;

    if (!on) input.value = "";
  }

  console.log("[UPLOAD-UI] setFileControlsVisible:", {
    on,
    hasWrapper: !!wrapper,
    hasInput: !!input,
    inputDisabled: input?.disabled,
    inputRequired: input?.required,
    spinnerHidden: true,
  });
}


function isEditModePage_() {
  const p = new URLSearchParams(location.search);
  return String(p.get("mode") || "").toLowerCase() === "edit";
}

function getEditTicketForUploadUi_() {
  return (
    window.__msiEditCtx?.raw ||
    window.__msiEditCtx?.ticket ||
    window.__msiEditTicket ||
    null
  );
}

function isUserImageTicket_(ticket) {
  const form = ticket?.form || {};
  const assets = ticket?.assets || {};

  const mode = String(
    form.imageMode ||
    ticket?.imageMode ||
    assets.imageMode ||
    ""
  ).trim().toLowerCase();

  // Explicit ticket mode wins.
  if (mode === "user" || mode === "usr") return true;
  if (mode === "msi" || mode === "mis" || mode === "core" || mode === "default") return false;

  const templateId = String(
    ticket?.templateId ||
    form.templateId ||
    window.__msiEditCtx?.templateId ||
    ""
  ).toLowerCase();

  if (templateId.includes("usr")) return true;
  if (templateId.includes("msi") || templateId.includes("mis")) return false;

  // Only trust ticket data here. Do NOT use sessionStorage.
  const existingTicketImage = String(
    assets.uploadedImageUrl ||
    assets.userImageUrl ||
    assets.customImageUrl ||
    form.uploadedImageUrl ||
    form.userImageUrl ||
    ticket?.uploadedImageUrl ||
    ticket?.userImageUrl ||
    ""
  ).trim();

  return !!existingTicketImage;
}



function getExistingUserImageUrlFromTicket_(ticket) {
  const form = ticket?.form || {};
  const assets = ticket?.assets || {};

  return String(
    assets.uploadedImageUrl ||
    assets.userImageUrl ||
    assets.heroImageUrl ||
    assets.imageUrl ||
    assets.customImageUrl ||
    form.uploadedImageUrl ||
    form.userImageUrl ||
    form.heroImageUrl ||
    ticket?.uploadedImageUrl ||
    ticket?.userImageUrl ||
    ""
  ).trim();
}




function forceUsrUploadUiForEdit_() {
  if (!isEditModePage_()) return false;

  const ticket = getEditTicketForUploadUi_();

  // If ticket is not ready yet, let the retry scheduler try again.
  if (!ticket) {
    console.log("[EDIT-UPLOAD] ticket not ready yet");
    return false;
  }

  if (!isUserImageTicket_(ticket)) {
    console.log("[EDIT-UPLOAD] not a USR/user-image ticket");

    sessionStorage.setItem("msi_image_mode", "mis");
    sessionStorage.removeItem("uploadedImageUrl");

    setFileControlsVisible(false);

    const input = document.getElementById("fileInput");
    if (input) {
      input.required = false;
      input.disabled = true;
      input.value = "";
    }

    const preview = document.getElementById("uploadPreview");
    if (preview) {
      preview.removeAttribute("src");
      preview.classList.add("d-none");
      preview.style.setProperty("display", "none", "important");
    }

    return true;
  }

  const form = ticket?.form || {};
  const assets = ticket?.assets || {};

  const existingImageUrl = getExistingUserImageUrlFromTicket_(ticket);

  sessionStorage.setItem("msi_image_mode", "user");

  if (existingImageUrl) {
    sessionStorage.setItem("uploadedImageUrl", existingImageUrl);
  }

  // Make main form phase visible.
  document.getElementById("section2")?.classList.remove("d-none");
  document.getElementById("section2")?.style.setProperty("display", "block", "important");

  document.getElementById("phase1Container")?.classList.add("d-none");
  document.getElementById("phase1Container")?.style.setProperty("display", "none", "important");

  document.getElementById("phase2Container")?.classList.remove("d-none");
  document.getElementById("phase2Container")?.style.setProperty("display", "block", "important");

  // Show file upload controls.
  setFileControlsVisible(true);

  const input = document.getElementById("fileInput");

  if (input) {
    input.disabled = false;

    // USR image is mandatory.
    // Existing uploaded image satisfies the requirement.
    // If the ticket has no existing image URL, the host must upload one.
    input.required = !existingImageUrl;
  }

  // Lock the original choice but preserve visual state.
  const yes = document.getElementById("radioUseImageYes_wed");
  const no = document.getElementById("radioUseImageNo_wed");

  if (yes) {
    yes.checked = true;
    yes.disabled = true;
  }

  if (no) {
    no.checked = false;
    no.disabled = true;
  }

  // Optional preview of the already-uploaded image.
  const preview = document.getElementById("uploadPreview");
  if (preview && existingImageUrl) {
    preview.src = existingImageUrl;
    preview.classList.remove("d-none");
    preview.style.setProperty("display", "block", "important");
  }

  try {
    if (typeof bindFileUploadOnce === "function") {
      bindFileUploadOnce();
    }
  } catch (e) {
    console.warn("[EDIT-UPLOAD] bindFileUploadOnce failed:", e);
  }

  console.log("[EDIT-UPLOAD] USR upload UI restored:", {
    existingImageUrl: !!existingImageUrl,
    fileInputVisible: getComputedStyle(document.getElementById("fileInput")).display,
  });

  return true;
}

function scheduleUsrUploadUiRestoreForEdit_() {
  if (!isEditModePage_()) return;

  if (window.__msiEditUploadRestoreScheduled === true) {
    // Still do one immediate attempt, but avoid scheduling duplicate timer batches.
    try {
      forceUsrUploadUiForEdit_();
    } catch (e) {
      console.warn("[EDIT-UPLOAD] immediate restore retry failed:", e);
    }
    return;
  }

  window.__msiEditUploadRestoreScheduled = true;

  [0, 100, 300, 700, 1200, 2000].forEach(delay => {
    setTimeout(() => {
      try {
        forceUsrUploadUiForEdit_();
      } catch (e) {
        console.warn("[EDIT-UPLOAD] restore attempt failed:", e);
      }
    }, delay);
  });

  requestAnimationFrame(() => {
    try {
      forceUsrUploadUiForEdit_();
    } catch (e) {
      console.warn("[EDIT-UPLOAD] RAF restore failed:", e);
    }
  });
}

document.addEventListener("DOMContentLoaded", scheduleUsrUploadUiRestoreForEdit_);


// 4) Optional: a quick tester to clear picker flags (run from DevTools when needed)

window.__msiResetPickerFlags = function () {
  sessionStorage.removeItem("templateSelected");
  sessionStorage.removeItem("selectedTemplateId");
  sessionStorage.removeItem("selectedTemplateHtml");
  sessionStorage.removeItem("selectedTemplateImage");
  sessionStorage.removeItem("templateTargetFieldId");
  sessionStorage.removeItem("selectedTemplateGroup");
  sessionStorage.removeItem("msi_image_mode");
  sessionStorage.removeItem("uploadedImageUrl");
  sessionStorage.removeItem("msi_phase");
  sessionStorage.removeItem("finalTicketId");
  sessionStorage.removeItem("lastPublishedUrl");

  if (typeof startNewTicketSession === "function") {
    startNewTicketSession();
  }

  console.log("[MSI] Picker/session flags cleared. Refresh the page to restart cleanly.");
};

console.groupEnd();



// ---- AUTHORITATIVE guest dropdown toggle ----
document.addEventListener("DOMContentLoaded", () => {
  const yes = document.getElementById("radioYesInvtWed");
  const no = document.getElementById("radioNoInvtWed");
  const block = document.getElementById("guestFormBlockWed");
  const num = document.getElementById("numDropdownWed");
  const list = document.getElementById("listContainerWed");

  if (!block) { console.warn("[GUEST] #guestFormBlockWed missing"); return; }

  /**
  // Wire both change and click so labels/UX variations still fire it
  yes?.addEventListener("change", apply);
  no ?.addEventListener("change",  apply);
  yes?.addEventListener("click",  apply);
  no ?.addEventListener("click",   apply);

  // Initial + two follow-up ticks in case other code flips it right after load
  apply();
  setTimeout(apply, 0);
  requestAnimationFrame(apply);
 */

  // ✅ Replace with your working guest handler instead:
  const onGuestToggle = () => {
    showGuestsStrong?.(!!document.getElementById("radioYesInvtWed")?.checked);
  };

  yes?.addEventListener("change", onGuestToggle);
  no?.addEventListener("change", onGuestToggle);
  yes?.addEventListener("click", onGuestToggle);
  no?.addEventListener("click", onGuestToggle);

  // Initialize once
  onGuestToggle();

});



// ===================== FOOTER ENFORCER — GUEST VISIBILITY ======================
(function msiInstallGuestFooter() {
  // Ensure CSS override exists
  if (!document.getElementById("msi-guest-css")) {
    const st = document.createElement("style");
    st.id = "msi-guest-css";
    st.textContent = `
      body.msi-guests-on #guestFormBlockWed { display:block !important; }
      body.msi-guests-on #guestFormBlockWed.d-none { display:block !important; }
    `;
    // document.head.appendChild(st);
  }

  function applyBodyClassFromRadio() {
    const yes = document.getElementById("radioYesInvtWed");
    document.body.classList.toggle("msi-guests-on", !!yes?.checked);
  }

  // Run once now, and on the next two ticks to beat late scripts
  applyBodyClassFromRadio();
  setTimeout(applyBodyClassFromRadio, 0);
  requestAnimationFrame(applyBodyClassFromRadio);

  // Wire listeners (in case DOM #2 wiring was skipped or raced)
  const yes = document.getElementById("radioYesInvtWed");
  const no = document.getElementById("radioNoInvtWed");
  yes?.addEventListener("change", applyBodyClassFromRadio);
  no?.addEventListener("change", applyBodyClassFromRadio);
  yes?.addEventListener("click", applyBodyClassFromRadio);
  no?.addEventListener("click", applyBodyClassFromRadio);

  // If enforcePhase2 runs, let it ask us to re-sync
  window.__msiGuestApply = applyBodyClassFromRadio;

  // As a belt-and-suspenders: if any script re-hides, re-apply the class
  const mo = new MutationObserver(() => {
    applyBodyClassFromRadio();
  });
  mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
})();

// MSI creation availability. Existing edits keep their normal ownership checks.
function msiCreationMessage_() {
  const messages = {
    en: "Maintenance in progress. Invitation creation is temporarily unavailable. Please try again later.",
    it: "Manutenzione in corso. Al momento non è possibile creare inviti. Riprova più tardi.",
    de: "Wartungsarbeiten laufen. Derzeit können keine Einladungen erstellt werden. Bitte versuchen Sie es später erneut.",
    fr: "Maintenance en cours. La création d’invitations est temporairement indisponible. Veuillez réessayer plus tard.",
    es: "Mantenimiento en curso. Por el momento no se pueden crear invitaciones. Inténtalo más tarde.",
    ar: "أعمال الصيانة جارية. لا يمكن إنشاء دعوات مؤقتًا. يُرجى المحاولة لاحقًا.",
    he: "מתבצעות עבודות תחזוקה. כרגע אי אפשר ליצור הזמנות. נא לנסות שוב מאוחר יותר.",
    ja: "メンテナンス中のため、現在招待状を作成できません。しばらくしてからもう一度お試しください。",
    ru: "Ведутся технические работы. Создание приглашений временно недоступно. Попробуйте позже.",
    sw: "Matengenezo yanaendelea. Kwa sasa huwezi kuunda mialiko. Tafadhali jaribu tena baadaye.",
    zh: "系统维护中，暂时无法创建邀请函。请稍后再试。"
  };
  return messages[getCurrentInvitationLanguage_()] || messages.en;
}
(() => {
  const form = document.getElementById("customerForm");
  const notice = document.getElementById("msiCreationNotice");
  if (!form || !notice) return;
  const p = new URLSearchParams(location.search);
  const edit = (p.get("mode")||"").toLowerCase()==="edit" &&
    (p.get("ticket")?.trim() || p.get("ticketId")?.trim());
  let generation = 0;
  function show(open, pending=false) {
    if (open) msiFreshEntry_?.();
    form.toggleAttribute("data-msi-wait", !open);
    form.inert = !open;
    notice.hidden = open;
    notice.textContent = open ? "" : pending ? "…" : msiCreationMessage_();
  }
  if (edit) { show(true); return; }
  async function check(user) {
    const current = ++generation;
    show(false,true);
    if (!user) { notice.hidden=true; return; }
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(), 20000);
    let ok = false;
    try {
      const [id, token] = await Promise.all([user.getIdToken(), getAppCheckTokenSafe_()]);
      if (!id || !token || current!==generation) return;
      const response = await fetch(getFnBase()+"/submitTicketIdempotentV2?availability=1", {
        method:"POST", cache:"no-store", signal:controller.signal,
        headers:{"Content-Type":"application/json","Authorization":"Bearer "+id,"X-Firebase-AppCheck":token},
        body:JSON.stringify({checkInvitationAvailability:true})
      });
      ok = response.ok && (await response.json()).available === true;
    } catch { ok=false; }
    finally { clearTimeout(timer); if (current===generation) show(ok); }
  }
  onAuthStateChanged(auth,check,()=>show(false));
  window.addEventListener("pageshow",e=>{ if(e.persisted) check(auth.currentUser); });
  document.getElementById("languageSwitcher")?.addEventListener("change",()=>setTimeout(()=>{
    if(!notice.hidden && notice.textContent!=="…") notice.textContent=msiCreationMessage_();
  },0));
})();
