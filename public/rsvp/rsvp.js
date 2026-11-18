// public/rsvp/rsvp.js
// RSVP page logic (Private/Corporate share-able). Drop-in replacement (v3).
//
// Fixes in v3:
// - Persist event attendance fields even when attending="no" (store empty arrays, not null).
// - Add invitation names to payload (wedding bride/groom; otherwise single name best-effort).
// - Keep multi-event checkbox UI (only shown when ticket.form.events.length > 1).

import {
  app,
  appCheck
} from "../modules/firebase-init.js";

// ADD — RSVP ticket data now comes from the protected
// getPublicInvitation backend instead of direct RTDB reads.

import {
  getToken as getAppCheckToken
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";

// --------------------------------------------------------------------
// 0. Constants / environment
// --------------------------------------------------------------------
const COUNTRY_JSON_URL = "/databases/cntry-cty.json";
const COUNTRY_SELECT_ID = "guestCountry";
const CITY_SELECT_ID = "guestCity";
const NOTIFY_SELECT_ID = "rsvpNotifyChoice";

// ADD — No direct RTDB connection is required by the public RSVP page.

// --------------------------------------------------------------------
// 0b. RSVP i18n helpers
// --------------------------------------------------------------------
const RSVP_RTL_LANGS = new Set(["ar", "he", "fa", "ur"]);

function currentRsvpLang() {
  const raw =
    window.i18next?.resolvedLanguage ||
    window.i18next?.language ||
    document.documentElement.lang ||
    "en";
  return String(raw || "en").split("-")[0].toLowerCase();
}

function interpolateFallback_(text, vars = {}) {
  return String(text || "").replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_, key) =>
    vars[key] == null ? "" : String(vars[key])
  );
}

function t(key, fallback, vars = {}) {
  try {
    if (window.i18next && typeof window.i18next.t === "function") {
      const translated = window.i18next.t(key, {
        ...vars,
        defaultValue: fallback,
      });
      if (translated && translated !== key) return String(translated);
    }
  } catch (err) {
    console.warn("[RSVP] i18n lookup failed:", key, err);
  }
  return interpolateFallback_(fallback, vars);
}

