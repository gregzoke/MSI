// /invite/invite.js
// Guest-facing invitation viewer (private invitations)
//
// Responsibilities:
//  - Read ?ticket=... from URL
//  - Load ticket from RTDB
//  - Render invitation template into iframe (assets.invitationUrl)
//  - Render key info / story / events from ticket.form (if elements exist)
//  - Wire RSVP button to /rsvp/prvt-rsvp.html?ticket=...
//  - Apply blur/lock if paymentStatus !== "paid"
// /invite/invite.js

(function enforceCanonicalHost() {
  const CANONICAL = "www.myspecialinvitation.com";
  const h = (location.hostname || "").toLowerCase();

  // ✅ Redirect ONLY when you're on the PROD Firebase Hosting domain(s)
  const PROD_HOSTING = new Set([
    "myspecialinvitation-1c8dd.web.app",
    "myspecialinvitation-1c8dd.firebaseapp.com",
  ]);

  if (PROD_HOSTING.has(h)) {
    const target = `https://${CANONICAL}${location.pathname}${location.search}${location.hash}`;
    console.log("[CANON] redirect →", target);
    location.replace(target);
  }
})();


// ADD — Invitation viewer no longer reads tickets directly from RTDB.
import {
  auth,
  appCheck
} from "/modules/firebase-init.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

// ADD — App Check token for protected public invitation reader.
import {
  getToken as getAppCheckToken
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";


// ADD — Select the matching DEV/PROD Cloud Functions project.
const INVITE_FUNCTION_HOST_ =
  window.location.hostname || "";

const INVITE_IS_LOCALHOST_ =
  INVITE_FUNCTION_HOST_ === "localhost" ||
  INVITE_FUNCTION_HOST_ === "127.0.0.1";

const INVITE_FUNCTIONS_BASE_ =
  INVITE_IS_LOCALHOST_ ||
  INVITE_FUNCTION_HOST_.includes(
    "myspecialinvitation-dev"
  )
    ? "https://europe-west1-myspecialinvitation-dev.cloudfunctions.net"
    : "https://europe-west1-myspecialinvitation-1c8dd.cloudfunctions.net";

const INVITE_SUPPORTED_LANGUAGES_ = new Set([
  "en", "fr", "it", "es", "de", "ar", "he", "ja", "ru", "sw", "zh"
]);

const INVITE_RTL_LANGUAGES_ = new Set(["ar", "he"]);

const INVITE_TYPE_KEYS_ = {
  wedding: "people.type.wedding",
  birthday: "people.type.birthday",
  privateparty: "people.type.private_party",
  clubparty: "people.type.club_party",
  anniversary: "people.type.anniversary",
  christian: "people.type.christian",
  muslim: "people.type.muslim",
  jewish: "people.type.jewish",
  judea: "people.type.jewish",
  buddhist: "people.type.buddhist",
  buddha: "people.type.buddhist",
  graduation: "people.type.graduation",
  funeral: "people.type.funeral",
  others: "people.type.others",
  event: "people.type.event",
  convention: "people.type.convention",
  inauguration: "people.type.inauguration",
  yearendparty: "people.type.year_end_party",
  seminar: "people.type.seminar",
};

let inviteLocale_ = {};
let inviteLanguage_ = "en";
let inviteLocaleLoaded_ = false;

function normalizeInviteLanguage_(value) {
  const language = String(value || "")
    .trim()
    .toLowerCase()
    .split("-")[0];

  return INVITE_SUPPORTED_LANGUAGES_.has(language)
    ? language
    : "";
}

function getInitialInviteLanguage_() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl =
      normalizeInviteLanguage_(params.get("lang")) ||
      normalizeInviteLanguage_(params.get("lng"));

    if (fromUrl) return fromUrl;
  } catch {}

  try {
    const fromStorage =
      normalizeInviteLanguage_(localStorage.getItem("msiSelectedLanguage")) ||
      normalizeInviteLanguage_(localStorage.getItem("i18nextLng"));

    if (fromStorage) return fromStorage;
  } catch {}

  return (
    normalizeInviteLanguage_(document.documentElement.lang) ||
    normalizeInviteLanguage_(navigator.language) ||
    "en"
  );
}

function getTicketInviteLanguage_(ticket) {
  const candidates = [
    ticket?.preferredLanguage,
    ticket?.language,
    ticket?.form?.preferredLanguage,
    ticket?.form?.language,
    ticket?.meta?.preferredLanguage,
    ticket?.meta?.language,
  ];

  for (const candidate of candidates) {
    const language = normalizeInviteLanguage_(candidate);
    if (language) return language;
  }

  return "";
}

function interpolateInviteText_(value, variables = {}) {
  return String(value || "").replace(
    /\{\{\s*([^{}\s]+)\s*\}\}/g,
    (_, key) => (
      Object.prototype.hasOwnProperty.call(variables, key)
        ? String(variables[key] ?? "")
        : ""
    )
  );
}

function inviteT_(key, fallback, variables = {}) {
  const translated = inviteLocale_?.[key];
  const value =
    translated != null && String(translated).trim()
      ? translated
      : fallback;

  return interpolateInviteText_(value, variables);
}

window.msiInviteT = inviteT_;

function getLocalizedInvitationType_(rawType) {
  const original = String(rawType || "").trim();
  if (!original) return "";

  const normalized = original
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

  const key = INVITE_TYPE_KEYS_[normalized];
  return key ? inviteT_(key, original) : original;
}

function setInviteCssContent_(propertyName, text) {
  document.documentElement.style.setProperty(
    propertyName,
    JSON.stringify(String(text || ""))
  );
}

function renderPdfRecipientBlock_() {
  const params = new URLSearchParams(window.location.search);
  const block = document.getElementById("msiRecipientBlock");
  if (!block) return;

  if (params.get("pdf") !== "1") {
    block.style.display = "none";
    return;
  }

  const guestName = String(params.get("guestName") || "").trim();
  const hostName = String(params.get("hostName") || "").trim();
  const rawEventType = String(params.get("eventType") || "").trim();
  const eventType = getLocalizedInvitationType_(rawEventType);

  const guestsEl =
    document.getElementById("msiRecipientGuests") ||
    document.getElementById("msiSpecialGuests");

  const toEl =
    document.getElementById("msiRecipientTo") ||
    document.getElementById("msiToLine");

  if (guestsEl) {
    guestsEl.textContent = inviteT_(
      "invite_viewer.recipient.special_guests",
      "Special Guest(s): {{name}}",
      { name: guestName || "—" }
    );
  }

  if (toEl) {
    const right = [hostName, eventType].filter(Boolean).join(" • ");

    toEl.textContent = inviteT_(
      "invite_viewer.recipient.to",
      "To: {{value}}",
      { value: right || "—" }
    );
  }

  block.style.display = "";
}