function escapeHtml_(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function applyRsvpLanguageDirection() {
  const lang = currentRsvpLang();
  document.documentElement.lang = lang || "en";
  document.documentElement.dir = RSVP_RTL_LANGS.has(lang) ? "rtl" : "ltr";
}

function isCorporatePageMode_() {
  return String(document.body?.dataset?.rsvpMode || "").toLowerCase().trim() === "corporate";
}

function renderStaticDocumentTitle() {
  document.title = isCorporatePageMode_()
    ? t("rsvp.corporate.page_title", "RSVP – Corporate Invitation")
    : t("rsvp.private.page_title", "RSVP – Private Invitation");
}

function setSelectPlaceholder_(selectEl, key, fallback) {
  if (!selectEl) return;
  selectEl.innerHTML = "";
  const opt = document.createElement("option");
  opt.value = "";
  opt.selected = true;
  opt.disabled = true;
  opt.textContent = t(key, fallback);
  selectEl.appendChild(opt);
}

function wireLanguageSwitcherFallback_() {
  const select = document.getElementById("languageSwitcher");
  if (!select || select.dataset.rsvpI18nFallbackBound === "1") return;

  select.dataset.rsvpI18nFallbackBound = "1";
  const syncValue = () => {
    const lang = currentRsvpLang();
    if (lang && Array.from(select.options).some((o) => o.value === lang)) {
      select.value = lang;
    }
  };

  syncValue();

  select.addEventListener("change", () => {
    const lang = String(select.value || "en").trim();
    if (!lang || !window.i18next || typeof window.i18next.changeLanguage !== "function") return;
    window.i18next.changeLanguage(lang).catch((err) =>
      console.warn("[RSVP] language change failed:", err)
    );
  });

  if (window.i18next && typeof window.i18next.on === "function") {
    window.i18next.on("languageChanged", syncValue);
  }
}

function bindRsvpLanguageRefresh_(callback) {
  if (typeof callback !== "function") return;

  let bound = false;
  const tryBind = () => {
    if (bound || !window.i18next || typeof window.i18next.on !== "function") return;
    bound = true;
    window.i18next.on("languageChanged", callback);
    window.i18next.on("loaded", callback);
  };

  tryBind();
  window.setTimeout(tryBind, 250);
}


// Choose Cloud Functions base per host
const host = window.location.hostname || "";
const isLocalhost = host === "localhost" || host === "127.0.0.1";
const FUNCTIONS_BASE =
  isLocalhost || host.includes("myspecialinvitation-dev")
    ? "https://europe-west1-myspecialinvitation-dev.cloudfunctions.net"
    : "https://europe-west1-myspecialinvitation-1c8dd.cloudfunctions.net";

// --------------------------------------------------------------------
// 1. Small helpers
// --------------------------------------------------------------------
function normalizeEmail(e) {
  return String(e || "").trim().toLowerCase();
}

function showFatal(message) {
  const safeMessage =
    String(
      message ||
      "This invitation is not available."
    ).trim();

  console.error(
    "[RSVP] " + safeMessage
  );


  // ADD — Never leave a usable RSVP form visible after
  // invitation validation/loading has failed.
  const container =
    document.getElementById(
      "rsvpContainer"
    );

  if (container) {
    container.style.display =
      "none";
  }


  // ADD — Hide corporate branding if present.
  const corporateLogo =
    document.getElementById(
      "corporateLogo"
    );

  if (corporateLogo) {
    corporateLogo.style.display =
      "none";
  }


  // ADD — Replace the normal/loading title with
  // the actual fatal-access message.
  const title =
    document.getElementById(
      "rsvpTitle"
    );

  if (title) {
    title.textContent =
      safeMessage;
  }


  alert(safeMessage);
}

function getTicketIdFromUrl() {
  const pickFrom = (raw) => {
    const s = String(raw || "").replace(/^[?#]/, "");
    if (!s) return "";
    const p = new URLSearchParams(s);

    return (
      p.get("ticket") ||
      p.get("ticketId") ||
      p.get("id") ||
      p.get("tid") ||
      ""
    );
  };

  // 1) Query string
  let id = pickFrom(location.search);

  // 2) Hash: /rsvp/...#ticket=T-123
  if (!id) id = pickFrom(location.hash);

  // 3) Path segment: /rsvp/.../T-123
  if (!id) {
    const m = String(location.pathname || "").match(/(T-[A-Za-z0-9_-]+)/);
    if (m) id = m[1];
  }

  // 4) Referrer (common when coming from the invite page but the RSVP link missed params)
  if (!id && document.referrer) {
    try {
      const u = new URL(document.referrer);
      id = pickFrom(u.search) || pickFrom(u.hash);
      if (!id) {
        const m = String(u.pathname || "").match(/(T-[A-Za-z0-9_-]+)/);
        if (m) id = m[1];
      }
    } catch {}
  }

  // 5) SessionStorage (works for same-device flows)
  if (!id) {
    try {
      id =
        (sessionStorage.getItem("ticket") ||
          sessionStorage.getItem("ticketId") ||
          sessionStorage.getItem("lastTicketId") ||
          "") || "";
    } catch {}
  }

  id = String(id || "").trim();

  // Normalize (extract T-... token if embedded inside other text)
  if (id && id.includes("T-")) {
    const m = id.match(/T-[A-Za-z0-9_-]+/);
    if (m) id = m[0];
  }

  if (!id) return null;

  // Make URL deterministic if the page was opened without ?ticket=
  try {
    const cur = new URL(location.href);
    if (!cur.searchParams.get("ticket")) {
      cur.searchParams.set("ticket", id);
      history.replaceState({}, "", cur.toString());
    }
  } catch {}

  return id;
}

function pickFirstString(obj, keys) {
  for (const k of keys) {
    const v = obj?.[k];
    if (v == null) continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return "";
}

// Best-effort: infer invitation names from ticket.form
function deriveInvitationNames(ticket) {
  const type = String(ticket?.invitationType || ticket?.type || "").toLowerCase();
  const form = ticket?.form || {};

  // wedding: prefer bride/groom
  const bride = pickFirstString(form, [
    "brideName", "brideFullName", "bride", "brideNm", "brideFirstName"
  ]);
  const groom = pickFirstString(form, [
    "groomName", "groomFullName", "groom", "groomNm", "groomFirstName"
  ]);

  if (type.includes("wed") || (bride && groom)) {
    const primary = bride || "";
    const secondary = groom || "";
    const display =
      primary && secondary ? `${primary} & ${secondary}` :
      primary || secondary || "";
    return { primary, secondary, display };
  }

  // non-wedding: single "name" / honoree / event name
  const single = pickFirstString(form, [
    "name", "fullName", "hostName", "celebrantName", "birthdayName",
    "guestOfHonor", "personName", "eventName", "titleName"
  ]);

  // Some types may have two names too (optional)
  const second = pickFirstString(form, [
    "name2", "secondaryName", "partnerName"
  ]);

  const primary = single || "";
  const secondary = second || "";
  const display =
    primary && secondary ? `${primary} & ${secondary}` :
    primary || secondary || "";
  return { primary, secondary, display };
}

function resolveKeyInfoLabel(ticket, form) {
  const type = (ticket?.typeKey || ticket?.invitationType || form?.type || "").toLowerCase();
  if (type === "wedding") return t("rsvp.keyinfo.wedding", "Bride & Groom");
  if (type === "birthday") return t("rsvp.keyinfo.birthday", "Name");
  return t("rsvp.keyinfo.host", "Host");
}

function pick(obj, ...keys) {
  if (!obj || typeof obj !== "object") return "";
  for (const k of keys) {
    if (!k) continue;

    const direct = obj[k];
    if (direct != null && String(direct).trim() !== "") {
      return String(direct).trim();
    }

    const lower = String(k).toLowerCase();
    const viaLower = obj[lower];
    if (viaLower != null && String(viaLower).trim() !== "") {
      return String(viaLower).trim();
    }
  }
  return "";
}

function resolvePrimaryName(ticket, form) {
  const type = (ticket?.typeKey || ticket?.invitationType || form?.type || "").toLowerCase();

  if (type === "wedding") {
    const bride = pick(form, "Bride", "bride", "BrideNm", "brideName", "name1");
    const groom = pick(form, "Groom", "groom", "BridegrmNm", "groomName", "name2");
    return bride && groom ? `${bride} & ${groom}` : (bride || groom || "");
  }

  if (type === "birthday") {
    return pick(form, "birthdayName", "BdayNm", "name1");
  }

  return pick(form, "name1", "hostName", "companyName", "eventTitle", "title");
}

// Build a human-friendly label for an event record (best-effort)
function summarizeEventForRsvp(evt, index = 0) {
  const safe = (v) => (v == null ? "" : String(v).trim());

  // Type candidates (support older/newer schemas)
  const rawType =
    safe(evt?.type) ||
    safe(evt?.eventType) ||
    safe(evt?.evtType) ||
    safe(evt?.event) ||
    safe(evt?.labelType) ||
    "";

  // Date/time candidates
  const date =
    safe(evt?.date) ||
    safe(evt?.eventDate) ||
    safe(evt?.evtDate) ||
    safe(evt?.dateTime) ||
    "";

  const time =
    safe(evt?.time) ||
    safe(evt?.eventTime) ||
    safe(evt?.evtTime) ||
    "";

  // Location candidates
  const country =
    safe(evt?.country) ||
    safe(evt?.eventCountry) ||
    safe(evt?.evtCountry) ||
    "";

  const city =
    safe(evt?.city) ||
    safe(evt?.eventCity) ||
    safe(evt?.evtCity) ||
    "";

  const address =
    safe(evt?.address) ||
    safe(evt?.eventAddress) ||
    safe(evt?.evtAddress) ||
    safe(evt?.location) ||
    "";

  // If your invite.js defines toFriendlyEventType, use it; otherwise keep raw
  const friendlyType =
    typeof window.toFriendlyEventType === "function"
      ? safe(window.toFriendlyEventType(rawType))
      : rawType;

  // Prefer including address if present; otherwise city/country
  const place = address || [city, country].filter(Boolean).join(" · ");

  const parts = [friendlyType, date, time, place].filter(Boolean);
  return parts.length ? parts.join(" · ") : t("rsvp.event.default_label", "Event {{number}}", { number: index + 1 });
}

// --------------------------------------------------------------------
// 2. Country/City dropdowns
// --------------------------------------------------------------------
async function initCountryCityDropdowns() {
  const countryEl = document.getElementById(COUNTRY_SELECT_ID);
  const cityEl = document.getElementById(CITY_SELECT_ID);

  if (!countryEl || !cityEl) {
    console.warn("[RSVP] country/city fields not found");
    return;
  }

  // MVP stability change:
  // Country/city are now free-text inputs, so RSVP no longer loads
  // /databases/cntry-cty.json and no longer populates city dropdowns.
  if (countryEl.tagName !== "SELECT") {
    countryEl.setAttribute(
      "placeholder",
      t("rsvp.country.placeholder", "Enter your country")
    );
  }

  if (cityEl.tagName !== "SELECT") {
    cityEl.setAttribute(
      "placeholder",
      t("rsvp.city.placeholder", "Enter your city")
    );
  }

  // If an older RSVP HTML still has selects during transition, keep them usable
  // enough to show a placeholder, but do not fetch the large JSON.
  if (countryEl.tagName === "SELECT") {
    setSelectPlaceholder_(countryEl, "rsvp.country.placeholder", "Enter your country");
  }

  if (cityEl.tagName === "SELECT") {
    setSelectPlaceholder_(cityEl, "rsvp.city.placeholder", "Enter your city");
  }
}

// --------------------------------------------------------------------
// 3. Ticket loading + dynamic UI
// --------------------------------------------------------------------

// ADD — Load only the approved public invitation projection.
// The backend validates ticketId + invitation token before returning data.
async function loadTicket(ticketId) {
  const params =
    new URLSearchParams(
      window.location.search
    );

  const token =
    String(
      params.get("token") || ""
    ).trim();


  if (!token) {
    throw new Error(
      "This RSVP link is incomplete. Please use the original invitation link."
    );
  }


  const appCheckToken =
    await getRsvpAppCheckToken_();


  if (!appCheckToken) {
    throw new Error(
      "Secure validation is not ready. Please refresh and try again."
    );
  }


  const response =
    await fetch(
      `${FUNCTIONS_BASE}/getPublicInvitation`,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          "X-Firebase-AppCheck":
            appCheckToken
        },

        body:
          JSON.stringify({
            ticketId,
            token
          })
      }
    );


  let result = null;

  try {
    result =
      await response.json();
  } catch (_) {
    result = null;
  }


  if (
    !response.ok ||
    result?.ok !== true
  ) {
    throw new Error(
      result?.error ||
      `Invitation load failed (${response.status}).`
    );
  }


  const ticket =
    result?.ticket &&
    typeof result.ticket === "object"
      ? result.ticket
      : null;


  if (!ticket) {
    throw new Error(
      "Invitation not found. Please contact the host."
    );
  }


  console.log(
    "[RSVP] public invitation loaded:",
    ticketId
  );


  return ticket;
}


function renderTicketTitle(ticket, ticketId) {
  const titleEl = document.getElementById("rsvpTitle");
  if (!titleEl) return;

  const form = ticket?.form || {};
  const name = resolvePrimaryName(ticket, form) || deriveInvitationNames(ticket).display || "";
  const invType = String(ticket?.invitationType || form?.type || ticket?.typeKey || "").trim();

  if (name && invType) {
    titleEl.textContent = t("rsvp.title.for_name_type", "RSVP for {{name}} — {{type}}", {
      name,
      type: invType,
    });
  } else if (name) {
    titleEl.textContent = t("rsvp.title.for_name", "RSVP for {{name}}", { name });
  } else {
    titleEl.textContent = t("rsvp.title.for_ticket", "RSVP for ticket {{ticketId}}", { ticketId });
  }
}

function setEventSectionVisibility(show) {
  const section = document.getElementById("eventAttendanceSection");
  if (!section) return;
  section.style.display = show ? "" : "none";
}

function renderEventAttendanceSection(events) {
  const section = document.getElementById("eventAttendanceSection");
  if (!section) return;

  if (!Array.isArray(events) || events.length <= 1) {
    section.innerHTML = "";
    setEventSectionVisibility(false);
    return;
  }

  const items = events
    .map((evt, idx) => {
      const label = escapeHtml_(summarizeEventForRsvp(evt, idx));
      const id = `attendEvents${idx}`;
      return `
        <div class="event-item">
          <input type="checkbox" id="${id}" name="attendEvents" value="${idx}" checked />
          <label for="${id}" style="margin:0;">${label}</label>
        </div>`;
    })
    .join("");

  section.innerHTML = `
    <div class="section-title" data-i18n="rsvp.event.section_title">${t("rsvp.event.section_title", "Which events will you attend?")}</div>
    <div class="section-help" data-i18n="rsvp.event.section_help">${t("rsvp.event.section_help", "Select the parts of the invitation you will join.")}</div>
    <div class="event-list">${items}</div>
  `;
  setEventSectionVisibility(true);

  // Keep per-event selection consistent with overall "Will you attend?" choice.
  const sync = () => {
    const attending = (document.querySelector("input[name='attending']:checked")?.value || "").toLowerCase();
    const enabled = attending === "yes";
    section.querySelectorAll("input[name='attendEvents']").forEach((cb) => {
      cb.disabled = !enabled;
      if (!enabled) cb.checked = false;
    });
    section.style.opacity = enabled ? "1" : "0.6";
  };

  // Bind once (avoid duplicate listeners if re-rendered)
  if (!window.__msiRsvpAttendSyncBound) {
    window.__msiRsvpAttendSyncBound = true;
    document.querySelectorAll("input[name='attending']").forEach((r) => r.addEventListener("change", sync));
  }

  // Initial sync
  sync();
}

function isTruthyFlag(v) {
  const s = String(v ?? "").trim().toLowerCase();
  return v === true || s === "true" || s === "yes" || s === "1" || s === "on";
}

function isCorporateTicket(ticket) {
  const pageMode = String(document.body?.dataset?.rsvpMode || "").toLowerCase().trim();
  if (pageMode === "corporate") return true;

  const category = String(
    ticket?.category ||
    ticket?.access?.category ||
    ticket?.form?.category ||
    ""
  ).toLowerCase().trim();

  if (category === "corporate") return true;

  const type = String(
    ticket?.typeKey ||
    ticket?.invitationType ||
    ticket?.form?.type ||
    ""
  ).toLowerCase().trim();

  return [
    "event",
    "convention",
    "inaUguration",
    "anniversary",
    "yearendparty",
    "seminar",
    "others",
  ].includes(type);
}

function syncCorporateRsvpFields(ticket) {
  const corporateSection = document.getElementById("corporateRsvpSection");
  const attendanceField = document.getElementById("attendanceTypeField");
  const attendanceSelect = document.getElementById("attendanceType");
  const relationshipSelect = document.getElementById("relationshipType");

  if (!corporateSection) return;

  const corporate = isCorporateTicket(ticket);
  const hasLivestream = isTruthyFlag(ticket?.form?.hasLivestream);
  const attending =
    (document.querySelector("input[name='attending']:checked")?.value || "").toLowerCase();

  corporateSection.style.display = corporate ? "block" : "none";

  if (!corporate) {
    if (relationshipSelect) relationshipSelect.value = "";
    if (attendanceSelect) attendanceSelect.value = "";
    if (attendanceField) attendanceField.style.display = "none";
    return;
  }

  const showAttendanceType = hasLivestream && attending === "yes";

  if (attendanceField) {
    attendanceField.style.display = showAttendanceType ? "block" : "none";
  }

  if (attendanceSelect) {
    attendanceSelect.disabled = !showAttendanceType;
    if (!showAttendanceType) attendanceSelect.value = "";
  }
}


function syncExtraInvitesField_() {
  const attending = String(document.querySelector("input[name='attending']:checked")?.value || "").trim().toLowerCase();
  const wrap = document.getElementById("extraInvitesField");
  if (!wrap) return;
  wrap.style.display = attending === "yes" ? "" : "none";
  if (attending !== "yes") {
    const sel = document.getElementById("extraInvites");
    if (sel) sel.value = "0";
  }
}


function wireBackToInvitationLink(ticket, ticketId) {
  const a = document.getElementById("backToInvitationLink");
  if (!a) return;

  const p = new URLSearchParams(location.search);
  const token = (p.get("token") || "").trim();

  const base = "/invite/prvt-invite.html";

  const u = new URL(base, location.origin);
  u.searchParams.set("ticket", ticketId);
  if (token) u.searchParams.set("token", token);

  a.href = u.toString();
}

function renderCorporateLogo(ticket) {
  const logoEl = document.getElementById("corporateLogo");
  if (!logoEl) return;

  const form = ticket?.form || {};
  const logoUrl =
    pickFirstString(form, ["companyLogoUrl", "corporateLogoUrl", "logoUrl"]) ||
    "";

  if (!logoUrl) {
    logoEl.style.display = "none";
    logoEl.removeAttribute("src");
    return;
  }

  logoEl.src = logoUrl;
  logoEl.style.display = "block";
}


// --------------------------------------------------------------------
// 4. RSVP write path (create vs update)
// --------------------------------------------------------------------
// ADD — Obtain App Check token for the public RSVP HTTP writer.
async function getRsvpAppCheckToken_() {
  try {
    if (!appCheck) {
      return "";
    }

    const result =
      await getAppCheckToken(
        appCheck,
        false
      );

    return String(
      result?.token || ""
    ).trim();

  } catch (err) {
    console.warn(
      "[RSVP] App Check token unavailable:",
      err?.message ||
      err
    );

    return "";
  }
}


// ADD — All RSVP mutations now go through the protected backend.
// There are no direct browser writes to rsvpResponses from this file.
async function submitRsvpResponse_(
  ticketId,
  rsvpData
) {
  const appCheckToken =
    await getRsvpAppCheckToken_();

  if (!appCheckToken) {
    throw new Error(
      "Secure validation is not ready. Please refresh and try again."
    );
  }

  const response =
    await fetch(
      `${FUNCTIONS_BASE}/submitRsvpResponse`,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          "X-Firebase-AppCheck":
            appCheckToken
        },

        body:
          JSON.stringify({
            ticketId,
            rsvpData
          })
      }
    );

  let result = null;

  try {
    result =
      await response.json();

  } catch {
    result = null;
  }

  if (
    !response.ok ||
    result?.ok !== true
  ) {
    const err =
      new Error(
        result?.error ||
        `RSVP save failed (${response.status}).`
      );

    err.code =
      result?.code ||
      null;

    err.status =
      response.status;

    throw err;
  }

  return result;
}

// --------------------------------------------------------------------
// 5. Form submit wiring
// --------------------------------------------------------------------
function wireFormSubmit(ticketId, ticket) {
  const formEl = document.getElementById("rsvpForm");
  if (!formEl) {
    console.warn("[RSVP] rsvpForm not found");
    return;
  }

  const allEvents = Array.isArray(ticket?.form?.events) ? ticket.form.events : [];
  const names = deriveInvitationNames(ticket);
  const invitationType = String(ticket?.invitationType || "unknown").toLowerCase();
  const corporateAttendRadios = formEl.querySelectorAll("input[name='attending']");

  corporateAttendRadios.forEach((r) => {
    r.addEventListener("change", () => {
      syncCorporateRsvpFields(ticket);
      syncExtraInvitesField_();
    });
  });

  // initial state
  syncExtraInvitesField_();

  formEl.addEventListener("submit", async (e) => {
    e.preventDefault();

    const guestName = String(document.getElementById("guestName")?.value || "").trim();
    const emailRaw = document.getElementById("email")?.value || "";
    const email = normalizeEmail(emailRaw);
    const extraInvitesRaw = String(document.getElementById("extraInvites")?.value || "0").trim();
    const extraInvites = Number(extraInvitesRaw);
    const extraInvitesClean = Number.isFinite(extraInvites) && extraInvites >= 0 ? Math.min(extraInvites, 5) : 0;

    const notifyChoice = String(document.getElementById(NOTIFY_SELECT_ID)?.value || "").trim();

    const attending =
      formEl.querySelector("input[name='attending']:checked")?.value || "";

    const message = String(document.getElementById("guestMsg")?.value || "").trim();

    const guestCountry = String(document.getElementById(COUNTRY_SELECT_ID)?.value || "").trim();
    const guestCity = String(document.getElementById(CITY_SELECT_ID)?.value || "").trim();

    const companyName = String(document.getElementById("companyName")?.value || "").trim();
    const relationshipType = String(document.getElementById("relationshipType")?.value || "").trim();
    const attendanceTypeRaw = String(document.getElementById("attendanceType")?.value || "").trim();

    const corporate = isCorporateTicket(ticket);
    const hasLivestream = isTruthyFlag(ticket?.form?.hasLivestream);
    const attendanceType =
      corporate && attending === "yes"
        ? (hasLivestream ? (attendanceTypeRaw || null) : "in_person")
        : null;

    if (!guestName || !email || !attending) {
      alert(t("rsvp.alert.required_fields", "Please complete the required fields."));
      return;
    }

    const tncChecked = document.getElementById("tncCheckbox")?.checked === true;
    if (!tncChecked) {
      alert(t("rsvp.alert.terms_required", "Please agree to the terms and conditions."));
      document.getElementById("tncCheckbox")?.focus?.();
      return;
    }

    if (corporate && !relationshipType) {
      alert(t("rsvp.alert.relationship_required", "Please select your relationship type."));
      document.getElementById("relationshipType")?.focus?.();
      return;
    }

    if (corporate && !companyName) {
      alert(t("rsvp.alert.company_required", "Please enter your company name."));
      document.getElementById("companyName")?.focus?.();
      return;
    }

    if (corporate && hasLivestream && attending === "yes" && !attendanceType) {
      alert(t("rsvp.alert.attendance_type_required", "Please select your attendance type."));
      document.getElementById("attendanceType")?.focus?.();
      return;
    }

    // --- Canonical event selection ---
// Keep overall attending ("yes"/"no") consistent with per-event selection.
//
// Rules:
// - If attending === "no": we DO NOT store per-event selection (null) and we ignore any checked boxes.
// - If attending === "yes":
//    - 0 events: store null
//    - 1 event: default to [0]
//    - >1 events: require at least one checkbox to be selected (else ask user)
const allEvents = Array.isArray(ticket?.form?.events) ? ticket.form.events : [];

let attendingEventIndexes = null;
let attendingEventLabels  = null;

if (attending === "yes") {
  if (allEvents.length > 1) {
    const checked = Array.from(
      document.querySelectorAll("input[name='attendEvents']:checked")
    );

    attendingEventIndexes = [];
    attendingEventLabels  = [];

    for (const cb of checked) {
      const idx = Number(cb.value);
      if (!Number.isFinite(idx) || !allEvents[idx]) continue;

      attendingEventIndexes.push(idx);
      attendingEventLabels.push(summarizeEventForRsvp(allEvents[idx], idx));
    }

    // Require at least one selection in multi-event mode (prevents yes+none ambiguity)
    if (attendingEventIndexes.length === 0) {
      alert(t("rsvp.alert.event_required", "Please select at least one event you will attend (or choose 'No')."));
      return;
    }
  } else if (allEvents.length === 1) {
    attendingEventIndexes = [0];
    attendingEventLabels  = [summarizeEventForRsvp(allEvents[0], 0)];
  } else {
    attendingEventIndexes = null;
    attendingEventLabels  = null;
  }
} else {
  // attending === "no"
  attendingEventIndexes = null;
  attendingEventLabels  = null;

  // Best-effort: clear any event checkboxes so the UI matches what will be stored.
  try {
    document.querySelectorAll("input[name='attendEvents']").forEach((cb) => {
      cb.checked = false;
    });
  } catch {}
}

const now = Date.now();

    const rsvpData = {
      guestName,
      email,
      attending, // "yes" | "no"
      message: message || null,
      guestCountry: guestCountry || null,
      guestCity: guestCity || null,

      extraInvites: extraInvitesClean,

      companyName: corporate ? (companyName || null) : null,
      relationshipType: corporate ? (relationshipType || null) : null,
      attendanceType,



      notifyAboutUpdates:
            notifyChoice === "yes" ? true : notifyChoice === "no" ? false : null,

      // helpful ticket context for downstream emails / dashboards
      ticketId,
      invitationType: invitationType || null,
      invitationNamesDisplay: names.display || null,
      invitationPrimaryName: names.primary || null,
      invitationSecondaryName: names.secondary || null,

      // event attendance (canonical, ALWAYS PRESENT)
      attendingEventIndexes,
      attendingEventLabels,

      submittedAt: now,
    };

    console.log("[RSVP] writing payload:", rsvpData);

    // ADD — Immediate feedback while RSVP is being submitted.
    // :::::::::::::::::: Submit button animator ::::::::::::::::::::::
    const submitButton =
      formEl.querySelector('button[type="submit"]');

    const submitButtonText =
      submitButton?.textContent || "Submit RSVP";

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = `⏳ ${submitButtonText}…`;
    }
    ////::::::::::::::::: END Submit button animator :::::::::::::::::::

       try {
      const result =
        await submitRsvpResponse_(
          ticketId,
          rsvpData
        );

      formEl.reset();

      if (
        result?.mode ===
        "updated"
      ) {
        alert(
          t(
            "rsvp.alert.updated",
            "Your response has been updated."
          )
        );

        return;
      }

      alert(
        t(
          "rsvp.alert.saved",
          "Thank you! Your response has been recorded."
        )
      );

    } catch (err) {
      console.error(
        "[RSVP] save/update failed:",
        err
      );

      // ADD — Preserve lifecycle/backend messages instead of
      // replacing them with the old generic RSVP error.
      alert(
        String(
          err?.message ||
          t(
            "rsvp.alert.save_failed",
            "Sorry, something went wrong. Please try again later."
          )
        )
      );
    }
// Then we must restore the button (from animation) whether the submission succeeds or fails.
    finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = submitButtonText;
      }
    }