function applyInviteStaticTranslations_() {
  document.documentElement.lang = inviteLanguage_;
  document.documentElement.dir =
    INVITE_RTL_LANGUAGES_.has(inviteLanguage_)
      ? "rtl"
      : "ltr";

  document.title = inviteT_(
    "invite_viewer.page_title",
    "Invitation – Private"
  );

  const setText = (id, key, fallback) => {
    const element = document.getElementById(id);
    if (element) element.textContent = inviteT_(key, fallback);
  };

  setText("inviteTitle", "rsvp.title.loading_private", "Loading invitation…");
  setText(
    "inviteSubtitle",
    "invite_viewer.loading_subtitle",
    "Please wait while we load the event details."
  );
  setText(
    "inviteLockBanner",
    "invite_viewer.locked_until_payment",
    "This invitation is locked until payment is completed."
  );
  setText(
    "printBlocker",
    "invite_viewer.print_blocker",
    "This invitation cannot be printed directly from the browser. Please contact the host for a printable copy."
  );
  setText(
    "inviteLoadingText",
    "invite_viewer.preparing",
    "Preparing your invitation, please wait…"
  );
  setText(
    "invitationNoteHeading",
    "invite_viewer.invitation_note",
    "INVITATION NOTE:"
  );
  setText(
    "eventDetailsHeading",
    "people.events.section_title",
    "Event Details"
  );
  setText("keyInfoHeading", "invite_viewer.key_info", "Key Info");
  setText(
    "primaryNameLabel",
    "invite_viewer.host_invitation",
    "Host / Invitation"
  );
  setText(
    "invitationTypeLabel",
    "people.summary.invitation_type",
    "Invitation Type"
  );
  setText(
    "mainEventLocationLabel",
    "invite_viewer.main_event_location",
    "Location (main event)"
  );
  setText(
    "rsvpDescription",
    "invite_viewer.rsvp_description",
    "You can confirm your attendance on the RSVP page and subscribe to event updates."
  );
  setText("rsvpBtn", "invite_viewer.rsvp_go", "Go to RSVP");
  setText(
    "inviteErrorTitle",
    "invite_viewer.error.not_found_title",
    "Invitation not found"
  );
  setText(
    "inviteErrorText",
    "invite_viewer.error.default_text",
    "This invitation may have expired or been removed."
  );
  setText(
    "inviteErrorHint",
    "invite_viewer.error.default_hint",
    "Please contact the host if you think this is a mistake."
  );
  setText(
    "latestNewsNotice",
    "invite_viewer.latest_news_notice",
    "Only those who RSVP will be notified of changes."
  );
  setText(
    "latestNewsHeading",
    "invite_viewer.latest_news_heading",
    "Latest News:"
  );
  setText("latestNewsBody", "invite_viewer.no_news", "No news today.");

  const frame = document.getElementById("inviteFrame");
  if (frame) {
    frame.title = inviteT_(
      "invite_viewer.iframe_title",
      "Invitation preview"
    );
  }

  const logo = document.getElementById("inviteBrandLogo");
  if (logo) {
    logo.alt = inviteT_("invite_viewer.logo_alt", "Logo");
  }

  const hostAdminBtn = document.getElementById("btnHostAdmin");
  if (hostAdminBtn && !getTicketIdFromUrl()) {
    hostAdminBtn.title = inviteT_(
      "invite_viewer.host_admin.missing_ticket",
      "Missing ticket id"
    );
  }

  setInviteCssContent_(
    "--invite-label-type",
    inviteT_("people.summary.type", "Type") + ":"
  );
  setInviteCssContent_(
    "--invite-label-date-time",
    inviteT_("invite_viewer.label.date_time", "Date-Time") + ":"
  );
  setInviteCssContent_(
    "--invite-label-address",
    inviteT_("people.events.address", "Address") + ":"
  );
  setInviteCssContent_(
    "--invite-label-comment",
    inviteT_("people.events.comment", "Comment") + ":"
  );

  renderPdfRecipientBlock_();
}

async function setInviteLanguage_(requestedLanguage) {
  const language =
    normalizeInviteLanguage_(requestedLanguage) ||
    "en";

  if (inviteLocaleLoaded_ && inviteLanguage_ === language) {
    applyInviteStaticTranslations_();
    return;
  }

  inviteLanguage_ = language;
  inviteLocaleLoaded_ = false;

  try {
    const response = await fetch(
      `/locales/${encodeURIComponent(language)}.json`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error(`Locale request failed: ${response.status}`);
    }

    const locale = await response.json();
    inviteLocale_ =
      locale && typeof locale === "object"
        ? locale
        : {};
  } catch (error) {
    inviteLocale_ = {};
    console.warn("[INVITE] locale fallback to English:", error);
  }

  inviteLocaleLoaded_ = true;
  applyInviteStaticTranslations_();
}

async function initializeInviteI18n_() {
  await setInviteLanguage_(getInitialInviteLanguage_());
}

// ---------- URL helpers ----------------------------------------------------


function getTicketIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const t = params.get("ticket");
  return t && t.trim() ? t.trim() : null;
}

// ---------- UI helpers -----------------------------------------------------

function wireMobileScrollHint() {
  const hint = document.getElementById("msiMobileScrollHint");
  if (!hint) return;

  const isMobile = window.matchMedia("(max-width: 768px)").matches;

  if (!isMobile) {
    hint.remove();
    return;
  }

  // ADD:
  // Keep the scrolling indicator visible for the lifetime of the
  // invitation page on mobile devices.
  document.body.classList.remove("msi-scroll-hint-dismissed");

  hint.style.visibility = "visible";
  hint.style.opacity = "0.9";
}

/*:::::::::::::::::::::::::::Enforce Token::::::::::::::::::::::::::::::::::::::::::::
We now require that:
The invite URL has token=...
That token equals ticket.access.invitationToken
If not, show “invalid link” instead of the invitation
*/
function getTokenFromUrl() {
  try {
    const url = new URL(window.location.href);
    const t = url.searchParams.get("token");
    return t && t.trim() ? t.trim() : null;
  } catch {
    return null;
  }
}
/*::::::::::::::::::::::::End:::::::::::::::::::::::::::*/


// ADD — Language-neutral separator for displayed invitation names.
// Use an en dash instead of "&" or a translated word such as "and".
function joinInvitationNames_(first, second) {
  const a = String(first || "").trim();
  const b = String(second || "").trim();

  if (a && b) {
    return `${a} – ${b}`;
  }

  return a || b || "";
}




function resolveNamesForTicket(ticket, form) {
  const type = String(ticket?.typeKey || ticket?.invitationType || form?.type || "").toLowerCase();

  // wedding (legacy + normalized fallbacks)
  if (type === "wedding") {
    const bride = pick(form, "Bride", "bride", "BrideNm", "brideName", "name1");
    const groom = pick(form, "Groom", "groom", "BridegrmNm", "groomName", "name2");
   return {
      primary: bride || "",
      secondary: groom || "",
      display: joinInvitationNames_(bride, groom)
    };
  }

  // birthday (new fields + normalized)
  if (type === "birthday") {
    const n = pick(form, "birthdayName", "BdayNm", "name1");
    return { primary: n || "", secondary: "", display: n || "" };
  }

  // generic for all other types
  const n1 = pick(form, "name1", "hostName", "companyName", "eventTitle", "title");
  const n2 = pick(form, "name2", "secondaryName");
 return {
  primary: n1 || "",
  secondary: n2 || "",
  display: joinInvitationNames_(n1, n2)
};
}


function pick(form, ...keys) {
  for (const k of keys) {
    const v = (form && form[k] != null) ? String(form[k]).trim() : "";
    if (v) return v;
  }
  return "";
}

// ADD — Rich three-line homepage title.
// Line 1 = localized homepage heading
// Line 2 = invitation name(s), never translated
// Line 3 = localized invitation type
function renderRsvpTitle_(titleEl, ticket, form) {
  if (!titleEl) return;

  const names = resolveNamesForTicket(ticket, form);

  const primary =
    String(names?.primary || "").trim();

  const secondary =
    String(names?.secondary || "").trim();

  const rawType = String(
    ticket?.invitationType ||
    form?.type ||
    ticket?.typeKey ||
    ""
  ).trim();

  const invType =
    getLocalizedInvitationType_(rawType);

  // Start clean.
  titleEl.textContent = "";

  // Keep the whole heading centred.
  titleEl.style.textAlign = "center";
  titleEl.style.lineHeight = "1.25";

  // -------------------------------
  // Line 1 — Homepage
  // -------------------------------
  const homepageLine =
    document.createElement("span");

   /* This was replaced (adding version below) to keep "HomePage" untranslated in other languages
    homepageLine.textContent =
    inviteT_(
      "invite_viewer.homepage.default",
      "Invitation Homepage"
    );
    */

  // ADD — Project fingerprint: always keep "HomePage" in English.
   homepageLine.textContent = "HomePage";  

  homepageLine.style.display = "block";
  homepageLine.style.fontSize = "0.58em";
  homepageLine.style.fontWeight = "600";
  homepageLine.style.letterSpacing = "0.04em";
  homepageLine.style.opacity = "0.72";

  titleEl.appendChild(homepageLine);

  // -------------------------------
  // Line 2 — Name(s)
  // -------------------------------
  if (primary || secondary) {
    const nameLine =
      document.createElement("span");

    nameLine.style.display = "block";
    nameLine.style.fontSize = "1em";
    nameLine.style.fontWeight = "700";
    nameLine.style.margin = "0.18em 0";
    nameLine.style.lineHeight = "1.2";

    const appendName = (value) => {
      const namePart =
        document.createElement("bdi");

      namePart.dir = "auto";
      namePart.textContent = value;

      nameLine.appendChild(namePart);
    };

    if (primary) {
      appendName(primary);
    }

    if (primary && secondary) {
      nameLine.appendChild(
        document.createTextNode(" – ")
      );
    }

    if (secondary) {
      appendName(secondary);
    }

    titleEl.appendChild(nameLine);
  }

  // -------------------------------
  // Line 3 — Invitation type
  // -------------------------------
  if (invType) {
    const typeLine =
      document.createElement("span");

    typeLine.textContent = invType;

    typeLine.style.display = "block";
    typeLine.style.fontSize = "0.68em";
    typeLine.style.fontWeight = "600";
    typeLine.style.opacity = "0.85";

    titleEl.appendChild(typeLine);
  }
}



// Helper to read viewer query params
function getViewerParam(name) {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get(name);
  } catch {
    return null;
  }
}

function resolveRsvpBasePath(ticket, form = {}) {
  const category = String(
    ticket?.category ||
    ticket?.access?.category ||
    form?.category ||
    ""
  ).toLowerCase().trim();

  if (category === "corporate") {
    return "/rsvp/corp-rsvp.html";
  }

  return "/rsvp/prvt-rsvp.html";
}


function showError(message) {
  console.error("[INVITE] ERROR:", message);

  const errorSection = document.getElementById("inviteError");
  const titleEl      = document.getElementById("inviteErrorTitle");
  const textEl       = document.getElementById("inviteErrorText");
  const hintEl       = document.getElementById("inviteErrorHint");
  const iconEl       = document.getElementById("inviteErrorIcon");

  const content  = document.getElementById("inviteContent");
  const loading  = document.getElementById("inviteLoading");

  if (loading) loading.style.display = "none";
  if (content) content.style.display = "none";

  if (iconEl)  iconEl.textContent = "⚠️";
  if (titleEl) {
    titleEl.textContent = inviteT_(
      "invite_viewer.error.not_found_title",
      "Invitation not found"
    );
  }
  if (textEl) {
    textEl.textContent =
      message ||
      inviteT_(
        "invite_viewer.error.default_text",
        "This invitation may have expired or been removed."
      );
  }
  if (hintEl) {
    hintEl.textContent = inviteT_(
      "invite_viewer.error.default_hint",
      "Please contact the host if you think this is a mistake."
    );
  }

  if (errorSection) {
    errorSection.style.display = "block";
  } else {
    alert(message);
  }
}

// Treat gifted exactly as paid
function isPaidStatusClient_(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  return s === "paid" || s === "gifted";
}

function isTicketPaid(ticket) {
  const access = ticket?.access || {};
  return isPaidStatusClient_(access.paymentStatus ?? "pending");
}


// Timer, time, 
// How long after creation should the invite be fully visible even if not paid?
const GRACE_MINUTES = 5; // you can change to 5, 15, etc.

/** Try to read the ticket's creation timestamp (ms since epoch). */
function getTicketCreatedAtMs(ticket) {
  if (!ticket || typeof ticket !== "object") return null;

  const meta   = ticket.meta   || {};
  const access = ticket.access || {};
  const candidates = [
    meta.createdAt,
    meta.created_at,
    access.createdAt,
    access.created_at,
    ticket.createdAt,
    ticket.created_at,
  ];

  for (const v of candidates) {
    if (typeof v === "number" && Number.isFinite(v)) {
      return v;
    }
  }
  return null;
}



/** True if the ticket is within the grace window after creation. */
function isWithinGraceWindow(ticket) {
  const createdMs = getTicketCreatedAtMs(ticket);
  if (!createdMs) return false; // no timestamp → no grace

  const ageMs = Date.now() - createdMs;
  if (ageMs < 0) return false; // clock issues → be safe, no grace

  const limitMs = GRACE_MINUTES * 60 * 1000;
  return ageMs <= limitMs;
}

// Schedule a one-off reload when grace window ends (for unpaid tickets)
function scheduleGraceRefresh(ticket, isPaid) {
  if (isPaid) return; // no need if already paid
  if (window.__msiGraceRefreshScheduled) return; // avoid duplicates

  const createdMs = getTicketCreatedAtMs(ticket);
  if (!createdMs) return;

  const limitMs = GRACE_MINUTES * 60 * 1000;
  const ageMs   = Date.now() - createdMs;
  const msLeft  = limitMs - ageMs;

  if (msLeft <= 0) return; // grace already over

  window.__msiGraceRefreshScheduled = true;

  const delay = msLeft + 500; // small buffer
  console.log("[INVITE] Scheduling grace-end reload in", delay, "ms");

  setTimeout(() => {
    console.log("[INVITE] Grace period ended – reloading invitation viewer.");
    window.location.reload();
  }, delay);
}


/**
 * Retry wrapper around loadTicket:
 * - Handles transient "permission denied / not ready" situations
 * - More generous window in PROD to let RTDB + assets catch up
 *   (20 attempts * 1000 ms = ~20 seconds max).
 */
// Simple sleep helper
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Robust but bounded retry for loading a ticket.

 * Typical configuration: maxAttempts = 8, delayMs = 500  → ~4s worst case.
 */
/**
 * Robust but *bounded* retry for loading a ticket.
 *
 * - maxAttempts = 5, delayMs = 300 → worst case ≈ 1.5 seconds
 */
async function loadTicketWithRetry(ticketId, urlToken, maxAttempts = 10, delayMs = 1000) {
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await loadTicket(ticketId, urlToken);
    } catch (err) {
      lastError = err;
      console.warn(
        "[INVITE] loadTicket attempt",
        attempt,
        "failed:",
        err?.message || err
      );

      if (attempt === maxAttempts) {
        break;
      }

      // Wait before retry
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError || new Error("Failed to load invitation after retries.");
}


function buildRenderUrl({ invitationUrl, invitationPath, tVal }) {
  // Prefer invitationUrl (normally absolute)
  let raw = invitationUrl || null;

  // If only invitationPath is present, you must resolve it to a public origin
  // (Set PUBLIC_ORIGIN to your hosting domain, e.g. https://onlineinvite.com)
  if (!raw && invitationPath) {
    const origin = String(process.env.PUBLIC_ORIGIN || "").trim();
    if (!origin) throw new Error("Missing PUBLIC_ORIGIN to resolve invitationPath.");
    raw = new URL(invitationPath, origin).toString();
  }

  if (!raw) throw new Error("No invitationUrl/invitationPath to render.");

  // Append userImg exactly like invite.js does :contentReference[oaicite:2]{index=2}
  const assets = tVal?.assets || {};
  const imgUrl =
    assets.uploadedImageUrl ||
    assets.userImageUrl ||
    tVal?.uploadedImageUrl ||
    tVal?.userImageUrl ||
    null;

  if (imgUrl) {
    const u = new URL(raw);
    u.searchParams.set("userImg", imgUrl);
    raw = u.toString();
  }

  return raw;
}