// ::::::::::::END restore the button (from animation) whether the submission succeeds or fails.

  });
}


function renderKeyInfo(ticket) {
  const form = ticket?.form || {};

  // Try common IDs first (adjust/add IDs if your HTML uses different ones)
  const keyInfoLabelEl =
    document.getElementById("keyInfoLabel") ||
    document.getElementById("keyInfoTitle") ||
    document.querySelector("[data-keyinfo-label]");

  const keyInfoValueEl =
    document.getElementById("keyInfoValue") ||
    document.getElementById("keyInfoName") ||
    document.querySelector("[data-keyinfo-value]");

  // Fallback: if you have a <strong> that literally contains "Bride & Groom"
  const fallbackStrong =
    !keyInfoLabelEl
      ? Array.from(document.querySelectorAll("strong")).find(el =>
          /Bride\s*&\s*Groom/i.test(el.textContent || "")
        )
      : null;

  const label = resolveKeyInfoLabel(ticket, form);
  const value = resolvePrimaryName(ticket, form);

  if (keyInfoLabelEl) keyInfoLabelEl.textContent = label + ":";
  else if (fallbackStrong) fallbackStrong.textContent = label + ":";

  if (keyInfoValueEl) keyInfoValueEl.textContent = value || "";
}

// --------------------------------------------------------------------
// 6. Entry point
// --------------------------------------------------------------------
async function main() {
  applyRsvpLanguageDirection();
  renderStaticDocumentTitle();
  wireLanguageSwitcherFallback_();

  bindRsvpLanguageRefresh_(() => {
    applyRsvpLanguageDirection();
    renderStaticDocumentTitle();
  });

  const ticketId = getTicketIdFromUrl();
  if (!ticketId) {
    showFatal(t("rsvp.error.missing_ticket", "Missing ticket id. Please open the RSVP link again."));
    return;
  }

  try { sessionStorage.setItem("lastTicketId", ticketId); } catch {}

  // Non-blocking country/city load
  initCountryCityDropdowns().catch((e) =>
    console.warn("[RSVP] initCountryCityDropdowns failed:", e)
  );

  const ticket = await loadTicket(ticketId);
  if (!ticket) {
    showFatal(t("rsvp.error.invitation_not_found", "Invitation not found. Please contact the host."));
    return;
  }

  const events = Array.isArray(ticket?.form?.events) ? ticket.form.events : [];

  const refreshDynamicText = () => {
    applyRsvpLanguageDirection();
    renderStaticDocumentTitle();
    renderTicketTitle(ticket, ticketId);
    renderKeyInfo(ticket);
    renderEventAttendanceSection(events);
    syncCorporateRsvpFields(ticket);
  };

  refreshDynamicText();
  renderCorporateLogo(ticket);
  wireBackToInvitationLink(ticket, ticketId);

  bindRsvpLanguageRefresh_(refreshDynamicText);

  wireFormSubmit(ticketId, ticket);
}

main().catch((err) => {
  console.error(
    "[RSVP] fatal error:",
    err
  );

  // ADD — A rejected public invitation lookup must
  // leave no usable RSVP form on screen.
  showFatal(
    String(
      err?.message ||
      t(
        "rsvp.error.invitation_not_found",
        "Invitation not found. Please contact the host."
      )
    )
  );
});