(function bindHostAdminButton() {
  const btn = document.getElementById("btnHostAdmin");
  if (!btn) return;

  const p = new URLSearchParams(window.location.search);
  const ticket = (p.get("ticket") || "").trim();
  const token = (p.get("token") || "").trim();

  if (!ticket) {
    btn.disabled = true;
    btn.title = inviteT_(
      "invite_viewer.host_admin.missing_ticket",
      "Missing ticket id"
    );
    return;
  }

  btn.addEventListener("click", () => {
    const adminUrl = `/admin/hostadmin.html?ticket=${encodeURIComponent(ticket)}`;

    window.location.assign(adminUrl);
  });
})();



/**
 * Apply payment-based blur + lock UI.
 * Also hides section 2 (details) while payment is pending.
 *
 * Requirements in prvt-invite.html:
 *  - <div id="inviteMain"> ... everything you want blurred ... </div>
 *  - <div id="inviteDetails"> ... story + events + key info ... </div>
 *  - <div id="inviteLockBanner"> ...banner...</div>   (optional)
 *  - CSS:
 *      #inviteMain.blurred { filter: blur(4px); pointer-events:none; }
 */
function applyPaymentBlur(ticket, canSeeDetails) {
  const access = ticket.access || {};
  const rawStatus = access.paymentStatus ?? "pending";
  const paymentStatus = String(rawStatus).toLowerCase();
  const isPaid = isPaidStatusClient_(paymentStatus);

  const main   = document.getElementById("inviteMain");
  const banner = document.getElementById("inviteLockBanner");

  // If within grace window or paid, do NOT blur
  const shouldBlur = !(canSeeDetails);

  if (main) {
    if (shouldBlur) {
      main.classList.add("blurred");
    } else {
      main.classList.remove("blurred");
    }
  }

  if (banner) {
    // Show lock banner only when NOT paid and NOT in grace
    banner.style.display = (isPaid || canSeeDetails) ? "none" : "block";
  }

  // 👉 Do NOT hide details anymore – we want labels visible
  // if (details) {
  //   details.style.display = isPaid ? "" : "none";
  // }
}

function setLoading(isLoading) {
  const loading = document.getElementById("inviteLoading");
  const content = document.getElementById("inviteContent");
  const errorBox = document.getElementById("inviteError");
  const subtitle = document.getElementById("inviteSubtitle");

  if (errorBox) errorBox.style.display = "none";

  // ADD:
  // Show the explanatory message only while the page is genuinely loading.
  // Once loading finishes, remove it so users are not left expecting
  // another action to occur.
  if (subtitle) {
    subtitle.style.display = isLoading ? "" : "none";
  }

  if (!loading || !content) {
    return;
  }

  if (isLoading) {
    loading.style.display = "flex";
    content.style.display = "none";
  } else {
    loading.style.display = "none";
    content.style.display = "block";
  }
}

// ---------- URL resolver for template iframe -------------------------------

function resolveInvitationUrl(raw) {
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  return new URL(raw, window.location.origin).toString();
}


function autoResizeInviteFrame(frame) {
  if (!frame) return;

  const applySize = () => {
    try {
      const doc = frame.contentDocument || frame.contentWindow?.document;
      if (!doc) return;

      const html = doc.documentElement;
      const body = doc.body;
      if (!html || !body) return;

      const newHeight = Math.max(
        html.scrollHeight,
        html.offsetHeight,
        body.scrollHeight,
        body.offsetHeight
      );

      if (newHeight && Number.isFinite(newHeight)) {
        frame.style.height = `${newHeight + 8}px`;
        frame.style.minHeight = `${newHeight + 8}px`;
      }
    } catch (err) {
      console.warn("[INVITE] iframe auto-resize skipped:", err);
    }
  };

  frame.addEventListener("load", () => {
    applySize();

    setTimeout(applySize, 150);
    setTimeout(applySize, 500);
    setTimeout(applySize, 1000);
  });
}




// ---------- Render: iframe with merged HTML --------------------------------

/** 
 Effect:
First load from people.html:
Even if RTDB ticket doesn’t yet expose assets.invitationUrl / uploadedImageUrl, we still have the hints:
invUrl → used as rawUrl.
userImgHint → used as imgUrl.
Template iframe gets both HTML and ?userImg=... correctly on the first shot.
Later loads (guest link, manual refresh):
Ticket now has full data; assets.invitationUrl / uploadedImageUrl win.
Hints are ignored because “real” values are present.
*/

function renderFrame(ticket, ticketId) {
  const frame = document.getElementById("inviteFrame");
 
  if (!frame) {
    console.warn("[INVITE] No inviteFrame element found.");
    return;
  }
  
   autoResizeInviteFrame(frame);
  const assets = ticket.assets || {};

  // Hints from the outer viewer URL (first load from people.html)
  const invUrlHint   = getViewerParam("invUrl");
  const imgUrlHint   = getViewerParam("userImgHint");

  // 1) Determine the HTML to load into the iframe
  const rawUrl =
    assets.invitationUrl ||
    ticket.invitationUrl ||
    invUrlHint ||           // 👈 fallback to hint if DB not ready yet
    null;

  if (!rawUrl) {
    console.warn(
      "[INVITE] No invitationUrl on ticket or viewer hint.",
      ticketId,
      { assetsKeys: Object.keys(assets || {}), ticketKeys: Object.keys(ticket || {}) }
    );
    return;
  }

  let url = resolveInvitationUrl(rawUrl);

  // 2) Determine which image URL to use
  const imgUrl =
    (assets && (assets.uploadedImageUrl || assets.userImageUrl)) ||
    ticket.uploadedImageUrl ||
    ticket.userImageUrl ||
    imgUrlHint ||          // 👈 fallback to hint if DB not ready yet
    null;

  if (imgUrl) {
    try {
      const u = new URL(url, window.location.origin);
      u.searchParams.set("userImg", imgUrl);
      url = u.toString();
      console.log("[INVITE] attaching userImg for template:", imgUrl);
    } catch (e) {
      console.warn("[INVITE] Could not append userImg to invitationUrl:", e);
    }
  } else {
    console.log("[INVITE] No uploadedImageUrl/userImageUrl on ticket and no userImgHint", ticketId);
  }

  frame.src = url;
}




// Turn coded values like tpy1Rlgs / tpy2Rstur into nice labels
const EVENT_LABELS = {
  RLGS: {
    key: "invite_viewer.event_type.religious",
    fallback: "Religious Event",
  },
  RSTUR: {
    key: "invite_viewer.event_type.restauration",
    fallback: "Restauration Event",
  },
  RFRMNT: {
    key: "invite_viewer.event_type.refreshment",
    fallback: "Refreshment Event",
  },
  OTHRS: {
    key: "invite_viewer.event_type.other",
    fallback: "Other Events",
  },
  PTY: {
    key: "invite_viewer.event_type.party",
    fallback: "Party",
  },
  SITIN: {
    key: "invite_viewer.event_type.sit_in",
    fallback: "Sit-in",
  },
};

/**
 * So now:
 * raw = "tpy1Pty"
   upper = "TPY1PTY"
   cleaned = "PTY"
   cleaned.includes("PTY") → true
   key = "PTY"
   EVENT_LABELS["PTY"] = "Party"
   Result: "Party" 🎉
 * @param {
 * 
 * } raw 
 * @returns 
 */
//Translating event types to from key values
function toFriendlyEventType(raw) {
  if (!raw) return "";
  const upper   = String(raw).toUpperCase();    // e.g. "TPY1PTY"
  const cleaned = upper.replace(/^TPY\d+/, ""); // "PTY" / "RLGS" / ...

  let key = null;
  if (cleaned.includes("RLGS"))   key = "RLGS";
  else if (cleaned.includes("RSTUR"))  key = "RSTUR";
  else if (cleaned.includes("RFRM"))   key = "RFRMNT";
  else if (cleaned.includes("PTY"))    key = "PTY";   // 👈 changed from "PRTY"
  else if (cleaned.includes("OTH"))    key = "OTHRS";
  else if (cleaned.includes("SIT"))    key = "SITIN";

  const label = key ? EVENT_LABELS[key] : null;

  return label
    ? inviteT_(label.key, label.fallback)
    : raw;
}


function renderLatestNews(ticket) {
  const newsEl = document.getElementById("latestNewsBlock");
  const newsBodyEl = document.getElementById("latestNewsBody");
  if (!newsEl || !newsBodyEl) return;

  const latestNews = ticket.latestNews || {};
  const html = (latestNews.html || "").trim();
  const text = (latestNews.text || "").trim();

  // new with date
  const updatedEl = document.getElementById("latestNewsUpdatedAt");
  const updatedAt = ticket?.latestNews?.updatedAt;

if (updatedEl) {
  if (typeof updatedAt === "number" && updatedAt > 0) {
    updatedEl.style.display = "";
    const formattedDate = new Date(updatedAt).toLocaleString(
      document.documentElement.lang || undefined
    );

    updatedEl.textContent = inviteT_(
      "hostadmin.latest_news_last_updated",
      "Last updated: {{date}}",
      { date: formattedDate }
    );
  } else {
    updatedEl.style.display = "none";
    updatedEl.textContent = "";
  }
}
//::::::::::::::::::::::::::::::::::::::::::::::

  if (!html && !text) {
    // default “no news” message
    newsBodyEl.textContent = inviteT_(
      "invite_viewer.no_news",
      "No news today."
    );
    newsEl.style.display = "";
    return;
  }

  // Prefer HTML if available, fallback to text
  if (html) {
    newsBodyEl.innerHTML = html;
  } else {
    newsBodyEl.textContent = text;
  }

  newsEl.style.display = "";
}


// ---------- Render: text sections (title, story, events, RSVP, blur) -------
function renderTextSections(ticket, ticketId) {
  const form   = ticket.form   || {};
  const names  = resolveNamesForTicket(ticket, form);
  const access = ticket.access || {};
  const assets = ticket.assets || {};
  const status = ticket.status || {};

  const invitationType = ticket?.invitationType || form?.type || "";

  const isPaid  = isTicketPaid(ticket);
  const inGrace = !isPaid && isWithinGraceWindow(ticket);
  const canSee  = isPaid || inGrace;

  // ---- RSVP header title ----
// ADD — Rich three-line homepage title.
const titleEl =
  document.getElementById("inviteTitle");

if (titleEl) {
  renderRsvpTitle_(
    titleEl,
    ticket,
    form
  );
}

  // If unpaid but still in grace, schedule a reload for when grace ends
  if (!isPaid && inGrace) {
    scheduleGraceRefresh(ticket, isPaid);
  }

  // Blur + lock logic using combined visibility flag
  applyPaymentBlur(ticket, canSee);

  // ---- helper to pick first non-empty from several keys ----
  const pick = (obj, ...keys) => {
    if (!obj || typeof obj !== "object") return "";
    for (const k of keys) {
      if (!k) continue;
      const direct = obj[k];
      if (direct != null && String(direct).trim() !== "") {
        return String(direct).trim();
      }
      const lower = String(k).toLowerCase();
      if (obj[lower] != null && String(obj[lower]).trim() !== "") {
        return String(obj[lower]).trim();
      }
    }
    return "";
  };

  // ---- Our Story / Invitation note ----
  const storyEl = document.getElementById("storyText");
  if (storyEl) {
    if (canSee) {
      const typeKey = String(ticket?.typeKey || ticket?.invitationType || form?.type || "").toLowerCase();

      const story =
        typeKey === "wedding"
          ? pick(form, "Story", "story", "weddingStry", "comment")
          : typeKey === "birthday"
            ? pick(form, "birthdayMessage", "bdaycmnt", "comment")
            : typeKey === "event"
              ? pick(form, "eventComment", "evntcmnt", "comment")
              : pick(form, "comment", "story", "Story");

      storyEl.textContent = story || "";
    } else {
      storyEl.textContent = inviteT_(
        "invite_viewer.locked_note",
        "Note will be visible once this invitation is fully activated."
      );
    }
  }

  // ---- Events (1–3) ----
  // ---- Events (1–3) ----
  const events = Array.isArray(form.events) ? form.events : [];
  console.log("[INVITE] form.events:", events);

  const mapEvent = (event, idx, isPaidFlag) => {
    const block = document.getElementById(`event${idx}Block`);
    if (!block) return;

    if (!event) {
      block.style.display = "none";
      return;
    }

    block.style.display = "";

    const typeEl    = block.querySelector(".evt-type");
    const dateEl    = block.querySelector(".evt-date");
    const timeEl    = block.querySelector(".evt-time");
    const sepEl     = block.querySelector(".evt-separator"); // NEW
    const locEl     = block.querySelector(".evt-location");
    const cmtEl     = block.querySelector(".evt-comment");
    const mapLinkEl = block.querySelector(".evt-map");

    const rawType = pick(event, "Type", "type", "EventType", "TypeCode");
    const type    = toFriendlyEventType(rawType);
    const date    = pick(event, "Date", "date");
    const time    = pick(event, "Time", "time");
    const country = pick(event, "Country", "country");
    const city    = pick(event, "City", "city");
    const address = pick(event, "Address", "address", "AddressLine");
    const comment = pick(event, "Comment", "comment", "Notes");

    if (!isPaidFlag) {
      // 👉 Payment pending: keep labels (CSS ::before), hide values
      if (typeEl) typeEl.textContent = "";
      if (dateEl) dateEl.textContent = "";
      if (timeEl) timeEl.textContent = "";
      if (sepEl)  sepEl.style.display = "none"; // NEW
      if (locEl)  locEl.textContent  = "";
      if (cmtEl) {
        cmtEl.textContent = inviteT_(
          "invite_viewer.locked_event_details",
          "Event details will be visible once this invitation is fully activated."
        );
      }
      if (mapLinkEl) mapLinkEl.style.display = "none";
      return;
    }

    // ---- Paid: show real data ----
    if (typeEl) typeEl.textContent = type || "";

    if (dateEl) dateEl.textContent = date || "";
    if (timeEl) timeEl.textContent = time || "";

    if (locEl) {
      const parts = [];
      if (address) parts.push(address);
      const cityCountry = [city, country].filter(Boolean).join(", ");
      if (cityCountry) parts.push(cityCountry);
      locEl.textContent = parts.join(" • ");
    }

    if (cmtEl) cmtEl.textContent = comment || "";

    if (mapLinkEl && (address || city || country)) {
      const query = [address, city, country].filter(Boolean).join(", ");
      mapLinkEl.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
      mapLinkEl.textContent = inviteT_(
        "invite_viewer.open_google_maps",
        "Open in Google Maps"
      );
      mapLinkEl.target = "_blank";
      mapLinkEl.rel = "noopener noreferrer";
      mapLinkEl.style.display = "";
    } else if (mapLinkEl) {
      mapLinkEl.style.display = "none";
    }
  };

  mapEvent(events[0], 1, canSee);
  mapEvent(events[1], 2, canSee);
  mapEvent(events[2], 3, canSee);

  // ---- Key Info panel ----
  const brideGroomLineEl     = document.getElementById("brideGroomLine");
  const invitationTypeLineEl = document.getElementById("invitationTypeLine");
  const locationLineEl       = document.getElementById("locationLine");

  if (brideGroomLineEl) {
    const typeKey = String(ticket?.typeKey || ticket?.invitationType || form?.type || "").toLowerCase();
    const label =
      (typeKey === "birthday")
        ? inviteT_("invite_viewer.celebrant", "Celebrant")
        : (typeKey === "wedding")
          ? inviteT_("rsvp.keyinfo.wedding", "Bride & Groom")
          : inviteT_("rsvp.keyinfo.birthday", "Name");

    const lbl = document.getElementById("primaryNameLabel");
    if (lbl) lbl.textContent = label;

    brideGroomLineEl.textContent = canSee
      ? (names?.display || "—")
      : "—";
  }

  if (invitationTypeLineEl) {
    invitationTypeLineEl.textContent = canSee
      ? (getLocalizedInvitationType_(invitationType) || "—")
      : "—";
  }

  // main event = first event in events[]
  const mainEvent = events[0] || null;
  if (locationLineEl) {
    if (!canSee || !mainEvent) {
      locationLineEl.textContent = "—";
    } else {
      const country = pick(mainEvent, "Country", "country");
      const city    = pick(mainEvent, "City", "city");
      const address = pick(mainEvent, "Address", "address", "AddressLine");
      const parts   = [];
      if (address) parts.push(address);
      const cc = [city, country].filter(Boolean).join(", ");
      if (cc) parts.push(cc);
      locationLineEl.textContent = parts.join(" • ") || "—";
    }
  }

  // ---- Latest News (host announcements) ----
  const latestNewsEl = document.getElementById("latestNewsText");
  if (latestNewsEl) {
    const news =
      pick(ticket, "latestNews", "newsMessage", "hostMessage") ||
      pick(ticket.meta, "latestNews", "hostMessage");

    if (news && news.trim() !== "") {
      latestNewsEl.textContent = news.trim();
    }
  }

  // ---- RSVP button wiring (robust; prevents missing ?ticket=) ----
  
  const token = access.invitationToken || null;
    const rsvpBase = resolveRsvpBasePath(ticket, form);

    let rsvpUrl;
    try {
      const rawRsvp = String(assets.rsvpPageUrl || assets.rsvpUrl || "").trim();

      const u = rawRsvp
        ? new URL(rawRsvp, window.location.origin)
        : new URL(rsvpBase, window.location.origin);

      // Normalize stale stored URLs too:
      // if an old ticket stored prvt-rsvp for a corporate invite, override it here.
      u.pathname = rsvpBase;
      u.searchParams.set("ticket", ticketId);

      if (token) {
        u.searchParams.set("token", token);
      } else {
        u.searchParams.delete("token");
      }

      rsvpUrl = u.toString();
    } catch {
      rsvpUrl = `${rsvpBase}?ticket=${encodeURIComponent(ticketId)}${token ? `&token=${encodeURIComponent(token)}` : ""}`;
    }

  try { sessionStorage.setItem("msi_lastTicketId", ticketId); } catch {}

  const rsvpTargets = new Set();

  const rsvpById =
    document.getElementById("rsvpBtn") ||
    document.getElementById("btnRsvp") ||
    document.getElementById("rsvpLink");

  if (rsvpById) rsvpTargets.add(rsvpById);

  if (rsvpById && canSee) {
    rsvpById.onclick = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation?.();
      window.location.assign(rsvpUrl);
    };
  }

  document
  .querySelectorAll(
    'a[href*="/rsvp/prvt-rsvp.html"], a[href*="rsvp/prvt-rsvp.html"], a[href*="/rsvp/corp-rsvp.html"], a[href*="rsvp/corp-rsvp.html"], [data-rsvp-link]'
  )

  const applyRsvpState = (el) => {
    if (!el) return;

    const tag = String(el.tagName || "").toUpperCase();
    const isAnchor = tag === "A";

    if (canSee) {
      if (isAnchor) {
        el.href = rsvpUrl;
      } else {
        el.addEventListener(
          "click",
          (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            ev.stopImmediatePropagation?.();
            window.location.assign(rsvpUrl);
          },
          { capture: true, once: true }
        );
      }

      el.classList?.remove("disabled");
      if (el.style) el.style.pointerEvents = "auto";
      if (typeof el.textContent === "string") {
        el.textContent = inviteT_(
          "invite_viewer.rsvp_go",
          "Go to RSVP"
        );
      }
    } else {
      if (isAnchor) el.removeAttribute("href");
      el.classList?.add("disabled");
      if (el.style) el.style.pointerEvents = "none";
      if (typeof el.textContent === "string") {
        el.textContent = inviteT_(
          "invite_viewer.rsvp_after_payment",
          "RSVP available after payment"
        );
      }
    }
  };

  rsvpTargets.forEach(applyRsvpState);
}


// ADD — Obtain App Check token for the public invitation reader.
async function getInviteAppCheckToken_() {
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
      "[INVITE] App Check token unavailable:",
      err?.message ||
      err
    );

    return "";
  }
}



// ---------- Data loading ---------------------------------------------------

async function loadTicket(
  ticketId,
  urlToken
) {
  // ADD — Polling code sometimes calls loadTicket(ticketId)
  // without explicitly passing the token. Recover it from the
  // original invitation URL so every request remains token-protected.
  const effectiveToken =
    String(
      urlToken ||
      getTokenFromUrl() ||
      ""
    ).trim();


  console.log(
    "[INVITE] Loading public invitation:",
    ticketId,
    "token present:",
    !!effectiveToken
  );


  if (!effectiveToken) {
    throw new Error(
      "This invitation link is incomplete. Please use the original link sent by the host."
    );
  }


  const appCheckToken =
    await getInviteAppCheckToken_();


  if (!appCheckToken) {
    throw new Error(
      "Secure validation is not ready. Please refresh and try again."
    );
  }


  const response =
    await fetch(
      `${INVITE_FUNCTIONS_BASE_}/getPublicInvitation`,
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
            token: effectiveToken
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
      "Invitation not found. This invitation may have expired or been removed."
    );
  }


  return ticket;
}


/*
 2. Make prvt-invite wait until the ticket is really ready
 handle the “blocking until ready” with the spinner already in (inviteLoading).
We’ll:
Add a small poller that waits for invitationUrl (+ uploaded image for USR).
Keep showing the loading state until it’s ready.
Only then render iframe + text.
*/

function hasInvitationAssets(ticket) {
  if (!ticket || typeof ticket !== "object") return false;

  const t = ticket;
  const assets = t.assets || {};

  // Where the HTML URL might live
  const htmlUrl =
    assets.invitationUrl ||
    t.invitationUrl ||
    null;

  if (!htmlUrl) return false;

  // Do we need an uploaded image?
  const mode = String(
    t.imageMode ||
    (assets.imageMode ?? "") ||
    t.image_mode ||
    (assets.image_mode ?? "")
  ).toLowerCase();

  const needsImg = (mode === "user" || mode === "usr");

  if (!needsImg) {
    // MIS / non-user mode: HTML only is enough
    return true;
  }

  // For USR, require an uploaded image URL as well
  const imgUrl =
    assets.uploadedImageUrl ||
    assets.userImageUrl ||
    t.uploadedImageUrl ||
    t.userImageUrl ||
    null;

  return !!imgUrl;
}


// ---- Expiry helpers --------------------------------------------------------

/**
 * Get the "effective" expiry timestamp for this ticket, in ms since epoch.
 *
 * Priority:
 *  1) access.expiresAt (number or ISO string)
 *  2) fallback: max event date from form.events (if parseable)
 */
function getExpiryTimestamp(ticket) {
  if (!ticket || typeof ticket !== "object") return null;

  const access = ticket.access || {};
  if (access.expiresAt != null) {
    const raw = access.expiresAt;
    const n = typeof raw === "number" ? raw : Date.parse(raw);
    if (!Number.isNaN(n)) return n;
  }

  // Fallback: compute from events (less reliable, but better than nothing)
  const form   = ticket.form || {};
  const events = Array.isArray(form.events) ? form.events : [];
  let maxMs = 0;

  for (const ev of events) {
    if (!ev || typeof ev !== "object") continue;
    const dateStr = ev.Date || ev.date || ev.dateTime || null;
    if (!dateStr) continue;

    const d = new Date(dateStr);
    const ms = d.getTime();
    if (!Number.isNaN(ms) && ms > maxMs) {
      maxMs = ms;
    }
  }

  if (!maxMs) return null;

  //Optionally add 1 day after last event
  const oneDayMs = 24 * 60 * 60 * 1000;
  return maxMs + oneDayMs;

  // testing expiration in minutes
  //const oneDayMs = 5 * 60 * 1000;
  //return maxMs + oneDayMs;
}

/** Return true if ticket is expired relative to now. */
function isInvitationExpired(ticket, nowMs = Date.now()) {
  const exp = getExpiryTimestamp(ticket);
  if (!exp) return false;           // no expiry set → treat as non-expiring
  return nowMs > exp;
}

/** Show a dedicated "expired" message. */
function showExpiredInvitation() {
  const errorSection = document.getElementById("inviteError");
  const titleEl      = document.getElementById("inviteErrorTitle");
  const textEl       = document.getElementById("inviteErrorText");
  const hintEl       = document.getElementById("inviteErrorHint");
  const iconEl       = document.getElementById("inviteErrorIcon");
  const content      = document.getElementById("inviteContent");
  const loading      = document.getElementById("inviteLoading");

  if (loading) loading.style.display = "none";
  if (content) content.style.display = "none";

  if (iconEl) iconEl.textContent = "⏰";

  if (titleEl) {
    titleEl.textContent = inviteT_(
      "invite_viewer.expired.title",
      "This invitation has expired"
    );
  }

  if (textEl) {
    textEl.textContent = inviteT_(
      "invite_viewer.expired.text",
      "The event linked to this invitation is now in the past."
    );
  }

  if (hintEl) {
    hintEl.textContent = inviteT_(
      "invite_viewer.expired.hint",
      "If you need a new invitation or a copy of the details, please contact the host directly."
    );
  }

  if (errorSection) {
    errorSection.style.display = "block";
  } else {
    alert(
      inviteT_(
        "invite_viewer.expired.alert",
        "This invitation has expired and is no longer accessible."
      )
    );
  }
}

//:::::::::::::::::::::::::::::End of expiry function::::::::::::::::::::::::::::::::::

// ---- View tracking (per-browser, soft) -------------------------------------

function registerLocalView(ticketId) {
  if (!ticketId) return null;
  try {
    const key = `invite_views_${ticketId}`;
    const current = parseInt(localStorage.getItem(key) || "0", 10) || 0;
    const next = current + 1;
    localStorage.setItem(key, String(next));
    return next;
  } catch {
    return null;
  }
}


/**
 * Poll RTDB briefly until invitationUrl (and uploadedImageUrl for USR) are present.
 * Keeps the first ticket if nothing more arrives within timeout.
 * 
 * Yes, the root cause was that the viewer was too fast for the async pipeline.
With the new polling: We block with the spinner (inviteLoading) until we are reasonably sure the invitation is ready (max ~15s).
No partial render; no need for user to manually refresh.
After a short wait, they see the final invite exactly as guests will.
If later you want to tune how “patient” we are, change these values in waitForInvitationReady:
timeoutMs = 15000, intervalMs = 800
Example: timeoutMs = 10000 and intervalMs = 500 to try more often but for a shorter overall period.
 */

/**
 * Wait *up to* maxWaitMs for the invitation assets to be ready.
 *
 * We consider it "ready" if:
 *  - assets.invitationUrl is present, OR
 *  - status.siteReady === true
 *
 * Worst case with defaults: maxWaitMs = 10s, poll every 800ms.
 */
async function waitForInvitationReady(
  ticketId,
  initialTicket,
  maxWaitMs = 10000,
  pollMs = 800
) {
  const deadline = Date.now() + maxWaitMs;
  let ticket = initialTicket;

  while (Date.now() < deadline) {
    const assets = ticket.assets || {};
    const status = ticket.status || {};

    const hasUrl = !!assets.invitationUrl;
    const readyFlag =
      status.siteReady === true || status.templateReady === true;

    if (hasUrl || readyFlag) {
      console.log(
        "[INVITE] waitForInvitationReady: ready; hasUrl:",
        hasUrl,
        "readyFlag:",
        readyFlag
      );
      return ticket;
    }

    console.log(
      "[INVITE] waitForInvitationReady: not ready yet, polling again..."
    );

    await sleep(pollMs);

    try {
      const refreshed = await loadTicket(ticketId);
      if (!refreshed) {
        console.warn(
          "[INVITE] waitForInvitationReady: ticket disappeared while waiting"
        );
        break;
      }
      ticket = refreshed;
    } catch (err) {
      console.warn(
        "[INVITE] waitForInvitationReady: loadTicket error while polling:",
        err
      );
      // continue until deadline
    }
  }

  console.warn(
    "[INVITE] waitForInvitationReady: deadline reached; continuing without confirmed assets"
  );
  // We return whatever we have; main() will still check expiry and render/fail
  return ticket;
}

//::::::::::::: make “Modify invitation” always point to the same origin as your authenticated app :::::::::

const MSI_ALLOWED_APP_ORIGINS = [
  "https://myspecialinvitation.com",
  "https://www.myspecialinvitation.com",
  "https://myspecialinvitation-1c8dd.web.app",
  "https://myspecialinvitation-dev.web.app",
  "https://myspecialinvitation-dev.firebaseapp.com",
];

function getMsiAppOrigin() {
  const cur = String(location.origin || "").trim();
  if (MSI_ALLOWED_APP_ORIGINS.includes(cur)) return cur;

  const cfg = String(window.__MSI_APP_ORIGIN || "").trim().replace(/\/+$/, "");
  if (MSI_ALLOWED_APP_ORIGINS.includes(cfg)) return cfg;

  // Choose ONE canonical fallback (pick the one you actually want to use long-term)
  return "https://myspecialinvitation.com";
}

//::::::::::::::::::::::::End::::::::::::::::::::::::::::::::::::::::::::::::::::

function wireOwnerEditButton(ticketId, ticket) {
  const btn = document.getElementById("editInviteBtn");
  if (!btn) return;

  // Hide by default
  btn.classList.add("d-none");
  btn.setAttribute("aria-hidden", "true");

  const ownerUid = ticket?.ownerUid || null;
  if (!ownerUid) return;

  // Helper: check if the UI is currently blurred/locked
  function isBlurredUi() {
    const main = document.getElementById("inviteMain");
    return !!(main && main.classList.contains("blurred"));
  }

  // Helper: compute whether invite is “viewable” using the same rules as applyPaymentBlur
  function canSeeDetails(ticketObj) {
    try {
      const isPaid = (typeof isTicketPaid === "function") ? isTicketPaid(ticketObj) : false;
      const inGrace = (!isPaid && (typeof isWithinGraceWindow === "function"))
        ? isWithinGraceWindow(ticketObj)
        : false;
      return !!(isPaid || inGrace);
    } catch {
      // If helpers are missing, fall back to UI blur as source of truth
      return !isBlurredUi();
    }
  }

  function disableEdit(reason) {
    // Make it visibly and functionally disabled
    btn.classList.remove("d-none");
    btn.removeAttribute("aria-hidden");
    btn.classList.add("disabled");
    btn.setAttribute("aria-disabled", "true");
    btn.removeAttribute("href");
    btn.style.pointerEvents = "none";
    btn.title =
      reason ||
      inviteT_(
        "invite_viewer.edit.disabled",
        "Editing is currently disabled."
      );

    console.log("[OWNER] edit disabled:", reason || "(no reason)");
  }

  function enableEdit(user) {
    const type = (ticket?.invitationType || "wedding").toLowerCase();

    // Return to the *exact* current viewer URL (keeps token/grace context)
    const returnHere = `${location.pathname}${location.search}`;


    const editUrl =
          `/people.html?ticket=${encodeURIComponent(ticketId)}` +
          `&mode=edit&section=${encodeURIComponent(type)}` +
          `&return=${encodeURIComponent(returnHere)}`;



    btn.classList.remove("disabled", "d-none");
    btn.removeAttribute("aria-hidden");
    btn.removeAttribute("aria-disabled");
    btn.style.pointerEvents = "";
    btn.title = "";
    btn.href = editUrl;

    console.log("[OWNER] edit enabled:", editUrl);
  }

  function update(user) {
    // Must be signed in and must be the owner
    if (!user || user.uid !== ownerUid) {
      btn.classList.add("d-none");
      btn.setAttribute("aria-hidden", "true");
      btn.classList.remove("disabled");
      btn.removeAttribute("aria-disabled");
      btn.style.pointerEvents = "";
      btn.removeAttribute("href");
      return;
    }

    // Withdrawn / deleted tickets: never allow modification from viewer
    const isDeleted = !!ticket?.access?.isDeleted;
    if (isDeleted) {
      disableEdit(
        inviteT_(
          "invite_viewer.edit.withdrawn",
          "This invitation has been withdrawn."
        )
      );
      return;
    }

    // If you blur/lock the invitation, disable editing too (your requirement)
    const viewable = canSeeDetails(ticket);
    const blurred = isBlurredUi();
    if (!viewable || blurred) {
      disableEdit(
        inviteT_(
          "invite_viewer.edit.locked",
          "Editing is disabled while this invitation is locked/blurred."
        )
      );
      return;
    }

    enableEdit(user);
  }

  // 1) Auth-driven updates
  onAuthStateChanged(auth, (user) => update(user));

  // 2) UI-driven updates: if blur class flips after initial render, keep button in sync
  const main = document.getElementById("inviteMain");
  if (main) {
    const obs = new MutationObserver(() => {
      const user = auth?.currentUser || null;
      update(user);
    });
    obs.observe(main, { attributes: true, attributeFilter: ["class"] });
  }
}

// ADD: Show host-management navigation only to the authenticated ticket owner.
function wireOwnerNextSteps(ticketId, ticket) {
  const panel = document.getElementById("hostNextSteps");
  const adminBtn = document.getElementById("hostAdminNextBtn");
  const peopleBtn = document.getElementById("hostPeopleNextBtn");

  if (!panel) return;

  // Hidden unless ownership is positively confirmed.
  panel.hidden = true;

  const ownerUid = String(ticket?.ownerUid || "").trim();
  if (!ownerUid) return;

  if (adminBtn) {
    adminBtn.href =
      `/admin/hostadmin.html?ticket=${encodeURIComponent(ticketId)}`;
  }

  if (peopleBtn) {
    peopleBtn.href = "/people.html";
  }

  onAuthStateChanged(auth, (user) => {
    const isOwner =
      !!user &&
      String(user.uid || "").trim() === ownerUid;

    panel.hidden = !isOwner;

    console.log(
      "[OWNER] next steps:",
      isOwner ? "visible" : "hidden"
    );
  });
}

//:::::::::::::::::::::END-Owner next step display::::::::::::::::::::::::::::




// ---------- Main -----------------------------------------------------------
//Modified main() so it waits for readiness before calling renderFrame and renderTextSections.
/*
We keep using setLoading(true/false), so:
While waitForInvitationReady is polling, only the spinner is shown.
Once the invitation is fully ready (including USR image), the iframe HTML is loaded one time, 
and your template’s own logic (e.g. hiding Section 2 inside iframe) runs in a stable way.
*/
/*
We keep using setLoading(true/false), so:
While waitForInvitationReady is polling, only the spinner is shown.
Once the invitation is fully ready (including USR image), the iframe HTML is loaded one time,
and your template’s own logic (e.g. hiding Section 2 inside iframe) runs in a stable way.
*/

async function main() {
  const ticketId = getTicketIdFromUrl();
  if (!ticketId) {
    showError(
      inviteT_(
        "invite_viewer.error.invalid_link",
        "Invalid invitation link"
      ),
      "Missing ticket id. Please use the original link provided by the host."
    );
    return;
  }

  const urlToken = getTokenFromUrl();
  setLoading(true);

  let ticket = null;
  try {
    // Fast retry loop, now token-aware
    ticket = await loadTicketWithRetry(ticketId, urlToken, 10, 1000);
  } catch (err) {
    console.error("[INVITE] fatal ticket load error:", err);
    setLoading(false);
    showError(
      inviteT_(
        "invite_viewer.error.invitation_error",
        "Invitation error"
      ),
      "We could not load this invitation. Please try again later."
    );
    return;
  }

  if (!ticket) {
    setLoading(false);
    showError(
      inviteT_(
        "invite_viewer.error.not_found_title",
        "Invitation not found"
      ),
      "This invitation is not available yet or access is restricted. " +
        "Please try again in a few seconds or contact the host."
    );
    return;
  }

  const ticketLanguage = getTicketInviteLanguage_(ticket);
  if (ticketLanguage && ticketLanguage !== inviteLanguage_) {
    await setInviteLanguage_(ticketLanguage);
  }

  ticket = await waitForInvitationReady(ticketId, ticket, 15000, 800);

  // ✅ Owner-only edit button (host) — MUST be wired BEFORE any early-return checks
  // so it can be disabled for blurred/expired/deleted tickets instead of disappearing.
  wireOwnerEditButton(ticketId, ticket);

  // ADD: owner-only navigation after publishing
  wireOwnerNextSteps(ticketId, ticket);

  const btn = document.getElementById("editInviteBtn");
  console.log("[INVITE] edit btn href now:", btn?.getAttribute("href"));

  // Expiry check (as before)
  if (isInvitationExpired(ticket)) {
    console.log("[INVITE] Ticket is expired, not rendering main content.");
    setLoading(false);
    showExpiredInvitation();
    return;
  }

  // Render invitation
  renderFrame(ticket, ticketId);
  renderTextSections(ticket, ticketId);
  renderLatestNews(ticket);

  setLoading(false);
  console.log("[INVITE] Render complete for ticket", ticketId);

  // Local view tracking (unchanged)
  const views = registerLocalView(ticketId);
  const MAX_LOCAL_VIEWS = 10;
  if (views && views > MAX_LOCAL_VIEWS) {
    console.log("[INVITE] Local view limit exceeded:", views);
  }
}


// Ensure main runs once when the page is ready
document.addEventListener("DOMContentLoaded", async () => {
  await initializeInviteI18n_();
  wireMobileScrollHint();

  main().catch((e) => {
    console.error("[INVITE] Unhandled error in main:", e);
    showError(
      inviteT_(
        "invite_viewer.error.unexpected",
        "An unexpected error occurred while loading this invitation."
      )
    );
  });
});