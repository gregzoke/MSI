// functions/index.js
// If is applied, this function (mergeAndPublishV2) must be deployed like this:
//:::::::::   firebase deploy --only functions:mergeAndPublishV2  :::::::::::: 

//Local:firebase emulators:start --only functions,hosting,firestore

//Prod deploy one/both:
//firebase deploy --only functions:mergeAndPublishV2
//firebase deploy --only functions:submitTicketIdempotent

/**What changed (and why):

Replacements happen before injectBase and before we take the final string to write.

We write outputHtml (which is the replaced+optionally‑stripped HTML).

Aggressive logging: template length, output length, and final URL go to logs.

ASSET_BASE uses your web.app host while you’re debugging.

1) Fixed Cloud Function (full mergeAndPublishV2 with comments)

What changed (and why it fixes your “labels only” page)
Replacements happen before outputHtml is finalized and written.
We log placeholder keys and the count of replacements (replacements applied:). 
That immediately shows if tokens are arriving and used.
Optional debugNoScripts stays, but it now runs after replacements.


// functions/index.js
/* eslint-disable no-useless-escape */
/* eslint-disable no-useless-escape */

/**keep one code path that works for both emulator and prod by:
Letting the CORS middleware handle preflight (OPTIONS) with origin: 
true so the browser stops complaining during local dev, and
Enforcing your allowlist yourself inside each function for the real request (POST), u
sing the emulator env var to auto-add localhost only when you’re running locally. */

/**
 * Why this is permanent:
 * In production, only your prod domains are accepted.
 * In the emulator, localhost is accepted automatically because FUNCTIONS_EMULATOR is set by Firebase tools.
 * You don’t flip anything on deploys.
 * Keep cors({ origin: true }) to satisfy preflights universally, but rely on the allowlist 
 * above to decide who actually gets service.
 * 
 */



/* ============================== BOOTSTRAP ============================== */
/*
const functions = functionsV1; // legacy alias (Gen1)
const admin = require("firebase-admin");

try {
  admin.app();
} catch {
  admin.initializeApp({
    storageBucket: "myspecialinvitation-1c8dd.firebasestorage.app",
  });
}
const bucket = admin.storage().bucket();
const { FieldValue } = require("firebase-admin/firestore");
*/

//******************************************************** */
//::::::::::::To be removed after migration::::::::::
//******************************************************** */
//This is a temporary solution to hold Gen1 functions working
// Until migration to Gen2.
/*************dd
 * Had to change newly created Gen2 exports from:
 * This (e.g.): (A):exports.startPdfJob = onRequest({ secrets: [MSI_PDF_SECRET] }, async (req, res) => {
 * To: (B):exports.startPdfJob = onRequestV2({ secrets: [MSI_PDF_SECRET] }, async (req, res) => {
 * We could, either maintain (B) standard for all after migration of old functions from (Gen1 functionsV1) to (Gen2 onRequestV2)
 * 
 * 
 */
const REGION = process.env.FUNCTION_REGION || "europe-west1";
const functionsV1 = require("firebase-functions/v1");
const { onRequest: onRequestV2, onCall, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const { defineString, defineSecret } = require("firebase-functions/params");



// Params + Secrets (replacement for functions.config())
const PDF_OVERLAY_RENDERER_URL_A = defineString("PDF_OVERLAY_RENDERER_URL_A");
const MSI_PDF_SECRET = defineSecret("MSI_PDF_SECRET");

const STRIPE_SECRET_KEY = defineSecret("STRIPE_SECRET_KEY");
const STRIPE_WEBHOOK_SECRET = defineSecret("STRIPE_WEBHOOK_SECRET");
const stripeFactory = require("stripe");
//******************************************************** */
//******************************************************** */

// Top of functions/index.js
console.log("[BUILD] index.js pdf-support-terminal-failures 2026-06-17 v3");

const admin = require("firebase-admin");
const functions = require("firebase-functions");
const { FieldValue } = require("firebase-admin/firestore");

let _renderPdfFromUrlV5Cache = null;

function getRenderPdfFromUrlV5_() {
  if (!_renderPdfFromUrlV5Cache) {
    _renderPdfFromUrlV5Cache = require("./renderpdf").renderPdfFromUrl_v5;
  }

  return _renderPdfFromUrlV5Cache;
}

const { google } = require("googleapis");


// Read Firebase runtime config from env (both dev and prod)
/*
Important notes:
From this point on, everywhere else in your file you can safely use:
firebaseProjectId (for ALLOW_BY_PROJECT, Secret Manager paths, etc.)
admin.database() / admin.firestore() / admin.storage() fully initialized for the current project (dev or prod).
Do not re-declare FIREBASE_CONFIG or firebaseProjectId later in the file. Just reuse these.
*/

// --- Firebase project config ---
const FIREBASE_CONFIG = JSON.parse(process.env.FIREBASE_CONFIG || "{}");
const firebaseProjectId =
  FIREBASE_CONFIG.projectId ||
  process.env.GCLOUD_PROJECT ||
  process.env.GOOGLE_CLOUD_PROJECT ||
  "myspecialinvitation-1c8dd"; // safe default

// 🔐 Explicit RTDB URLs per project (prod + dev)
const RTDB_URLS = {
  "myspecialinvitation-1c8dd":
    "https://myspecialinvitation-1c8dd-default-rtdb.europe-west1.firebasedatabase.app",
  "myspecialinvitation-dev":
    "https://myspecialinvitation-dev-default-rtdb.europe-west1.firebasedatabase.app",
};

// This is the *only* databaseURL we use for admin.database()
const databaseURL =
  FIREBASE_CONFIG.databaseURL || RTDB_URLS[firebaseProjectId] || undefined;

// Initialize Admin SDK exactly once
try {
  admin.app();
} catch {
  admin.initializeApp({
    ...FIREBASE_CONFIG,
    storageBucket:
      FIREBASE_CONFIG.storageBucket || `${firebaseProjectId}.appspot.com`,
    databaseURL,
  });
}

const rtdb = admin.database();
const bucket = admin.storage().bucket();
console.log("[BOOT] projectId:", firebaseProjectId, "databaseURL:", databaseURL, "bucket:", bucket.name);



// Load the downloaded service account JSON from the functions folder.
// File: functions/support-email-service-account.json
const supportEmailServiceAccount = require("./support-email-service-account.json");

const { getEmailTemplate, normalizeEmailLanguage, renderTemplate } = require("./email-templates");

const invipdfs = require("./invipdfs");

const fetch = require("node-fetch"); // if you're on node20 and not using global fetch reliably

console.log("[BOOT] has fetch:", typeof fetch);

const { onValueCreated } = require("firebase-functions/v2/database");


exports.runtimeInfoV2 = onRequestV2(
  { region: REGION },
  (req, res) => {
    const { preflightHandled } = setCors(req, res);
    if (preflightHandled) return;

    res.json({
      ok: true,
      projectId: process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT,
      node: process.version,
      platform: process.platform,
      region: REGION,
      gen: "gen2-http",
      at: new Date().toISOString(),
    });
  }
);


// =================== DROP-IN: renderInvitationPdfBuffer (functions/index.js) ===================
// This renders ONE PDF (one guest) by calling Puppeteer on a personalized HTML URL.
// IMPORTANT: This function does NOT loop. Do not put Drive upload logic here.

// v1.3-step1 — deterministic token injection + deterministic logging
async function renderInvitationPdfBuffer({
  ticketId,
  guestName,
  invitationUrl = null,
  invitationPath = null,
  tVal = null,
}) {
  console.log("[BUILD] renderInvitationPdfBuffer v1.3-step1", { ticketId, guestName });

  // Ensure ticket loaded
  if (!tVal) {
    const tSnap = await admin.database().ref(`tickets/${ticketId}`).get();
    if (!tSnap.exists()) throw new Error(`Ticket not found: ${ticketId}`);
    tVal = tSnap.val() || {};
  }

  // Resolve invitationUrl/path from ticket if not provided
  invitationUrl = invitationUrl || tVal?.assets?.invitationUrl || null;
  invitationPath = invitationPath || tVal?.assets?.invitationPath || null;

  if (!invitationUrl && !invitationPath) {
    throw new Error("No merged invitation HTML found (assets.invitationUrl/assets.invitationPath).");
  }

  const form = tVal?.form || {};
  const assets = tVal?.assets || {};
  const access = tVal?.access || {};

  // Base URL
  let baseUrl = invitationUrl ? String(invitationUrl).trim() : "";
  if (!baseUrl) {
    const origin = String(process.env.PUBLIC_ORIGIN || "").trim();
    if (!origin) throw new Error("Missing PUBLIC_ORIGIN to resolve invitationPath.");
    baseUrl = new URL(String(invitationPath).trim(), origin).toString();
  }

  // Optional user image
  const userImgUrl = String(
    assets.uploadedImageUrl ||
    assets.userImageUrl ||
    form.uploadedImageUrl ||
    tVal?.uploadedImageUrl ||
    ""
  ).trim();

  const hostName = computeHostNameForTicket(tVal);
  const eventType = computeEventTypeForTicket(tVal);

  // Token (same path your hostadmin uses)
  const token = String(access.invitationToken || "").trim();

  // Deterministic proof: does ticket have token here?
  console.log("[PDF v1.3-step1] token_present:", !!token, "len:", token.length, "access_keys:", Object.keys(access || {}));

  const u = new URL(baseUrl);

  if (userImgUrl) u.searchParams.set("userImg", userImgUrl);

  u.searchParams.set("pdf", "1");
  u.searchParams.set("ticket", String(ticketId));
  u.searchParams.set("guestName", String(guestName || "").trim());
  u.searchParams.set("hostName", String(hostName || "").trim());
  u.searchParams.set("eventType", String(eventType || "").trim());

  if (token) u.searchParams.set("token", token);

  const htmlUrl = u.toString();

  const appOrigin = String(process.env.APP_ORIGIN || "https://myspecialinvitation.com").trim();
  u.searchParams.set("appOrigin", appOrigin);


  // Deterministic proof: does final htmlUrl contain token?
  console.log("[PDF v1.3-step1] htmlUrl_has_token:", htmlUrl.includes("token="));
  console.log("[PDF v1.3-step1] htmlUrl_redacted:", htmlUrl.replace(/token=[^&]+/i, "token=REDACTED"));

  const renderPdfFromUrl_v5 = getRenderPdfFromUrlV5_();

  const pdfBuffer = await renderPdfFromUrl_v5(htmlUrl);
  if (!Buffer.isBuffer(pdfBuffer)) throw new Error("renderPdfFromUrl_v5 did not return a Buffer");
  return pdfBuffer;
}

// Keep region consistent for Gen2 endpoints (call once at module load)
setGlobalOptions({ region: REGION });

/*
//pass PDF the needed values as query params (Functions
function computeHostNameForTicket(tVal) {
  const f = tVal?.form || {};
  const bride = String(f?.bride || f?.Bride || "").trim();
  const groom = String(f?.groom || f?.Groom || "").trim();
  if (bride && groom) return `${bride} & ${groom}`;

  const one = String(f?.name || f?.Name || f?.primaryName || "").trim();
  const two = String(f?.secondaryName || "").trim();
  if (one && two) return `${one} & ${two}`;

  return one || bride || groom || "Host";
}

function computeEventTypeForTicket(tVal) {
  return String(tVal?.invitationType || tVal?.form?.type || "Invitation").trim();
}

*/


async function getDriveClientForPdf_() {
  const auth = new google.auth.GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/drive"],
  });

  return google.drive({
    version: "v3",
    auth,
  });
}





//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::
// ---------------- News helpers ----------------
//:::::::::::::::::::::::::::::::::::::::::::::::::::::
function normalizeEligibleRecipients_(rsvpMap) {
  return Object.entries(rsvpMap || {})
    .map(([rsvpId, row]) => ({ rsvpId, ...(row || {}) }))
    .map((row) => {
      const email = String(row.email || "").trim().toLowerCase();
      const guestName = String(row.guestName || row.name || "").trim();

      const wantsNotifications = row.notifyAboutUpdates === true;
      const isRegistered =
        String(row.attending || "").trim().toLowerCase() === "yes";

      if (!email || !wantsNotifications || !isRegistered) return null;

      return { rsvpId: row.rsvpId, email, guestName };
    })
    .filter(Boolean);
}

function buildInvitationUrl_(ticketId, ticket) {
  const token =
    ticket?.access?.invitationToken ||
    ticket?.access?.token ||
    "";

  const base = "https://www.myspecialinvitation.com/invite/prvt-invite.html";
  return token
    ? `${base}?ticket=${encodeURIComponent(ticketId)}&token=${encodeURIComponent(token)}`
    : `${base}?ticket=${encodeURIComponent(ticketId)}`;
}

function firstNonEmpty_(...vals) {
  for (const v of vals) {
    const s = String(v ?? "").trim();
    if (s) return s;
  }
  return "";
}



//:::::::::::::::::::::::::::::::::::::::::::::::::::::::
//:::::::::::::::::END OF NEWS Helpers::::::::::::::::::::::::::::::::::::::
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::



function v2Opts_(overrides = {}) {
  return {
    // region is already set by setGlobalOptions; you can keep it explicit if you prefer:
    region: REGION,
    cors: false,          // you already enforce CORS with applyCors_
    timeoutSeconds: 120,
    memory: "512MiB",
    ...overrides,
  };
}

function computeHostNameForTicket(tVal) {
  const f = tVal?.form || {};

  const bride = String(
    f.BrideNm || f.Bride || f.brideName || f.bride || ""
  ).trim();

  const groom = String(
    f.BridegrmNm || f.Bridegroom || f.Groom || f.groomName || f.groom || ""
  ).trim();

  if (bride && groom) return `${bride} & ${groom}`;

  // fallback “host” fields if you store them differently
  const host = String(
    f.otherInvitationLabel ||
    f.name1 ||
    f.birthdayName ||
    f.hostName ||
    f.HostName ||
    f.name ||
    f.Name ||
    f.primaryName ||
    f.companyName ||
    f.eventTitle ||
    ""
  ).trim();

  return host || bride || groom || "Host";
}

//:::::::::::::::::::::::::::::::Begin GAS Quota Tuning:::::::::::::::::::::::::::::::::::::::::::

function dayKeyUTC_(ms = Date.now()) {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const da = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${da}`;
}

function nextUtcMidnightMs_(ms = Date.now()) {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0);
}


function applyCors_(req, res) {
  const origin = req.get("origin") || "";

  const allow = new Set([
  // MSI PROD
  "https://www.myspecialinvitation.com",
  "https://myspecialinvitation.com",
  "https://myspecialinvitation-1c8dd.web.app",
  "https://myspecialinvitation-1c8dd.firebaseapp.com",

  // Save My Date PROD
  "https://www.savemysidate.com",
  "https://savemysidate.com",
  "https://savemysidate-721a9.web.app",
  "https://savemysidate-721a9.firebaseapp.com",

  // MSI DEV
  "https://myspecialinvitation-dev.web.app",
  "https://myspecialinvitation-dev.firebaseapp.com",

  // Save My Date DEV
  "https://savemysidate-dev.web.app",
  "https://savemysidate-dev.firebaseapp.com",

  // Local
  "http://localhost:5000",
  "http://127.0.0.1:5000",
  "http://localhost:5002",
  "http://127.0.0.1:5002",
]);

  if (origin && allow.has(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }

  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");

  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Firebase-AppCheck");

  res.set("Access-Control-Max-Age", "3600");

  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return true;
  }
  return false;
}



/**
 * Atomically consumes up to `want` tokens from a global bucket in RTDB.
 * Returns { granted, nextAllowedAtMs, snapshot }.
 */

async function consumeGasTokens_(rendererId, want) {
  const rid = String(rendererId || "gasA");
  const ref = admin.database().ref(`quota/renderers/${rid}`);
  const now = Date.now();
  const grantId = Math.random().toString(36).slice(2);

  const cfgCapacity = Number(process.env.GAS_BUCKET_CAPACITY || 10);
  const cfgRefillPerSec = Number(process.env.GAS_REFILL_PER_SEC || (1 / 20));
  const cfgSoftCap = Number(process.env.GAS_SOFTCAP || 1300);
  const cfgLimitPerWindow = Number(process.env.GAS_LIMIT_PER_WINDOW || 1500);

  // DEPLOY MARKER (so you can prove the right code is running)
  console.log("[TOKENS] v2 single-arg tx rid=", rid);

  const tx = await ref.transaction((cur) => {
    const s = cur || {};

    const nextResetAt = Number(s.nextResetAt || 0);
    if (!s.windowStartAt || !nextResetAt || now > nextResetAt) {
      s.windowStartAt = now;
      s.nextResetAt = now + 24 * 60 * 60 * 1000;
      s.used = 0;
      s.tokens = cfgCapacity;
      s.lastRefillMs = now;
    }

    s.softCap = Number(s.softCap || cfgSoftCap);
    s.limitPerWindow = Number(s.limitPerWindow || cfgLimitPerWindow);

    const last = Number(s.lastRefillMs || now);
    const elapsedSec = Math.max(0, (now - last) / 1000);
    const capacity = Number(s.capacity || cfgCapacity);
    const refillPerSec = Number(s.refillPerSec || cfgRefillPerSec);
    const tokensNow = Math.min(capacity, Number(s.tokens || 0) + elapsedSec * refillPerSec);

    s.capacity = capacity;
    s.refillPerSec = refillPerSec;
    s.lastRefillMs = now;
    s.updatedAt = now;

    const used = Number(s.used || 0);

    if (used >= s.softCap) {
      s.tokens = tokensNow;
      s.lastGrantId = grantId;
      s.lastGrant = 0;
      s.lastGrantAt = now;
      return s;
    }

    const canGrant = Math.min(Number(want || 0), Math.floor(tokensNow));
    if (canGrant <= 0) {
      s.tokens = tokensNow;
      s.lastGrantId = grantId;
      s.lastGrant = 0;
      s.lastGrantAt = now;
      return s;
    }

    s.tokens = tokensNow - canGrant;
    s.used = used + canGrant;

    s.lastGrantId = grantId;
    s.lastGrant = canGrant;
    s.lastGrantAt = now;

    return s;
  });

  const s = tx.snapshot.val() || {};
  const granted = s.lastGrantId === grantId ? Number(s.lastGrant || 0) : 0;

  const nextResetAt = Number(s.nextResetAt || 0);
  const used = Number(s.used || 0);
  const softCap = Number(s.softCap || cfgSoftCap);

  let nextAllowedAtMs = now;
  if (used >= softCap && nextResetAt) nextAllowedAtMs = nextResetAt;
  else {
    const refillPerSec = Number(s.refillPerSec || cfgRefillPerSec);
    const tokens = Number(s.tokens || 0);
    if (want > 0 && refillPerSec > 0 && Math.floor(tokens) <= 0) {
      nextAllowedAtMs = now + Math.ceil((1 - tokens) / refillPerSec) * 1000;
    }
  }

  return {
    granted,
    nextAllowedAtMs,
    nextResetAt,
    remainingSoft: Math.max(0, softCap - used),
    state: s,
  };
}


// ---------------- Renderer config cache (RTDB -> endpointUrl) ----------------
const _rendererCache = {
  fetchedAt: 0,
  ttlMs: 60_000,
  map: {}, // { gasA: {enabled, endpointUrl, softCap, limitPerWindow}, gasB: {...} }
};

async function refreshRendererCache_(force = false) {
  const now = Date.now();
  if (!force && now - _rendererCache.fetchedAt < _rendererCache.ttlMs) return _rendererCache.map;

  try {
    const snap = await admin.database().ref("pdfRenderers").get();
    const val = snap.exists() ? (snap.val() || {}) : {};

    // normalize + store
    const out = {};
    for (const rid of Object.keys(val)) {
      const r = val[rid] || {};
      // accept both "enable" and "enabled" (you currently have a typo in gasB)
      const enabled =
        typeof r.enabled === "boolean" ? r.enabled :
          (typeof r.enable === "boolean" ? r.enable : undefined);

      out[rid] = {
        enabled,
        endpointUrl: String(r.endpointUrl || "").trim(),
        softCap: Number(r.softCap || 0),
        limitPerWindow: Number(r.limitPerWindow || 0),
      };
    }

    _rendererCache.map = out;
    _rendererCache.fetchedAt = now;
    return out;
  } catch (e) {
    console.log("[renderers] refresh failed:", String(e?.message || e));
    _rendererCache.fetchedAt = now; // avoid hot-looping
    return _rendererCache.map || {};
  }
}

/* ::::::::::::::::::::rendererEnabled_:::::::::::::::::::::::::::::
It supports dynamic enable/disable via your RTDB/cache (pdfRenderers/...enabled), 
which is exactly what you want for future “flip gasB on/off” without redeploy.
It still honors GAS_B_ENABLED=true as a fallback.
It avoids the brittle "false" default + case sensitivity problem.
*/
function rendererEnabled_(rendererId) {
  const rid = String(rendererId || "gasA");
  const r = _rendererCache.map?.[rid];

  if (r && typeof r.enabled === "boolean") return r.enabled;

  // fallback: gasA on by default, gasB controlled by env var
  if (rid === "gasB") return String(process.env.GAS_B_ENABLED || "").toLowerCase() === "true";
  return true;
}
// End::::::::::::::::::::rendererEnabled_:::::::::::::::::::::::::::::

async function getRendererEndpointUrl_(rendererId) {
  const rid = String(rendererId || "gasA").trim();
  const tail = (s) => String(s || "").slice(-18);

  await refreshRendererCache_(true);

  // 1) RTDB source of truth
  const cacheUrl = String(_rendererCache?.map?.[rid]?.endpointUrl || "").trim();

  // 2) Legacy env fallback
  const envUrlDefault = String(process.env.PDF_OVERLAY_RENDERER_URL || "").trim();
  const envUrlA = String(process.env.PDF_OVERLAY_RENDERER_URL_A || envUrlDefault || "").trim();
  const envUrlB = String(process.env.PDF_OVERLAY_RENDERER_URL_B || "").trim();

  console.log("[PDF] endpointUrl sources:", {
    rid,
    cacheTail: tail(cacheUrl),
    envDefaultTail: tail(envUrlDefault),
    envATail: tail(envUrlA),
    envBTail: tail(envUrlB),
    source: cacheUrl ? "RTDB pdfRenderers endpointUrl" : "env fallback",
  });

  if (cacheUrl) return cacheUrl;

  if (rid === "gasB") {
    if (!envUrlB) throw new Error("Missing endpointUrl for gasB: no RTDB endpointUrl and no env PDF_OVERLAY_RENDERER_URL_B");
    return envUrlB;
  }

  if (!envUrlA) throw new Error("Missing endpointUrl for gasA: no RTDB endpointUrl and no env PDF_OVERLAY_RENDERER_URL_A/default");
  return envUrlA;
}

/*:::::::::::::::::::function familyFromTypeKey_(typeKey) below:::::::::::::::::
/*:::::::::::::::::::IMPORTANT:::::::::::::::::::::::::::::::::::::::::::::
2) Output path hardcoded to wedding copyfolder — what you actually need to do
This is not a change you do in the UI. It’s a backend change in your merge/publish function (index.js) so that when you publish a Birthday ticket, the merged HTML gets written under the birthday folder, not always under wedtmplts.
What’s wrong today
Your merge pipeline writes merged output to something like:
public/htmltmplts/privateinvis/wedtmplts/coretmplts/copyfolder/...
Even for birthday/corporate. It works, but it’s messy.
:::::::::::::::::::IMPORTANT:::::::::::::::::::::::::::::::::::::::::::::
*/

function familyFromTypeKey_(typeKey) {
  const t = String(typeKey || "").toLowerCase();

  const map = {
    wedding: "wedtmplts",
    birthday: "bdaytmplts",
    privateparty: "prvtptytmplts",
    clubparty: "clbptytmplts",
    anniversary: "annitmplts",
    christian: "christmplts",
    muslim: "musltmplts",
    jewish: "jwishtmplts",
    judea: "jwishtmplts",
    buddhist: "buddtmplts",
    buddha: "buddtmplts",
    graduation: "gradtmplts",
    funeral: "funrtmplts",

    // corporate examples
    event: "eventmplts",
    convention: "convtmplts",
    inauguration: "inagtmplts",
    seminar: "smnrtmplts",
    yearendparty: "yendptytmplts",
    others: "othstmplts",
    other: "othstmplts",
  };

  return map[t] || "wedtmplts"; // fallback keeps current behavior
}
//:::::::::::::::::::IMPORTANT:::::::::::::::::::::::::::::::::::::::::::::



function gasUrlForRenderer_(rendererId) {
  const rid = String(rendererId || "gasA").trim();

  const cacheUrl = String(_rendererCache?.map?.[rid]?.endpointUrl || "").trim();
  if (cacheUrl) return cacheUrl;

  // Legacy env fallback
  const urlDefault = String(process.env.PDF_OVERLAY_RENDERER_URL || "").trim();
  const urlA = String(process.env.PDF_OVERLAY_RENDERER_URL_A || urlDefault || "").trim();
  const urlB = String(process.env.PDF_OVERLAY_RENDERER_URL_B || "").trim();

  if (rid === "gasB") return urlB || urlA;
  return urlA;
}

async function peekRendererQuota_(rendererId) {
  const ref = admin.database().ref(`quota/renderers/${rendererId}`);
  const snap = await ref.get();
  const s = snap.exists() ? (snap.val() || {}) : {};
  return {
    softCap: Number(s.softCap || 1300),
    used: Number(s.used || 0),
    nextResetAt: Number(s.nextResetAt || 0),
    enabled: s.enabled !== false,
  };
}

/**
 * Pick renderer for a new job:
 * - prefer enabled renderer with max remainingSoft
 * - if both exhausted, choose earliest nextResetAt (or default gasA)
 */
async function pickRendererForJob_() {
  await refreshRendererCache_(true);

  const candidates = [];

  // optional: define the “tie band” where we spread load instead of always picking gasA
  const SPREAD_DELTA = Number(process.env.GAS_PICK_SPREAD_DELTA || 25); // PDFs

  for (const rid of ["gasA", "gasB"]) {
    if (!rendererEnabled_(rid)) continue;

    const url = gasUrlForRenderer_(rid);
    if (!url) continue;

    const q = (await peekRendererQuota_(rid)) || {};
    const softCap = Number(q.softCap ?? process.env.GAS_SOFTCAP ?? 1300);
    const used = Number(q.used ?? 0);
    const nextResetAt = Number(q.nextResetAt ?? 0);

    const remainingSoft = Math.max(0, softCap - used);
    candidates.push({ rid, softCap, used, nextResetAt, remainingSoft });
  }

  if (candidates.length === 0) {
    return { rid: "gasA", remainingSoft: 0, nextResetAt: 0 };
  }

  // only those with remainingSoft > 0 are “available today”
  const available = candidates.filter(c => c.remainingSoft > 0);

  if (available.length === 1) return available[0];

  if (available.length > 1) {
    // sort by remainingSoft desc
    available.sort((a, b) => b.remainingSoft - a.remainingSoft);

    const top = available[0];
    const second = available[1];

    // if close enough, round-robin to engage gasB earlier
    if ((top.remainingSoft - second.remainingSoft) <= SPREAD_DELTA) {
      const pickedRid = await pickRidRoundRobin_(available.map(x => x.rid));
      const picked = available.find(x => x.rid === pickedRid);
      return picked || top;
    }

    return top;
  }

  // none available → pick earliest reset (fallback to +1h if unknown)
  candidates.sort((a, b) => (a.nextResetAt || Infinity) - (b.nextResetAt || Infinity));
  const best = candidates[0];
  const nextReset = Number(best.nextResetAt || 0);
  return {
    ...best,
    nextResetAt: nextReset > 0 ? nextReset : (Date.now() + 60 * 60 * 1000),
  };
}

/**
 * Round-robin selection persisted in RTDB so it works across Cloud Run instances.
 * Writes to: quota/picker/lastRid
 */
async function pickRidRoundRobin_(rids) {
  const list = Array.from(new Set(rids.map(r => String(r || "").trim()).filter(Boolean)));
  if (list.length === 0) return "gasA";
  if (list.length === 1) return list[0];

  const ref = admin.database().ref("quota/picker/lastRid");
  const now = Date.now();

  const tx = await ref.transaction((cur) => {
    const last = (typeof cur === "string") ? cur : String(cur?.rid || "");
    const idx = last ? list.indexOf(last) : -1;
    const next = list[(idx + 1) % list.length];
    return { rid: next, at: now };
  });

  const v = tx.snapshot.val();
  return String(v?.rid || list[0]);
}



//::END:::::::::::::::Pin each job to a renderer:::::::::::::::::::


// REPLACEMENT (file-scope helper)
function normalizeB64_(s) {
  const raw = String(s || "").trim();
  if (!raw) return "";
  return raw.replace(/^data:image\/\w+;base64,/, "").trim();
}


/*
 Important operational note: In your worker loop, call this with want = 1 only. 
 That makes the “granted inference” safe enough without extra bookkeeping.
(If you want perfect accounting, we can add a state.lastGrantMs and set it inside
the transaction when canGrant>0, then check it after.)
*/
//END :::::::::::::::::::::::::::::::Begin GAS Quota Tuning:::::::::::::::::::::::::::::::::::::::::::




/**
 * TEMP PLACEHOLDER.
 * Replace with your chosen renderer (Cloud Run / headless chromium service).
 * Must return a Buffer containing a valid PDF.
    */
async function renderInvitationPdfPreviewBuffer({ ticketId }) {
  const stamp = new Date().toISOString();
  return await renderInvitationPdfBuffer({
    ticketId,
    guestName: `SAMPLE - ${stamp}`,
  });
}




//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//:::::::::::::::::::::::::::::::::::Add slide-assets + hero extraction::::::::::::::::::::::::::::::
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
let __privateSlideAssetsCache = { ts: 0, data: null };
const SLIDE_ASSETS_TTL_MS = 60_000; // 1 minute (adjust as you like)
// If you want “always fresh slide while testing”, set SLIDE_ASSETS_TTL_MS = 0.

async function loadPrivateSlideAssets_() {
  const now = Date.now();
  if (__privateSlideAssetsCache.data && (now - __privateSlideAssetsCache.ts) < SLIDE_ASSETS_TTL_MS) {
    return __privateSlideAssetsCache.data;
  }

  const path = "public/databases/PrivateInvitationSlideAssets.json";
  const txt = await readTextFile(path);
  __privateSlideAssetsCache = { ts: now, data: JSON.parse(txt) };
  return __privateSlideAssetsCache.data;
}

async function downloadBucketImageAsBase64_(objectPath) {
  const p = String(objectPath || "").trim().replace(/^\/+/, "");
  if (!p) return { b64: "", mime: "" };
  const [buf] = await bucket.file(p).download();
  // backgrounds are png in your templates 
  return { b64: buf.toString("base64"), mime: "image/png" };
}

async function fetchUrlAsBuffer_(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`fetch failed ${resp.status} for ${url}`);
  const ab = await resp.arrayBuffer();
  return Buffer.from(ab);
}

function detectMimeFromBuffer_(buf) {
  if (!buf || buf.length < 4) return "image/png";
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return "image/png";
  // JPG
  if (buf[0] === 0xFF && buf[1] === 0xD8) return "image/jpeg";
  return "application/octet-stream";
}

async function extractHeroUrlFromMergedHtml_(tVal) {
  // Prefer reading the merged HTML stored in bucket via invitationPath
  const p = String(tVal?.assets?.invitationPath || "").trim();
  if (!p) return "";

  const html = await readTextFile(p);

  // Extract <img ... src="..."> entries and pick the non-decorative one
  // Your sample templates have alt="Invitation image" or alt="Wedding image" 
  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  const candidates = imgTags.map(tag => {
    const src = (tag.match(/\bsrc=["']([^"']+)["']/i) || [])[1] || "";
    const alt = (tag.match(/\balt=["']([^"']+)["']/i) || [])[1] || "";
    return { src: src.trim(), alt: alt.trim() };
  }).filter(x => x.src && /^https?:\/\//i.test(x.src));

  // Prefer the intended main image
  const hit =
    candidates.find(x => /invitation image|wedding image/i.test(x.alt)) ||
    candidates.find(x => !/decorative/i.test(x.alt)) ||
    candidates[0];

  return hit?.src || "";
}


function computeInviteTitle_(tVal) {
  const f = tVal?.form || {};
  const bride = String(f.bride || f.Bride || f.BrideNm || "").trim();
  const groom = String(f.groom || f.Groom || f.BridegrmNm || "").trim();

  if (bride && groom) return `${bride} & ${groom}`;

  const one = String(f.otherInvitationLabel || f.name1 || f.name || f.primaryName || "").trim();
  const two = String(f.secondaryName || "").trim();
  if (one && two) return `${one} & ${two}`;

  return bride || groom || String(tVal?.invitationType || f.type || "Invitation").trim();
}


//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//::::::::::::::END:::::::::::::::::::::Add slide-assets + hero extraction::::::::::::::::::::::::::::::
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::



/*IMPORTANT:
  - This version renders HTML -> PDF via renderPdfFromUrl_v5(url)
  - It supports per-guest injection by adding guestName query param
  - It preserves your existing signature expectations for both preview and final callers
*/



// Small helper to create a minimal RTDB ticket skeleton
async function createRtdbSkeletonTicket(ticketId, payload) {
  const rtdb = admin.database();
  const ticketRef = rtdb.ref(`tickets/${ticketId}`);

  const nowMs = Date.now();

  const category =
    payload?.category ||
    payload?.invitationCategory ||
    "private";

  const invitationType =
    payload?.invitationType ||
    payload?.type ||
    "wedding";

  // Optional owner email to show in the dashboard later
  const ownerEmail =
    payload?.email ||
    payload?.user?.email ||
    null;

  const skeleton = {
    ticketId,
    category,
    invitationType,
    ownerEmail,

    access: {
      // For private invites we allow public read via ticket link.
      // (Corporate flows might tighten this later.)
      isPublic: true,
    },

    status: "preparing",         // pipeline state
    statusDetails: null,

    assets: {
      invitationHtmlUrl: null,   // filled by merge/publish pipeline
      coverImageUrl: null,
    },

    pdf: {
      status: "not_started",
      url: null,
    },

    createdAt: nowMs,
  };

  await ticketRef.set(skeleton);
  console.log("[ticket/skeleton] created for", ticketId);
}


// Server side mapping for front-end (EVENT_LABELS + toFriendlyEventType).
const EVENT_LABELS = {
  RLGS: "Religion",
  RSTUR: "Restauration",
  RFRMNT: "Refreshment",
  PTY: "Party",
  OTHRS: "Others",
};


function guestNameFromTicket_(ticket) {
  const form = ticket?.form || {};

  // Only use real guest/recipient-side fields here.
  // Do NOT fall back to host fields like name1, bride, groom, etc.
  return firstNonEmpty_(
    ticket?.guestName,
    form.guestName,
    form.recipientName,
    form.inviteeName,
    form.companyName
  );
}


function toFriendlyEventType(raw) {
  if (!raw) return "";
  const upper = String(raw).toUpperCase();       // "TPY1RLGS"
  const cleaned = upper.replace(/^TPY\d+/, "");  // "RLGS", "RSTUR", ...

  let key = null;
  if (cleaned.includes("RLGS")) key = "RLGS";
  else if (cleaned.includes("RSTUR")) key = "RSTUR";
  else if (cleaned.includes("RFRM")) key = "RFRMNT";
  else if (cleaned.includes("PTY")) key = "PTY";
  else if (cleaned.includes("OTH")) key = "OTHRS";

  return key && EVENT_LABELS[key] ? EVENT_LABELS[key] : raw;
}
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::

async function markPdfReadyEmailSentOnce(ticketId) {
  const ref = admin.database().ref(`tickets/${ticketId}/status/pdfReadyEmailSent`);
  const tx = await ref.transaction((cur) => {
    if (cur === true) return; // already sent
    return true;
  });
  return !!tx.committed;
}

function escHtml_(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

//::::::::::Send one email when the job becomes ready (idempotent):::::::::
//:::::::::: Add idempotency flag under ticket status in RTDB::::::::::::::::

async function notifyHostPdfsReadyFolderOnly_({ ticketId, tVal, folderLink }) {
  const ownerEmail = String(tVal?.ownerEmail || tVal?.access?.ownerEmail || "").trim();
  if (!ownerEmail) return;

  const subject = `PDFs ready: ${ticketId}`;

  const inviteTitle =
    (String(tVal?.form?.bride || "").trim() && String(tVal?.form?.groom || "").trim())
      ? `${String(tVal.form.bride).trim()} & ${String(tVal.form.groom).trim()}`
      : String(tVal?.invitationType || tVal?.form?.type || "Invitation").trim();

  const html = [
    `<p>Hello,</p>`,
    `<p>Your PDFs are ready.</p>`,
    `<ul>`,
    `<li><strong>Ticket:</strong> ${escHtml_(ticketId)}</li>`,
    `<li><strong>Invitation:</strong> ${escHtml_(inviteTitle)}</li>`,
    `<li><strong>PDF folder:</strong> <a href="${escHtml_(folderLink)}">Open in Drive</a></li>`,
    `</ul>`,
    `<p>Best regards,<br/>MySpecialInvitation</p>`,
  ].join("\n");

  await sendSupportEmailWithTimeout(
    {
      to: [ownerEmail, "support@myspecialinvitation.com"], // optional support copy
      subject,
      html,
      replyTo: "support@myspecialinvitation.com",
    },
    15000
  );
}
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::




function sendSupportEmailWithTimeout(options, ms = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`sendSupportEmail timeout after ${ms}ms`));
    }, ms);

    sendSupportEmail(options)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}



// ================= PDF terminal-failure support handling =================
const PDF_FAILURE_NOTIFY_LOCK_MS = 15 * 60 * 1000;

function getPdfSupportEmail_() {
  return String(
    process.env.PDF_SUPPORT_EMAIL ||
    "support@myspecialinvitation.com"
  ).trim();
}

function buildPdfSupportCode_(ticketId, jobId) {
  return `PDF-${String(ticketId || "UNKNOWN").trim()}-${String(jobId || "UNKNOWN").trim()}`;
}

function buildPdfPublicFailureMessage_(supportCode) {
  const refText = supportCode ? ` Reference: ${supportCode}.` : "";
  return (
    "PDF generation could not be completed. " +
    "The MySpecialInvitation administration team has been notified and will review this invitation. " +
    "No further action is required at the moment." +
    refText
  );
}

function pdfFailureNotificationRef_(ticketId) {
  return admin.database().ref(`tickets/${ticketId}/pdf/supportNotification`);
}

async function claimPdfFailureNotification_(ticketId, jobId, supportCode) {
  const ref = pdfFailureNotificationRef_(ticketId);
  const now = Date.now();
  const to = getPdfSupportEmail_();

  const tx = await ref.transaction((cur) => {
    const current = cur || {};

    if (
      String(current.jobId || "") === String(jobId || "") &&
      current.state === "sent"
    ) {
      return;
    }

    if (
      String(current.jobId || "") === String(jobId || "") &&
      current.state === "sending" &&
      Number(current.lockedAt || 0) > 0 &&
      now - Number(current.lockedAt || 0) < PDF_FAILURE_NOTIFY_LOCK_MS
    ) {
      return;
    }

    return {
      state: "sending",
      jobId: String(jobId || ""),
      supportCode: String(supportCode || ""),
      to,
      lockedAt: now,
      attemptedAt: now,
      error: null,
    };
  });

  return {
    claimed: tx.committed === true,
    ref,
    to,
  };
}

async function notifyPdfGenerationFailureOnce_({
  ticketId,
  jobId,
  rendererId,
  ticket,
  job,
  technicalError,
  supportCode,
}) {
  const claim = await claimPdfFailureNotification_(
    ticketId,
    jobId,
    supportCode
  );

  if (!claim.claimed) {
    console.log("[pdfFailureSupport] skipped; already sent or locked", {
      ticketId,
      jobId,
      supportCode,
    });
    return { sent: false, reason: "already_sent_or_locked" };
  }

  const results = job?.results || {};
  const errorRows = Object.entries(results)
    .map(([index, row]) => ({
      index,
      guestName: String(row?.guestName || ""),
      error: String(row?.error || ""),
      status: String(row?.status || ""),
    }))
    .filter((row) => row.error || row.status.toLowerCase() === "error")
    .slice(0, 5);

  const errorList = errorRows.length
    ? errorRows.map((row) => `
        <li>
          <strong>Index:</strong> ${escHtml_(row.index)}<br>
          <strong>Guest:</strong> ${escHtml_(row.guestName || "-")}<br>
          <strong>Error:</strong> ${escHtml_(row.error || "-")}
        </li>
      `).join("")
    : "<li>No result-row error was captured.</li>";

  const html = `
    <h2>MSI PDF generation requires administration review</h2>
    <p><strong>Project:</strong> ${escHtml_(firebaseProjectId)}</p>
    <p><strong>Ticket ID:</strong> ${escHtml_(ticketId)}</p>
    <p><strong>Job ID:</strong> ${escHtml_(jobId)}</p>
    <p><strong>Renderer:</strong> ${escHtml_(rendererId || "-")}</p>
    <p><strong>Owner email:</strong> ${escHtml_(ticket?.ownerEmail || ticket?.access?.ownerEmail || "-")}</p>
    <p><strong>Invitation type:</strong> ${escHtml_(ticket?.invitationType || ticket?.form?.type || ticket?.form?.typeKey || "-")}</p>
    <p><strong>Template ID:</strong> ${escHtml_(ticket?.templateId || ticket?.form?.selectedTemplateId || ticket?.form?.templateId || "-")}</p>
    <p><strong>Support code:</strong> ${escHtml_(supportCode)}</p>

    <h3>Technical error</h3>
    <pre style="white-space:pre-wrap;">${escHtml_(String(technicalError || "Unknown PDF failure").slice(0, 4000))}</pre>

    <h3>Error samples</h3>
    <ol>${errorList}</ol>
  `;

  try {
    await sendSupportEmailWithTimeout(
      {
        to: [claim.to],
        subject: `[MSI PDF failure] ${ticketId} · ${supportCode}`,
        html,
        replyTo: claim.to,
      },
      15000
    );

    await claim.ref.update({
      state: "sent",
      sentAt: Date.now(),
      lockedAt: 0,
      error: null,
    });

    return { sent: true, to: claim.to };
  } catch (err) {
    const msg = String(err?.message || err);

    await claim.ref.update({
      state: "error",
      error: msg.slice(0, 2000),
      errorAt: Date.now(),
      lockedAt: 0,
    });

    console.error("[pdfFailureSupport] notification failed", {
      ticketId,
      jobId,
      supportCode,
      error: msg,
    });

    return { sent: false, reason: "send_failed", error: msg };
  }
}

async function markPdfFailureSupportRequired_({
  ticketId,
  jobId,
  rendererId,
  technicalError,
  ticket = null,
  job = null,
  jobStatus = "error",
}) {
  const tid = String(ticketId || "").trim();
  const jid = String(jobId || "UNKNOWN").trim() || "UNKNOWN";

  if (!tid) {
    throw new Error("Cannot mark PDF support-required without ticketId.");
  }

  let ticketVal = ticket;
  if (!ticketVal) {
    const ticketSnap = await admin.database().ref(`tickets/${tid}`).get();
    ticketVal = ticketSnap.exists() ? (ticketSnap.val() || {}) : {};
  }

  let jobVal = job;
  if (!jobVal && jid !== "UNKNOWN") {
    const jobSnap = await admin.database().ref(`pdfJobs/${jid}`).get();
    jobVal = jobSnap.exists() ? (jobSnap.val() || {}) : {};
  }
  jobVal = jobVal || {};

  const results = jobVal.results || {};
  const rows = Object.values(results);
  const doneCount = rows.filter(
    (row) => String(row?.status || "").toLowerCase() === "done"
  ).length;
  const resultErrorCount = rows.filter(
    (row) =>
      String(row?.status || "").toLowerCase() === "error" ||
      Boolean(row?.error)
  ).length;
  const requestedCount =
    Number(jobVal.requestedCount || 0) ||
    Number(ticketVal?.pdf?.requestedCount || 0) ||
    (Array.isArray(jobVal.guests)
      ? jobVal.guests.length
      : Object.keys(jobVal.guests || {}).length) ||
    0;
  const errorCount = Math.max(
    resultErrorCount,
    Number(jobVal.errorCount || 0),
    1
  );

  const finalRendererId = String(
    rendererId ||
    jobVal.rendererId ||
    ticketVal?.pdf?.rendererId ||
    "gasA"
  ).trim() || "gasA";

  const supportCode = buildPdfSupportCode_(tid, jid);
  const publicError = buildPdfPublicFailureMessage_(supportCode);
  const now = Date.now();
  const technicalMessage = String(
    technicalError ||
    ticketVal?.pdf?.lastError ||
    "PDF generation ended in a terminal error state."
  );

  await admin.database().ref(`tickets/${tid}/pdf`).update({
    status: "error",
    jobStatus,
    latestJobId: jid === "UNKNOWN"
      ? (ticketVal?.pdf?.latestJobId || null)
      : jid,
    rendererId: finalRendererId,
    requestedCount,
    doneCount,
    errorCount,
    nextRunAt: 0,
    updatedAt: now,
    publicStatus: "support_required",
    canRetry: false,
    publicError,
    supportCode,
    supportContact: getPdfSupportEmail_(),
    supportRequestedAt: now,
    lastError: technicalMessage.slice(0, 4000),
  });

  if (jid !== "UNKNOWN") {
    await admin.database().ref(`pdfJobs/${jid}`).update({
      status: "error",
      mode: "failed",
      nextRunAt: 0,
      updatedAt: now,
    });
  }

  await notifyPdfGenerationFailureOnce_({
    ticketId: tid,
    jobId: jid,
    rendererId: finalRendererId,
    ticket: ticketVal,
    job: jobVal,
    technicalError: technicalMessage,
    supportCode,
  });

  return {
    supportCode,
    publicError,
    rendererId: finalRendererId,
  };
}
// ================= END PDF terminal-failure support handling =================


//This uses existing Gmail/support email infrastructure. 
// The backend already has sendSupportEmailWithTimeout(...), 
// which wraps sendSupportEmail(...) and sends via support@myspecialinvitation.com.

const PAYMENT_CONFIRMATION_LOCK_MS = 5 * 60 * 1000; // 5 minutes

function paymentConfirmationStatusRef_(ticketId) {
  return admin.database().ref(`tickets/${ticketId}/payment/confirmationEmail`);
}



const SCANNER_ACTIVATION_EMAIL_LOCK_MS = 5 * 60 * 1000; // 5 minutes

function scannerActivationEmailRef_(ownerUid, entitlementId) {
  return admin.database().ref(
    `scannerEntitlements/${ownerUid}/${entitlementId}/payment/activationEmail`
  );
}

async function claimScannerActivationEmailSend_(ownerUid, entitlementId, source = "scanner-payment-trigger") {
  const ref = scannerActivationEmailRef_(ownerUid, entitlementId);
  const now = Date.now();
  const attemptId = `SCNACT-${now}-${Math.random().toString(36).slice(2, 8)}`;

  const tx = await ref.transaction((cur) => {
    if (cur?.state === "sent") return;

    if (
      cur?.state === "sending" &&
      cur?.lockedAt &&
      now - Number(cur.lockedAt) < SCANNER_ACTIVATION_EMAIL_LOCK_MS
    ) {
      return;
    }

    return {
      state: "sending",
      lockedAt: now,
      attemptId,
      source,
    };
  });

  return {
    ok: tx.committed === true,
    attemptId,
  };
}

async function markScannerActivationEmailSent_(ownerUid, entitlementId, attemptId, to) {
  await scannerActivationEmailRef_(ownerUid, entitlementId).update({
    state: "sent",
    sentAt: Date.now(),
    attemptId,
    to,
    error: null,
  });
}

async function markScannerActivationEmailFailed_(ownerUid, entitlementId, attemptId, err) {
  await scannerActivationEmailRef_(ownerUid, entitlementId).update({
    state: "error",
    lockedAt: 0,
    attemptId,
    errorAt: Date.now(),
    error: String(err?.message || err),
  });
}

async function notifyScannerEntitlementActivatedOnce_({
  ownerUid,
  entitlementId,
  entitlement,
  scopeId,
  source = "scanner-payment-trigger",
}) {
  const claim = await claimScannerActivationEmailSend_(ownerUid, entitlementId, source);
  if (!claim.ok) {
    return { sent: false, reason: "already_sent_or_locked" };
  }

  const to = String(entitlement?.ownerEmail || "").trim();
  if (!to) {
    const err = new Error("Missing owner email for scanner activation email.");
    await markScannerActivationEmailFailed_(ownerUid, entitlementId, claim.attemptId, err);
    return { sent: false, reason: "missing_email" };
  }

  const planLabel = String(entitlement?.planLabel || entitlement?.planCode || "MSI QR");
  const scanAllowance = Number(entitlement?.scanAllowance || 0);
  const maxDelegateSeats = Number(entitlement?.maxDelegateSeats || 0);
  const validTo = Number(entitlement?.validTo || 0);

  const scannerUrl = getScannerLandingUrlForProject_();
  const delegatesUrl = scannerUrl.replace("/scanner.html", "/delegates.html");

  const preferredLanguage = normalizeEmailLanguage(
    entitlement?.preferredLanguage || "en"
  );

  const localeForDates = preferredLanguage === "it" ? "it-IT" : "en-GB";

  const validToText = validTo
    ? new Date(validTo).toLocaleString(localeForDates)
    : "-";

  const template = getEmailTemplate("scanner_activation", preferredLanguage);

  const vars = {
    entitlementId: escHtml_(entitlementId),
    planLabel: escHtml_(planLabel),
    scanAllowance: String(scanAllowance),
    maxDelegateSeats: String(maxDelegateSeats),
    validTo: escHtml_(validToText),
    scopeId: escHtml_(scopeId || "-"),
    scannerUrl: escHtml_(scannerUrl),
    delegatesUrl: escHtml_(delegatesUrl)
  };

  const subject = renderTemplate(template.subject, vars);
  const html = renderTemplate(template.html, vars);


  try {
    await sendSupportEmailWithTimeout(
      {
        to,
        subject,
        html,
        replyTo: "support@myspecialinvitation.com",
      },
      15000
    );

    await markScannerActivationEmailSent_(ownerUid, entitlementId, claim.attemptId, to);
    return { sent: true };
  } catch (err) {
    await markScannerActivationEmailFailed_(ownerUid, entitlementId, claim.attemptId, err);
    return { sent: false, reason: "send_failed", error: err?.message || String(err) };
  }
}




async function claimPaymentConfirmationSend_(ticketId, source = "paid-status-trigger") {
  const ref = paymentConfirmationStatusRef_(ticketId);
  const now = Date.now();
  const attemptId = `PAYCONF-${now}-${Math.random().toString(36).slice(2, 8)}`;

  const tx = await ref.transaction((cur) => {
    if (cur?.state === "sent") return;

    if (
      cur?.state === "sending" &&
      cur?.lockedAt &&
      now - Number(cur.lockedAt) < PAYMENT_CONFIRMATION_LOCK_MS
    ) {
      return;
    }

    return {
      state: "sending",
      lockedAt: now,
      attemptId,
      source,
    };
  });

  return {
    ok: tx.committed === true,
    attemptId,
  };
}

async function markPaymentConfirmationSent_(ticketId, attemptId, to) {
  await paymentConfirmationStatusRef_(ticketId).update({
    state: "sent",
    sentAt: Date.now(),
    attemptId,
    to,
    error: null,
  });
}

async function markPaymentConfirmationFailed_(ticketId, attemptId, err) {
  await paymentConfirmationStatusRef_(ticketId).update({
    state: "error",
    lockedAt: 0,
    attemptId,
    errorAt: Date.now(),
    error: String(err?.message || err),
  });
}

function resolveHostPaymentConfirmationEmail_(ticket) {
  return String(
    ticket?.ownerEmail ||
    ticket?.access?.ownerEmail ||
    ticket?.form?.email ||
    ticket?.form?.ownerEmail ||
    ticket?.form?.buyerEmail ||
    ""
  ).trim();
}

function resolveInvitationDisplayNameForPayment_(ticket) {
  const f = ticket?.form || {};

  const bride = String(f.bride || f.Bride || f.BrideNm || "").trim();
  const groom = String(f.groom || f.Groom || f.BridegrmNm || "").trim();
  if (bride && groom) return `${bride} & ${groom}`;

  const one = String(
    f.otherInvitationLabel ||
    f.name1 ||
    f.birthdayName ||
    f.hostName ||
    f.companyName ||
    f.eventTitle ||
    f.name ||
    f.Name ||
    ""
  ).trim();

  const two = String(
    f.name2 ||
    f.secondaryName ||
    ""
  ).trim();

  if (one && two) return `${one} & ${two}`;
  return one || ticket?.ownerEmail || "Host";
}

function resolvePaymentConfirmationSummary_(ticket) {
  const commercial = ticket?.commercial || {};
  const payment = ticket?.payment || {};
  const access = ticket?.access || {};

  const currency = String(
    payment.currency ||
    access.currency ||
    commercial.currency ||
    "EUR"
  ).trim().toUpperCase();

  const amountMinor =
    Number(payment.amountPaidMinor || 0) ||
    Number(access.amountPaidMinor || 0) ||
    Number(payment.amountDueMinor || 0) ||
    Number(commercial.finalAmountMinor || 0) ||
    0;

  const amount =
    amountMinor > 0
      ? amountMinor / 100
      : Number(
        payment.amountPaid ||
        access.amountPaid ||
        payment.amountDue ||
        commercial.finalAmount ||
        0
      );

  const provider = String(
    payment.provider ||
    payment.paymentProvider ||
    access.paymentProvider ||
    "manual"
  ).trim().toLowerCase();

  const paymentRef = String(
    payment.paymentRef ||
    access.paymentRef ||
    payment.checkoutSessionId ||
    ""
  ).trim();

  return {
    amount,
    amountMinor,
    amountText: `${Number(amount || 0).toFixed(2)} ${currency}`,
    currency,
    provider,
    paymentRef,
  };
}

async function notifyHostPaymentConfirmationOnce_({
  ticketId,
  ticket,
  source = "paid-status-trigger",
}) {
  const claim = await claimPaymentConfirmationSend_(ticketId, source);

  if (!claim.ok) {
    console.log("[paymentConfirmation] skipped; already sent or locked:", ticketId);
    return {
      sent: false,
      reason: "already_sent_or_locked",
    };
  }

  const to = resolveHostPaymentConfirmationEmail_(ticket);

  if (!to) {
    const err = new Error("Missing host email for payment confirmation.");
    await markPaymentConfirmationFailed_(ticketId, claim.attemptId, err);
    console.warn("[paymentConfirmation] missing email:", ticketId);
    return {
      sent: false,
      reason: "missing_email",
    };
  }

  const summary = resolvePaymentConfirmationSummary_(ticket);


  console.log("[paymentConfirmation] summary:", {
    ticketId,
    amount: summary.amount,
    amountMinor: summary.amountMinor,
    amountText: summary.amountText,
    provider: summary.provider,
    paymentRef: summary.paymentRef,
    paymentKeys: Object.keys(ticket?.payment || {}),
    accessKeys: Object.keys(ticket?.access || {}),
    commercialFinalAmount: ticket?.commercial?.finalAmount || null,
    commercialFinalAmountMinor: ticket?.commercial?.finalAmountMinor || null,
  });


  const invitationType = String(
    ticket?.invitationType ||
    ticket?.form?.type ||
    ticket?.form?.typeKey ||
    "Invitation"
  ).trim();

  const hostName = resolveInvitationDisplayNameForPayment_(ticket);

  const hostAdminUrl =
    `${getPublicOrigin_()}/admin/hostadmin.html?ticket=${encodeURIComponent(ticketId)}`;

  const paymentProviderLabel =
    summary.provider === "stripe" ? "Stripe" : summary.provider || "manual";

  const officialReceiptNote =
    summary.provider === "stripe"
      ? "For card payments, the official payment receipt is issued by Stripe according to Stripe receipt settings. This MSI email is an operational confirmation, not a tax invoice or duplicate payment receipt."
      : "This MSI email confirms that your payment status has been marked as paid. It is not a tax invoice unless separately stated.";

  const subject = `Payment confirmed - ${ticketId}`;

  const html = `
    <p>Hello,</p>

    <p>Your <strong>MySpecialInvitation</strong> payment has been confirmed.</p>

    <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
      <tr>
        <td><strong>Ticket ID</strong></td>
        <td>${escHtml_(ticketId)}</td>
      </tr>
      <tr>
        <td><strong>Invitation type</strong></td>
        <td>${escHtml_(invitationType)}</td>
      </tr>
      <tr>
        <td><strong>Name / Host</strong></td>
        <td>${escHtml_(hostName || "-")}</td>
      </tr>
      <tr>
        <td><strong>Amount confirmed</strong></td>
        <td>${escHtml_(summary.amountText)}</td>
      </tr>
      <tr>
        <td><strong>Payment provider</strong></td>
        <td>${escHtml_(paymentProviderLabel)}</td>
      </tr>
      <tr>
        <td><strong>Payment reference</strong></td>
        <td>${escHtml_(summary.paymentRef || "-")}</td>
      </tr>
    </table>

    <p>Your invitation is now marked as <strong>paid</strong>. Paid-only features, including final PDF generation where applicable, are now available in Host Admin.</p>

    <p>
      <a href="${escHtml_(hostAdminUrl)}">Open Host Admin</a>
    </p>

    <p style="font-size:13px;color:#475569;">
      ${escHtml_(officialReceiptNote)}
    </p>

    <p>Best regards,<br>MySpecialInvitation</p>
  `;

  try {
    await sendSupportEmailWithTimeout(
      {
        to,
        subject,
        html,
        replyTo: "support@myspecialinvitation.com",
      },
      15000
    );

    await markPaymentConfirmationSent_(ticketId, claim.attemptId, to);

    console.log("[paymentConfirmation] sent:", {
      ticketId,
      to,
      source,
    });

    return {
      sent: true,
      to,
    };
  } catch (err) {
    await markPaymentConfirmationFailed_(ticketId, claim.attemptId, err);

    console.error("[paymentConfirmation] failed:", {
      ticketId,
      to,
      err: err?.message || String(err),
    });

    return {
      sent: false,
      reason: "send_failed",
      error: err?.message || String(err),
    };
  }
}








const PAYMENT_RECEIPT_LOCK_MS = 5 * 60 * 1000; // 5 minutes

function paymentReceiptStatusRef_(ticketId) {
  return admin.database().ref(`tickets/${ticketId}/payment/receiptEmail`);
}

async function claimPaymentReceiptSend_(ticketId, source = "paid-status-trigger") {
  const ref = paymentReceiptStatusRef_(ticketId);
  const now = Date.now();
  const attemptId = `PAYRCPT-${now}-${Math.random().toString(36).slice(2, 8)}`;

  const tx = await ref.transaction((cur) => {
    if (cur?.state === "sent") return;

    if (
      cur?.state === "sending" &&
      cur?.lockedAt &&
      now - Number(cur.lockedAt) < PAYMENT_RECEIPT_LOCK_MS
    ) {
      return;
    }

    return {
      state: "sending",
      lockedAt: now,
      attemptId,
      source,
    };
  });

  return {
    ok: tx.committed === true,
    attemptId,
  };
}

async function markPaymentReceiptSent_(ticketId, attemptId, to) {
  await paymentReceiptStatusRef_(ticketId).update({
    state: "sent",
    sentAt: Date.now(),
    attemptId,
    to,
    error: null,
  });
}

async function markPaymentReceiptFailed_(ticketId, attemptId, err) {
  await paymentReceiptStatusRef_(ticketId).update({
    state: "error",
    lockedAt: 0,
    attemptId,
    errorAt: Date.now(),
    error: String(err?.message || err),
  });
}

function resolvePaymentReceiptEmail_(ticket) {
  return String(
    ticket?.ownerEmail ||
    ticket?.access?.ownerEmail ||
    ticket?.form?.email ||
    ticket?.form?.ownerEmail ||
    ticket?.form?.buyerEmail ||
    ""
  ).trim();
}

function resolvePaymentReceiptAmount_(ticket) {
  const commercial = ticket?.commercial || {};
  const payment = ticket?.payment || {};
  const access = ticket?.access || {};

  const amount = Number(
    payment.amountPaid ||
    access.amountPaid ||
    payment.amountDue ||
    commercial.finalAmount ||
    0
  );

  const currency = String(
    payment.currency ||
    access.currency ||
    commercial.currency ||
    "EUR"
  ).trim().toUpperCase();

  const provider = String(
    payment.provider ||
    access.paymentProvider ||
    "manual"
  ).trim();

  const paymentRef = String(
    payment.paymentRef ||
    access.paymentRef ||
    payment.checkoutSessionId ||
    ""
  ).trim();

  return {
    amount,
    amountText: `${Number(amount || 0).toFixed(2)} ${currency}`,
    currency,
    provider,
    paymentRef,
  };
}

async function backfillPaidPaymentMetadata_(ticketId, ticket, source = "paid-status-trigger") {
  const commercial = ticket?.commercial || {};
  const payment = ticket?.payment || {};
  const access = ticket?.access || {};

  const now = Date.now();

  const amountPaid = Number(
    payment.amountPaid ||
    access.amountPaid ||
    commercial.finalAmount ||
    0
  );

  const currency = String(
    payment.currency ||
    access.currency ||
    commercial.currency ||
    "EUR"
  ).trim().toUpperCase();

  const updates = {};

  if (!payment.status) updates["payment/status"] = "paid";
  if (!payment.provider) updates["payment/provider"] = "manual";
  if (!payment.currency) updates["payment/currency"] = currency;

  if (!payment.amountPaid && amountPaid > 0) {
    updates["payment/amountPaid"] = amountPaid;
    updates["payment/amountPaidMinor"] = Math.round(amountPaid * 100);
  }

  if (!payment.paidAt) updates["payment/paidAt"] = now;
  if (!payment.confirmedBySource) updates["payment/confirmedBySource"] = source;

  if (!access.paidAt) updates["access/paidAt"] = now;
  if (!access.amountPaid && amountPaid > 0) {
    updates["access/amountPaid"] = amountPaid;
    updates["access/amountPaidMinor"] = Math.round(amountPaid * 100);
  }

  if (Object.keys(updates).length) {
    await admin.database().ref(`tickets/${ticketId}`).update(updates);
  }

  return {
    amountPaid,
    currency,
    paidAt: payment.paidAt || now,
  };
}

/*
async function notifyHostPaymentReceiptOnce_({
  ticketId,
  ticket,
  source = "paid-status-trigger",
}) {
  const claim = await claimPaymentReceiptSend_(ticketId, source);

  if (!claim.ok) {
    console.log("[paymentReceipt] skipped; already sent or locked:", ticketId);
    return {
      sent: false,
      reason: "already_sent_or_locked",
    };
  }

  const to = resolvePaymentReceiptEmail_(ticket);

  if (!to) {
    const err = new Error("Missing host email for payment receipt.");
    await markPaymentReceiptFailed_(ticketId, claim.attemptId, err);
    console.warn("[paymentReceipt] missing email:", ticketId);
    return {
      sent: false,
      reason: "missing_email",
    };
  }

  const commercial = ticket?.commercial || {};
  const receipt = resolvePaymentReceiptAmount_(ticket);

  const invitationType = String(
    ticket?.invitationType ||
    ticket?.form?.type ||
    "Invitation"
  ).trim();

  const names = String(
    ticket?.form?.otherInvitationLabel ||
    ticket?.form?.name1 ||
    ticket?.form?.birthdayName ||
    ticket?.form?.bride ||
    ticket?.form?.BrideNm ||
    ticket?.ownerEmail ||
    ""
  ).trim();

  const subject = `Payment receipt - ${ticketId}`;

  const html = `
    <p>Hello,</p>

    <p>Thank you. Your payment for <strong>MySpecialInvitation</strong> has been received.</p>

    <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
      <tr>
        <td><strong>Ticket ID</strong></td>
        <td>${escHtml_(ticketId)}</td>
      </tr>
      <tr>
        <td><strong>Invitation type</strong></td>
        <td>${escHtml_(invitationType)}</td>
      </tr>
      <tr>
        <td><strong>Name / Host</strong></td>
        <td>${escHtml_(names || "-")}</td>
      </tr>
      <tr>
        <td><strong>Amount paid</strong></td>
        <td>${escHtml_(receipt.amountText)}</td>
      </tr>
      <tr>
        <td><strong>Original amount</strong></td>
        <td>${escHtml_(Number(commercial.originalAmount || 0).toFixed(2))} ${escHtml_(receipt.currency)}</td>
      </tr>
      <tr>
        <td><strong>Discount</strong></td>
        <td>${escHtml_(Number(commercial.discountAmount || 0).toFixed(2))} ${escHtml_(receipt.currency)}</td>
      </tr>
      <tr>
        <td><strong>Payment provider</strong></td>
        <td>${escHtml_(receipt.provider)}</td>
      </tr>
      <tr>
        <td><strong>Payment reference</strong></td>
        <td>${escHtml_(receipt.paymentRef || "-")}</td>
      </tr>
    </table>

    <p>Your invitation payment status is now marked as <strong>paid</strong>.</p>

    <p>Best regards,<br>MySpecialInvitation</p>
  `;

  try {
    await sendSupportEmailWithTimeout(
      {
        to,
        subject,
        html,
        replyTo: "support@myspecialinvitation.com",
      },
      15000
    );

    await markPaymentReceiptSent_(ticketId, claim.attemptId, to);

    console.log("[paymentReceipt] sent:", {
      ticketId,
      to,
      source,
    });

    return {
      sent: true,
      to,
    };
  } catch (err) {
    await markPaymentReceiptFailed_(ticketId, claim.attemptId, err);

    console.error("[paymentReceipt] failed:", {
      ticketId,
      to,
      err: err?.message || String(err),
    });

    return {
      sent: false,
      reason: "send_failed",
      error: err?.message || String(err),
    };
  }
}

*/
function sanitizeSubject(subject) {
  if (!subject) return "";
  return String(subject)
    // Normalize common smart dashes to plain hyphen
    .replace(/[\u2012\u2013\u2014\u2015]/g, "-")
    // (Optional) remove other exotic chars if you want
    .replace(/\s+/g, " ")
    .trim();
}

/* Old version
function renderInvitationPdfPreviewBuffer({ ticketId }) {
  return renderInvitationPdfBuffer({
    ticketId,
    guestName: "SAMPLE - PAYMENT REQUIRED",
  });
}
*/

// OPTION B: real HTML preview (use this)
async function renderInvitationPdfPreviewBuffer({ ticketId }) {
  const stamp = new Date().toISOString();
  return await renderInvitationPdfBuffer({
    ticketId,
    guestName: `SAMPLE - ${stamp}`,
  });
}



// Very small HTML→text fallback (good enough for transactional mail)
function htmlToText(html) {
  const s = String(html || "");
  return s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\r?\n\s+\r?\n/g, "\n\n")
    .trim();
}


function normalizeB64_(s) {
  return String(s || "")
    .trim()
    .replace(/^data:image\/png;base64,/i, "")
    .replace(/^data:image\/jpeg;base64,/i, "")
    .replace(/^data:image\/jpg;base64,/i, "");
}

function encodeMimeHeaderUtf8_(value) {
  const s = String(value || "");
  if (!/[^\x00-\x7F]/.test(s)) return s; // ASCII only → leave as-is

  const b64 = Buffer.from(s, "utf8").toString("base64");
  return `=?UTF-8?B?${b64}?=`;
}


// Build RFC822 raw email for Gmail API (multipart/alternative)
function makeRawEmail({ from, to, subject, html, text, replyTo, messageIdDomain }) {
  const toHeader = Array.isArray(to) ? to.join(", ") : String(to || "");
  const safeSubject = encodeMimeHeaderUtf8_(sanitizeSubject(subject));
  const boundary = `=_msi_${Date.now()}_${Math.random().toString(16).slice(2)}`;

  // Ensure we always have a text part
  const htmlPart = String(html || "");
  const textPart = String(text || "") || htmlToText(htmlPart) || "(no content)";

  // Message-Id (domain should match your From domain ideally)
  const midDomain = String(messageIdDomain || "myspecialinvitation.com").trim();
  const messageId = `<msi.${Date.now()}.${Math.random().toString(16).slice(2)}@${midDomain}>`;

  const lines = [];
  lines.push(`From: ${from}`);
  lines.push(`To: ${toHeader}`);
  lines.push(`Subject: ${safeSubject}`);
  lines.push(`Date: ${new Date().toUTCString()}`);
  lines.push(`Message-ID: ${messageId}`);
  if (replyTo) lines.push(`Reply-To: ${replyTo}`);

  lines.push("MIME-Version: 1.0");
  lines.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
  lines.push(""); // end headers

  // Plain text
  lines.push(`--${boundary}`);
  lines.push('Content-Type: text/plain; charset="UTF-8"');
  lines.push("Content-Transfer-Encoding: 7bit");
  lines.push("");
  lines.push(textPart);
  lines.push("");

  // HTML
  lines.push(`--${boundary}`);
  lines.push('Content-Type: text/html; charset="UTF-8"');
  lines.push("Content-Transfer-Encoding: 7bit");
  lines.push("");
  lines.push(htmlPart);
  lines.push("");

  // End boundary
  lines.push(`--${boundary}--`);
  lines.push("");

  const msg = lines.join("\r\n");
  return Buffer.from(msg)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}


// Get authenticated Gmail client impersonating your Workspace mailbox
// that owns support@myspecialinvitation.com as alias.
async function getGmailClient() {
  const auth = new google.auth.JWT({
    email: supportEmailServiceAccount.client_email,
    key: supportEmailServiceAccount.private_key,
    scopes: ["https://www.googleapis.com/auth/gmail.send"],

    // IMPORTANT:
    // Use the *primary* Workspace user mailbox that you delegated to.
    // Aliases often do NOT work reliably as JWT "subject".
    subject: "support@cloudpeoplesoft.com",
  });

  await auth.authorize();
  return google.gmail({ version: "v1", auth });
}


const RSVP_EMAIL_LOCK_MS = 5 * 60 * 1000; // 5 minutes

function rsvpConfirmStatusRef_(ticketId, rsvpId) {
  return admin.database().ref(`rsvpResponses/${ticketId}/${rsvpId}/status/confirmationEmail`);
}

async function claimRsvpConfirmationSend_(ticketId, rsvpId, source) {
  const ref = rsvpConfirmStatusRef_(ticketId, rsvpId);
  const now = Date.now();
  const attemptId = `A-${now}-${Math.random().toString(36).slice(2, 8)}`;

  const tx = await ref.transaction((cur) => {
    // Already sent -> never send again
    if (cur?.state === "sent") return;

    // In-flight lock and not expired -> do nothing
    if (cur?.state === "sending" && cur?.lockedAt && (now - Number(cur.lockedAt)) < RSVP_EMAIL_LOCK_MS) {
      return;
    }

    // Claim (or steal expired lock)
    return {
      state: "sending",
      lockedAt: now,
      attemptId,
      source,
    };
  });

  return { ok: tx.committed === true, attemptId };
}

async function markRsvpConfirmationSent_(ticketId, rsvpId, attemptId) {
  const ref = rsvpConfirmStatusRef_(ticketId, rsvpId);
  await ref.update({
    state: "sent",
    sentAt: admin.database.ServerValue.TIMESTAMP,
    attemptId,
  });
}

async function markRsvpConfirmationFailed_(ticketId, rsvpId, attemptId, err) {
  const ref = rsvpConfirmStatusRef_(ticketId, rsvpId);
  await ref.update({
    state: "error",
    lockedAt: 0,
    errorAt: admin.database.ServerValue.TIMESTAMP,
    attemptId,
    error: String(err?.message || err),
  });
}



// =============================== AUTH HELPERS ===============================
async function requireAuthUid(req) {
  const h = req.headers.authorization || "";
  const m = String(h).match(/^Bearer\s+(.+)$/i);
  if (!m) throw new Error("Missing Authorization Bearer token");
  const decoded = await admin.auth().verifyIdToken(m[1]);
  if (!decoded?.uid) throw new Error("Invalid auth token");
  return decoded.uid;
}


//Frontend fetch()
//→ attach X-Firebase-AppCheck

async function requireValidAppCheck_(req) {
  const appCheckToken = String(
    req.get?.("X-Firebase-AppCheck") ||
    req.headers["x-firebase-appcheck"] ||
    ""
  ).trim();

  if (!appCheckToken) {
    const err = new Error("Missing App Check token");
    err.statusCode = 401;
    throw err;
  }

  try {
    const decoded = await admin.appCheck().verifyToken(appCheckToken);

  console.log("[AppCheck] HTTP token verified", {
    appId: decoded.appId || null,
    alreadyConsumed: decoded.alreadyConsumed || false,
  });

    return decoded;
  } catch (err) {
    const e = new Error("Invalid App Check token");
    e.statusCode = 403;
    e.cause = err;
    throw e;
  }
}

// :::::::::::::::::::::END::::::::::::::::::::::::::::::

/* ============================================================
   SAVE MY DATE - ORDER CREATION
   Product: savemydate
   RTDB:
   - saveMyDateOrders/{orderId}
   - saveMyDateOrdersByUid/{uid}/{orderId}
   ============================================================ */

async function requireAuthUserForSmd_(req) {
  const h = req.headers.authorization || "";
  const m = String(h).match(/^Bearer\s+(.+)$/i);

  if (!m) {
    const err = new Error("Missing Authorization Bearer token");
    err.statusCode = 401;
    throw err;
  }

  const decoded = await admin.auth().verifyIdToken(m[1]);

  if (!decoded?.uid) {
    const err = new Error("Invalid auth token");
    err.statusCode = 401;
    throw err;
  }

  return {
    uid: decoded.uid,
    email: decoded.email || "",
    decoded
  };
}

function smdCleanString_(value, maxLen = 200) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, maxLen);
}

function smdCleanDate_(value) {
  const s = smdCleanString_(value, 20);

  // Expected frontend format: YYYY-MM-DD
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return "";
  }

  return s;
}

function smdGenerateOrderId_() {
  return `SMD-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function smdValidateCategory_(category) {
  const c = smdCleanString_(category, 40).toLowerCase();

  if (!["private", "corporate"].includes(c)) {
    const err = new Error("Invalid Save My Date category.");
    err.statusCode = 400;
    throw err;
  }

  return c;
}

function smdValidateTemplate_(category, template = {}) {
  const templateId = smdCleanString_(template.templateId || "", 80);
  const label = smdCleanString_(template.label || "", 120);
  const thumbnailPath = smdCleanString_(template.thumbnailPath || "", 500);
  const htmlPath = smdCleanString_(template.htmlPath || "", 500);

  if (!templateId || !htmlPath) {
    const err = new Error("Missing Save My Date template.");
    err.statusCode = 400;
    throw err;
  }

  const privateOk = category === "private" && /^smdprvmsit\d{1,2}$/.test(templateId);
  const corporateOk = category === "corporate" && /^smdcorpmsit\d{1,2}$/.test(templateId);

  if (!privateOk && !corporateOk) {
    const err = new Error("Selected template does not match selected category.");
    err.statusCode = 400;
    throw err;
  }

  return {
    templateId,
    label,
    thumbnailPath,
    htmlPath
  };
}

function smdBuildOrderFromPayload_({ payload, authUser }) {
  const now = Date.now();

  const category = smdValidateCategory_(payload?.category);
  const template = smdValidateTemplate_(category, payload?.template || {});

  const formIn = payload?.form || {};

  const hostName = smdCleanString_(formIn.hostName, 120);
  const eventReason = smdCleanString_(formIn.eventReason || formIn.eventName || "", 120);
  const date = smdCleanDate_(formIn.date);
  const city = smdCleanString_(formIn.city, 100);
  const country = smdCleanString_(formIn.country, 100);
  const cityCountry = [city, country].filter(Boolean).join(", ");

  if (!hostName || !date || !city || !country) {
    const err = new Error("Missing required Save My Date form fields.");
    err.statusCode = 400;
    throw err;
  }

  const orderId = smdGenerateOrderId_();

  // Temporary MVP price placeholder.
  // We can adjust this before Stripe integration.
  const currency = "EUR";
  const finalAmountMinor = 999;
  const finalAmount = finalAmountMinor / 100;

  return {
    orderId,
    product: "savemydate",

    ownerUid: authUser.uid,
    ownerEmail: authUser.email || smdCleanString_(payload?.ownerEmail, 180),

    category,
    typeKey: "save_my_date",
    selectedTemplateId: template.templateId,
    template,

    form: {
    hostName,
    eventReason,
    eventName: eventReason,
    date,
    city,
    country,
    cityCountry,
    fixedLabel: "Formal Invitation to follow."
  },

    commercial: {
      pricingVersion: "smd-2026-06-v1",
      product: "savemydate",
      pricingModel: "one_time",
      packageKey: "save_my_date_single_page",
      currency,
      finalAmount,
      finalAmountMinor
    },

    payment: {
      status: "draft",
      provider: "stripe",
      mode: "not_started",
      checkoutSessionId: "",
      amountDue: finalAmount,
      amountDueMinor: finalAmountMinor,
      amountPaid: 0,
      amountPaidMinor: 0,
      paymentRef: "",
      paidAt: null,
      confirmationEmail: {
        state: "not_started"
      }
    },

    access: {
      paymentStatus: "draft",
     
      isDeleted: false
    },

    status: {
      overall: "draft",
      lifecycle: "created"
    },

    createdAt: now,
    updatedAt: now
  };
}

exports.createSaveMyDateOrder = onRequestV2(
  {
    region: REGION,
    cors: false,
    timeoutSeconds: 60,
    memory: "256MiB"
  },
  async (req, res) => {
    if (handleCors_(req, res)) return;

    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error: "Method Not Allowed"
      });
    }

   
    try {
      await requireValidAppCheck_(req);

      const authUser = await requireAuthUserForSmd_(req);
      const payload = req.body || {};

      if (String(payload?.product || "").toLowerCase() !== "savemydate") {
        return res.status(400).json({
          ok: false,
          error: "Invalid product."
        });
      }

      const order = smdBuildOrderFromPayload_({
        payload,
        authUser
      });

      const summary = {
        orderId: order.orderId,
        product: order.product || "savemydate",
        category: order.category || "",
        selectedTemplateId: order.selectedTemplateId || "",
        hostName: order?.form?.hostName || "",
        eventReason: order?.form?.eventReason || order?.form?.eventName || "",
        date: order?.form?.date || "",
        cityCountry: order?.form?.cityCountry || "",
        paymentStatus: order?.payment?.status || "draft",
        publicPageUrl: "",
        responsesTotal: 0,
        createdAt: order.createdAt || Date.now(),
        updatedAt: order.updatedAt || order.createdAt || Date.now()
      };

      const updates = {};
      updates[`saveMyDateOrders/${order.orderId}`] = order;
      updates[`saveMyDateOrdersByUid/${order.ownerUid}/${order.orderId}`] = summary;

      await admin.database().ref().update(updates);

      console.log("[SMD] order created:", {
        orderId: order.orderId,
        ownerUid: order.ownerUid,
        ownerEmail: order.ownerEmail,
        category: order.category,
        selectedTemplateId: order.selectedTemplateId
      });

      return res.status(200).json({
        ok: true,
        orderId: order.orderId,
        order
      });

      } catch (err) {
      const status = Number(err?.statusCode || err?.status || 500);

      console.error("[SMD] createSaveMyDateOrder failed:", {
        status,
        error: err?.message || String(err),
      });

      return res.status(status).json({
        ok: false,
        error: err?.message || "Internal error."
      });
    }

  }
);


/* ============================================================
   SAVE MY DATE - STRIPE CHECKOUT SESSION
   Creates Checkout session for an existing SMD order.
   Does NOT mark order as paid. Webhook will do that later.
   ============================================================ */

const SMD_PUBLIC_ORIGINS_ = new Set([
  // Save My Date PROD
  "https://www.savemysidate.com",
  "https://savemysidate.com",
  "https://savemysidate-721a9.web.app",
  "https://savemysidate-721a9.firebaseapp.com",

  // Save My Date DEV
  "https://savemysidate-dev.web.app",
  "https://savemysidate-dev.firebaseapp.com"
]);

function smdGetPublicOrigin_(req) {
  const origin = String(req.headers.origin || "").trim();

  if (SMD_PUBLIC_ORIGINS_.has(origin)) {
    return origin;
  }

   return SMD_PUBLIC_BASE_URL_;
}

async function smdLoadOwnedOrder_(orderId, uid) {
  const cleanOrderId = smdCleanString_(orderId, 120);

  if (!cleanOrderId || !cleanOrderId.startsWith("SMD-")) {
    const err = new Error("Invalid Save My Date order ID.");
    err.statusCode = 400;
    throw err;
  }

  const snap = await admin.database().ref(`saveMyDateOrders/${cleanOrderId}`).get();

  if (!snap.exists()) {
    const err = new Error("Save My Date order not found.");
    err.statusCode = 404;
    throw err;
  }

  const order = snap.val() || {};

  if (String(order.ownerUid || "") !== String(uid || "")) {
    const err = new Error("You do not have access to this Save My Date order.");
    err.statusCode = 403;
    throw err;
  }

  return {
    orderId: cleanOrderId,
    order
  };
}

function smdCheckoutLineItemFromOrder_(order) {
  const amountMinor = Number(order?.commercial?.finalAmountMinor || 0);
  const currency = smdCleanString_(order?.commercial?.currency || "EUR", 10).toLowerCase();

  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    const err = new Error("Invalid Save My Date order amount.");
    err.statusCode = 400;
    throw err;
  }

  const hostName = smdCleanString_(order?.form?.hostName || "Save My Date", 100);
  const eventReason = smdCleanString_(order?.form?.eventReason || order?.form?.eventName || "", 120);
  const date = smdCleanString_(order?.form?.date || "", 30);
  const cityCountry = smdCleanString_(order?.form?.cityCountry || "", 160);

  return {
    price_data: {
      currency,
      unit_amount: amountMinor,
      product_data: {
        name: "Save My Date",
        description: [hostName, eventReason, date, cityCountry].filter(Boolean).join(" · ")
      }
    },
    quantity: 1
  };
}

exports.createSaveMyDateCheckoutSession = onRequestV2(
  {
    region: REGION,
    cors: false,
    timeoutSeconds: 60,
    memory: "256MiB",
    secrets: [STRIPE_SECRET_KEY]
  },
  async (req, res) => {
    if (handleCors_(req, res)) return;

    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error: "Method Not Allowed"
      });
    }

    
    try {
       await requireValidAppCheck_(req);

      const authUser = await requireAuthUserForSmd_(req);
      const body = req.body || {};

      const { orderId, order } = await smdLoadOwnedOrder_(
        body.orderId,
        authUser.uid
      );

      //:::::::::::This prevents a gifted order from being sent to Stripe.:::::::::::::
      const paymentStatus = smdGetOrderActivationStatus_(order);

      if (smdIsActivePaymentStatus_(paymentStatus)) {
        return res.status(409).json({
          ok: false,
          error: "This Save My Date order is already active."
        });
      }
     //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

      const stripeKey = STRIPE_SECRET_KEY.value();
      computeStripeModeSafety_(stripeKey);

      const stripe = stripeFactory(stripeKey);
      const publicOrigin = smdGetPublicOrigin_(req);

      const successUrl =
        `${publicOrigin}/success.html?order=${encodeURIComponent(orderId)}` +
        `&session_id={CHECKOUT_SESSION_ID}`;

      const cancelUrl =
        `${publicOrigin}/index.html?order=${encodeURIComponent(orderId)}&cancelled=1`;

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        client_reference_id: orderId,
        customer_email: authUser.email || order.ownerEmail || undefined,
        line_items: [smdCheckoutLineItemFromOrder_(order)],
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: {
          product: "savemydate",
          orderKind: "save_my_date_order",
          firebaseProjectId,
          orderId,
          ownerUid: authUser.uid,
          ownerEmail: authUser.email || order.ownerEmail || "",
          selectedTemplateId: order.selectedTemplateId || "",
          category: order.category || "",
          finalAmountMinor: String(order?.commercial?.finalAmountMinor || "")
        },
        payment_intent_data: {
          metadata: {
            product: "savemydate",
            orderKind: "save_my_date_order",
            firebaseProjectId,
            orderId,
            ownerUid: authUser.uid,
            ownerEmail: authUser.email || order.ownerEmail || "",
            selectedTemplateId: order.selectedTemplateId || "",
            category: order.category || "",
            finalAmountMinor: String(order?.commercial?.finalAmountMinor || "")
          }
        }
      });

      const now = Date.now();

      const updates = {};
      updates[`saveMyDateOrders/${orderId}/payment/status`] = "checkout_created";
      updates[`saveMyDateOrders/${orderId}/payment/mode`] = "checkout";
      updates[`saveMyDateOrders/${orderId}/payment/provider`] = "stripe";
      updates[`saveMyDateOrders/${orderId}/payment/checkoutSessionId`] = session.id || "";
      updates[`saveMyDateOrders/${orderId}/payment/checkoutSessionUrl`] = session.url || "";
      updates[`saveMyDateOrders/${orderId}/payment/checkoutCreatedAt`] = now;
      updates[`saveMyDateOrders/${orderId}/access/paymentStatus`] = "checkout_created";
      updates[`saveMyDateOrders/${orderId}/status/overall`] = "checkout_created";
      updates[`saveMyDateOrders/${orderId}/updatedAt`] = now;

      updates[`saveMyDateOrdersByUid/${authUser.uid}/${orderId}/paymentStatus`] =
        "checkout_created";
      updates[`saveMyDateOrdersByUid/${authUser.uid}/${orderId}/checkoutSessionId`] =
        session.id || "";
      updates[`saveMyDateOrdersByUid/${authUser.uid}/${orderId}/updatedAt`] = now;

      await admin.database().ref().update(updates);

      console.log("[SMD] checkout session created:", {
        orderId,
        ownerUid: authUser.uid,
        sessionId: session.id,
        amountMinor: order?.commercial?.finalAmountMinor || null
      });

      return res.status(200).json({
        ok: true,
        orderId,
        checkoutSessionId: session.id,
        checkoutUrl: session.url,
        url: session.url
      });
    
      } catch (err) {
      const status = Number(err?.statusCode || err?.status || 500);

      console.error("[SMD] createSaveMyDateCheckoutSession failed:", {
        status,
        error: err?.message || String(err),
      });

      return res.status(status).json({
        ok: false,
        error: err?.message || "Internal error."
      });
    }

  }
);

/* ============================================================
   SAVE MY DATE - PUBLIC ORDER VIEW
   This function lets a guest open the public Save My Date page using orderId + token.
   Public read by orderId + token.
   Does not expose owner/admin/private payment details.
   ============================================================ */

exports.getSaveMyDatePublicOrder = onRequestV2(
  {
    region: REGION,
    cors: false,
    timeoutSeconds: 60,
    memory: "256MiB"
  },
  async (req, res) => {
    if (handleCors_(req, res)) return;

    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error: "Method Not Allowed"
      });
    }

    
    try {
      await requireValidAppCheck_(req);
      const body = req.body || {};

      const orderId = smdCleanString_(body.orderId, 120);
      const token = smdCleanString_(body.token, 120);

      if (!orderId || !orderId.startsWith("SMD-") || !token) {
        return res.status(400).json({
          ok: false,
          error: "Invalid Save My Date link."
        });
      }

      const snap = await admin.database().ref(`saveMyDateOrders/${orderId}`).get();

      if (!snap.exists()) {
        return res.status(404).json({
          ok: false,
          error: "Save My Date page not found."
        });
      }

      const order = snap.val() || {};

      const publicPage = order.publicPage || {};
      const paymentStatus = smdGetOrderActivationStatus_(order);

      if (
        publicPage.enabled !== true ||
        String(publicPage.token || "") !== token ||
        !smdIsActivePaymentStatus_(paymentStatus)
      ) {
        return res.status(403).json({
          ok: false,
          error: "This Save My Date page is not available."
        });
      }

      return res.status(200).json({
        ok: true,
        orderId,
        publicPage: {
          enabled: true,
          url: publicPage.url || ""
        },
        template: {
          templateId: order?.template?.templateId || order?.selectedTemplateId || "",
          label: order?.template?.label || "",
          thumbnailPath: order?.template?.thumbnailPath || "",
          backgroundPath: order?.template?.backgroundPath || order?.template?.thumbnailPath || "",
          brandOverlayPath: order?.template?.brandOverlayPath || "",
          brandOverlayOpacity: order?.template?.brandOverlayOpacity || "0.65",
          htmlPath: order?.template?.htmlPath || "/templates/shared/smd-default.html"
        },
        form: {
          hostName: order?.form?.hostName || "",
          eventReason: order?.form?.eventReason || order?.form?.eventName || "",
          eventName: order?.form?.eventName || order?.form?.eventReason || "",
          date: order?.form?.date || "",
          city: order?.form?.city || "",
          country: order?.form?.country || "",
          cityCountry: order?.form?.cityCountry || "",
          fixedLabel: order?.form?.fixedLabel || "Formal Invitation to follow."
        },
        responses: {
          enabled: order?.responses?.enabled === true
        }
      });
    } catch (err) {
      const status = Number(err?.statusCode || err?.status || 500);

      console.error("[SMD] getSaveMyDatePublicOrder failed:", {
        status,
        error: err?.message || String(err),
      });

      return res.status(status).json({
        ok: false,
        error: err?.message || "Internal error."
      });
    }
  }
);

/* ============================================================
   SAVE MY DATE - PUBLIC RESPONSE SUBMIT
   Public Yes/No/Maybe response by orderId + token.
   Requires Terms & Privacy acceptance.
   ============================================================ */

exports.submitSaveMyDateResponse = onRequestV2(
  {
    region: REGION,
    cors: false,
    timeoutSeconds: 60,
    memory: "256MiB"
  },
  async (req, res) => {
    if (handleCors_(req, res)) return;

    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error: "Method Not Allowed"
      });
    }

    
    try {
      await requireValidAppCheck_(req);

      const body = req.body || {};

      const orderId = smdCleanString_(body.orderId, 120);
      const token = smdCleanString_(body.token, 120);

      const name = smdCleanString_(body.name, 120);
      const email = smdCleanString_(body.email, 180);
      const answer = smdNormalizeAvailabilityAnswer_(body.answer);
      const note = smdCleanString_(body.note, 500);

      const termsAccepted = body.termsAccepted === true;

      if (!termsAccepted) {
        return res.status(400).json({
          ok: false,
          error: "Please accept the Terms & Conditions and Privacy Notice before submitting."
        });
      }

      if (!orderId || !orderId.startsWith("SMD-") || !token) {
        return res.status(400).json({
          ok: false,
          error: "Invalid Save My Date link."
        });
      }

      if (!name) {
        return res.status(400).json({
          ok: false,
          error: "Please enter your name."
        });
      }

      if (!answer) {
        return res.status(400).json({
          ok: false,
          error: "Please select Yes, No, or Maybe."
        });
      }

      const orderRef = admin.database().ref(`saveMyDateOrders/${orderId}`);
      const snap = await orderRef.get();

      if (!snap.exists()) {
        return res.status(404).json({
          ok: false,
          error: "Save My Date page not found."
        });
      }

      const order = snap.val() || {};
      const publicPage = order.publicPage || {};
      const paymentStatus = String(order?.payment?.status || "").toLowerCase();

      if (
        publicPage.enabled !== true ||
        String(publicPage.token || "") !== token ||
        paymentStatus !== "paid"
      ) {
        return res.status(403).json({
          ok: false,
          error: "This Save My Date page is not available."
        });
      }

      if (order?.responses?.enabled !== true) {
        return res.status(403).json({
          ok: false,
          error: "Responses are not enabled for this Save My Date page."
        });
      }

      const now = Date.now();

      const responseRef = admin
        .database()
        .ref(`saveMyDateResponses/${orderId}`)
        .push();

      const responseId = responseRef.key;

      const responseRecord = {
        responseId,
        orderId,
        name,
        email,
        answer,
        note,
        termsAccepted: true,
        termsAcceptedAt: now,
        termsVersion: "2026-06-30",
        privacyVersion: "2026-06-30",
        createdAt: now,
        source: "savemydate_public_response",
        userAgent: smdCleanString_(req.headers["user-agent"] || "", 500)
      };

      const currentSummary =
        order?.responses?.summary && typeof order.responses.summary === "object"
          ? order.responses.summary
          : smdDefaultResponseSummary_();

      const nextSummary = {
        yes: Number(currentSummary.yes || 0),
        no: Number(currentSummary.no || 0),
        maybe: Number(currentSummary.maybe || 0),
        total: Number(currentSummary.total || 0)
      };

      nextSummary[answer] += 1;
      nextSummary.total += 1;

      const ownerUid = String(order.ownerUid || "").trim();

      const updates = {};

      updates[`saveMyDateResponses/${orderId}/${responseId}`] = responseRecord;
      updates[`saveMyDateOrders/${orderId}/responses/summary`] = nextSummary;
      updates[`saveMyDateOrders/${orderId}/responses/lastResponseAt`] = now;
      updates[`saveMyDateOrders/${orderId}/updatedAt`] = now;

      if (ownerUid) {
        updates[`saveMyDateOrdersByUid/${ownerUid}/${orderId}/responsesTotal`] =
          nextSummary.total;
        updates[`saveMyDateOrdersByUid/${ownerUid}/${orderId}/lastResponseAt`] =
          now;
        updates[`saveMyDateOrdersByUid/${ownerUid}/${orderId}/updatedAt`] = now;
      }

      await admin.database().ref().update(updates);

      console.log("[SMD] public response submitted:", {
        orderId,
        responseId,
        answer,
        ownerUid
      });

      return res.status(200).json({
        ok: true,
        orderId,
        responseId,
        summary: nextSummary
      });
    } catch (err) {
      const status = Number(err?.statusCode || err?.status || 500);

      console.error("[SMD] submitSaveMyDateResponse failed:", {
        status,
        error: err?.message || String(err),
      });

      return res.status(status).json({
        ok: false,
        error: err?.message || "Internal error."
      });
    }
  }
);


/* ============================================================
   SAVE MY DATE - HOST ORDER SUMMARY
   Authenticated host-only read.
   Also repairs missing publicPage/responses for paid orders.
   ============================================================ */

exports.getSaveMyDateHostSummary = onRequestV2(
  {
    region: REGION,
    cors: false,
    timeoutSeconds: 60,
    memory: "256MiB"
  },
  async (req, res) => {
  if (handleCors_(req, res)) return;
    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error: "Method Not Allowed"
      });
    }

    
    try {
      await requireValidAppCheck_(req);
      const authUser = await requireAuthUserForSmd_(req);
      const body = req.body || {};
      const orderId = smdCleanString_(body.orderId, 120);

      if (!orderId || !orderId.startsWith("SMD-")) {
        return res.status(400).json({
          ok: false,
          error: "Invalid Save My Date order ID."
        });
      }

      const orderSnap = await admin
        .database()
        .ref(`saveMyDateOrders/${orderId}`)
        .get();

      if (!orderSnap.exists()) {
        return res.status(404).json({
          ok: false,
          error: "Save My Date order not found."
        });
      }

      const order = orderSnap.val() || {};

      if (String(order.ownerUid || "") !== String(authUser.uid || "")) {
        return res.status(403).json({
          ok: false,
          error: "You do not have access to this Save My Date order."
        });
      }

      /*
       This is the key change for your manual gift workflow. Once an order is marked gifted, opening host 
       summary will ensure the public page is created and responses are enabled.
      */

     const paymentStatus = smdGetOrderActivationStatus_(order);

      if (smdIsActivePaymentStatus_(paymentStatus)) {
        const ensured = await ensureSaveMyDatePublicPageForPaidOrder_(orderId);

        // For gifted orders, the host-ready email should also be possible.
        // sendSaveMyDateHostReadyEmail_ is idempotent and skips if already sent.
        if (ensured?.ok && ensured?.publicUrl) {
          try {
            await sendSaveMyDateHostReadyEmail_(orderId, ensured.publicUrl);
          } catch (emailErr) {
            console.warn("[SMD] host summary public email check failed:", {
              orderId,
              paymentStatus,
              error: emailErr?.message || String(emailErr)
            });
          }
        }
      }

     //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::


      const refreshedOrderSnap = await admin
        .database()
        .ref(`saveMyDateOrders/${orderId}`)
        .get();

      const refreshedOrder = refreshedOrderSnap.exists()
        ? refreshedOrderSnap.val() || {}
        : order;

      const responsesSnap = await admin
        .database()
        .ref(`saveMyDateResponses/${orderId}`)
        .orderByChild("createdAt")
        .limitToLast(50)
        .get();

      const responses = [];

      if (responsesSnap.exists()) {
        responsesSnap.forEach((child) => {
          const r = child.val() || {};
          responses.push({
            responseId: r.responseId || child.key,
            name: r.name || "",
            email: r.email || "",
            answer: r.answer || "",
            note: r.note || "",
            createdAt: r.createdAt || 0
          });
        });
      }

      return res.status(200).json({
        ok: true,
        orderId,
        publicPage: {
          enabled: refreshedOrder?.publicPage?.enabled === true,
          url: refreshedOrder?.publicPage?.url || ""
        },
        payment: {
          status: refreshedOrder?.payment?.status || "",
          paidAt: refreshedOrder?.payment?.paidAt || 0
        },
        form: refreshedOrder.form || {},
        template: refreshedOrder.template || {},
        responses: {
          enabled: refreshedOrder?.responses?.enabled === true,
          summary: refreshedOrder?.responses?.summary || smdDefaultResponseSummary_(),
          latest: responses.reverse()
        }
      });
     } catch (err) {
      const status = Number(err?.statusCode || err?.status || 500);

      console.error("[SMD] getSaveMyDateHostSummary failed:", {
        status,
        error: err?.message || String(err),
      });

      return res.status(status).json({
        ok: false,
        error: err?.message || "Internal error."
      });
    }
  }
);







async function loadTicket(ticketId) {
  const snap = await admin.database().ref(`tickets/${ticketId}`).get();
  return snap.exists() ? (snap.val() || {}) : null;
}

function nowTs() {
  return admin.database.ServerValue.TIMESTAMP;
}

//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
// NEW: server-side section1 renderer (Puppeteer)
// npm i puppeteer-core @sparticuz/chromium
let _chromiumCache = null;
let _puppeteerCache = null;

function getPuppeteerDeps_() {
  if (!_chromiumCache) {
    _chromiumCache = require("@sparticuz/chromium");
  }

  if (!_puppeteerCache) {
    _puppeteerCache = require("puppeteer-core");
  }

  return {
    chromium: _chromiumCache,
    puppeteer: _puppeteerCache,
  };
}
async function renderSection1PngBase64FromInvite_(inviteUrl) {
  const { chromium, puppeteer } = getPuppeteerDeps_();

  const browser = await puppeteer.launch({
    args: chromium.args,
    defaultViewport: { width: 1100, height: 1500, deviceScaleFactor: 1 },
    executablePath: await chromium.executablePath(),
    headless: chromium.headless,
  });

  const escapeAttr = (s) =>
    String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  try {
    const page = await browser.newPage();

    // Block heavy stuff (keep images/css)
    await page.setRequestInterception(true);
    page.on("request", (r) => {
      const t = r.resourceType();
      const u = r.url();
      if (t === "font" || t === "media") return r.abort();
      if (u.includes("google-analytics") || u.includes("gtag") || u.includes("doubleclick")) return r.abort();
      return r.continue();
    });

    await page.goto(inviteUrl, { waitUntil: "domcontentloaded", timeout: 90_000 });

    // give the page a moment to paint
    await page.waitForTimeout(1200);

    // optional: wait for at least one image (don’t fail if none)
    await page.waitForFunction(() => {
      const imgs = Array.from(document.images || []);
      return imgs.some(img => img.complete && (img.naturalWidth || 0) > 200);
    }, { timeout: 10_000 }).catch(() => { });

    // Try to wait for at least one meaningful image
    try {
      await page.waitForFunction(() => {
        const imgs = Array.from(document.images || []);
        return imgs.some(img => img.complete && (img.naturalWidth || 0) >= 300 && (img.naturalHeight || 0) >= 300);
      }, { timeout: 10_000 });
    } catch { /* ok */ }

    // Find the "best" hero image URL: largest <img>, else largest background-image
    const heroUrl = await page.evaluate(() => {
      const abs = (u) => {
        try { return new URL(u, location.href).toString(); } catch { return ""; }
      };

      // 1) Largest <img>
      const imgs = Array.from(document.images || [])
        .map(img => {
          const r = img.getBoundingClientRect();
          const src = img.currentSrc || img.src || "";
          return {
            src,
            area: Math.max(0, r.width) * Math.max(0, r.height),
            nw: img.naturalWidth || 0,
            nh: img.naturalHeight || 0,
          };
        })
        .filter(x => x.src && x.area > 10_000 && x.nw >= 200 && x.nh >= 200)
        .sort((a, b) => b.area - a.area);

      if (imgs.length) return abs(imgs[0].src);

      // 2) Largest background-image (fallback)
      const els = Array.from(document.querySelectorAll("div,section,header,main,article"))
        .map(el => {
          const bg = getComputedStyle(el).backgroundImage || "";
          const m = bg.match(/url\(["']?(.+?)["']?\)/i);
          if (!m) return null;
          const r = el.getBoundingClientRect();
          return { url: m[1], area: Math.max(0, r.width) * Math.max(0, r.height) };
        })
        .filter(Boolean)
        .sort((a, b) => b.area - a.area);

      if (els.length) return abs(els[0].url);

      return "";
    });

    if (!heroUrl) {
      // Fallback: old behavior but larger height
      const buf = await page.screenshot({ clip: { x: 0, y: 0, width: 1100, height: 1500 } });
      return buf.toString("base64");
    }

    // Render a clean "cover" page with just the hero image filling the frame
    const coverHtml = `<!doctype html>
<html><head><meta charset="utf-8"/>
<style>
  html, body { margin:0; padding:0; width:100%; height:100%; background:#fff; }
  img { width:100%; height:100%; object-fit:cover; display:block; }
</style></head>
<body><img src="${escapeAttr(heroUrl)}"/></body></html>`;

    await page.setContent(coverHtml, { waitUntil: "networkidle2", timeout: 60_000 });

    const buf = await page.screenshot({ type: "png" });
    return buf.toString("base64");
  } finally {
    await browser.close();
  }
}

//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

function isPaidStatus_(status) {
  const s = String(status || "").toLowerCase().trim();
  return s === "paid" || s === "gifted";
}

//:::::::Point invite emails to the new landing page
function buildScannerInviteLandingUrl_(inviteId) {
  const base = getScannerBaseUrl_();
  return `${base}/delegate-invite.html?inviteId=${encodeURIComponent(inviteId)}`;
}


/**
 * Ensure that /tickets/{ticketId} exists and is publicly readable
 * by setting a minimal record (category, invitationType, access.isPublic, form).
 *
 * This is intentionally lightweight so we can safely await it
 * inside submitTicketIdempotent before replying 200 to the browser.
 */

/*
Notes:
This write is lightweight (one update) and shouldn’t cause timeouts.
We do not touch heavy stuff (HTML, Storage, PDFs) here.
It sets access.isPublic = true, which is exactly what your RTDB rules check for public read.
*/
async function ensureTicketVisible(ticketId, payload) {
  const ticketRef = rtdb.ref(`tickets/${ticketId}`);

  const now = Date.now();

  const category =
    payload?.category ||
    payload?.invitationCategory ||
    "private";

  const invitationType =
    payload?.invitationType ||
    payload?.type ||
    "wedding";

  // The invitation form as stored from the front-end.
  // If you already store the full form under payload.form, keep that;
  // otherwise we just keep payload as-is to avoid losing information.
  const form = payload?.form || payload?.formData || payload?.data || {};

  // Minimal structure that satisfies your RTDB rules and invite.js
  const minimalTicket = {
    category,
    invitationType,
    form,
    access: {
      isPublic: true,
    },
    createdAt: rtdb.ServerValue ? rtdb.ServerValue.TIMESTAMP : now,
    updatedAt: rtdb.ServerValue ? rtdb.ServerValue.TIMESTAMP : now,
    // You can add more lightweight fields here if needed
  };

  // Merge with whatever might already exist (if re-submitting)
  await ticketRef.update(minimalTicket);

  console.log("[ensureTicketVisible] ticket shell written for", ticketId);
}

/*::::::::::::::::::::::::End:::::::::::::::::::::::::::::::::::::::::::




/* =============================== C O R S =============================== */
/** Project-aware allowlist (one source of truth). */
//const { projectId } = JSON.parse(process.env.FIREBASE_CONFIG || "{}");


// ----- CORS allowlist per project -----
const ALLOW_BY_PROJECT = {
   "myspecialinvitation-1c8dd": new Set([
    "https://www.myspecialinvitation.com",
    "https://myspecialinvitation.com",
    "https://myspecialinvitation-1c8dd.web.app",
    "https://myspecialinvitation-1c8dd.firebaseapp.com",

    "https://www.msiqrcode.com",
    "https://msiqrcode.com",
    "https://msiqrcode-v1.web.app",
    "https://msiqrcode-v1.firebaseapp.com",

    "https://www.savemysidate.com",
    "https://savemysidate.com",
    "https://savemysidate-721a9.web.app",
    "https://savemysidate-721a9.firebaseapp.com"
  ]),
      "myspecialinvitation-dev": new Set([
    "http://localhost:5000",
    "http://127.0.0.1:5000",
    "http://localhost:5001",
    "http://127.0.0.1:5001",
    "http://localhost:5002",
    "http://127.0.0.1:5002",

    "https://myspecialinvitation-dev.web.app",
    "https://myspecialinvitation-dev.firebaseapp.com",

    "https://msiqrcode-dev.web.app",
    "https://msiqrcode-dev.firebaseapp.com",

    "https://savemysidate-dev.web.app",
    "https://savemysidate-dev.firebaseapp.com"
  ]),
};



// ---------------- Gmail + Secret Manager helpers ----------------

// Secret Manager client





/**
 * Send an email via support@cloudpeoplesoft.com
 * (which has alias support@myspecialinvitation.com).
 *
 * to:      recipient email (guest)
 * subject: subject line
 * body:    plain-text body (we wrap it into simple HTML)
 */

/**
 * Send email via Gmail API.
 * - `to` may be a string or an array of strings.
 */

// Public helper you’ll later reuse for RSVP, “Latest News”, etc.
// -------------------- Email helper --------------------
async function sendSupportEmail({ to, subject, html, replyTo }) {
  console.log("[email] sendSupportEmail START", { to, subject });

  // Defensively normalize 'to' into a single header string
  let toHeader;
  if (Array.isArray(to)) {
    toHeader = to.join(", ");
  } else {
    toHeader = String(to || "").trim();
  }

  if (!toHeader) {
    console.warn("[email] sendSupportEmail: empty 'to' header, aborting.");
    return;
  }

  // Get Gmail client (service account + domain-wide delegation)
  const gmail = await getGmailClient();
  console.log("[email] Gmail client acquired");

  const raw = makeRawEmail({
    from: "MySpecialInvitation <support@myspecialinvitation.com>",
    to: toHeader,
    subject,
    html: html || "",
    replyTo: replyTo || undefined,
  });

  console.log("[email] raw length:", raw.length);

  // Short-circuit timeout wrapper (e.g. 8 seconds) so we don't wait 60s+
  const sendPromise = gmail.users.messages.send({
    userId: "me",
    requestBody: { raw },
  });

  const timeoutMs = 8000; // 8 seconds
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(
      () => reject(new Error(`sendSupportEmail timeout after ${timeoutMs}ms`)),
      timeoutMs
    )
  );

  const result = await Promise.race([sendPromise, timeoutPromise]);

  console.log("[email] sendSupportEmail DONE", result?.data?.id || "(no id)");
  return result;
}

/* ============================= testSupportEmail ============================= */

// PROD safety: require auth + restrict recipients

//Why the PROD guard matters: without it, this endpoint 

// can be abused as a public email-sender (even if your app never calls it). 
// Your current code already has all the Gmail plumbing .

function isProd_() {
  return String(firebaseProjectId || "").trim() === "myspecialinvitation-1c8dd";
}
function isAllowedTestRecipient_(email) {
  const e = String(email || "").trim().toLowerCase();
  // ✅ adjust if you want more recipients allowed in PROD
  return (
    e === "greg.zoke.private@gmail.com" ||
    e.endsWith("@myspecialinvitation.com") ||
    e.endsWith("@cloudpeoplesoft.com")
  );
}

async function testSupportEmailHandler_(req, res) {
  const { allowed, preflightHandled } = setCors(req, res);
  if (preflightHandled) return;

  // Allow GET/POST only
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  // If a browser sent an Origin header, enforce allowlist
  const origin = req.headers.origin || "";
  if (origin && !allowed) return res.status(403).json({ error: "Origin not allowed" });

  try {
    // PROD: require Bearer token (prevents abuse)
    if (isProd_()) {
      await requireAuthUid(req);
    }

    const to =
      String(req.query.to || req.body?.to || "greg.zoke.private@gmail.com").trim();

    if (isProd_() && !isAllowedTestRecipient_(to)) {
      return res.status(403).json({ error: "Recipient not allowed in PROD" });
    }

    await sendSupportEmail({
      to,
      subject: "MySpecialInvitation – Gmail test",
      html: `
        <p>Hello from <strong>MySpecialInvitation</strong> backend 🎉</p>
        <p>This is a test message sent via Gmail API + service account.</p>
      `,
      replyTo: "support@myspecialinvitation.com",
    });

    return res.status(200).json({ ok: true, to });
  } catch (err) {
    console.error("[testSupportEmail] error", err);
    return res.status(500).json({ error: String(err?.message || err) });
  }
}

// Keep existing Gen1 name
exports.testSupportEmail = functionsV1.region(REGION).https.onRequest(testSupportEmailHandler_);

// New Gen2 sibling
exports.testSupportEmailV2 = onRequestV2(
  { region: REGION, timeoutSeconds: 60, memory: "256MiB" },
  testSupportEmailHandler_
);



// Store one public agent promo request in RTDB and notify MSI support by email.
// Includes preferred payout affiliate and current reference payout currency (EUR).
// Store one public agent promo request in RTDB and notify MSI support by email.
// Includes preferred payout affiliate and current reference payout currency (EUR).
exports.submitAgentPromoRequest = functionsV1
  .region("europe-west1")
  .https.onRequest(async (req, res) => {
    setCors(req, res);

    if (req.method === "OPTIONS") {
      return res.status(204).send("");
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed." });
    }

    try {
      await requireValidAppCheck_(req);

      const fullName = String(req.body?.fullName || "").trim();
      const email = String(req.body?.email || "").trim().toLowerCase();
      const phone = String(req.body?.phone || "").trim();
      const country = String(req.body?.country || "").trim();
      const companyName = String(req.body?.companyName || "").trim();
      const audience = String(req.body?.audience || "").trim();
      const payoutAffiliate = String(req.body?.payoutAffiliate || "").trim();
      const payoutCurrency = String(req.body?.payoutCurrency || "EUR").trim().toUpperCase() || "EUR";
      const note = String(req.body?.note || "").trim();
      const acceptedTerms = Boolean(req.body?.acceptedTerms);

      if (!fullName || !email || !phone || !country || !audience || !payoutAffiliate || !note || !acceptedTerms) {
        return res.status(400).json({ error: "Missing required fields." });
      }

      const db = admin.database();
      const requestRef = db.ref("agentPromoRequests").push();

      const row = {
        fullName,
        email,
        phone,
        country,
        companyName,
        audience,
        payoutAffiliate,
        payoutCurrency,
        note,
        acceptedTerms: true,
        status: "submitted",
        requestedAt: Date.now(),
        source: "agent-request-form"
      };

      await requestRef.set(row);

      let emailSent = false;
      let emailError = "";

      try {
        const emailHtml = `
          <h2>New MSI Agent Promo Request</h2>
          <p><strong>Request ID:</strong> ${requestRef.key}</p>
          <p><strong>Full Name:</strong> ${fullName}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Phone / WhatsApp:</strong> ${phone}</p>
          <p><strong>Country:</strong> ${country}</p>
          <p><strong>Company / Organization:</strong> ${companyName || "-"}</p>
          <p><strong>Promotion Focus:</strong> ${audience}</p>
          <p><strong>Preferred Payout Affiliate:</strong> ${payoutAffiliate}</p>
          <p><strong>Reference Payout Currency:</strong> ${payoutCurrency}</p>
          <p><strong>Note:</strong><br>${note.replace(/\n/g, "<br>")}</p>
          <p><strong>Accepted Terms:</strong> Yes</p>
          <p><strong>Requested At:</strong> ${new Date(row.requestedAt).toISOString()}</p>
        `;

        const emailText = [
          "New MSI Agent Promo Request",
          `Request ID: ${requestRef.key}`,
          `Full Name: ${fullName}`,
          `Email: ${email}`,
          `Phone / WhatsApp: ${phone}`,
          `Country: ${country}`,
          `Company / Organization: ${companyName || "-"}`,
          `Promotion Focus: ${audience}`,
          `Preferred Payout Affiliate: ${payoutAffiliate}`,
          `Reference Payout Currency: ${payoutCurrency}`,
          `Note: ${note}`,
          "Accepted Terms: Yes",
          `Requested At: ${new Date(row.requestedAt).toISOString()}`
        ].join("\n");

        await sendSupportEmail({
          to: ["support@myspecialinvitation.com"],
          subject: `New MSI Agent Promo Request: ${fullName}`,
          html: emailHtml,
          text: emailText
        });

        emailSent = true;
      } catch (emailErr) {
        emailError = emailErr?.message || String(emailErr);
        console.error("[agent-request] support email failed:", emailErr);
      }

      await requestRef.update({
        emailNotification: {
          sent: emailSent,
          error: emailError || null,
          attemptedAt: Date.now()
        }
      });

      return res.status(200).json({
        ok: true,
        requestId: requestRef.key,
        emailSent,
        message: emailSent
          ? "Agent promo request submitted."
          : "Request saved, but support email failed."
      });
        } catch (err) {
      const status = Number(err?.statusCode || err?.status || 500);

      console.error("[agent-request] submit failed:", {
        status,
        error: err?.message || String(err),
      });

      return res.status(status).json({
        error: err?.message || "Internal error."
      });
    }
  });


// Load one agent promo request for admin review.
// This avoids direct client RTDB reads and keeps admin access enforced in backend.
exports.getAgentPromoRequest = onCall(
  { region: "europe-west1" ,
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens. 
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const claims = request.auth.token || {};
    if (!claims.admin) {
      throw new HttpsError("permission-denied", "Admin access required.");
    }

    const data = request.data || {};
    const requestId = String(data.requestId || "").trim();

    if (!requestId) {
      throw new HttpsError("invalid-argument", "requestId is required.");
    }

    const db = admin.database();
    const snap = await db.ref(`agentPromoRequests/${requestId}`).get();

    if (!snap.exists()) {
      throw new HttpsError("not-found", "Agent promo request not found.");
    }

    return {
      ok: true,
      requestId,
      request: snap.val() || {}
    };
  }
);



// Review one agent promo request and apply a manual admin decision.
// Approve => creates/updates agentAccounts, promoCodes, agentPayoutProfiles, then marks request approved.
// Reject  => marks request rejected with review metadata only.
// Reviewing => marks request reviewing with review metadata only.
// accessScopes is NOT written directly; the existing agentAccounts trigger derives AGENT-PORTAL automatically.
exports.reviewAgentPromoRequest = onCall(
  { region: "europe-west1",
     enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
  },
 
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const claims = request.auth.token || {};
    if (!claims.admin) {
      throw new HttpsError("permission-denied", "Admin access required.");
    }

    const data = request.data || {};
    const action = String(data.action || "").trim().toLowerCase();
    const requestId = String(data.requestId || "").trim();

    if (!requestId) {
      throw new HttpsError("invalid-argument", "requestId is required.");
    }

    if (!["approve", "reject", "reviewing"].includes(action)) {
      throw new HttpsError(
        "invalid-argument",
        "action must be approve, reject, or reviewing."
      );
    }

    const db = admin.database();
    const reqRef = db.ref(`agentPromoRequests/${requestId}`);
    const reqSnap = await reqRef.get();

    if (!reqSnap.exists()) {
      throw new HttpsError("not-found", "Agent promo request not found.");
    }

    const reqRow = reqSnap.val() || {};
    const now = Date.now();
    const reviewerUid = String(request.auth.uid || "").trim();

    // Reject / Reviewing are simple request-row updates.
    if (action === "reject") {
      await reqRef.update({
        status: "rejected",
        reviewedAt: now,
        reviewedByUid: reviewerUid,
        reviewNote: String(data.reviewNote || "").trim() || "Rejected by MSI admin."
      });

      return {
        ok: true,
        action,
        requestId,
        status: "rejected"
      };
    }

    if (action === "reviewing") {
      await reqRef.update({
        status: "reviewing",
        reviewStartedAt: now,
        reviewStartedByUid: reviewerUid,
        reviewNote: String(data.reviewNote || "").trim() || "Marked for review."
      });

      return {
        ok: true,
        action,
        requestId,
        status: "reviewing"
      };
    }

    // Approve path
    const uid = String(data.uid || "").trim();
    const agentId = String(data.agentId || "").trim();
    const promoCode = normalizePromoCode_(data.promoCode || "");
    const discountPercent = Number(data.discountPercent || 0);
    const commissionPercent = Number(data.commissionPercent || 0);
    const maxUses = Number(data.maxUses || 100);
    const validFrom = Number(data.validFrom || 0);
    const validTo = Number(data.validTo || 0);
    const payoutAffiliate = String(
      data.payoutAffiliate || reqRow.payoutAffiliate || ""
    ).trim();
    const payoutCurrency = String(
      data.payoutCurrency || reqRow.payoutCurrency || "EUR"
    ).trim().toUpperCase() || "EUR";
    const reviewNote = String(data.reviewNote || "").trim() || "Approved by MSI admin.";

    if (!uid) {
      throw new HttpsError("invalid-argument", "uid is required for approval.");
    }
    if (!agentId) {
      throw new HttpsError("invalid-argument", "agentId is required for approval.");
    }
    if (!promoCode) {
      throw new HttpsError("invalid-argument", "promoCode is required for approval.");
    }
    if (!(discountPercent > 0)) {
      throw new HttpsError("invalid-argument", "discountPercent must be > 0.");
    }
    if (!(commissionPercent > 0)) {
      throw new HttpsError("invalid-argument", "commissionPercent must be > 0.");
    }
    if (!validFrom || !validTo || validTo <= validFrom) {
      throw new HttpsError("invalid-argument", "validFrom/validTo are required and must be a valid range.");
    }
    if (!payoutAffiliate) {
      throw new HttpsError("invalid-argument", "payoutAffiliate is required for approval.");
    }

    // Ensure agentId is unique across agentAccounts, except for this UID.
    const agentAccountsSnap = await db.ref("agentAccounts").get();
    const allAccounts = agentAccountsSnap.exists() ? (agentAccountsSnap.val() || {}) : {};

    for (const [otherUid, row] of Object.entries(allAccounts)) {
      if (String(otherUid) === uid) continue;
      if (String(row?.agentId || "").trim() === agentId) {
        throw new HttpsError(
          "already-exists",
          `agentId ${agentId} is already assigned to another UID.`
        );
      }
    }

    // Ensure promoCode is not already owned by another different UID/agentId.
    const promoRef = db.ref(`promoCodes/${promoCode}`);
    const promoSnap = await promoRef.get();
    if (promoSnap.exists()) {
      const existingPromo = promoSnap.val() || {};
      const existingAgentUid = String(existingPromo.agentUid || "").trim();
      const existingAgentId = String(existingPromo.agentId || "").trim();

      if (
        (existingAgentUid && existingAgentUid !== uid) ||
        (existingAgentId && existingAgentId !== agentId)
      ) {
        throw new HttpsError(
          "already-exists",
          `promoCode ${promoCode} is already linked to another agent.`
        );
      }
    }

    const agentAccountRef = db.ref(`agentAccounts/${uid}`);
    const existingAccountSnap = await agentAccountRef.get();
    const existingAccount = existingAccountSnap.exists() ? (existingAccountSnap.val() || {}) : {};
    const existingAssignedCodes = existingAccount.assignedCodes || {};

    const nextAccount = {
      ...existingAccount,
      agentId,
      role: "agent",
      status: "active",
      validFrom,
      validTo,
      assignedCodes: {
        ...existingAssignedCodes,
        [promoCode]: true
      }
    };

    const nextPromo = {
      ...(promoSnap.exists() ? (promoSnap.val() || {}) : {}),
      code: promoCode,
      type: "agent",
      status: "active",
      agentUid: uid,
      agentId,
      discountPercent,
      commissionPercent,
      maxUses,
      usedCount: Number((promoSnap.exists() ? promoSnap.val()?.usedCount : 0) || 0),
      validFrom,
      validTo
    };

    const payoutProfileRef = db.ref(`agentPayoutProfiles/${uid}`);
    const payoutProfileSnap = await payoutProfileRef.get();
    const existingPayout = payoutProfileSnap.exists() ? (payoutProfileSnap.val() || {}) : {};

    const nextPayout = {
      ...existingPayout,
      agentId,
      preferredAffiliate: payoutAffiliate,
      currency: payoutCurrency,
      status: existingPayout.status || "pending_details",
      createdAt: existingPayout.createdAt || now,
      updatedAt: now,
      sourceRequestId: requestId
    };

    await Promise.all([
      agentAccountRef.set(nextAccount),
      promoRef.set(nextPromo),
      payoutProfileRef.set(nextPayout)
    ]);

    await reqRef.update({
      status: "approved",
      reviewedAt: now,
      reviewedByUid: reviewerUid,
      reviewNote,
      agentUid: uid,
      agentId,
      promoCode,
      payoutProfileRef: `agentPayoutProfiles/${uid}`
    });

    return {
      ok: true,
      action: "approve",
      requestId,
      status: "approved",
      agentUid: uid,
      agentId,
      promoCode,
      payoutProfileRef: `agentPayoutProfiles/${uid}`
    };
  }
);




//::::::::This will prevent Host Admin from write payment status directly from the browser :::::::::
///:::::::::::::::::::Enables real payment flow pause as requested::::::::::
/*
Host Admin click
  → payment/status = review
  → access/paymentStatus remains pending
  → no agent accrual yet
  → no PDF final generation yet

Manual admin confirmation or Stripe webhook
  → access/paymentStatus = paid
  → agentSalesByUid accrues automatically


  Final rule to freeze

hostadmin.js may start payment, review, or Stripe checkout.

It must never directly write:

tickets/{ticketId}/access/paymentStatus = paid

Only backend-controlled payment confirmation 
should write that field. That keeps the agent commission 
chain trustworthy and prevents accidental paid status from the client.

*/
exports.beginTicketPaymentReview = onRequestV2(
  { region: REGION, cors: false },
  async (req, res) => {
    const { allowed, preflightHandled } = setCors(req, res);
    if (preflightHandled) return;

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed." });
    }

    try {
      const uid = await requireAuthUid(req);
      const ticketId = String(req.body?.ticketId || "").trim();

      if (!ticketId) {
        return res.status(400).json({ error: "Missing ticketId." });
      }

      const ticketRef = admin.database().ref(`tickets/${ticketId}`);
      const snap = await ticketRef.get();

      if (!snap.exists()) {
        return res.status(404).json({ error: "Ticket not found." });
      }

      const ticket = snap.val() || {};

      if (ticket.ownerUid !== uid) {
        return res.status(403).json({ error: "Not ticket owner." });
      }

      if (ticket?.access?.isDeleted === true) {
        return res.status(409).json({ error: "Ticket is withdrawn." });
      }

      const paymentStatus = String(ticket?.access?.paymentStatus || "pending").toLowerCase();

      if (paymentStatus === "paid" || paymentStatus === "gifted") {
        return res.status(409).json({ error: `Ticket is already ${paymentStatus}.` });
      }

      const commercial = ticket.commercial || {};
      const amountDue = Number(commercial.finalAmount || 0);
      const currency = String(commercial.currency || "EUR").trim() || "EUR";

      if (!amountDue || amountDue <= 0) {
        return res.status(409).json({ error: "Ticket has no payable amount." });
      }

      const now = Date.now();

      await ticketRef.update({
        "payment/status": "review",
        "payment/provider": "manual",
        "payment/currency": currency,
        "payment/amountDue": amountDue,
        "payment/amountDueMinor": Math.round(amountDue * 100),
        "payment/reviewStartedAt": now,
        "payment/reviewStartedBy": uid,

        // Critical: do NOT mark paid here.
        "access/paymentStatus": "pending",
      });

      return res.status(200).json({
        ok: true,
        ticketId,
        paymentStatus: "pending",
        paymentReviewStatus: "review",
        amountDue,
        currency,
      });
    } catch (err) {
      console.error("[beginTicketPaymentReview] failed:", err);
      return res.status(500).json({ error: err?.message || "Internal error." });
    }
  }
);

//::::::::::::::::::::::::::::::End:::::::::::::::::::::::::::::::::::::::::











/*
// 🔴 IMPORTANT: put the EXACT RTDB URLs from each project's console here
// Go to: Firebase Console → Realtime Database → Data → copy Database URL
const RTDB_URLS = {
  "myspecialinvitation-1c8dd":
    "https://myspecialinvitation-1c8dd-default-rtdb.europe-west1.firebasedatabase.app",
  "myspecialinvitation-dev":
    "https://myspecialinvitation-dev.europe-west1.firebasedatabase.app"
  // If your dev URL looks like
  // "https://myspecialinvitation-dev-default-rtdb.europe-west1.firebasedatabase.app"
  // then use that exact string instead of the one above.
};

const databaseURL =
  FIREBASE_CONFIG.databaseURL || RTDB_URLS[projectId] || undefined;

try {
  // If app already initialized (hot reload / emulator), reuse it
  admin.app();
} catch {
  // First-time init: include both storageBucket and databaseURL
  admin.initializeApp({
    ...FIREBASE_CONFIG,
    storageBucket: storageBucket || `${firebaseProjectId}.appspot.com`,
    databaseURL
  });
}

console.log("[BOOT] projectId:", firebaseProjectId, "bucket:", bucket.name);
*/

/**
 * Create the RTDB /tickets/{ticketId} record based on the submitted payload.
 * This does NOT touch UsersAuthList or _authTokenCheck.
 * You can later refine the mappings (ownerUid, category, invitationType, etc.) 
 * once we line them up exactly with your front-end payload.

This function is your consolidated ticket writer for create/edit flows. 
It already normalizes owner, access, status, form, and assets before writing the RTDB ticket.
 */

//:::::::::::::::::::::::This is the main ticket writer::::::::::::::::::::::::
async function createOrUpdateTicketRecordFromPayload(ticketId, payload, options = {}) {
  const rtdb = admin.database();
  const ticketRef = rtdb.ref(`tickets/${ticketId}`);

  console.log("[ticket/write] project:", firebaseProjectId);
  console.log("[ticket/write] ref:", ticketRef.toString());

  // Default behavior for editor saves: FORCE DRAFT
  // - keeps RSVP/PDF passive at people.js stage
  // - avoids guests seeing partially-updated data before regenerate/publish
  const forceDraft = options.forceDraft !== false; // default true

  // ---- Load existing ticket (if any) ----
  const snap = await ticketRef.get();
  const existing = snap.exists() ? (snap.val() || {}) : {};
  const existingAccess = (existing && existing.access && typeof existing.access === "object") ? existing.access : {};
  const existingAssets = (existing && existing.assets && typeof existing.assets === "object") ? existing.assets : {};
  const existingStatus = (existing && existing.status && typeof existing.status === "object") ? existing.status : {};

  // Commercial lock:
  // Once payment/activation reaches paid/gifted/refunded/cancelled,
  // normal host/editor writes must stop. This prevents changing package,
  // guest list, PDF/QR quantity, template, or image after payment.
  //
  // IMPORTANT:
  // Do NOT trust payload.__writeOptions from the frontend.
  // Only trusted backend/admin code may bypass this by passing:
  // createOrUpdateTicketRecordFromPayload(ticketId, payload, {
  //   allowCommercialLockedWrite: true
  // });

  if (payload && typeof payload === "object" && payload.__writeOptions) {
    console.warn("[ticket/write] Ignoring client-supplied __writeOptions");
    try {
      delete payload.__writeOptions;
    } catch (_) {
      // Non-fatal. We still do not read it.
    }
  }

  const allowCommercialLockedWrite = options?.allowCommercialLockedWrite === true;

  if (existing && isCommercialLockedByPayment_(existing) && !allowCommercialLockedWrite) {
    const lockStatus = getCommercialLockStatus_(existing);

    const err = new Error(
      `Ticket ${ticketId} is ${lockStatus}. Normal ticket modification is locked after payment/activation.`
    );

    err.code = "commercially_locked_ticket";
    err.status = 409;
    err.paymentStatus = lockStatus;

    throw err;
  }

  //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
  //::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

  const invitationToken = ensureInvitationToken(existingAccess, payload);

  // ---- Derive owner info from payload (fallback to existing) ----
  const ownerUid =
    payload?.uid ||
    payload?.user?.uid ||
    payload?.authUid ||
    existing.ownerUid ||
    null;

  const ownerEmail =
    payload?.email ||
    payload?.user?.email ||
    existing.ownerEmail ||
    null;

  // ---- Basic ticket metadata ----
  const category =
    payload?.category ||
    payload?.invitationCategory ||
    existing.category ||
    "private";

  const invitationType =
    payload?.invitationType ||
    payload?.type ||
    existing.invitationType ||
    "wedding";

  const templateId =
    payload?.templateId ||
    payload?.selectedTemplateId ||
    existing.templateId ||
    null;

  // ---- Resolve promo/commercial attribution ----
  const rawPromoCode =
    payload?.promo ||
    payload?.promoCode ||
    existing?.commercial?.promoCode ||
    "";

  const resolvedAgentPromo = await resolveAgentPromo_(rawPromoCode);

  console.log("[promo] resolve result:", {
    rawPromoCode,
    normalizedPromoCode: normalizePromoCode_(rawPromoCode),
    resolved: !!resolvedAgentPromo,
    resolvedAgentUid: resolvedAgentPromo?.agentUid || null,
    resolvedAgentId: resolvedAgentPromo?.agentId || null,
    resolvedDiscountPercent: resolvedAgentPromo?.discountPercent || 0,
  });



  const computedCommercial = computeTicketCommercialSnapshot_(
    payload,
    resolvedAgentPromo
  );

  const nextCommercial = mergeCommercialSnapshot_(
    existing?.commercial || null,
    computedCommercial,
    existingAccess
  );


  console.log("[promo] rawPromoCode:", rawPromoCode);
  console.log("[promo] resolvedAgentPromo:", resolvedAgentPromo);
  console.log("[promo] nextCommercial:", nextCommercial);

  // New or existing uploaded image (used later for status.imageReady)
  const uploadedImageUrlFromPayload =
    payload?.uploadedImageUrl || payload?.imageUrl || null;

  const effectiveUploadedImageUrl =
    uploadedImageUrlFromPayload ||
    existingAssets.uploadedImageUrl ||
    null;

  // ---- Normalize form: copy payload & strip auth/internal fields ----
  const form =
    payload && typeof payload === "object" ? { ...payload } : {};

  delete form.uid;
  delete form.email;
  delete form.user;
  delete form.authUid;

  // (Optional) if you later add internal editor controls on payload, strip them here
  delete form._editorMode;
  delete form._publishNow;
  delete form._forceDraft;

  const guestList = Array.isArray(form.guestList) ? form.guestList : [];


  //This prevents creating a ticket where: commercial.pdfQrQuantity = 5 form.guestList = []

  const validGuestCount = guestList
    .map(x => String(x || "").trim())
    .filter(Boolean)
    .length;

  const requestedPdfQrQuantity = Number(nextCommercial?.pdfQrQuantity || 0);

  // If pricing is still editable, prevent a paid PDF/QR quantity without matching names.
  // Current PDF pipeline generates from all guest names, so quantity must match.
  if (!isCommercialLockedByPayment_(existingAccess) && requestedPdfQrQuantity > 0) {
    if (validGuestCount <= 0) {
      throw new Error(
        "PDF/QR tickets require guest names. Please add guest names before selecting the PDF/QR package."
      );
    }

    if (requestedPdfQrQuantity !== validGuestCount) {
      throw new Error(
        `PDF/QR quantity must match valid guest names. ` +
        `Guest names: ${validGuestCount}, PDF/QR quantity: ${requestedPdfQrQuantity}.`
      );
    }
  }
  //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::


  // Ensure events[] is present for expiry calculation
  const eventsFromPayload = Array.isArray(payload?.events) ? payload.events : [];
  if (eventsFromPayload.length && !Array.isArray(form.events)) {
    form.events = eventsFromPayload;
  }

  // ---- createdAt / expiresAt logic ----
  const createdAtTop =
    typeof existing.createdAt === "number"
      ? existing.createdAt
      : admin.database.ServerValue.TIMESTAMP;

  const accessCreatedAt =
    typeof existingAccess.createdAt === "number"
      ? existingAccess.createdAt
      : createdAtTop;

  const expiresAt =
    computeExpiresAtFromEvents(form) ||
    existingAccess.expiresAt ||
    null;

  // ---- Deleted gate (soft delete) ----
  const isDeleted =
    typeof existingAccess.isDeleted === "boolean"
      ? existingAccess.isDeleted
      : false;

  // ---- Build status block (pipeline flags) ----
  // Rule:
  // - Do not downgrade technical pipeline flags (templateReady/siteReady/pdfReady/imageReady/emailSent).
  // - BUT DO control publish gates here (lifecycle/rsvpReady) when forceDraft is true.
  const nextStatus = {
    ...existingStatus,

    overall: existingStatus.overall || "preparing",

    templateReady:
      typeof existingStatus.templateReady === "boolean"
        ? existingStatus.templateReady
        : false,

    siteReady:
      typeof existingStatus.siteReady === "boolean"
        ? existingStatus.siteReady
        : false,

    pdfReady:
      typeof existingStatus.pdfReady === "boolean"
        ? existingStatus.pdfReady
        : false,

    emailSent:
      typeof existingStatus.emailSent === "boolean"
        ? existingStatus.emailSent
        : false,

    imageReady:
      typeof existingStatus.imageReady === "boolean"
        ? existingStatus.imageReady
        : false,

    lastError:
      typeof existingStatus.lastError === "string"
        ? existingStatus.lastError
        : null,

    // NEW: lifecycle gate (draft/final)
    lifecycle:
      typeof existingStatus.lifecycle === "string"
        ? existingStatus.lifecycle
        : "draft",

    // NEW: RSVP gate; default should be OFF until publish
    rsvpReady:
      typeof existingStatus.rsvpReady === "boolean"
        ? existingStatus.rsvpReady
        : false,
  };

  // If we have an uploaded image URL now, mark imageReady = true (never downgrade)
  if (effectiveUploadedImageUrl) {
    nextStatus.imageReady = true;
  }

  // If a downstream step has already populated a final invitation/site URL,
  // opportunistically mark template/site ready (never downgrade).
  const existingInvitationUrl =
    existingAssets.invitationUrl ||
    existingAssets.siteUrl ||
    null;

  if (existingInvitationUrl) {
    if (!nextStatus.templateReady) nextStatus.templateReady = true;
    if (!nextStatus.siteReady) nextStatus.siteReady = true;
    if (!existingStatus.overall) {
      nextStatus.overall = "ready";
    }
  }

  // FORCE DRAFT gate (create/edit stage)
  // This ensures RSVP and public viewing are NOT enabled from people.js stage.
  if (forceDraft) {
    nextStatus.lifecycle = "draft";
    nextStatus.rsvpReady = false;
  }

  // If deleted, override everything publish-related
  if (isDeleted) {
    nextStatus.lifecycle = "deleted";
    nextStatus.rsvpReady = false;
  }

  // ---- Build assets block ----
  const ticketAssets = {
    ...existingAssets,
    uploadedImageUrl: effectiveUploadedImageUrl,
    invitationUrl: existingAssets.invitationUrl || null,
    pdfUrl: existingAssets.pdfUrl || null,
    rsvpUrl: existingAssets.rsvpUrl || null,
    siteUrl: existingAssets.siteUrl || null,
  };

  // ---- Build ticket data for RTDB (merge with existing) ----
  const nextAccess = {
    ...existingAccess,
    plan: existingAccess.plan || "free",
    //paymentStatus: existingAccess.paymentStatus || "pending",
    paymentStatus:
      existingAccess.paymentStatus ||
      payload?.access?.paymentStatus ||
      payload?.paymentStatus ||
      "pending",
    maxGuests:
      typeof existingAccess.maxGuests === "number"
        ? existingAccess.maxGuests
        : 100,

    // NEW: deletion flag (soft delete)
    isDeleted,

    // IMPORTANT: Draft default isPublic=false, unless you later pass {forceDraft:false}
    isPublic:
      isDeleted
        ? false
        : (forceDraft ? false :
          (typeof existingAccess.isPublic === "boolean" ? existingAccess.isPublic : false)
        ),

    createdAt: accessCreatedAt,
    expiresAt,
    invitationToken, // always ensure token exists
  };

  const ticketData = {
    ...existing,

    ownerUid,
    ownerEmail,

    category,
    invitationType,
    templateId,

    createdAt: createdAtTop,

    form,
    commercial: nextCommercial,

    status: nextStatus,
    assets: ticketAssets,
    access: nextAccess,

    guestCount: guestList.length,
    pdfQrQuantity: Number(nextCommercial?.pdfQrQuantity || 0),
    billableTicketQuantity: Number(nextCommercial?.ticketQuantity || 0),
  };

  console.log("[createOrUpdateTicketRecordFromPayload] writing", {
    ticketId,
    ownerUid,
    ownerEmail,
    category,
    invitationType,
    forceDraft,
    isDeleted,
  });

  console.log("[promo] ticketData.commercial before write:", ticketData.commercial);

  // ---- Write RTDB ticket ----
  await ticketRef.set(ticketData);
  //End ::::::::::::::::::::::::


  if (ownerUid) {
    try {
      console.log("[hostScope] rebuilding after ticket write:", {
        ticketId,
        ownerUid,
        paymentStatus: ticketData?.access?.paymentStatus,
        isDeleted: ticketData?.access?.isDeleted,
        expiresAt: ticketData?.access?.expiresAt,
      });

      await rebuildAndApplyHostScopesForOwnerUid_(ownerUid);

      console.log("[hostScope] rebuild completed after ticket write:", {
        ticketId,
        ownerUid,
      });
    } catch (err) {
      console.error("[hostScope] rebuild failed after ticket write:", {
        ticketId,
        ownerUid,
        err: err?.message || String(err),
      });
    }
  }
  console.log("[ticket/write] wrote ticket:", ticketId);
  console.log("[createOrUpdateTicketRecordFromPayload] written:", ticketId);

  // ---- Do NOT kick off merge here (per your current decision) ----
}

/*
Preserve commercial history after payment
This is important. Once a ticket is paid/accrued,
later edits should not wipe the commercial sale metadata.
*/


//This blocks any normal ticket rewrite once the ticket is commercially locked.
function getCommercialLockStatus_(ticketOrAccess = {}) {
  const access = ticketOrAccess?.access || ticketOrAccess || {};
  const payment = ticketOrAccess?.payment || {};

  const s = lower_(
    access.paymentStatus ||
    payment.status ||
    ticketOrAccess.paymentStatus ||
    ""
  );

  return s || "pending";
}

function isCommercialLockedByPayment_(ticketOrAccess = {}) {
  const s = getCommercialLockStatus_(ticketOrAccess);
  return ["paid", "gifted", "refunded", "cancelled"].includes(s);
}

function mergeCommercialSnapshot_(existingCommercial, computedCommercial, existingAccess) {
  const existing = existingCommercial || null;

  // Once paid/gifted/refunded/cancelled, never recalculate historical pricing
  // from a later edit/save.
  if (existing && isCommercialLockedByPayment_(existingAccess)) {
    return existing;
  }

  if (!computedCommercial) return existing;

  return {
    ...(existing || {}),
    ...computedCommercial,

    // Preserve sale trace if already present.
    saleStatus: existing?.saleStatus || computedCommercial.saleStatus || "not_accrued",
    saleAccruedAt: existing?.saleAccruedAt || null,
    saleAgentUid: existing?.saleAgentUid || null,
    saleRefPath: existing?.saleRefPath || null,
  };
}


/**
 * Best-effort wrapper: RTDB ticket write runs in the background.
 * Any failure is logged but does NOT block the HTTP response.
 */
function kickOffTicketRecordUpdate(ticketId, payload) {
  createOrUpdateTicketRecordFromPayload(ticketId, payload || {})
    .then(() => {
      console.log(
        "[submitTicketIdempotent] RTDB ticket created/updated",
        ticketId
      );
    })
    .catch((err) => {
      console.error(
        "[submitTicketIdempotent] RTDB ticket update failed (non-blocking):",
        ticketId,
        err
      );
    });
}


const crypto = require("crypto"); // if not already present

/** Normalize email to a safe key (for RTDB paths) */
function normalizeEmailKey(email) {
  return String(email || "")
    .trim()
    .toLowerCase()
    .replace(/[.#$/[\]]/g, "_");
}

// Normalize a promo code into the canonical uppercase form used in RTDB lookups.
function normalizePromoCode_(raw) {
  return String(raw || "").trim().toUpperCase();
}

// Resolve and validate one agent promo code from promoCodes/{code}.
// Returns normalized promo metadata only if the code is active, in date, and usable.
async function resolveAgentPromo_(rawCode) {
  const code = normalizePromoCode_(rawCode);
  if (!code) return null;

  let snap = await rtdb.ref(`promoCodes/${code}`).get();

  if (!snap.exists()) {
    const allSnap = await rtdb.ref("promoCodes").get();
    const all = allSnap.exists() ? (allSnap.val() || {}) : {};

    const matchedKey = Object.keys(all).find(
      (k) => normalizePromoCode_(k) === code
    );

    if (!matchedKey) {
      console.warn("[promo] code not found:", { rawCode, normalized: code });
      return null;
    }

    snap = await rtdb.ref(`promoCodes/${matchedKey}`).get();
  }

  const row = snap.val() || {};


  const now = nowMs_();

  const type = lower_(row.type || "");
  const status = lower_(row.status || "");
  const validFrom = Number(row.validFrom || 0);
  const validTo = Number(row.validTo || 0);
  const maxUses = Number(row.maxUses || 0);
  const usedCount = Number(row.usedCount || 0);

  if (type !== "agent") return null;
  if (status !== "active") return null;
  if (!isActiveWindow_(validFrom, validTo, now)) return null;
  if (maxUses > 0 && usedCount >= maxUses) return null;

  return {
    code,
    promoType: "agent",
    agentUid: String(row.agentUid || "").trim() || null,
    agentId: String(row.agentId || "").trim() || null,
    discountPercent: Number(row.discountPercent || row.percentOff || 0),
    commissionPercent: Number(row.commissionPercent || 0),
    validFrom,
    validTo,
    maxUses,
    usedCount,
  };
}


const MSI_PRICING_CATALOG_FALLBACK = {
  version: "msi-invitation-2026-05-02-v2",
  currency: "EUR",

  invitation: {
    pricingModel: "one_time",
    planKey: "one_off",

    // Standard one-time digital package.
    privateDigitalAmount: 75,
    corporateDigitalAmount: 150,

    // Optional launch offer. Not automatically applied unless payload says so.
    privateLaunchOfferAmounts: [49, 59],

    // Personalized PDF/QR ticket generation.
    pdfQrUnitAmount: 3,
  },

  agent: {
    discountMinPercent: 10,
    discountMaxPercent: 20,
    payoutPercent: 20,
    payoutBase: "after_discount",
  },

  // MSIqrcode scanning is intentionally excluded from invitation pricing.
  scanning: {
    product: "msiqrcode",
    pricingStatus: "separate_add_on",
  },
};


//:::::::MSI QR pricing catalog::::

const MSI_QR_PRICING_CATALOG = {
  version: "msiqr-2026-05-v1",
  currency: "EUR",
  plans: {
    msiqr_starter: {
      label: "MSI QR Starter",
      amount: 29,
      scanAllowance: 200,
      hostSeatIncluded: true,
      includedDelegateSeats: 0,
      advancedReporting: false
    },
    msiqr_standard: {
      label: "MSI QR Standard",
      amount: 59,
      scanAllowance: 500,
      hostSeatIncluded: true,
      includedDelegateSeats: 1,
      advancedReporting: false
    },
    msiqr_pro: {
      label: "MSI QR Pro",
      amount: 119,
      scanAllowance: 1500,
      hostSeatIncluded: true,
      includedDelegateSeats: 3,
      advancedReporting: true
    }
  },
  addons: {
    extraDelegateSeatAmount: 12,
    extra250ScansAmount: 12,
    extra1000ScansAmount: 35,
    advancedReportingAmount: 19
  }
};



function normalizePricingPlanKey_(raw) {
  const s = String(raw || "").trim().toLowerCase();

  const map = {
    "1off": "one_off",
    "1 off": "one_off",
    "1 off purchase": "one_off",
    "one-off": "one_off",
    "one_off": "one_off",
    "one time": "one_off",
    "one-time": "one_off",
    "one_time": "one_off",
    "single": "one_off",
    "single_payment": "one_off",
  };

  return map[s] || "one_off";
}

function clampNumber_(n, min, max) {
  const x = Number(n || 0);
  if (!Number.isFinite(x)) return min;
  return Math.min(max, Math.max(min, x));
}

function money2_(n) {
  return Number(Number(n || 0).toFixed(2));
}

function moneyMinor_(n) {
  return Math.round(Number(n || 0) * 100);
}

function readPositiveInt_(...vals) {
  for (const v of vals) {
    if (v === undefined || v === null || v === "") continue;

    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }

  return 0;
}

function getPdfQrQuantityFromPayload_(payload = {}) {
  const pdf = payload?.pdf || {};
  const commercial = payload?.commercial || {};

  return readPositiveInt_(
    payload.pdfQrQuantity,
    payload.pdfQRQuantity,
    payload.pdfTicketQuantity,
    payload.pdfTicketCount,
    payload.qrTicketQuantity,
    payload.qrTicketCount,
    payload.personalizedTicketQuantity,
    payload.personalizedTicketCount,

    // Future nested structures
    pdf.pdfQrQuantity,
    pdf.ticketQuantity,
    pdf.requestedCount,

    // Future edit/reprice compatibility
    commercial.pdfQrQuantity,
    commercial.ticketQuantity
  );
}

// Backward-compatible name.
// IMPORTANT: this now means "billable PDF/QR tickets", not basic guests.
function getTicketQuantityFromPayload_(payload = {}) {
  return getPdfQrQuantityFromPayload_(payload);
}


function resolveInvitationServiceAmount_({ catalog, category, payload }) {
  const invitation = catalog.invitation || {};

  const standardAmount =
    category === "corporate"
      ? Number(invitation.corporateDigitalAmount || 150)
      : Number(invitation.privateDigitalAmount || 75);

  // Launch offer applies only when explicitly requested.
  // This lets you test €49 or €59 without changing the standard catalog.
  const launchOfferRequested =
    payload?.launchOfferApplied === true ||
    payload?.pricingOffer === "launch" ||
    payload?.offerCode === "launch";

  if (category !== "corporate" && launchOfferRequested) {
    const requestedLaunchAmount = Number(
      payload?.launchOfferAmount ??
      payload?.serviceAmount ??
      payload?.commercial?.serviceAmount ??
      0
    );

    const allowed = Array.isArray(invitation.privateLaunchOfferAmounts)
      ? invitation.privateLaunchOfferAmounts.map(Number)
      : [];

    if (allowed.includes(requestedLaunchAmount)) {
      return {
        serviceAmount: requestedLaunchAmount,
        launchOfferApplied: true,
        launchOfferAmount: requestedLaunchAmount,
      };
    }

    // Safe default if launch was requested but amount was not specified.
    const fallbackLaunchAmount = allowed.includes(59) ? 59 : allowed[0];

    if (fallbackLaunchAmount > 0) {
      return {
        serviceAmount: fallbackLaunchAmount,
        launchOfferApplied: true,
        launchOfferAmount: fallbackLaunchAmount,
      };
    }
  }

  return {
    serviceAmount: standardAmount,
    launchOfferApplied: false,
    launchOfferAmount: 0,
  };
}









// Build the ticket-level commercial snapshot from the submitted promo and resolved agent promo.
// This snapshot is stored on the ticket and later feeds paid-sale accrual.
//
// Pricing decision v2:
// - Private Digital: €75 one-time standard; launch offer can be €49/€59 if explicitly applied.
// - Corporate Digital: €150 one-time.
// - PDF/QR tickets: €3 per personalized PDF/QR ticket.
// - Basic guestList entries are NOT billable.
// - MSIqrcode scanning is a separate add-on/service.
function computeTicketCommercialSnapshot_(payload = {}, resolvedPromo = null) {
  const catalog = MSI_PRICING_CATALOG_FALLBACK;

  const category = String(
    payload?.category ||
    payload?.invitationCategory ||
    payload?.form?.category ||
    "private"
  ).toLowerCase().includes("corp")
    ? "corporate"
    : "private";

  const planKey = normalizePricingPlanKey_(
    payload?.pricingPlanKey ||
    payload?.planKey ||
    payload?.billingPeriod ||
    payload?.subscriptionPeriod ||
    "one_off"
  );

  const currency = String(catalog.currency || "EUR").trim().toUpperCase();

  const {
    serviceAmount,
    launchOfferApplied,
    launchOfferAmount,
  } = resolveInvitationServiceAmount_({
    catalog,
    category,
    payload,
  });

  const pdfQrUnitAmount = Number(catalog.invitation?.pdfQrUnitAmount || 3);
  const pdfQrQuantity = getPdfQrQuantityFromPayload_(payload);
  const pdfQrAmount = money2_(pdfQrUnitAmount * pdfQrQuantity);

  // Backward-compatible field names:
  // ticketQuantity/ticketAmount now refer to personalized PDF/QR tickets,
  // not basic guest list entries.
  const ticketUnitAmount = pdfQrUnitAmount;
  const ticketQuantity = pdfQrQuantity;
  const ticketAmount = pdfQrAmount;

  const packageKey = pdfQrQuantity > 0
    ? "digital_with_pdf_qr"
    : "digital_only";

  const originalAmount = money2_(serviceAmount + pdfQrAmount);

  const promoCode = normalizePromoCode_(payload?.promo || payload?.promoCode || "");

  let promoType = null;
  let agentUid = null;
  let agentId = null;
  let discountPercent = 0;
  let agentPayoutPercent = 0;

  if (promoCode && resolvedPromo) {
    promoType = "agent";
    agentUid = resolvedPromo.agentUid;
    agentId = resolvedPromo.agentId;

    discountPercent = clampNumber_(
      resolvedPromo.discountPercent,
      catalog.agent.discountMinPercent,
      catalog.agent.discountMaxPercent
    );

    agentPayoutPercent = Number(catalog.agent.payoutPercent || 20);
  }

  const discountAmount = money2_((originalAmount * discountPercent) / 100);
  const finalAmount = money2_(originalAmount - discountAmount);

  const agentPayoutAmount =
    promoType === "agent"
      ? money2_((finalAmount * agentPayoutPercent) / 100)
      : 0;

  return {
    pricingVersion: catalog.version,
    pricingModel: catalog.invitation?.pricingModel || "one_time",
    product: "invitation",
    category,
    planKey,
    packageKey,

    // Digital invitation base package.
    serviceAmount,
    digitalAmount: serviceAmount,

    // Launch trace.
    launchOfferApplied,
    launchOfferAmount,

    // New explicit PDF/QR fields.
    pdfQrUnitAmount,
    pdfQrQuantity,
    pdfQrAmount,
    pdfQrBillable: pdfQrQuantity > 0,

    // Backward-compatible fields used by current Host Admin/payment code.
    // Semantics changed: these mean PDF/QR tickets, not basic guests.
    ticketUnitAmount,
    ticketQuantity,
    ticketAmount,

    originalAmount,
    originalAmountMinor: moneyMinor_(originalAmount),

    discountPercent,
    discountAmount,
    discountAmountMinor: moneyMinor_(discountAmount),

    finalAmount,
    finalAmountMinor: moneyMinor_(finalAmount),

    currency,

    promoCode: promoCode || null,
    promoType,
    agentUid,
    agentId,

    // Keep both names temporarily for dashboard/backward compatibility.
    agentPayoutPercent,
    agentPayoutAmount,
    agentPayoutAmountMinor: moneyMinor_(agentPayoutAmount),
    agentPayoutBase: "after_discount",

    commissionPercent: agentPayoutPercent,
    commissionAmount: agentPayoutAmount,

    attributionStatus: promoType === "agent" ? "attached" : "none",
    saleStatus: "not_accrued",
    attachedAt: nowMs_(),

    pricingNotes:
      "guestList is not billable; ticketQuantity/pdfQrQuantity means personalized PDF/QR tickets only.",
  };
}

// Create or update one agent sale row from a paid ticket's commercial snapshot.
// Also enrich the sale row with buyer email and invitation type for dashboard display.
// - Reads tickets/{ticketId}
// - Requires paymentStatus === "paid" and promoType === "agent"
// - Writes agentSalesByUid/{agentUid}/{ticketId}
// - Marks the ticket commercial block as accrued
// - Increments promo usedCount only on first accrual
async function upsertAgentSaleFromTicket_(ticketId) {
  const db = admin.database();
  const ticketRef = db.ref(`tickets/${ticketId}`);
  const snap = await ticketRef.get();

  if (!snap.exists()) {
    return {
      ok: false,
      status: "not_found",
      message: "Ticket not found.",
      ticketId
    };
  }

  const ticket = snap.val() || {};
  const access = ticket.access || {};
  const status = ticket.status || {};
  const commercial = ticket.commercial || {};

  const paymentStatus = lower_(
    access.paymentStatus ||
    status.paymentStatus ||
    ticket.paymentStatus ||
    ""
  );

  if (paymentStatus !== "paid") {
    return {
      ok: false,
      status: "skipped_unpaid",
      message: "Agent sale accrual only runs for paid tickets.",
      ticketId,
      paymentStatus
    };
  }

  if (lower_(commercial.promoType || "") !== "agent") {
    return {
      ok: false,
      status: "skipped_not_agent",
      message: "Ticket commercial record is not an agent promo.",
      ticketId,
      paymentStatus
    };
  }

  const agentUid = String(commercial.agentUid || "").trim();
  const agentId = String(commercial.agentId || "").trim();

  if (!agentUid || !agentId) {
    return {
      ok: false,
      status: "skipped_missing_agent",
      message: "Commercial record is missing agent attribution.",
      ticketId,
      paymentStatus
    };
  }

  const promoCode = normalizePromoCode_(commercial.promoCode || "");
  const originalAmount = Number(commercial.originalAmount || 0);
  const discountAmount = Number(commercial.discountAmount || 0);
  const finalAmount = Number(commercial.finalAmount || 0);
  const discountPercent = Number(commercial.discountPercent || 0);
  const commissionPercent = Number(commercial.commissionPercent || 0);
  const currency = String(commercial.currency || "CHF").trim() || "CHF";

  const commissionAmount =
    finalAmount > 0
      ? Number(((finalAmount * commissionPercent) / 100).toFixed(2))
      : 0;

  const purchasedAt = Number(
    access.paidAt ||
    status.paidAt ||
    ticket.paidAt ||
    ticket.createdAt ||
    commercial.attachedAt ||
    nowMs_()
  );

  const saleRef = db.ref(`agentSalesByUid/${agentUid}/${ticketId}`);
  const saleSnap = await saleRef.get();
  const existed = saleSnap.exists();


  const resolvedInvitationType = String(
    ticket.invitationType ||
    ticket.form?.invitationType ||
    ticket.form?.typeKey ||
    ticket.form?.type ||
    ticket.category ||
    ""
  ).trim() || null;

  const resolvedBuyerEmail = String(
    ticket.ownerEmail ||
    ticket.form?.email ||
    ticket.form?.ownerEmail ||
    ticket.form?.buyerEmail ||
    ""
  ).trim() || null;



  const saleRow = {
    agentUid,
    agentId,
    ticketId,
    promoCode,
    discountPercent,
    commissionPercent,
    originalAmount,
    discountAmount,
    finalAmount,
    commissionAmount,
    currency,
    paymentStatus: "paid",
    status: "accrued",
    invitationType: resolvedInvitationType,
    buyerEmail: resolvedBuyerEmail,
    purchasedAt
  };

  await saleRef.set(saleRow);

  // Mark the ticket commercial block as accrued for traceability
  await db.ref(`tickets/${ticketId}/commercial`).update({
    saleStatus: "accrued",
    saleAccruedAt: nowMs_(),
    saleAgentUid: agentUid,
    saleRefPath: `agentSalesByUid/${agentUid}/${ticketId}`
  });

  // Only increment promo usedCount the first time this sale row is created
  if (!existed && promoCode) {
    await db.ref(`promoCodes/${promoCode}/usedCount`).transaction((current) => {
      const n = Number(current || 0);
      return n + 1;
    });
  }

  console.log("[agentSales] upserted:", {
    ticketId,
    agentUid,
    agentId,
    existed,
    promoCode,
    commissionAmount
  });

  return {
    ok: true,
    status: existed ? "updated" : "accrued",
    message: existed
      ? "Agent sale record updated."
      : "Agent sale record created.",
    ticketId,
    agentUid,
    agentId,
    promoCode,
    commissionAmount,
    salePath: `agentSalesByUid/${agentUid}/${ticketId}`
  };
}



function getPaymentMode_() {
  return String(process.env.MSI_PAYMENT_MODE || "stripe_test").trim().toLowerCase();
}

function getPublicOrigin_() {
  if (firebaseProjectId === "myspecialinvitation-dev") {
    return "https://myspecialinvitation-dev.web.app";
  }

  return "https://www.myspecialinvitation.com";
}

const TEMPLATE_TEXT_ALLOWED_LANGS_ = new Set([
  "en", "it", "fr", "es", "de", "ja", "ru", "sw", "zh", "ar", "he"
]);

let __templateTextCache_ = {
  loadedAt: 0,
  data: null,
};

function normalizeTemplateTextLang_(value) {
  const lang = String(value || "en")
    .split("-")[0]
    .toLowerCase()
    .trim();

  return TEMPLATE_TEXT_ALLOWED_LANGS_.has(lang) ? lang : "en";
}

async function loadTemplateTextAll_() {
  const now = Date.now();

  // Small cache to avoid fetching the JSON repeatedly during quick tests.
  if (__templateTextCache_.data && now - __templateTextCache_.loadedAt < 60_000) {
    return __templateTextCache_.data;
  }

  const url = `${getPublicOrigin_()}/databases/TemplateText-All.json`;

  try {
    const resp = await fetch(url, { method: "GET" });

    if (!resp.ok) {
      console.warn("[TemplateText] not loaded:", {
        url,
        status: resp.status,
      });

      return { templates: {}, sets: {} };
    }

    const data = await resp.json();

    __templateTextCache_ = {
      loadedAt: now,
      data,
    };

    return data;
  } catch (err) {
    console.warn("[TemplateText] load failed:", err?.message || String(err));
    return { templates: {}, sets: {} };
  }
}

function toTemplateTextPlaceholderName_(key) {
  const clean = String(key || "")
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

  return clean ? `tpl${clean}Text` : "";
}

function pickLocalizedTemplateText_(templateTextMap, templateId, lang) {
  const cleanTemplateId = String(templateId || "")
    .trim()
    .replace(/\.html$/i, "");

  const normalizedLang = normalizeTemplateTextLang_(lang);

  const setKey =
    templateTextMap?.templates?.[cleanTemplateId] ||
    templateTextMap?.templates?.[`${cleanTemplateId}.html`] ||
    "";

  const set = setKey
    ? templateTextMap?.sets?.[setKey]
    : null;

  console.log("[TemplateText] lookup:", {
    cleanTemplateId,
    normalizedLang,
    setKey,
    templateKeys: Object.keys(templateTextMap?.templates || {}).slice(0, 20),
    setKeys: Object.keys(templateTextMap?.sets || {}).slice(0, 20),
  });

  if (!set || typeof set !== "object") {
    return {};
  }

  const out = {};

  for (const [key, translations] of Object.entries(set)) {
    if (!translations || typeof translations !== "object") continue;

    const placeholderName = toTemplateTextPlaceholderName_(key);
    if (!placeholderName) continue;

    out[placeholderName] = String(
      translations[normalizedLang] ||
      translations.en ||
      ""
    );
  }

  /*
   * Backward compatibility:
   * intro   -> tplIntroText
   * closing -> tplClosingText
   *
   * Already handled by the loop above, but kept intentionally clear.
   */
  return out;
}



function toMinorUnits_(amount) {
  return Math.round(Number(amount || 0) * 100);
}

function readTicketAmount_(ticket) {
  const commercial = ticket?.commercial || {};
  const amount = Number(commercial.finalAmount || 0);
  const currency = String(commercial.currency || "EUR").trim().toLowerCase();

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Ticket has no payable finalAmount.");
  }

  if (!currency) {
    throw new Error("Ticket has no payment currency.");
  }

  return {
    amount,
    amountMinor: toMinorUnits_(amount),
    currency,
  };
}

function computeStripeModeSafety_(secretKey) {
  const mode = getPaymentMode_();
  const key = String(secretKey || "");

  if (mode === "stripe_live" && !key.startsWith("sk_live_")) {
    throw new Error("MSI_PAYMENT_MODE=stripe_live requires a live Stripe secret key.");
  }

  if (mode !== "stripe_live" && key.startsWith("sk_live_")) {
    throw new Error("Live Stripe key is blocked unless MSI_PAYMENT_MODE=stripe_live.");
  }

  return mode;
}

/*
Stripe recommends verifying webhook signatures using the raw request body, 
the Stripe-Signature header, and the webhook endpoint secret; 
the endpoint above follows that pattern. tep 6 — Configure secrets and deploy
*/

exports.createTicketCheckoutSession = onRequestV2(
  {
    region: REGION,
    cors: false,
    timeoutSeconds: 60,
    memory: "256MiB",
    secrets: [STRIPE_SECRET_KEY],
  },
  async (req, res) => {
    const { allowed, preflightHandled } = setCors(req, res);
    if (preflightHandled) return;

    const origin = req.headers.origin || "";
    if (origin && !allowed) {
      return res.status(403).json({ error: "Origin not allowed." });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed." });
    }

     try {
      await requireValidAppCheck_(req);

      const uid = await requireAuthUid(req);
      const ticketId = String(req.body?.ticketId || "").trim();

      if (!ticketId) {
        return res.status(400).json({ error: "Missing ticketId." });
      }

      const ticketRef = admin.database().ref(`tickets/${ticketId}`);
      const snap = await ticketRef.get();

      if (!snap.exists()) {
        return res.status(404).json({ error: "Ticket not found." });
      }

      const ticket = snap.val() || {};

      if (String(ticket.ownerUid || "") !== uid) {
        return res.status(403).json({ error: "Not ticket owner." });
      }

      if (ticket?.access?.isDeleted === true) {
        return res.status(409).json({ error: "Ticket is withdrawn." });
      }

      const accessPaymentStatus = String(ticket?.access?.paymentStatus || "pending").toLowerCase();

      if (accessPaymentStatus === "paid" || accessPaymentStatus === "gifted") {
        return res.status(409).json({ error: `Ticket is already ${accessPaymentStatus}.` });
      }

      const { amount, amountMinor, currency } = readTicketAmount_(ticket);

      //Log running mode prod/dev
      console.log("[payment] env mode raw:", process.env.MSI_PAYMENT_MODE || "(missing)");
      console.log("[payment] project:", firebaseProjectId);

      const paymentMode = getPaymentMode_();

      console.log("[payment] resolved paymentMode:", paymentMode);

      if (paymentMode === "manual_review") {
        await ticketRef.update({
          "payment/status": "review",
          "payment/provider": "manual",
          "payment/currency": currency.toUpperCase(),
          "payment/amountDue": amount,
          "payment/amountDueMinor": amountMinor,
          "payment/reviewStartedAt": Date.now(),
          "payment/reviewStartedBy": uid,
          "access/paymentStatus": "pending",
        });

        return res.status(200).json({
          ok: true,
          mode: "manual_review",
          url: `${getPublicOrigin_()}/payment/payment.html?ticket=${encodeURIComponent(ticketId)}&manual_review=1`,
        });
      }

      // Stripe key is read only when we are actually using Stripe.
      const stripeKey = STRIPE_SECRET_KEY.value();
      computeStripeModeSafety_(stripeKey);



      const stripe = stripeFactory(stripeKey);
      const originUrl = getPublicOrigin_();



      const successUrl =
        `${originUrl}/payment/payment.html?ticket=${encodeURIComponent(ticketId)}&checkout=success&session_id={CHECKOUT_SESSION_ID}`;

      const cancelUrl =
        `${originUrl}/payment/payment.html?ticket=${encodeURIComponent(ticketId)}&checkout=cancelled`;

      const names =
        ticket?.form?.BrideNm && ticket?.form?.BridegrmNm
          ? `${ticket.form.BrideNm} & ${ticket.form.BridegrmNm}`
          : String(ticket?.invitationType || "MSI Invitation");


      //block checkout for already-bad legacy tickets
      //This prevents Stripe from accepting payment if an old/bad draft already exists.
      //Now even if a broken ticket reaches Host Admin, Stripe checkout will be blocked.
      const checkoutPdfQrQuantity =
        Number(ticket?.commercial?.pdfQrQuantity || 0) ||
        Number(ticket?.pdfQrQuantity || 0) ||
        Number(ticket?.billableTicketQuantity || 0) ||
        0;

      const checkoutGuestCount = Array.isArray(ticket?.form?.guestList)
        ? ticket.form.guestList.map(x => String(x || "").trim()).filter(Boolean).length
        : 0;

      if (checkoutPdfQrQuantity > 0) {
        if (checkoutGuestCount <= 0) {
          return res.status(409).json({
            ok: false,
            error: "PDF/QR tickets require guest names before payment.",
            code: "pdf_qr_requires_guest_names",
          });
        }

        if (checkoutPdfQrQuantity !== checkoutGuestCount) {
          return res.status(409).json({
            ok: false,
            error:
              `PDF/QR quantity must match guest names before payment. ` +
              `Guest names: ${checkoutGuestCount}, PDF/QR quantity: ${checkoutPdfQrQuantity}.`,
            code: "pdf_qr_quantity_guest_mismatch",
          });
        }
      }


      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        success_url: successUrl,
        cancel_url: cancelUrl,
        customer_email: ticket.ownerEmail || undefined,
        client_reference_id: ticketId,
        metadata: {
          ticketId,
          ownerUid: uid,
          firebaseProjectId,
          pricingVersion: String(ticket?.commercial?.pricingVersion || ""),
          pricingModel: String(ticket?.commercial?.pricingModel || "one_time"),
          packageKey: String(ticket?.commercial?.packageKey || ""),
          category: String(ticket?.commercial?.category || ticket?.category || ""),
          promoCode: String(ticket?.commercial?.promoCode || ""),
          pdfQrQuantity: String(ticket?.commercial?.pdfQrQuantity ?? 0),
          serviceAmount: String(ticket?.commercial?.serviceAmount ?? ""),
          finalAmount: String(ticket?.commercial?.finalAmount ?? ""),
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency,
              unit_amount: amountMinor,
              product_data: {
                name: `MySpecialInvitation - ${names}`,
                description: `Ticket ${ticketId}`,
              },
            },
          },
        ],
      });

      await ticketRef.update({
        "payment/status": "checkout_created",
        "payment/provider": "stripe",
        "payment/mode": paymentMode,
        "payment/currency": currency.toUpperCase(),
        "payment/amountDue": amount,
        "payment/amountDueMinor": amountMinor,
        "payment/checkoutSessionId": session.id,
        "payment/checkoutCreatedAt": Date.now(),
        "payment/checkoutCreatedBy": uid,
        "access/paymentStatus": "pending",
      });

      return res.status(200).json({
        ok: true,
        mode: paymentMode,
        ticketId,
        checkoutSessionId: session.id,
        url: session.url,
      });
     } catch (err) {
      const status = Number(err?.statusCode || err?.status || 500);

      console.error("[createTicketCheckoutSession] failed:", {
        status,
        error: err?.message || String(err),
      });

      return res.status(status).json({
        error: err?.message || "Internal error.",
      });
    }
  }
);


/* :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
========================= MSI QR CHECKOUT HELPERS + ENDPOINT ========================= 
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::*/

function getScannerPricingCatalog_() {
  // Uses global catalog if you added it already; otherwise falls back safely.
  if (typeof MSI_QR_PRICING_CATALOG !== "undefined" && MSI_QR_PRICING_CATALOG) {
    return MSI_QR_PRICING_CATALOG;
  }

  return {
    version: "msiqr-2026-05-v1",
    currency: "EUR",
    plans: {
      msiqr_starter: {
        label: "MSI QR Starter",
        amount: 29,
        scanAllowance: 200,
        hostSeatIncluded: true,
        includedDelegateSeats: 0,
        advancedReporting: false,
        entitlementTermDays: 365,
      },
      msiqr_standard: {
        label: "MSI QR Standard",
        amount: 59,
        scanAllowance: 500,
        hostSeatIncluded: true,
        includedDelegateSeats: 1,
        advancedReporting: false,
        entitlementTermDays: 365,
      },
      msiqr_pro: {
        label: "MSI QR Pro",
        amount: 119,
        scanAllowance: 1500,
        hostSeatIncluded: true,
        includedDelegateSeats: 3,
        advancedReporting: true,
        entitlementTermDays: 365,
      },
    },
    addons: {
      extraDelegateSeatAmount: 12,
      extra250ScansAmount: 12,
      extra1000ScansAmount: 35,
      advancedReportingAmount: 19,
    },
  };
}

function getScannerCheckoutBaseUrl_() {
  if (firebaseProjectId === "myspecialinvitation-dev") {
    return "https://msiqrcode-dev.web.app";
  }
  return "https://www.msiqrcode.com";
}

function normalizeScannerPlanCode_(raw) {
  const s = String(raw || "").trim().toLowerCase();

  const map = {
    starter: "msiqr_starter",
    standard: "msiqr_standard",
    pro: "msiqr_pro",
    msiqrstarter: "msiqr_starter",
    msiqrstandard: "msiqr_standard",
    msiqrpro: "msiqr_pro",
  };

  return map[s] || s || "msiqr_starter";
}

function readScannerAddOnInt_(value, max = 100) {
  const n = Number(value || 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(max, Math.floor(n));
}

function readScannerBool_(value) {
  return value === true || String(value || "").trim().toLowerCase() === "true";
}

function buildScannerEntitlementId_() {
  const rand = Math.random().toString(36).slice(2, 8);
  return `ENT-${Date.now()}-${rand}`.toUpperCase();
}

function computeScannerCommercialSnapshot_(payload = {}) {
  const catalog = getScannerPricingCatalog_();
  const planCode = normalizeScannerPlanCode_(payload.planCode);
  const plan = catalog.plans?.[planCode];

  if (!plan) {
    throw new Error(`Unknown MSI QR planCode: ${planCode}`);
  }

  const extraDelegateSeats = readScannerAddOnInt_(payload.extraDelegateSeats, 20);
  const extra250Scans = readScannerAddOnInt_(payload.extra250Scans, 50);
  const extra1000Scans = readScannerAddOnInt_(payload.extra1000Scans, 20);

  const planIncludesAdvancedReporting = !!plan.advancedReporting;
  const advancedReportingRequested = readScannerBool_(payload.advancedReporting);
  const advancedReporting = planIncludesAdvancedReporting || advancedReportingRequested;

  const baseAmount = Number(plan.amount || 0);
  const extraDelegateAmount = money2_(extraDelegateSeats * Number(catalog.addons?.extraDelegateSeatAmount || 0));
  const extra250ScansAmount = money2_(extra250Scans * Number(catalog.addons?.extra250ScansAmount || 0));
  const extra1000ScansAmount = money2_(extra1000Scans * Number(catalog.addons?.extra1000ScansAmount || 0));

  const advancedReportingAmount =
    !planIncludesAdvancedReporting && advancedReportingRequested
      ? money2_(Number(catalog.addons?.advancedReportingAmount || 0))
      : 0;

  const finalAmount = money2_(
    baseAmount +
    extraDelegateAmount +
    extra250ScansAmount +
    extra1000ScansAmount +
    advancedReportingAmount
  );

  const scanAllowance =
    Number(plan.scanAllowance || 0) +
    (extra250Scans * 250) +
    (extra1000Scans * 1000);

  const includedDelegateSeats = Number(plan.includedDelegateSeats || 0);
  const maxDelegateSeats = includedDelegateSeats + extraDelegateSeats;

  return {
    pricingVersion: String(catalog.version || "msiqr-2026-05-v1"),
    product: "msiqrcode",
    orderKind: "scanner_entitlement",

    planCode,
    planLabel: String(plan.label || planCode),
    currency: String(catalog.currency || "EUR").trim().toUpperCase(),

    hostSeatIncluded: !!plan.hostSeatIncluded,
    includedDelegateSeats,
    extraDelegateSeats,
    maxDelegateSeats,

    baseScanAllowance: Number(plan.scanAllowance || 0),
    extra250Scans,
    extra1000Scans,
    scanAllowance,

    advancedReportingIncluded: planIncludesAdvancedReporting,
    advancedReportingRequested,
    advancedReporting,

    entitlementTermDays: Number(plan.entitlementTermDays || 365),

    baseAmount: money2_(baseAmount),
    extraDelegateAmount,
    extra250ScansAmount,
    extra1000ScansAmount,
    advancedReportingAmount,
    finalAmount,
    finalAmountMinor: toMinorUnits_(finalAmount),
  };
}

exports.createScannerCheckoutSession = onRequestV2(
  {
    region: REGION,
    cors: false,
    timeoutSeconds: 60,
    memory: "256MiB",
    secrets: [STRIPE_SECRET_KEY],
  },
  async (req, res) => {
    const { allowed, preflightHandled } = setCors(req, res);
    if (preflightHandled) return;

    const origin = req.headers.origin || "";
    if (origin && !allowed) {
      return res.status(403).json({ error: "Origin not allowed." });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed." });
    }

    try {

      await requireValidAppCheck_(req);

      const uid = await requireAuthUid(req);

      const authUser = await admin.auth().getUser(uid).catch(() => null);
      const ownerEmail = String(
        req.body?.ownerEmail ||
        authUser?.email ||
        ""
      ).trim().toLowerCase();

      if (!ownerEmail) {
        return res.status(400).json({
          error: "Missing owner email for MSI QR checkout.",
        });
      }

      const preferredLanguage = normalizeEmailLanguage(
        req.body?.language ||
        req.body?.preferredLanguage ||
        "en"
      );

      const db = admin.database();

      const activeEntitlement = await getOwnerActiveEntitlement_(db, uid);

      console.log("[MSIQR DUPLICATE GUARD] uid:", uid);
      console.log("[MSIQR DUPLICATE GUARD] activeEntitlement:", activeEntitlement);

      if (activeEntitlement) {
        return res.status(409).json({
          ok: false,
          code: "scanner_entitlement_already_active",
          error:
            "An active MSI QR entitlement already exists for this account. " +
            "A new purchase is blocked to prevent duplicate payment." +
            "You can contact support@myspecialInvitation.com for assistance",
          entitlementId: activeEntitlement.id,
          validTo: activeEntitlement.validTo || null,
          planCode: activeEntitlement.planCode || null,
        });
      }

      const pendingEntitlement = await getOwnerPendingScannerCheckout_(db, uid);

      console.log("[MSIQR DUPLICATE GUARD] pendingEntitlement:", pendingEntitlement);

      if (pendingEntitlement) {
        return res.status(409).json({
          ok: false,
          code: "scanner_checkout_already_pending",
          error:
            "A recent MSI QR checkout is already in progress for this account. " +
            "Please complete or wait for that checkout before starting another one.",
          entitlementId: pendingEntitlement.id,
        });
      }

      const paymentMode = computeStripeModeSafety_(STRIPE_SECRET_KEY.value());
      const commercial = computeScannerCommercialSnapshot_(req.body || {});
      const entitlementId = buildScannerEntitlementId_();

      const entitlementRef = admin
        .database()
        .ref(`scannerEntitlements/${uid}/${entitlementId}`);

      const now = Date.now();
      const baseUrl = getScannerCheckoutBaseUrl_();

      const successUrl =
        `${baseUrl}/delegates.html?scanner_checkout=success&entitlementId=${encodeURIComponent(entitlementId)}`;

      const cancelUrl =
        `${baseUrl}/delegates.html?scanner_checkout=cancel&entitlementId=${encodeURIComponent(entitlementId)}`;

      const entitlementDraft = {
        createdAt: now,
        updatedAt: now,

        ownerUid: uid,
        ownerEmail,
        preferredLanguage,

        planCode: commercial.planCode,
        planLabel: commercial.planLabel,

        hostSeatIncluded: commercial.hostSeatIncluded,
        includedDelegateSeats: commercial.includedDelegateSeats,
        extraDelegateSeats: commercial.extraDelegateSeats,
        maxDelegateSeats: commercial.maxDelegateSeats,

        baseScanAllowance: commercial.baseScanAllowance,
        extra250Scans: commercial.extra250Scans,
        extra1000Scans: commercial.extra1000Scans,
        scanAllowance: commercial.scanAllowance,

        advancedReportingIncluded: commercial.advancedReportingIncluded,
        advancedReportingRequested: commercial.advancedReportingRequested,
        advancedReporting: commercial.advancedReporting,

        pricingVersion: commercial.pricingVersion,
        currency: commercial.currency,
        baseAmount: commercial.baseAmount,
        extraDelegateAmount: commercial.extraDelegateAmount,
        extra250ScansAmount: commercial.extra250ScansAmount,
        extra1000ScansAmount: commercial.extra1000ScansAmount,
        advancedReportingAmount: commercial.advancedReportingAmount,
        finalAmount: commercial.finalAmount,
        finalAmountMinor: commercial.finalAmountMinor,

        paymentProvider: paymentMode === "manual_review" ? "manual" : "stripe",
        paymentRef: null,
        paymentStatus: "pending",

        status: paymentMode === "manual_review" ? "review" : "pending_payment",

        validFrom: null,
        validTo: null,

        payment: {
          status: paymentMode === "manual_review" ? "review" : "pending",
          provider: paymentMode === "manual_review" ? "manual" : "stripe",
          mode: paymentMode,
          currency: commercial.currency,
          amountDue: commercial.finalAmount,
          amountDueMinor: commercial.finalAmountMinor,
          checkoutSessionId: null,
          checkoutCreatedAt: null,
          checkoutCreatedBy: uid,
          reviewStartedAt: paymentMode === "manual_review" ? now : null,
          reviewStartedBy: paymentMode === "manual_review" ? uid : null,
        },
      };

      await entitlementRef.set(entitlementDraft);

      if (paymentMode === "manual_review") {
        return res.status(200).json({
          ok: true,
          mode: paymentMode,
          entitlementId,
          manualReview: true,
          message: "MSI QR entitlement placed in payment review mode.",
        });
      }

      const stripe = stripeFactory(STRIPE_SECRET_KEY.value());

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        success_url: successUrl,
        cancel_url: cancelUrl,
        customer_email: ownerEmail || undefined,
        client_reference_id: entitlementId,
        metadata: {
          product: commercial.product,
          orderKind: commercial.orderKind,
          firebaseProjectId,
          ownerUid: uid,
          ownerEmail,
          entitlementId,
          preferredLanguage,

          pricingVersion: commercial.pricingVersion,
          planCode: commercial.planCode,
          planLabel: commercial.planLabel,

          hostSeatIncluded: String(commercial.hostSeatIncluded),
          includedDelegateSeats: String(commercial.includedDelegateSeats),
          extraDelegateSeats: String(commercial.extraDelegateSeats),
          maxDelegateSeats: String(commercial.maxDelegateSeats),

          baseScanAllowance: String(commercial.baseScanAllowance),
          extra250Scans: String(commercial.extra250Scans),
          extra1000Scans: String(commercial.extra1000Scans),
          scanAllowance: String(commercial.scanAllowance),

          advancedReporting: String(commercial.advancedReporting),

          finalAmount: String(commercial.finalAmount),
          finalAmountMinor: String(commercial.finalAmountMinor),
          currency: String(commercial.currency || "").toLowerCase(),
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: String(commercial.currency || "EUR").toLowerCase(),
              unit_amount: commercial.finalAmountMinor,
              product_data: {
                name: commercial.planLabel,
                description:
                  `MSI QR entitlement ${entitlementId} · ` +
                  `${commercial.scanAllowance} scans · ` +
                  `${commercial.maxDelegateSeats} delegate seat(s)`,
              },
            },
          },
        ],
      });

      await entitlementRef.update({
        updatedAt: Date.now(),
        paymentProvider: "stripe",
        paymentStatus: "pending",
        status: "pending_payment",
        "payment/status": "checkout_created",
        "payment/provider": "stripe",
        "payment/mode": paymentMode,
        "payment/currency": commercial.currency,
        "payment/amountDue": commercial.finalAmount,
        "payment/amountDueMinor": commercial.finalAmountMinor,
        "payment/checkoutSessionId": session.id,
        "payment/checkoutCreatedAt": Date.now(),
        "payment/checkoutCreatedBy": uid,
      });

      return res.status(200).json({
        ok: true,
        mode: paymentMode,
        entitlementId,
        checkoutSessionId: session.id,
        url: session.url,
      });
        } catch (err) {
      const status = Number(err?.statusCode || err?.status || 500);

      console.error("[createScannerCheckoutSession] failed:", {
        status,
        error: err?.message || String(err),
      });

      return res.status(status).json({
        error: err?.message || "Internal error.",
      });
    }
  }
);

/* ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
===================== END MSI QR CHECKOUT HELPERS + ENDPOINT ===================== 
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::*/



/* ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
 ========================= MSI QR STRIPE WEBHOOK HELPERS ========================= 
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::*/
function getScannerLandingUrlForProject_() {
  if (firebaseProjectId === "myspecialinvitation-dev") {
    return "https://msiqrcode-dev.web.app/scanner.html";
  }
  return "https://www.msiqrcode.com/scanner.html";
}

async function upsertScannerOwnerAccessScope_({
  ownerUid,
  entitlementId,
  validFrom,
  validTo,
}) {
  const scopeId = `SCN-OWNER-${entitlementId}`;
  const ref = admin.database().ref(`accessScopes/${ownerUid}/${scopeId}`);

  await ref.update({
    kind: "scanner",
    label: "MSI QR Code",
    landingUrl: getScannerLandingUrlForProject_(),
    scopeId,
    status: "active",
    targetId: entitlementId,
    validFrom: Number(validFrom || Date.now()),
    validTo: Number(validTo || 0),
    meta: {
      accessMode: "owner",
      entitlementId,
      ownerUid,
      source: "scannerEntitlements",
    },
  });

  return scopeId;
}

async function fulfillScannerEntitlementStripePayment_(session) {
  const metadata = session?.metadata || {};

  const ownerUid = String(metadata.ownerUid || "").trim();
  const entitlementId = String(
    metadata.entitlementId ||
    session?.client_reference_id ||
    ""
  ).trim();

  if (!ownerUid || !entitlementId) {
    console.warn("[stripeWebhook][msiqr] missing ownerUid or entitlementId:", {
      sessionId: session?.id,
      ownerUid,
      entitlementId,
    });
    return { ok: true, skipped: "missing_owner_or_entitlement" };
  }

  const entitlementRef = admin.database().ref(`scannerEntitlements/${ownerUid}/${entitlementId}`);
  const snap = await entitlementRef.get();

  if (!snap.exists()) {
    console.warn("[stripeWebhook][msiqr] entitlement not found:", {
      sessionId: session?.id,
      ownerUid,
      entitlementId,
    });
    return { ok: true, skipped: "entitlement_not_found" };
  }

  const entitlement = snap.val() || {};
  const expectedMinor =
    Number(entitlement?.finalAmountMinor || 0) ||
    Number(metadata?.finalAmountMinor || 0);

  const paidMinor = Number(session?.amount_total || 0);
  const currency = String(
    session?.currency ||
    entitlement?.currency ||
    metadata?.currency ||
    "eur"
  ).toUpperCase();

  if (expectedMinor > 0 && paidMinor !== expectedMinor) {
    console.error("[stripeWebhook][msiqr] amount mismatch:", {
      entitlementId,
      sessionId: session?.id,
      expectedMinor,
      paidMinor,
    });

    await entitlementRef.update({
      updatedAt: Date.now(),
      paymentStatus: "amount_mismatch",
      paymentRef: session?.payment_intent || session?.id || null,
      status: "payment_error",
      payment: {
        ...(entitlement.payment || {}),
        status: "amount_mismatch",
        provider: "stripe",
        paymentRef: session?.payment_intent || session?.id || null,
        checkoutSessionId: session?.id || null,
        amountPaidMinor: paidMinor,
        amountExpectedMinor: expectedMinor,
        currency,
        errorAt: Date.now(),
        error: "Stripe amount_total did not match scannerEntitlements.finalAmountMinor.",
      },
    });

    return { ok: true, skipped: "amount_mismatch" };
  }

  const now = Date.now();
  const termDays = Number(entitlement?.entitlementTermDays || 365);
  const validFrom = now;
  const validTo =
    Number(entitlement?.validTo || 0) > now
      ? Number(entitlement.validTo)
      : now + (termDays * 24 * 60 * 60 * 1000);

  await entitlementRef.update({
    updatedAt: now,

    paymentProvider: "stripe",
    paymentRef: session?.payment_intent || session?.id || null,
    paymentStatus: "paid",

    status: "active",
    validFrom,
    validTo,

    payment: {
      ...(entitlement.payment || {}),
      status: "paid",
      provider: "stripe",
      paymentProvider: "stripe",
      paymentRef: session?.payment_intent || session?.id || null,
      checkoutSessionId: session?.id || null,
      amountPaid: paidMinor / 100,
      amountPaidMinor: paidMinor,
      currency,
      paidAt: now,
      stripeCustomerId: session?.customer || null,
      stripePaymentStatus: String(session?.payment_status || "").toLowerCase(),
    },
  });

  const scopeId = await upsertScannerOwnerAccessScope_({
    ownerUid,
    entitlementId,
    validFrom,
    validTo,
  });

  await notifyScannerEntitlementActivatedOnce_({
    ownerUid,
    entitlementId,
    entitlement: {
      ...entitlement,
      validFrom,
      validTo,
    },
    scopeId,
    source: "scanner-payment-trigger",
  });

  console.log("[stripeWebhook][msiqr] entitlement activated:", {
    entitlementId,
    ownerUid,
    scopeId,
    sessionId: session?.id,
    paidMinor,
    currency,
  });

  return {
    ok: true,
    entitlementId,
    ownerUid,
    scopeId,
  };
}

/* :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
===================== END MSI QR STRIPE WEBHOOK HELPERS ===================== 
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: */

/* What this (stripeWebhook)  does
For invitations
It keeps your current behavior intact:
resolves ticketId
checks session.amount_total
marks tickets/{ticketId}/payment/* as paid
sets tickets/{ticketId}/access/paymentStatus = paid
which is your existing invitation payment path
For MSI QR

It adds a separate branch based on:

metadata.product === "msiqrcode"

Then it:
loads scannerEntitlements/{ownerUid}/{entitlementId}
verifies the paid amount against finalAmountMinor
sets:
paymentStatus = paid
paymentRef = session.payment_intent || session.id
status = active
validFrom
validTo
creates/updates scanner owner access scope under accessScopes/{ownerUid}/SCN-OWNER-{entitlementId}
matching the shape you already use for scanner owner access
Important note

This assumes you already added the earlier createScannerCheckoutSession function and that it writes:

scannerEntitlements/{ownerUid}/{entitlementId}
metadata containing:
product = "msiqrcode"
ownerUid
entitlementId
finalAmountMinor
**/


/* :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
================ SAVE MY DATE PUBLIC PAGE / RESPONSE HELPERS ==================
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: */

const SMD_PUBLIC_BASE_URL_ =
  firebaseProjectId === "myspecialinvitation-dev"
    ? "https://savemysidate-dev.web.app"
    : "https://www.savemysidate.com";

function smdCreatePublicToken_() {
  return require("crypto").randomBytes(24).toString("hex");
}

function smdBuildPublicViewUrl_(orderId, token) {
  return `${SMD_PUBLIC_BASE_URL_}/view.html?order=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`;
}

function smdNormalizeAvailabilityAnswer_(value) {
  const clean = String(value || "").trim().toLowerCase();

  if (["yes", "no", "maybe"].includes(clean)) {
    return clean;
  }

  return "";
}

function smdDefaultResponseSummary_() {
  return {
    yes: 0,
    no: 0,
    maybe: 0,
    total: 0
  };
}


function smdNormalizePaymentStatus_(value) {
  return String(value || "").trim().toLowerCase();
}

function smdIsActivePaymentStatus_(status) {
  return ["paid", "gifted"].includes(smdNormalizePaymentStatus_(status));
}

function smdGetOrderActivationStatus_(order, options = {}) {
  if (options.forceGifted === true) return "gifted";

  // Backward-compatible: existing code already passes forcePaid:true
  // from Stripe fulfillment. Keep it working.
  if (options.forcePaid === true || options.forceActive === true) return "paid";

  return smdNormalizePaymentStatus_(
    order?.payment?.status ||
    order?.access?.paymentStatus ||
    order?.status?.overall ||
    ""
  );
}



async function ensureSaveMyDatePublicPageForPaidOrder_(orderId, options = {}) {
  const cleanOrderId = smdCleanString_(orderId, 120);

  if (!cleanOrderId || !cleanOrderId.startsWith("SMD-")) {
    const err = new Error("Invalid Save My Date order ID.");
    err.statusCode = 400;
    throw err;
  }

  const orderRef = admin.database().ref(`saveMyDateOrders/${cleanOrderId}`);
  const snap = await orderRef.get();

  if (!snap.exists()) {
    const err = new Error("Save My Date order not found.");
    err.statusCode = 404;
    throw err;
  }

  const order = snap.val() || {};

  //::::::::::::::::::::This makes public-page generation work for both: paid, gifted::::::::::::::::::::::::::
 const paymentStatus = smdGetOrderActivationStatus_(order, options);

  if (!smdIsActivePaymentStatus_(paymentStatus)) {
    return {
      ok: false,
      skipped: "not_paid_or_gifted",
      orderId: cleanOrderId,
      paymentStatus
    };
  }
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::


  const now = Date.now();

  const existingToken = String(order?.publicPage?.token || "").trim();
  const publicToken = existingToken || smdCreatePublicToken_();
  const publicUrl = smdBuildPublicViewUrl_(cleanOrderId, publicToken);

  const existingSummary =
    order?.responses?.summary && typeof order.responses.summary === "object"
      ? order.responses.summary
      : smdDefaultResponseSummary_();

  const summary = {
    yes: Number(existingSummary.yes || 0),
    no: Number(existingSummary.no || 0),
    maybe: Number(existingSummary.maybe || 0),
    total: Number(existingSummary.total || 0)
  };

  const ownerUid = String(order.ownerUid || "").trim();

  const updates = {};

  updates[`saveMyDateOrders/${cleanOrderId}/publicPage/enabled`] = true;
  updates[`saveMyDateOrders/${cleanOrderId}/publicPage/token`] = publicToken;
  updates[`saveMyDateOrders/${cleanOrderId}/publicPage/url`] = publicUrl;
  updates[`saveMyDateOrders/${cleanOrderId}/publicPage/createdAt`] =
    order?.publicPage?.createdAt || now;
  updates[`saveMyDateOrders/${cleanOrderId}/publicPage/updatedAt`] = now;

  updates[`saveMyDateOrders/${cleanOrderId}/responses/enabled`] = true;
  updates[`saveMyDateOrders/${cleanOrderId}/responses/summary`] = summary;
  updates[`saveMyDateOrders/${cleanOrderId}/updatedAt`] = now;

  if (ownerUid) {
    updates[`saveMyDateOrdersByUid/${ownerUid}/${cleanOrderId}/publicPageUrl`] =
      publicUrl;
    updates[`saveMyDateOrdersByUid/${ownerUid}/${cleanOrderId}/responsesTotal`] =
      summary.total;
    updates[`saveMyDateOrdersByUid/${ownerUid}/${cleanOrderId}/updatedAt`] = now;
  }

  await admin.database().ref().update(updates);

  return {
    ok: true,
    orderId: cleanOrderId,
    publicToken,
    publicUrl,
    summary
  };
}

/* :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
============== END SAVE MY DATE PUBLIC PAGE / RESPONSE HELPERS ================
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: */






/* :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
============== END SAVE MY DATE PUBLIC PAGE ENSURE HELPER =====================
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: */


/* :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
================ SAVE MY DATE HOST READY EMAIL HELPER =========================
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: */

function smdEmailEscapeHtml_(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function smdHostManageUrl_(orderId) {
  return `${SMD_PUBLIC_BASE_URL_}/success.html?order=${encodeURIComponent(orderId)}`;
}

async function sendSaveMyDateHostReadyEmail_(orderId, publicUrl) {
  const cleanOrderId = smdCleanString_(orderId, 120);

  if (!cleanOrderId || !cleanOrderId.startsWith("SMD-")) {
    return {
      ok: false,
      skipped: "invalid_order_id"
    };
  }

  const orderRef = admin.database().ref(`saveMyDateOrders/${cleanOrderId}`);
  const snap = await orderRef.get();

  if (!snap.exists()) {
    return {
      ok: false,
      skipped: "order_not_found",
      orderId: cleanOrderId
    };
  }

  const order = snap.val() || {};

  const paymentStatus = smdGetOrderActivationStatus_(order); //::: Make host-ready email wording work for gifted :::

  const emailState = String(
    order?.payment?.confirmationEmail?.state || ""
  ).trim().toLowerCase();

  if (emailState === "sent") {
    console.log("[SMD email] host ready email already sent:", {
      orderId: cleanOrderId
    });

    return {
      ok: true,
      skipped: "already_sent",
      orderId: cleanOrderId
    };
  }

  const to = smdCleanString_(order.ownerEmail || "", 180);

  if (!to) {
    await orderRef.child("payment/confirmationEmail").update({
      state: "skipped",
      reason: "missing_owner_email",
      updatedAt: Date.now()
    });

    return {
      ok: false,
      skipped: "missing_owner_email",
      orderId: cleanOrderId
    };
  }

  const form = order.form || {};
  const hostName = smdCleanString_(form.hostName || "Host", 120);
  const eventReason = smdCleanString_(
    form.eventReason || form.eventName || "Save My Date",
    120
  );
  const date = smdCleanString_(form.date || "", 40);
  const cityCountry = smdCleanString_(form.cityCountry || "", 180);

  const finalPublicUrl = String(
    publicUrl ||
    order?.publicPage?.url ||
    ""
  ).trim();

  const manageUrl = smdHostManageUrl_(cleanOrderId);

  if (!finalPublicUrl) {
    await orderRef.child("payment/confirmationEmail").update({
      state: "skipped",
      reason: "missing_public_url",
      updatedAt: Date.now()
    });

    return {
      ok: false,
      skipped: "missing_public_url",
      orderId: cleanOrderId
    };
  }

  const now = Date.now();

  await orderRef.child("payment/confirmationEmail").update({
    state: "sending",
    startedAt: now,
    updatedAt: now
  });

  const subject = "Your Save My Date is ready";

  const html = [
    `<p>Hello ${smdEmailEscapeHtml_(hostName)},</p>`,

    paymentStatus === "gifted"  // Make host-ready email wording work for gifted
      ? `<p>Your Save My Date has been activated as a complimentary gift and your page is ready.</p>`
      : `<p>Your Save My Date payment has been received and your page is ready.</p>`,
    //:::::::::::::::::::::::::::::::::
    
    `<h3>Guest share link</h3>`,
    `<p>Send this link to guests so they can view your Save My Date and respond:</p>`,
    `<p><a href="${smdEmailEscapeHtml_(finalPublicUrl)}">${smdEmailEscapeHtml_(finalPublicUrl)}</a></p>`,

    `<h3>Manage responses</h3>`,
    `<p>Use this host link to view your Yes / No / Maybe response summary:</p>`,
    `<p><a href="${smdEmailEscapeHtml_(manageUrl)}">${smdEmailEscapeHtml_(manageUrl)}</a></p>`,

    `<h3>Event details</h3>`,
    `<ul>`,
    `<li><strong>Order ID:</strong> ${smdEmailEscapeHtml_(cleanOrderId)}</li>`,
    `<li><strong>Event / Reason:</strong> ${smdEmailEscapeHtml_(eventReason)}</li>`,
    date
      ? `<li><strong>Date:</strong> ${smdEmailEscapeHtml_(date)}</li>`
      : "",
    cityCountry
      ? `<li><strong>Location:</strong> ${smdEmailEscapeHtml_(cityCountry)}</li>`
      : "",
    `</ul>`,

    `<p>Thank you,<br/>Save My Date</p>`
  ].filter(Boolean).join("\n");

  try {
    await sendSupportEmailWithTimeout(
      {
        to,
        subject,
        html,
        replyTo: "no-reply@myspecialinvitation.com"
      },
      15000
    );

    const sentAt = Date.now();

    await orderRef.child("payment/confirmationEmail").update({
      state: "sent",
      sentAt,
      updatedAt: sentAt,
      to,
      subject
    });

    console.log("[SMD email] host ready email sent:", {
      orderId: cleanOrderId,
      to
    });

    return {
      ok: true,
      orderId: cleanOrderId,
      sent: true
    };
  } catch (err) {
    const errorAt = Date.now();

    await orderRef.child("payment/confirmationEmail").update({
      state: "error",
      errorAt,
      updatedAt: errorAt,
      error: err?.message || String(err)
    });

    console.error("[SMD email] host ready email failed:", {
      orderId: cleanOrderId,
      to,
      error: err?.message || String(err)
    });

    return {
      ok: false,
      orderId: cleanOrderId,
      error: err?.message || String(err)
    };
  }
}

/* :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
============== END SAVE MY DATE HOST READY EMAIL HELPER =======================
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: */














/* :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
===================== SAVE MY DATE STRIPE WEBHOOK HELPERS =====================
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: */

async function fulfillSaveMyDateStripePayment_(session) {
  const metadata = session?.metadata || {};

  const orderId = String(
    metadata.orderId ||
    session?.client_reference_id ||
    ""
  ).trim();

  if (!orderId || !orderId.startsWith("SMD-")) {
    console.warn("[stripeWebhook][smd] missing or invalid orderId:", {
      sessionId: session?.id,
      orderId
    });

    return {
      ok: true,
      skipped: "missing_or_invalid_order_id"
    };
  }

  const orderRef = admin.database().ref(`saveMyDateOrders/${orderId}`);
  const snap = await orderRef.get();

  if (!snap.exists()) {
    console.warn("[stripeWebhook][smd] order not found:", {
      sessionId: session?.id,
      orderId
    });

    return {
      ok: true,
      skipped: "smd_order_not_found",
      orderId
    };
  }

  const order = snap.val() || {};
  const ownerUid = String(order.ownerUid || metadata.ownerUid || "").trim();

  const expectedMinor =
    Number(order?.commercial?.finalAmountMinor || 0) ||
    Number(metadata?.finalAmountMinor || 0);

  const paidMinor = Number(session?.amount_total || 0);

  const currency = String(
    session?.currency ||
    order?.commercial?.currency ||
    metadata?.currency ||
    "eur"
  ).toUpperCase();

  if (expectedMinor > 0 && paidMinor !== expectedMinor) {
    console.error("[stripeWebhook][smd] amount mismatch:", {
      orderId,
      sessionId: session?.id,
      expectedMinor,
      paidMinor
    });

    const now = Date.now();
    const updates = {};

    updates[`saveMyDateOrders/${orderId}/payment/status`] = "amount_mismatch";
    updates[`saveMyDateOrders/${orderId}/payment/provider`] = "stripe";
    updates[`saveMyDateOrders/${orderId}/payment/paymentRef`] =
      session?.payment_intent || session?.id || "";
    updates[`saveMyDateOrders/${orderId}/payment/checkoutSessionId`] =
      session?.id || "";
    updates[`saveMyDateOrders/${orderId}/payment/amountPaidMinor`] = paidMinor;
    updates[`saveMyDateOrders/${orderId}/payment/amountExpectedMinor`] =
      expectedMinor;
    updates[`saveMyDateOrders/${orderId}/payment/currency`] = currency;
    updates[`saveMyDateOrders/${orderId}/payment/errorAt`] = now;
    updates[`saveMyDateOrders/${orderId}/payment/error`] =
      "Stripe amount_total did not match saveMyDateOrders commercial.finalAmountMinor.";

    updates[`saveMyDateOrders/${orderId}/access/paymentStatus`] =
      "amount_mismatch";
    updates[`saveMyDateOrders/${orderId}/status/overall`] = "payment_error";
    updates[`saveMyDateOrders/${orderId}/updatedAt`] = now;

    if (ownerUid) {
      updates[`saveMyDateOrdersByUid/${ownerUid}/${orderId}/paymentStatus`] =
        "amount_mismatch";
      updates[`saveMyDateOrdersByUid/${ownerUid}/${orderId}/updatedAt`] = now;
    }

    await admin.database().ref().update(updates);

    return {
      ok: true,
      skipped: "amount_mismatch",
      orderId
    };
  }

  //:::::::::This prevents Stripe webhook logic from overwriting a manually gifted 
  // ::::::::::order as paid if an old checkout session exists.::::::::::::

  const existingPaymentStatus = smdGetOrderActivationStatus_(order);

if (smdIsActivePaymentStatus_(existingPaymentStatus)) {
  const ensured = await ensureSaveMyDatePublicPageForPaidOrder_(orderId, {
    forceActive: true
  });

  const emailResult = await sendSaveMyDateHostReadyEmail_(
    orderId,
    ensured.publicUrl || ""
  );

  console.log("[stripeWebhook][smd] already active; public page/email ensured:", {
    orderId,
    sessionId: session?.id,
    paymentStatus: existingPaymentStatus,
    publicUrl: ensured.publicUrl || "",
    emailResult
  });

  return {
    ok: true,
    orderId,
    alreadyActive: true,
    paymentStatus: existingPaymentStatus,
    publicUrl: ensured.publicUrl || "",
    emailResult
  };
}   

//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

  const now = Date.now();
  const paymentRef = session?.payment_intent || session?.id || "";
  const updates = {};

  updates[`saveMyDateOrders/${orderId}/payment/status`] = "paid";
  updates[`saveMyDateOrders/${orderId}/payment/provider`] = "stripe";
  updates[`saveMyDateOrders/${orderId}/payment/paymentProvider`] = "stripe";
  updates[`saveMyDateOrders/${orderId}/payment/paymentRef`] = paymentRef;
  updates[`saveMyDateOrders/${orderId}/payment/checkoutSessionId`] =
    session?.id || "";
  updates[`saveMyDateOrders/${orderId}/payment/amountPaid`] = paidMinor / 100;
  updates[`saveMyDateOrders/${orderId}/payment/amountPaidMinor`] = paidMinor;
  updates[`saveMyDateOrders/${orderId}/payment/currency`] = currency;
  updates[`saveMyDateOrders/${orderId}/payment/paidAt`] = now;
  updates[`saveMyDateOrders/${orderId}/payment/stripePaymentStatus`] =
    String(session?.payment_status || "").trim().toLowerCase();

  updates[`saveMyDateOrders/${orderId}/access/paymentStatus`] = "paid";
  updates[`saveMyDateOrders/${orderId}/access/paidAt`] = now;
  updates[`saveMyDateOrders/${orderId}/access/paymentProvider`] = "stripe";
  updates[`saveMyDateOrders/${orderId}/access/paymentRef`] = paymentRef;
  updates[`saveMyDateOrders/${orderId}/access/amountPaid`] = paidMinor / 100;
  updates[`saveMyDateOrders/${orderId}/access/amountPaidMinor`] = paidMinor;

  updates[`saveMyDateOrders/${orderId}/status/overall`] = "paid";
  updates[`saveMyDateOrders/${orderId}/status/lifecycle`] =
    "payment_confirmed";
  updates[`saveMyDateOrders/${orderId}/updatedAt`] = now;

  if (ownerUid) {
    updates[`saveMyDateOrdersByUid/${ownerUid}/${orderId}/paymentStatus`] =
      "paid";
    updates[`saveMyDateOrdersByUid/${ownerUid}/${orderId}/paidAt`] = now;
    updates[`saveMyDateOrdersByUid/${ownerUid}/${orderId}/updatedAt`] = now;
  }

  await admin.database().ref().update(updates);

  const ensured = await ensureSaveMyDatePublicPageForPaidOrder_(orderId, {
    forcePaid: true
  });

  const emailResult = await sendSaveMyDateHostReadyEmail_(
    orderId,
    ensured.publicUrl || ""
  );

  console.log("[stripeWebhook][smd] order marked paid and public page/email ensured:", {
    orderId,
    ownerUid,
    sessionId: session?.id,
    paidMinor,
    currency,
    publicUrl: ensured.publicUrl || "",
    emailResult
  });

  return {
    ok: true,
    orderId,
    ownerUid,
    paidMinor,
    currency,
    publicUrl: ensured.publicUrl || "",
    emailResult
  };
}


/* :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
=================== END SAVE MY DATE STRIPE WEBHOOK HELPERS ===================
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: */





exports.stripeWebhook = onRequestV2(
  {
    region: REGION,
    cors: false,
    timeoutSeconds: 60,
    memory: "256MiB",
    secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET],
  },
  async (req, res) => {
    if (req.method !== "POST") {
      return res.status(405).send("Method not allowed");
    }

    const stripe = stripeFactory(STRIPE_SECRET_KEY.value());
    const endpointSecret = STRIPE_WEBHOOK_SECRET.value();
    const sig = req.headers["stripe-signature"];

    let event;

    try {
      event = stripe.webhooks.constructEvent(req.rawBody, sig, endpointSecret);
    } catch (err) {
      console.error("[stripeWebhook] signature failed:", err?.message || err);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      if (event.type === "checkout.session.completed") {
        const session = event.data.object;
        const metadata = session?.metadata || {};

        const product = String(metadata.product || "invitation").trim().toLowerCase();
        const paymentStatus = String(session?.payment_status || "").toLowerCase();

        //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
        // ==================== SAVE MY DATE BRANCH =================
        //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

        if (product === "savemydate") {
          const orderId = String(
            metadata.orderId ||
            session?.client_reference_id ||
            ""
          ).trim();

          if (!orderId || !orderId.startsWith("SMD-")) {
            console.warn("[stripeWebhook][smd] missing orderId:", {
              sessionId: session?.id,
              orderId
            });

            return res.status(200).json({
              received: true,
              product,
              skipped: "missing_smd_order_id"
            });
          }

          const orderRef = admin.database().ref(`saveMyDateOrders/${orderId}`);

          if (paymentStatus !== "paid") {
            console.log("[stripeWebhook][smd] checkout completed but not paid:", {
              orderId,
              sessionId: session.id,
              paymentStatus
            });

            const now = Date.now();

            const orderSnap = await orderRef.get();
            const order = orderSnap.exists() ? orderSnap.val() || {} : {};
            const ownerUid = String(order.ownerUid || metadata.ownerUid || "").trim();

            const updates = {};

            updates[`saveMyDateOrders/${orderId}/payment/status`] =
              "checkout_completed_unpaid";
            updates[`saveMyDateOrders/${orderId}/payment/provider`] = "stripe";
            updates[`saveMyDateOrders/${orderId}/payment/checkoutSessionId`] =
              session.id || "";
            updates[`saveMyDateOrders/${orderId}/payment/updatedAt`] = now;
            updates[`saveMyDateOrders/${orderId}/access/paymentStatus`] =
              "checkout_completed_unpaid";
            updates[`saveMyDateOrders/${orderId}/status/overall`] = "pending_payment";
            updates[`saveMyDateOrders/${orderId}/updatedAt`] = now;

            if (ownerUid) {
              updates[`saveMyDateOrdersByUid/${ownerUid}/${orderId}/paymentStatus`] =
                "checkout_completed_unpaid";
              updates[`saveMyDateOrdersByUid/${ownerUid}/${orderId}/updatedAt`] = now;
            }

            await admin.database().ref().update(updates);

            return res.status(200).json({
              received: true,
              product,
              skipped: "smd_not_paid",
              orderId
            });
          }

          const result = await fulfillSaveMyDateStripePayment_(session);

          return res.status(200).json({
            received: true,
            product,
            ...result
          });
        }



        //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
        // ==================== MSI QR BRANCH ====================
        //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

        if (product === "msiqrcode") {
          const ownerUid = String(metadata.ownerUid || "").trim();
          const entitlementId = String(
            metadata.entitlementId ||
            session?.client_reference_id ||
            ""
          ).trim();

          if (!ownerUid || !entitlementId) {
            console.warn("[stripeWebhook][msiqr] missing ownerUid or entitlementId:", {
              sessionId: session?.id,
              ownerUid,
              entitlementId,
            });
            return res.status(200).json({ received: true, skipped: "missing_owner_or_entitlement" });
          }

          const entitlementRef = admin.database().ref(`scannerEntitlements/${ownerUid}/${entitlementId}`);

          if (paymentStatus !== "paid") {
            console.log("[stripeWebhook][msiqr] checkout completed but not paid:", {
              entitlementId,
              sessionId: session.id,
              paymentStatus,
            });

            await entitlementRef.update({
              updatedAt: Date.now(),
              paymentStatus: "checkout_completed_unpaid",
              status: "pending_payment",
              payment: {
                status: "checkout_completed_unpaid",
                provider: "stripe",
                checkoutSessionId: session.id,
                updatedAt: Date.now(),
              },
            });

            return res.status(200).json({ received: true, skipped: "msiqr_not_paid" });
          }

          const result = await fulfillScannerEntitlementStripePayment_(session);
          return res.status(200).json({ received: true, product, ...result });
        }

        //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
        // ==================== INVITATION BRANCH (EXISTING FLOW) ====================
        //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

        const ticketId = String(
          session?.metadata?.ticketId ||
          session?.client_reference_id ||
          ""
        ).trim();

        if (!ticketId) {
          console.warn("[stripeWebhook] missing ticketId on session:", session?.id);
          return res.status(200).json({ received: true, skipped: "missing_ticket_id" });
        }

        if (paymentStatus !== "paid") {
          console.log("[stripeWebhook] checkout completed but not paid:", {
            ticketId,
            sessionId: session.id,
            paymentStatus,
          });

          await admin.database().ref(`tickets/${ticketId}/payment`).update({
            status: "checkout_completed_unpaid",
            checkoutSessionId: session.id,
            updatedAt: Date.now(),
          });

          return res.status(200).json({ received: true, skipped: "not_paid" });
        }

        const ticketRef = admin.database().ref(`tickets/${ticketId}`);
        const snap = await ticketRef.get();

        if (!snap.exists()) {
          console.warn("[stripeWebhook] ticket not found:", ticketId);
          return res.status(200).json({ received: true, skipped: "ticket_not_found" });
        }

        const ticket = snap.val() || {};
        const commercial = ticket.commercial || {};

        const expectedMinor = Number(commercial.finalAmountMinor || 0);
        const paidMinor = Number(session.amount_total || 0);
        const currency = String(session.currency || commercial.currency || "eur").toUpperCase();

        if (expectedMinor > 0 && paidMinor !== expectedMinor) {
          console.error("[stripeWebhook] amount mismatch:", {
            ticketId,
            sessionId: session.id,
            expectedMinor,
            paidMinor,
          });

          await ticketRef.update({
            "payment/status": "amount_mismatch",
            "payment/provider": "stripe",
            "payment/paymentRef": session.payment_intent || session.id,
            "payment/checkoutSessionId": session.id,
            "payment/amountPaidMinor": paidMinor,
            "payment/amountExpectedMinor": expectedMinor,
            "payment/currency": currency,
            "payment/errorAt": Date.now(),
            "payment/error": "Stripe amount_total did not match ticket commercial.finalAmountMinor.",
          });

          return res.status(200).json({ received: true, skipped: "amount_mismatch" });
        }

        const now = Date.now();

        await ticketRef.update({
          "payment/status": "paid",
          "payment/provider": "stripe",
          "payment/paymentProvider": "stripe",
          "payment/paymentRef": session.payment_intent || session.id,
          "payment/checkoutSessionId": session.id,
          "payment/amountPaid": paidMinor / 100,
          "payment/amountPaidMinor": paidMinor,
          "payment/currency": currency,
          "payment/paidAt": now,
          "payment/stripeCustomerId": session.customer || null,
          "payment/stripePaymentStatus": paymentStatus,

          "access/paymentStatus": "paid",
          "access/paidAt": now,
          "access/paymentProvider": "stripe",
          "access/paymentRef": session.payment_intent || session.id,
          "access/amountPaid": paidMinor / 100,
          "access/amountPaidMinor": paidMinor,
        });

        console.log("[stripeWebhook] ticket marked paid:", {
          ticketId,
          sessionId: session.id,
          paidMinor,
          currency,
        });
      }

      return res.status(200).json({ received: true });
    } catch (err) {
      console.error("[stripeWebhook] handler failed:", err);
      return res.status(500).send("Webhook handler failed");
    }
  }
);



// 🔒 Simplified, robust CORS helper
/**
 * ID: [CORS:setCors_v3]
 * Sets headers for the request and handles OPTIONS.
 * Returns true if the request was fully handled (OPTIONS), so you should `return`.
 */
function setCors(req, res) {
  const origin = String(req.headers.origin || "").trim();
  const allowedOrigins = ALLOW_BY_PROJECT[firebaseProjectId] || new Set();
  const allowed = !origin || allowedOrigins.has(origin);

  console.log("[CORS]", {
    project: firebaseProjectId,
    origin,
    allowed,
    method: req.method,
  });

  if (origin && allowed) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }

  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Firebase-AppCheck"
  );
  res.set("Access-Control-Max-Age", "3600");

  if (req.method === "OPTIONS") {
    if (!allowed) {
      res.status(403).send("Origin not allowed");
      return {
        allowed,
        preflightHandled: true
      };
    }

    res.status(204).send("");
    return {
      allowed,
      preflightHandled: true
    };
  }

  return {
    allowed,
    preflightHandled: false
  };
}

//Boolean helper for SMD-style functions
function handleCors_(req, res) {
  const { allowed, preflightHandled } = setCors(req, res);

  if (preflightHandled) return true;

  const origin = String(req.headers.origin || "").trim();

  if (origin && !allowed) {
    return res.status(403).json({
      ok: false,
      error: "Origin not allowed"
    });
  }

  return false;
}





//safeFilePart tuned to correct cinese/arabic characters 
// Only sanitize for filename, not for Slides text / QR.

function safeFilePart(input, fallback = "General_Invitation") {
  let s = String(input ?? "").normalize("NFKC").trim();

  // Remove control chars + bidi marks
  s = s
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "");

  // Replace illegal filename chars (Windows-safe)
  s = s.replace(/[\/\\?%*:|"<>]/g, "_");

  // Normalize whitespace/underscores
  s = s.replace(/\s+/g, "_").replace(/_+/g, "_");

  // Trim dots/spaces/underscores at ends
  s = s.replace(/^[.\s_]+|[.\s_]+$/g, "");

  // Limit length
  if (s.length > 60) s = s.slice(0, 60);

  // If what's left is empty, fallback
  return s || fallback;
}

//End safeFilePart tuned to correct cinese/arabic characters 







/* ========== Per-ticket placeholder builder (wedding / wedtplmsit3) ========== */

/**
 * Build placeholders for wedding templates (starting with wedtplmsit3).
 *
 * NOTE: Adjust the `form` field names to match your real RTDB structure.
 * This version assumes that in RTDB you have something like:
 *   ticket.form = {
 *     Bride: "...",
 *     Groom: "...",
 *     Story: "...",
 *     events: [
 *       { Type, Date, Time, Country, City, Address, Comment },
 *       ...
 *     ]
 *   }
 */
function buildWeddingPlaceholders(ticketId, ticket) {
  const placeholders = Object.create(null);
  const doNotEscape = new Set();

  if (!ticket) return { placeholders, doNotEscape };

  const form = ticket.form || {};
  const assets = ticket.assets || {};

  // --- small helper to safely pick from multiple candidate keys -----------
  const pick = (obj, ...keys) => {
    for (const k of keys) {
      if (!k) continue;
      if (obj[k] != null && String(obj[k]).trim() !== "") {
        return String(obj[k]).trim();
      }
      // also try lowercase variant if different
      const lower = k.toLowerCase();
      if (obj[lower] != null && String(obj[lower]).trim() !== "") {
        return String(obj[lower]).trim();
      }
    }
    return "";
  };

  // ========== Core invitation text ========================================
  // Guest name: for now we leave blank (used later for guest-specific PDFs)
  placeholders["{{cell1a}}"] = "";

  // Main invitation note / message.
  // For "others", keep the technical typeKey stable and use the host-defined description here.
  placeholders["{{cell2a}}"] = pick(
    form,
    "Story",
    "story",
    "weddingStory",
    "birthdayMessage",
    "eventComment",
    "conventionComment",
    "inaugurationComment",
    "otherInvitationDescription",
    "comment"
  );

  // Primary title / names line.
  const bride = pick(form, "Bride", "bride", "BrideNm", "brideName");
  const groom = pick(form, "Groom", "groom", "GroomNm", "groomName");
  const genericName = pick(
    form,
    "otherInvitationLabel",
    "name1",
    "birthdayName",
    "eventName",
    "conventionName",
    "inaugurationName",
    "hostName",
    "companyName",
    "eventTitle",
    "name",
    "Name"
  );
  const names =
    bride && groom ? `${bride} & ${groom}` :
      bride || groom || genericName || "";
  placeholders["{{cell3a}}"] = names;

  // Main image (cell4a) – prefer uploaded image; fall back to template image if you store it
  const uploadedImage =
    assets.uploadedImageUrl ||
    form.uploadedImageUrl ||
    form.imageUrl ||
    "";
  placeholders["{{cell4a}}"] = uploadedImage;
  if (uploadedImage) {
    // We don’t want to HTML-escape image URLs
    doNotEscape.add("{{cell4a}}");
  }


  // ========== Events 1–3 ===================================================
  // Assumption: form.events is an array of up to 3 event objects with:
  // { Type, Date, Time, Country, City, Address, Comment }
  const events = Array.isArray(form.events) ? form.events : [];

  const mapEvent = (event, baseIndex) => {
    if (!event) {
      // Fill with empty string (later cleaners remove orphan shells)
      placeholders[`{{cell${baseIndex}a}}`] = "";
      placeholders[`{{cell${baseIndex}b}}`] = "";
      placeholders[`{{cell${baseIndex}c}}`] = "";
      placeholders[`{{cell${baseIndex}d}}`] = "";
      placeholders[`{{cell${baseIndex}e}}`] = "";
      placeholders[`{{cell${baseIndex}f}}`] = "";
      placeholders[`{{cell${baseIndex}g}}`] = "";
      return;
    }

    const type = pick(event, "Type", "type", "EventType");
    const date = pick(event, "Date", "date");
    const time = pick(event, "Time", "time");
    const country = pick(event, "Country", "country");
    const city = pick(event, "City", "city");
    const address = pick(event, "Address", "address", "AddressLine");
    const comment = pick(event, "Comment", "comment", "Notes");

    placeholders[`{{cell${baseIndex}a}}`] = type;
    placeholders[`{{cell${baseIndex}b}}`] = date;
    placeholders[`{{cell${baseIndex}c}}`] = time;
    placeholders[`{{cell${baseIndex}d}}`] = country;
    placeholders[`{{cell${baseIndex}e}}`] = city;
    placeholders[`{{cell${baseIndex}f}}`] = address;
    placeholders[`{{cell${baseIndex}g}}`] = comment;
  };

  // Event 1 → cell5*
  mapEvent(events[0], 5);
  // Event 2 → cell6*
  mapEvent(events[1], 6);
  // Event 3 → cell7*
  mapEvent(events[2], 7);

  // Ticket-level link / id
  placeholders["{{ticketId}}"] = ticketId || "";

  // Optional: link to “more details” page (if you already store it)
  const siteUrl = assets.siteUrl || "";
  placeholders["{{cell8a}}"] = siteUrl;
  if (siteUrl) {
    doNotEscape.add("{{cell8a}}");
  }

  // --- HERO IMAGE FALLBACK for {{cell4a}} --------------------------
  const heroToken = "{{cell4a}}";
  const currentHero = placeholders[heroToken];

  if (!currentHero || !String(currentHero).trim()) {
    const assets = ticket.assets || {};
    const form = ticket.form || {};

    const heroUrl =
      assets.uploadedImageUrl ||
      form.uploadedImageUrl ||
      form.imageUrl ||
      null;

    if (heroUrl) {
      placeholders[heroToken] = heroUrl;
      doNotEscape.add(heroToken); // keep it raw, not escaped
      console.log("[buildWeddingPlaceholders] hero image fallback used for", ticketId, heroUrl);
    } else {
      console.warn("[buildWeddingPlaceholders] no hero image found for", ticketId);
    }
  }
  // ---------------------------------------------------------------


  // --- HERO IMAGE: map uploaded image → {{cell4a}} for user-image flow ---
  const uploadedImageUrl =
    assets.uploadedImageUrl ||
    assets.heroImageUrl ||         // in case you ever rename
    form.uploadedImageUrl ||
    form.imageUrl ||
    null;

  if (uploadedImageUrl) {
    placeholders["{{cell4a}}"] = uploadedImageUrl;

    // Mark as "do not escape" so it works inside <img src="...">
    if (doNotEscape instanceof Set) {
      doNotEscape.add("{{cell4a}}");
    } else if (Array.isArray(doNotEscape)) {
      if (!doNotEscape.includes("{{cell4a}}")) {
        doNotEscape.push("{{cell4a}}");
      }
    }
  }



  return { placeholders, doNotEscape };
}

/**
 * Merge the correct HTML template for a given ticket
 * and store a per-ticket copy in `copyfolder`, then update RTDB.
 *
 * For now:
 *  - only handles category = "private" and invitationType = "wedding"
 *  - works well with wedtplmsit3 (and other wedtplmsit* if desired)
 */
async function mergeTemplateForTicket(ticketId) {
  const rtdb = admin.database();
  const ticketRef = rtdb.ref(`tickets/${ticketId}`);
  const snap = await ticketRef.get();

  if (!snap.exists()) {
    console.warn("[mergeTemplateForTicket] Ticket not found:", ticketId);
    return;
  }

  const ticket = snap.val() || {};
  const category = ticket.category || "private";
  const invitationType = (ticket.invitationType || "").toLowerCase();
  const templateIdRaw = ticket.templateId || "";

  // Read access block to get the per-ticket invitationToken (if any)
  const access = ticket.access || {};
  const invitationToken = access.invitationToken || null;

  // Only handle private wedding invitations for now
  if (category !== "private" || invitationType !== "wedding") {
    console.log(
      "[mergeTemplateForTicket] Skipping ticket (not private/wedding):",
      ticketId,
      { category, invitationType }
    );
    return;
  }

  const baseTemplateId = String(templateIdRaw).trim().replace(/\.html$/i, "");
  if (!baseTemplateId) {
    console.warn("[mergeTemplateForTicket] No templateId on ticket:", ticketId);
    return;
  }

  // 1) Find the source HTML template in Storage using your existing resolver
  let sourcePath = await resolveTemplatePathOnServer(baseTemplateId, null);
  if (!sourcePath) {
    console.error(
      "[mergeTemplateForTicket] No template found for",
      baseTemplateId,
      "ticket:",
      ticketId
    );
    return;
  }

  // 2) Read and prepare HTML
  const rawHtml = await readTextFile(sourcePath);
  let merged = injectBase(rawHtml, ASSET_BASE);

  // 3) Build placeholders from ticket
  let { placeholders, doNotEscape } = buildWeddingPlaceholders(ticketId, ticket) || {};

  // Safety: normalise placeholders
  if (!placeholders || typeof placeholders !== "object") {
    placeholders = {};
  }

  // Safety: normalise doNotEscape → Set
  if (Array.isArray(doNotEscape)) {
    doNotEscape = new Set(doNotEscape);
  } else if (!(doNotEscape instanceof Set)) {
    doNotEscape = new Set();
  }

  // ---- HERO IMAGE → {{cell4a}} ONLY -------------------------------
  const heroUrl =
    ticket.assets?.uploadedImageUrl ||
    ticket.form?.uploadedImageUrl ||
    ticket.form?.imageUrl ||
    placeholders["{{cell4a}}"] || // fallback if mapping already set it
    null;

  console.log("[mergeTemplateForTicket] heroUrl resolved:", heroUrl, {
    fromAssets: ticket.assets?.uploadedImageUrl,
    fromFormUpload: ticket.form?.uploadedImageUrl,
    fromFormImage: ticket.form?.imageUrl,
    existingCell4a: placeholders["{{cell4a}}"],
  });

  if (heroUrl) {
    placeholders["{{cell4a}}"] = heroUrl;
    if (doNotEscape && typeof doNotEscape.add === "function") {
      doNotEscape.add("{{cell4a}}"); // raw URL, not HTML-escaped
    }
    console.log("[mergeTemplateForTicket] injected into {{cell4a}}:", heroUrl);
  } else {
    console.log("[mergeTemplateForTicket] heroUrl is null – skipping hero injection");
  }


  // ---- Apply all placeholders ----
  let replacementsApplied = 0;
  for (const [token, rawVal] of Object.entries(placeholders)) {
    if (!token) continue;

    const value = doNotEscape.has(token)
      ? String(rawVal ?? "")
      : htmlEscape(rawVal ?? "");

    const re = new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
    const before = merged;
    merged = merged.replace(re, () => {
      replacementsApplied++;
      return value;
    });
  }


  // 4) Clean up empty shells / unresolved placeholders with your existing helpers
  merged = scrubSelectEventTypeLabels(merged);
  merged = stripOrphanLabels(merged);
  merged = purgeUnresolvedPlaceholders(merged);
  merged = tidyShells(merged);
  merged = sweepStrayLabels(merged);

  // 5) Write result into the copyfolder and make it public
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outName = `${baseTemplateId}-${ticketId}-${stamp}.html`;
  const outPath = `public/htmltmplts/privateinvis/wedtmplts/coretmplts/copyfolder/${outName}`;
  const publicUrl = await writeTextFile(outPath, merged);

  // 6) Build token-aware app URLs (front-door pages)
  //    These are the URLs you will use in emails / host dashboard.
  let invitePageUrl = null;
  let rsvpPageUrl = null;

  try {
    const inviteUrlObj = new URL(
      "https://www.myspecialinvitation.com/invite/prvt-invite.html"
    );
    inviteUrlObj.searchParams.set("ticket", ticketId);
    if (invitationToken) {
      inviteUrlObj.searchParams.set("token", invitationToken);
    }
    invitePageUrl = inviteUrlObj.toString();
  } catch (err) {
    console.error("[mergeTemplateForTicket] Failed to build invitePageUrl", err);
  }

  try {
    const rsvpUrlObj = new URL(
      "https://www.myspecialinvitation.com/rsvp/prvt-rsvp.html"
    );
    rsvpUrlObj.searchParams.set("ticket", ticketId);
    if (invitationToken) {
      rsvpUrlObj.searchParams.set("token", invitationToken);
    }
    rsvpPageUrl = rsvpUrlObj.toString();
  } catch (err) {
    console.error("[mergeTemplateForTicket] Failed to build rsvpPageUrl", err);
  }

  // 7) Update the RTDB ticket record
  const updatePayload = {
    "status/templateReady": true,
    "assets/invitationUrl": publicUrl,   // storage HTML
    "assets/invitationPath": outPath,
  };

  if (invitePageUrl) {
    updatePayload["assets/invitePageUrl"] = invitePageUrl;
  }
  if (rsvpPageUrl) {
    updatePayload["assets/rsvpPageUrl"] = rsvpPageUrl;
  }

  await ticketRef.update(updatePayload);

  console.log("[mergeTemplateForTicket] Done for ticket", ticketId, {
    publicUrl,
    outPath,
    invitePageUrl,
    rsvpPageUrl,
    replacementsApplied,
  });
}


/* =============================== HELPERS =============================== */
const ASSET_BASE = "https://www.myspecialinvitation.com/";

function htmlEscape(s) {
  return String(s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function readTextFile(gsPath) {
  const file = bucket.file(gsPath);
  const [exists] = await file.exists();
  if (!exists) throw new Error(`GCS object not found: gs://${bucket.name}/${gsPath}`);
  const [buf] = await file.download();
  return buf.toString("utf8");
}

async function writeTextFile(gsPath, text) {
  const file = bucket.file(gsPath);
  await file.save(text, {
    contentType: "text/html; charset=utf-8",
    resumable: false,
    metadata: { cacheControl: "no-store" },
  });
  await file.makePublic();
  return `https://storage.googleapis.com/${bucket.name}/${gsPath}`;
}



// ---------- Shared handler (Gen1 + Gen2) ----------
async function getTicketForEditHandler_(req, res) {
  const { preflightHandled } = setCors(req, res);
  if (preflightHandled) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

  try {
    await requireValidAppCheck_(req);

    const uid = await requireAuthUid(req);
    const { ticketId } = req.body || {};
    const clean = String(ticketId || "").trim();
    if (!clean) return res.status(400).json({ error: "Missing ticketId" });

    const ticket = await loadTicket(clean);
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    if (ticket.ownerUid && ticket.ownerUid !== uid) {
      return res.status(403).json({ error: "Not allowed" });
    }

    return res.status(200).json({ ok: true, ticket });
   } catch (e) {
    const status = Number(e?.statusCode || e?.status || 401);

    console.error("[getTicketForEdit] blocked:", {
      status,
      error: e?.message || String(e),
    });

    return res.status(status).json({
      error: e?.message || "Unauthorized",
    });
  }
}

// ---------- Gen1 (keep existing name) ----------
exports.getTicketForEdit = functionsV1
  .region("europe-west1")
  .https.onRequest(getTicketForEditHandler_);

// ---------- Gen2 (new name) ----------
exports.getTicketForEditV2 = onRequestV2(
  v2Opts_({ timeoutSeconds: 60, memory: "256MiB" }),
  getTicketForEditHandler_
);


// ---------- Shared handler (Gen1 + Gen2) ----------
async function updateTicketFromEditorHandler_(req, res) {
  const { preflightHandled } = setCors(req, res);
  if (preflightHandled) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

  try {
    await requireValidAppCheck_(req);

    const uid = await requireAuthUid(req);

    const { ticketId, payload } = req.body || {};
    const clean = String(ticketId || "").trim();
    if (!clean || !payload || typeof payload !== "object") {
      return res.status(400).json({ error: "Missing ticketId or payload" });
    }

    const existing = await loadTicket(clean);
    if (!existing) return res.status(404).json({ error: "Ticket not found" });
    if (existing.ownerUid && existing.ownerUid !== uid) {
      return res.status(403).json({ error: "Not allowed" });
    }

    const editPaymentStatus = String(
      existing?.access?.paymentStatus ||
      existing?.payment?.status ||
      "pending"
    ).trim().toLowerCase();

    if (["paid", "gifted", "refunded", "cancelled"].includes(editPaymentStatus)) {
      return res.status(409).json({
        error: "Invitation modification locked",
        code: "edit_locked_after_payment",
        paymentStatus: editPaymentStatus,
        message:
          `This invitation is ${editPaymentStatus}. ` +
          "Modification is disabled after payment/activation to protect pricing and purchased PDF/QR quantities.",
      });
    }


    //:::Block editing server-side (important even if UI is disabled)
    //:::Now even if someone opens an old edit URL manually, the save fails cleanly.
    if (existing?.access?.isFinalized === true) {
      return res.status(409).json({
        error: "Invitation finalized",
        message: "PDFs were generated. Editing is disabled to avoid unnecessary regeneration.",
      });
    }

    //::::Also treat “PDF ready” as finalized (covers older tickets)
    const pdfReady = String(existing?.pdf?.status || "") === "ready";
    if (existing?.access?.isFinalized === true || pdfReady) {
      return res.status(409).json({
        error: "Invitation finalized",
        message: "PDFs were generated. Editing is disabled to avoid unnecessary regeneration.",
      });
    }

    // force ownerUid consistency (do NOT trust client uid)
    payload.uid = uid;

    await createOrUpdateTicketRecordFromPayload(clean, payload);

    return res.status(200).json({ ok: true, ticketId: clean });
    } catch (e) {
    const status = Number(e?.statusCode || e?.status || 401);

    if (status === 409 || e?.code === "commercially_locked_ticket") {
      return res.status(409).json({
        ok: false,
        error: "Invitation modification locked",
        code: e?.code || "commercially_locked_ticket",
        paymentStatus: e?.paymentStatus || null,
        message: e?.message || "This invitation can no longer be modified.",
      });
    }

    console.error("[updateTicketFromEditor] blocked:", {
      status,
      code: e?.code || null,
      error: e?.message || String(e),
    });

    return res.status(status).json({
      ok: false,
      error: e?.message || "Unauthorized",
    });
  }
}

// ---------- Gen1 (keep existing name) ----------
exports.updateTicketFromEditor = functionsV1
  .region("europe-west1")
  .https.onRequest(updateTicketFromEditorHandler_);

// ---------- Gen2 (new name) ----------
exports.updateTicketFromEditorV2 = onRequestV2(
  v2Opts_({ timeoutSeconds: 90, memory: "256MiB" }),
  updateTicketFromEditorHandler_
);

/*
  With the below, you will never get duplicate delete emails again, even if:
  the button is double-clicked
  the browser retries
  a proxy retries 
  you later add other call paths
*/



// ---------- Shared handler (Gen1 + Gen2) ----------
async function deleteTicketHandler_(req, res) {
  const { preflightHandled } = setCors(req, res);
  if (preflightHandled) return;

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

   try {
    await requireValidAppCheck_(req);

    const authHeader = String(req.headers.authorization || "");

    const m = authHeader.match(/^Bearer\s+(.+)$/i);

    const idToken = m ? m[1] : "";
    if (!idToken) {
      return res.status(401).json({ error: "Missing Authorization Bearer token" });
    }

    const decoded = await admin.auth().verifyIdToken(idToken);
    const uid = decoded?.uid || null;
    if (!uid) {
      return res.status(401).json({ error: "Invalid auth token" });
    }

    const ticketId = String(req.body?.ticketId || "").trim();
    if (!ticketId) {
      return res.status(400).json({ error: "Missing ticketId" });
    }

    const ref = admin.database().ref(`tickets/${ticketId}`);
    const snap = await ref.get();
    if (!snap.exists()) {
      return res.status(404).json({ error: "Ticket not found" });
    }

    const ticket = snap.val() || {};
    const ownerUid = ticket.ownerUid || null;

    if (!ownerUid || ownerUid !== uid) {
      return res.status(403).json({ error: "Not allowed" });
    }

    const alreadyDeleted =
      ticket?.access?.isDeleted === true ||
      ticket?.status?.lifecycle === "deleted" ||
      ticket?.status?.overall === "withdrawn";

    if (!alreadyDeleted) {
      await ref.update({
        "access/isDeleted": true,
        "access/isPublic": false,
        "status/rsvpReady": false,
        "status/lifecycle": "deleted",
        "status/overall": "withdrawn",
        "status/deletedAt": admin.database.ServerValue.TIMESTAMP,
        "status/deletedBy": uid,
      });
    }

    /*
      Why here
      Because a deleted ticket should no longer count toward host access, 
      so this is one of the clean eligibility-change points.
    */

    console.log("[hostScope] delete handler rebuilding host scopes for:", { ticketId, ownerUid });

    if (ownerUid) {
      try {
        await rebuildAndApplyHostScopesForOwnerUid_(ownerUid);
      } catch (err) {
        console.error("[hostScope] rebuild failed after delete:", {
          ticketId,
          ownerUid,
          err: err?.message || String(err),
        });
      }
    }
    const shouldSend = await markDeleteEmailSentOnce(ticketId);

    if (shouldSend) {
      try {
        await notifyTicketDeleted({ ticketId, ticket, actorUid: uid });
      } catch (e) {
        console.error("[deleteTicket] notifyTicketDeleted failed (non-fatal):", e);
      }
    }

    return res.status(200).json({ ok: true, alreadyDeleted, emailSent: shouldSend });
      } catch (err) {
    const status = Number(err?.statusCode || err?.status || 500);

    console.error("[deleteTicket] error:", {
      status,
      error: err?.message || String(err),
    });

    return res.status(status).json({
      error: String(err?.message || err),
    });
  }
}

// ---------- Gen1 (keep existing name) ----------
exports.deleteTicket = functionsV1
  .region("europe-west1")
  .https.onRequest(deleteTicketHandler_);

// ---------- Gen2 (new name) ----------
exports.deleteTicketV2 = onRequestV2(
  v2Opts_({ timeoutSeconds: 90, memory: "256MiB" }),
  deleteTicketHandler_
);


async function markPublishEmailSentOnce(ticketId) {
  const ref = admin.database().ref(`tickets/${ticketId}/status/publishEmailSent`);
  const tx = await ref.transaction((cur) => {
    if (cur === true) return; // abort -> already sent
    return true;              // commit -> first time
  });
  return !!tx.committed;
}

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function notifyOwnerPublished({ ticketId, ownerEmail, viewerUrlAbs, publicUrl, invitationType }) {
  const tid = String(ticketId || "").trim();
  if (!tid) {
    console.warn("[publishEmail] missing ticketId; abort");
    return;
  }

  const supportList = ["support@myspecialinvitation.com"]; // add "info@..." if you want
  const owner = String(ownerEmail || "").trim();

  // Always send to support; add owner if we have it.
  const to = owner ? [owner, ...supportList] : supportList;

  const subject = `Your invitation is published: ${tid}`;

  const typeSafe = escHtml(invitationType || "wedding");
  const viewerSafe = viewerUrlAbs ? String(viewerUrlAbs) : "";
  const publicSafe = publicUrl ? String(publicUrl) : "";

  const html = [
    `<p>Hello,</p>`,
    `<p>Your invitation has been <strong>published</strong>.</p>`,
    owner
      ? `<p>This message was sent to the host email: <strong>${escHtml(owner)}</strong>.</p>`
      : `<p><strong>Note:</strong> Host email is missing on this ticket, so this notice was sent to support only.</p>`,
    `<ul>`,
    `<li><strong>Ticket:</strong> ${escHtml(tid)}</li>`,
    `<li><strong>Type:</strong> ${typeSafe}</li>`,
    viewerSafe ? `<li><strong>Viewer link:</strong> <a href="${viewerSafe}">${escHtml(viewerSafe)}</a></li>` : ``,
    publicSafe ? `<li><strong>Generated HTML:</strong> <a href="${publicSafe}">${escHtml(publicSafe)}</a></li>` : ``,
    `</ul>`,
    `<p>If you did not perform this action, please contact support immediately.</p>`,
    `<p>Best regards,<br/>MySpecialInvitation</p>`,
  ].filter(Boolean).join("\n");

  await sendSupportEmail({
    to,
    subject,
    html,
    replyTo: "support@myspecialinvitation.com",
  });

  console.log("[publishEmail] sent:", tid, "to=", to.join(", "));
}


//:::::::::::::QRCode helper:::::::::::::::::::::::::::::
const QRCode = require("qrcode");

async function makeQrPngBase64(text) {
  // returns base64 PNG WITHOUT the "data:image/png;base64," prefix (GAS can accept either; we’ll align)
  const dataUrl = await QRCode.toDataURL(text, { errorCorrectionLevel: "M", margin: 1, scale: 6 });
  return dataUrl.split(",")[1];
}

//:::::::::::::End QRCode helper:::::::::::::::::::::::::::::


/**
 * Ensure a stable invitationToken for each ticket.
 * - Reuse existing token if present
 * - Otherwise reuse any token passed in payload.access.invitationToken / payload.invitationToken
 * - Otherwise generate a new random hex token (128 bits)
 */
function ensureInvitationToken(existingAccess = {}, payload = {}) {
  const existingToken = existingAccess.invitationToken || null;

  const payloadToken =
    payload?.access?.invitationToken ||
    payload?.invitationToken ||
    null;

  if (existingToken) return existingToken;
  if (payloadToken) return payloadToken;

  // New random token (e.g. "af3c9e1d..."), 16 bytes = 128 bits
  return crypto.randomBytes(16).toString("hex");
}


function injectBase(h, baseHref) {
  let b = baseHref || "/";
  if (!b.endsWith("/")) b += "/";
  if (/<base\b/i.test(h)) return h;
  if (/<head\b[^>]*>/i.test(h)) {
    return h.replace(/<head\b[^>]*>/i, (m) => `${m}\n<base href="${b}">`);
  }
  return `<!doctype html><html><head><base href="${b}"></head>${h.includes("<body") ? "" : "<body>"
    }${h}${h.includes("</body>") ? "" : "</body>"}</html>`;
}

// Helper: normalize email → safe RTDB key
function makeSafeEmailKey(email) {
  return String(email || "").trim().toLowerCase().replace(/\./g, ",");
}


async function markDeleteEmailSentOnce(ticketId) {
  const ref = admin.database().ref(`tickets/${ticketId}/status/deleteEmailSent`);
  const tx = await ref.transaction((cur) => {
    if (cur === true) return; // abort -> already sent
    return true;              // first sender wins
  });
  return !!tx.committed;      // true only for the first sender
}


function _norm(v) {
  if (v == null) return "";
  const s = String(v).trim();
  if (!s) return "";
  if (/^(?:-|—|–|\.|,)+$/.test(s)) return "";
  if (/^select\b/i.test(s)) return "";
  if (/^\(none\)$/i.test(s)) return "";
  return s;
}
function groupIsEmpty(placeholders, keys) {
  return keys.every(k => _norm(placeholders[k]) === "");
}
function escapeRe(s) { return s.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&"); }
function removeBlockByMarkers(html, startMarker, endMarker) {
  const re = new RegExp(`${startMarker}[\\s\\S]*?${endMarker}`, "g");
  return html.replace(re, "");
}
function removeBlockIfVisuallyEmpty(h, start, end) {
  const re = new RegExp(`${escapeRe(start)}([\\s\\S]*?)${escapeRe(end)}`, "i");
  const m = h.match(re);
  if (!m) return h;
  const inner = m[1]
    .replace(/<[^>]*>/g, " ")
    .replace(/(?:On|At|Address):/gi, " ")
    .replace(/[-–·.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return inner ? h : h.replace(re, "");
}
function scrubSelectEventTypeLabels(html) {
  html = html.replace(/<h[1-6][^>]*>\s*Select:\s*Event\s*Type-(?:2|3)\s*<\/h[1-6]>/gi, "");
  html = html.replace(/<div[^>]*class=["'][^"']*\bcell\b[^"']*["'][^>]*>\s*Select:\s*Event\s*Type-(?:2|3)\s*(?:<br\s*\/?>|&nbsp;|\s)*<\/div>/gi, "");
  html = html.replace(/^[ \t]*Select:\s*Event\s*Type-(?:2|3)[ \t]*\r?\n?/gim, "");
  return html;
}
function stripOrphanLabels(h) {
  const labelRe = /(?:^|\n)\s*(?:On:|At:|Address:)\s*(?:<\/[^>]+>|\s|<br\s*\/?>|&nbsp;)*(?=\n|$)/gi;
  h = h.replace(labelRe, "");
  h = h.replace(/<p>\s*(?:&nbsp;|\s)*<\/p>/gi, "");
  h = h.replace(/<li>\s*<\/li>/gi, "");
  h = h.replace(/<div>\s*<\/div>/gi, "");
  h = h.replace(/(\r?\n){3,}/g, "\n\n");
  return h;
}
function purgeUnresolvedPlaceholders(h) {
  h = h.replace(/<([a-z0-9:-]+)([^>]*)>\s*{{[^}]+}}\s*<\/\1>/gi, "");
  h = h.replace(/<([a-z0-9:-]+)([^>]*)>\s*{{[^}]+}}\s*(?:[,.;:!?-]|\s|&nbsp;)*<\/\1>/gi, "");
  h = h.replace(/^\s*{{[^}]+}}\s*$/gm, "");
  h = h.replace(/{{[^}]+}}/g, "");
  return h;
}
function tidyShells(h) {
  let out = h;
  out = out.replace(/(?:On|At):\s*<br>\s*(?:[-–·.,\s]|<br>)*\s*(?=<\/div>)/gi, "");
  out = out.replace(/Address:\s*<br>\s*(?:[-–·.,\s]|<br>)*\s*(?=<\/div>)/gi, "");
  out = out.replace(/(?:<br>\s*){3,}/gi, "<br><br>");
  out = out.replace(/(<div class="cell">)\s*[-–·.,]*(\s*<br>)?/gi, "$1");
  out = out.replace(/[-–·.,\s]*(<\/div>)/gi, "$1");
  return out;
}
function sweepStrayLabels(html) {
  return html
    .replace(/^[ \t]*Select:\s*Event Type-2[ \t]*\r?\n?/gim, "")
    .replace(/^[ \t]*Select:\s*Event Type-3[ \t]*\r?\n?/gim, "")
    .replace(/^[ \t]*Address:\s*[\-–—.,\s]*\r?\n?/gim, "");
}


function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}








/**
 * Compute expiresAt from up to 3 events in form.events.
 * - Looks at ev.Date / ev.date / ev.dateTime
 * - Optionally combines with ev.Time / ev.time
 * - Takes the latest parsed date/time
 * - Adds 1 day
 * - Returns a timestamp in ms, or null if nothing is parseable.
 */
function computeExpiresAtFromEvents(form) {
  const events = Array.isArray(form?.events) ? form.events : [];
  if (!events.length) return null;

  let maxMs = 0;

  for (const ev of events) {
    if (!ev || typeof ev !== "object") continue;

    const dateStr = ev.Date || ev.date || ev.dateTime || null;
    const timeStr = ev.Time || ev.time || null;
    if (!dateStr) continue;

    let candidate = null;

    // Try date + time first
    if (timeStr) {
      const dt = new Date(`${dateStr} ${timeStr}`);
      if (!Number.isNaN(dt.getTime())) {
        candidate = dt;
      }
    }

    // Fallback: date only
    if (!candidate) {
      const d = new Date(dateStr);
      if (!Number.isNaN(d.getTime())) {
        candidate = d;
      }
    }

    if (!candidate) continue;

    const ms = candidate.getTime();
    if (ms > maxMs) maxMs = ms;
  }

  if (!maxMs) return null;

  const oneDayMs = 24 * 60 * 60 * 1000;
  return maxMs + oneDayMs; // last event + 1 day
}


function safeStr(v, fallback = "") {
  if (v == null) return fallback;
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  // never allow objects to become [object Object]
  return fallback || "";
}

async function notifyTicketDeleted({ ticketId, ticket, actorUid }) {
  const tid = safeStr(ticketId, "").trim();
  if (!tid) {
    console.warn("[deleteEmail] missing ticketId; skip");
    return;
  }

  const ownerEmail =
    safeStr(ticket?.ownerEmail, "") ||
    safeStr(ticket?.access?.ownerEmail, "") || // if you ever store it there
    "";

  const ownerUid = safeStr(ticket?.ownerUid, "");

  const subject = `Invitation deleted (withdrawn): ${tid}`;
  const whenIso = new Date().toISOString();

  const ownerLine = ownerEmail
    ? `${ownerEmail}${ownerUid ? ` (${ownerUid})` : ""}`
    : (ownerUid ? ownerUid : "(unknown / not stored)");

  const html = [
    `<p>Hello,</p>`,
    `<p>An invitation has been <strong>deleted (withdrawn)</strong> by the host.</p>`,
    `<ul>`,
    `<li><strong>Ticket:</strong> ${tid}</li>`,
    `<li><strong>Owner:</strong> ${ownerLine}</li>`,
    `<li><strong>Actor UID:</strong> ${safeStr(actorUid, "(unknown)")}</li>`,
    `<li><strong>Time:</strong> ${whenIso}</li>`,
    `</ul>`,
    `<p>Best regards,<br/>MySpecialInvitation backend</p>`,
  ].join("\n");

  // Send same email to BOTH: host + support
  const toList = [
    ownerEmail || null,
    "support@myspecialinvitation.com",
  ].filter(Boolean);

  await sendSupportEmailWithTimeout(
    { to: toList, subject, html },
    15000
  );

  console.log("[deleteEmail] sent:", tid, "→", toList.join(", "));
}

//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//:::::::::::::::::::::::Version2*************Google Solution Helpers***************:::::::::::::::::::::::::::
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//:::::::::::::sBegin startPdfJob (hostadmin entry)

/**Endpoint 1 — startPdfJob (HTTP, called by hostadmin.js)
Purpose: validate access, create job, enqueue first worker chunk.
Input:
ticketId
guestNames[] (or an integer if you generate names elsewhere)
token (the invitationToken or host auth token, depending on your access scheme)
Output:
jobId
What it does:
verifies ticket exists + token/host auth
writes pdfJobs/{jobId} initial payload
enqueues Cloud Task to runPdfJobChunk
 */
//const admin = require("firebase-admin");

//schedule the next chunk with delay + log task creation 
// This ensures start and continuation use the exact same code path.
/**
 * Enqueue a worker chunk (Gen2 Cloud Tasks → runPdfJobChunkV2).
 * - Deterministic task naming per {jobId,cursor} (idempotent enqueue)
 * - Payload carries {jobId, cursor, rendererId}
 * :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
 * Practical effect
    If a job pauses at the same cursor (quota_wait / retry / lock), 
    you can re-enqueue again in a later minute and it will succeed.
    You still get protection against spamming tasks for the same 
    cursor within the same minute. If you want an even stronger dedupe 
    window (e.g., per 30 seconds), we can change slot to 
    Math.floor(scheduleEpochSec / 30).
 * :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
 */
async function enqueueRunPdfChunk(jobId, cursor = 0, delaySeconds = 0, rendererId = "gasA") {
  const project = String(process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || "").trim();
  if (!project) throw new Error("Missing GCLOUD_PROJECT / GOOGLE_CLOUD_PROJECT");

  const location = String(process.env.TASKS_LOCATION || "europe-west1").trim();
  const queue = String(process.env.TASKS_QUEUE || "pdf-jobs-euw1").trim();
  const parent = tasks.queuePath(project, location, queue);

  const url = String(process.env.TASK_RUNPDF_URL || "").trim();
  if (!url) throw new Error("Missing TASK_RUNPDF_URL");

  const sa =
    String(process.env.TASKS_INVOKER_SA || "").trim() ||
    `cloud-tasks-invoker@${project}.iam.gserviceaccount.com`;

  const safeCursor = Math.max(0, Number(cursor) || 0);
  const rid = String(rendererId || "gasA").trim() || "gasA";
  const delaySec = Math.max(0, Number(delaySeconds) || 0);

  const payload = { jobId: String(jobId), cursor: safeCursor, rendererId: rid };
  const bodyB64 = Buffer.from(JSON.stringify(payload)).toString("base64");

  // IMPORTANT: task IDs must be unique (avoid ALREADY_EXISTS tombstones).
  // Keep jobId+cursor in the ID for traceability, but add a unique suffix.
  const uniq = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const taskId = `pdf-${jobId}-${safeCursor}-${uniq}`;
  const taskName = tasks.taskPath(project, location, queue, taskId);

  const task = {
    name: taskName,
    httpRequest: {
      httpMethod: "POST",
      url,
      headers: { "Content-Type": "application/json" },
      body: bodyB64,
      oidcToken: { serviceAccountEmail: sa, audience: url },
    },
  };

  if (delaySec > 0) {
    task.scheduleTime = { seconds: Math.floor(Date.now() / 1000) + delaySec };
  }

  const resp = await tasks.createTask({ parent, task });
  console.log(
    "[TASK] created:",
    resp?.name || taskName,
    "cursor:",
    safeCursor,
    "renderer:",
    rid,
    "delaySec:",
    delaySec
  );
  return resp;
}



async function syncPdfReadyStatusMirror_(ticketId) {
  const statusRef = admin.database().ref(`tickets/${ticketId}/status`);
  const statusSnap = await statusRef.get();
  const statusVal = statusSnap.val() || {};

  await statusRef.update({
    pdfReady: true,
    pdfReadyEmailSent: true,
    pdfReadyEmailSentAt:
      Number(statusVal.pdfReadyEmailSentAt || 0) > 0
        ? statusVal.pdfReadyEmailSentAt
        : admin.database.ServerValue.TIMESTAMP,
  });
}



//:::::::::::::::::::::::::::::End Sch...::::::::::::::::::::::::::::::::::

//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

// ---------------- Cloud Tasks enqueue helper (drop-in) ----------------

// IMPORTANT: For Gen2 you should call the Cloud Run URL (a.run.app), not cloudfunctions.net.
// You already store it in .env as TASK_RUNPDF_URL.
function runPdfWorkerUrl() {
  const u = String(process.env.TASK_RUNPDF_URL || "").trim();
  return u || taskUrl(); // fallback if you still keep taskUrl()
}

/**
 * Enqueue a worker chunk.
 * cursor is used ONLY for deterministic task naming (dedupe).
 * delaySeconds is optional (helps reduce “burst” effects).
 */

//::::::::::::::::::END:::::::::::::::::::::::::::::::::::::::



const { CloudTasksClient } = require("@google-cloud/tasks");
const tasks = new CloudTasksClient();

function queuePath() {
  const project = process.env.GCLOUD_PROJECT;
  const location = "europe-west1";
  const queue = "pdf-jobs-euw1";
  return tasks.queuePath(project, location, queue);
}

function taskUrl() {
  const u = process.env.TASK_RUNPDF_URL;
  if (!u) throw new Error("Missing TASK_RUNPDF_URL env var");
  return u;
}


// Canonical public origin for all links we send out (emails, redirects, etc.)
//::::::::::Migrated (see below)::::::::


//::::::::Works for GEN1 and GEN2::::::::::::::
const APP_ORIGIN = process.env.APP_ORIGIN || "https://www.myspecialinvitation.com";


function normalizeGuestsFromJob_(raw) {
  if (Array.isArray(raw)) return raw.map(v => String(v ?? "").trim()).filter(Boolean);
  if (!raw || typeof raw !== "object") return [];

  const keys = Object.keys(raw)
    .filter(k => /^\d+$/.test(k))
    .sort((a, b) => Number(a) - Number(b));

  return keys.map(k => String(raw[k] ?? "").trim()).filter(Boolean);
}

function arraysEqual_(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (String(a[i]) !== String(b[i])) return false;
  return true;
}

// Returns { firstMissing: -1 if complete, doneCount }
function computeMissingIndex_(resultsObj, requestedCount) {
  const results = (resultsObj && typeof resultsObj === "object") ? resultsObj : {};
  let doneCount = 0;
  let firstMissing = -1;

  for (let i = 0; i < requestedCount; i++) {
    const r = results[String(i)];
    const isDone = r && r.status === "done" && r.pdfFileId;
    if (isDone) doneCount++;
    else if (firstMissing === -1) firstMissing = i;
  }
  return { firstMissing, doneCount };
}



exports.startPdfJobV2 = onRequestV2(
  {
    secrets: [MSI_PDF_SECRET],
    memory: "1GiB",
    timeoutSeconds: 120,
  },
  async (req, res) => {
    if (applyCors_(req, res)) return;

        try {
      await requireValidAppCheck_(req);

      const { ticketId, guestNames } = req.body || {};
      if (!ticketId) return res.status(400).json({ error: "ticketId required" });

      // ✅ HostAdmin auth (Bearer)
      const authUid = await requireAuthUid(req);

      // 1) Load ticket
      const tSnap = await admin.database().ref(`tickets/${ticketId}`).get();
      if (!tSnap.exists()) return res.status(404).json({ error: "Ticket not found" });



      const tVal = tSnap.val() || {};
      const access = tVal?.access || {};

      // ✅ Owner check first
      if (!tVal?.ownerUid || tVal.ownerUid !== authUid) {
        return res.status(403).json({
          ok: false,
          error: "Not allowed",
        });
      }


      // Stop host-side restart loops for both the canonical support state
      // and older terminal error records.
      const existingPdfState = tVal?.pdf || {};
      const existingPublicStatus = String(
        existingPdfState.publicStatus || ""
      ).trim().toLowerCase();
      const existingPdfStatus = String(
        existingPdfState.status || ""
      ).trim().toLowerCase();
      const existingJobStatus = String(
        existingPdfState.jobStatus || ""
      ).trim().toLowerCase();

      const canonicalSupportRequired =
        existingPublicStatus === "support_required" &&
        existingPdfState.canRetry === false;

      const legacyTerminalPdfError =
        existingPdfStatus === "error" &&
        ["error", "incomplete"].includes(existingJobStatus);

      if (canonicalSupportRequired || legacyTerminalPdfError) {
        const supportJobId = String(
          existingPdfState.latestJobId || "UNKNOWN"
        ).trim() || "UNKNOWN";

        let supportCode = String(
          existingPdfState.supportCode ||
          buildPdfSupportCode_(ticketId, supportJobId)
        ).trim();

        let publicError = String(
          existingPdfState.publicError ||
          buildPdfPublicFailureMessage_(supportCode)
        ).trim();

        if (!canonicalSupportRequired) {
          try {
            const promoted = await markPdfFailureSupportRequired_({
              ticketId,
              jobId: supportJobId,
              rendererId: existingPdfState.rendererId || "gasA",
              technicalError:
                existingPdfState.lastError ||
                "Existing PDF job was found in a terminal error state.",
              ticket: tVal,
              jobStatus: existingJobStatus || "error",
            });

            supportCode = promoted.supportCode;
            publicError = promoted.publicError;
          } catch (promotionError) {
            console.error(
              "[startPdfJobV2] legacy failure promotion failed:",
              promotionError?.stack || String(promotionError)
            );

            await admin.database().ref(`tickets/${ticketId}/pdf`).update({
              publicStatus: "support_required",
              canRetry: false,
              publicError,
              supportCode,
              supportContact: getPdfSupportEmail_(),
              supportRequestedAt: Date.now(),
              updatedAt: Date.now(),
            });
          }
        }

        return res.status(409).json({
          ok: false,
          error: publicError,
          publicError,
          code: "pdf_support_required",
          supportCode,
        });
      }

      // ✅ PDF/QR purchase gate after owner is verified
      const purchasedPdfQrQuantity =
        Number(tVal?.commercial?.pdfQrQuantity || 0) ||
        Number(tVal?.pdfQrQuantity || 0) ||
        Number(tVal?.billableTicketQuantity || 0) ||
        0;

      if (purchasedPdfQrQuantity <= 0) {
        return res.status(402).json({
          ok: false,
          error: "PDF/QR tickets were not purchased for this digital-only invitation.",
          code: "pdf_qr_not_purchased",
        });
      }

      // ✅ Paid-only
      const paymentStatus = String(access.paymentStatus || "").toLowerCase().trim();
      if (!isPaidStatus_(paymentStatus)) {
        console.log("[PAYMENT]", { ticketId, paymentStatus, access: access || {} });
        return res.status(402).json({ error: "Payment required", paymentStatus });
      }

      // ✅ Require merged HTML (stable Section 1)
      const invitationUrl = String(tVal?.assets?.invitationUrl || "").trim();
      const invitationPath = String(tVal?.assets?.invitationPath || "").trim();
      if (!invitationUrl && !invitationPath) {

        return res.status(409).json({ error: "No merged invitation HTML found. Run mergeAndPublishV2 first." });
      }

      // Build URL for html→png screenshot
      let section1SourceUrl = invitationUrl;
      if (!section1SourceUrl && invitationPath) {
        const bucketName = admin.storage().bucket().name;
        section1SourceUrl = `https://storage.googleapis.com/${bucketName}/${invitationPath.replace(/^\/+/, "")}`;
      }

      // ---------------- Guests resolution (request wins, else ticket) ----------------
      const form = tVal?.form || {};
      const fromReq = Array.isArray(guestNames) && guestNames.length > 0;
      const fromTicket = Array.isArray(form.guestList) ? form.guestList : [];

      const guestsResolved = (fromReq ? guestNames : fromTicket)
        .map(v => String(v ?? "").trim())
        .filter(Boolean);

      if (guestsResolved.length === 0) {
        return res.status(400).json({ error: "No guest names provided and ticket has no form.guestList[]" });
      }

      if (guestsResolved.length !== purchasedPdfQrQuantity) {
        return res.status(409).json({
          ok: false,
          error:
            `PDF/QR ticket quantity mismatch. Purchased: ${purchasedPdfQrQuantity}, ` +
            `guest names available: ${guestsResolved.length}.`,
          code: "pdf_qr_quantity_guest_mismatch",
        });
      }

      const guestsClean = guestsResolved.slice();

      // ==================== POLICY: resume/repair existing job ====================
      const ticketPdfRef = admin.database().ref(`tickets/${ticketId}/pdf`);
      const pdfSnap = await ticketPdfRef.get();
      const pdf = pdfSnap.val() || {};

      let exRendererId = String(pdf?.rendererId || "gasA").trim() || "gasA";
      const latestJobId = String(pdf?.latestJobId || "").trim();

      if (latestJobId) {
        const exRef = admin.database().ref(`pdfJobs/${latestJobId}`);
        const exSnap = await exRef.get();

        if (exSnap.exists()) {
          const ex = exSnap.val() || {};
          exRendererId = String(ex?.rendererId || exRendererId || "gasA").trim() || "gasA";

          const exStatus = String(ex?.status || "").trim();
          const exMode = String(ex?.mode || "").trim();

          const exGuests = normalizeGuestsFromJob_(ex?.guests);
          const requestedCount = Number(ex?.requestedCount ?? exGuests.length ?? 0);

          if (fromReq && exGuests.length > 0 && guestsClean.length > 0 && !arraysEqual_(guestsClean, exGuests)) {
            return res.status(409).json({
              error: "PDF regeneration blocked: request guestNames differs from existing job. Create a new ticket if edits are required.",
              latestJobId,
            });
          }

          if (["queued", "running", "deferred", "quota_wait"].includes(exStatus)) {
            const cursorToRun = Number(ex.cursor || 0);
            const nextRunAt = Number(ex.nextRunAt || 0);

            let delaySec = 0;
            if ((exMode === "quota_wait" || exMode === "deferred") && nextRunAt && nextRunAt > Date.now()) {
              delaySec = Math.max(5, Math.ceil((nextRunAt - Date.now()) / 1000));
            }

            await ticketPdfRef.update({
              latestJobId,
              rendererId: exRendererId,
              status: exStatus === "quota_wait" ? "quota_wait" : (exStatus === "deferred" ? "deferred" : "running"),
              jobStatus: exStatus,
              nextRunAt: nextRunAt || 0,
              requestedCount,
              doneCount: Number(ex.doneCount || 0),
              errorCount: Number(ex.errorCount || 0),
              updatedAt: Date.now(),
            });

            await enqueueRunPdfChunk(latestJobId, cursorToRun, delaySec, exRendererId);

            return res.json({
              jobId: latestJobId,
              rendererId: exRendererId,
              reused: true,
              resumed: true,
              status: exStatus,
              nextRunAt: nextRunAt || 0,
              cursor: cursorToRun,
            });
          }

          if (requestedCount > 0) {
            const { firstMissing, doneCount } = computeMissingIndex_(ex.results || {}, requestedCount);
            if (firstMissing === -1 && exStatus === "done") {
              await ticketPdfRef.update({
                latestJobId,
                rendererId: exRendererId,
                status: "ready",
                jobStatus: "done",
                requestedCount,
                doneCount: requestedCount,
                errorCount: Number(ex.errorCount || 0),
                nextRunAt: 0,
                updatedAt: Date.now(),
                readyAt: Date.now(),
              });
              return res.json({ jobId: latestJobId, rendererId: exRendererId, reused: true, alreadyReady: true });
            }

            const cursorToRun = firstMissing >= 0 ? firstMissing : Number(ex.cursor || 0);
            const exImmediateLimit = Number(ex.immediateLimit ?? 10);
            const repairMode = cursorToRun >= exImmediateLimit ? "deferred" : "immediate";

            await exRef.update({ cursor: cursorToRun, status: "queued", mode: repairMode, nextRunAt: 0 });

            await ticketPdfRef.update({
              latestJobId,
              rendererId: exRendererId,
              status: "running",
              jobStatus: "queued",
              nextRunAt: 0,
              requestedCount,
              doneCount,
              errorCount: Number(ex.errorCount || 0),
              updatedAt: Date.now(),
            });

            await enqueueRunPdfChunk(latestJobId, cursorToRun, 0, exRendererId);

            return res.json({ jobId: latestJobId, rendererId: exRendererId, reused: true, repaired: true, cursor: cursorToRun });
          }
        }

        // dangling pointer → clear and create new job
        await ticketPdfRef.update({ latestJobId: null, updatedAt: Date.now() });


        if (exSnap.exists()) {
          const ex = exSnap.val() || {};
          exRendererId = String(ex?.rendererId || exRendererId || "gasA").trim() || "gasA";
        }

        // ✅ OPTIONAL: force reseed Section1 for an existing job (HostAdmin only)
        const forceReseed = !!req.body?.forceReseedSection1;



        if (forceReseed) {
          // Build section1SourceUrl earlier in startPdfJobV2 (from assets.invitationUrl/path)
          const seed = normalizeB64_(await renderSection1PngBase64FromInvite_(section1SourceUrl));

          if (!seed) {
            return res.status(502).json({
              error: "SECTION1 render returned empty (check HTML2PNG_URL + selector + public access).",
              section1SourceUrl,
            });
          }

          // Reset seed state on BOTH job and ticket so next chunk sends section1PngBase64 once
          await exRef.update({
            updatedAt: Date.now(),
          });

          await ticketPdfRef.update({
            updatedAt: Date.now(),
          });

        }

      }


      // ---------------- Create new job ----------------
      const jobId = `J-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const jobRef = admin.database().ref(`pdfJobs/${jobId}`);

      // ✅ reset “PDF ready email sent” for this new job run
      await admin.database().ref(`tickets/${ticketId}/status`).update({
        pdfReadyEmailSent: false,
        pdfReadyEmailSentAt: 0,
        pdfReadyEmailResetAt: admin.database.ServerValue.TIMESTAMP,
      });

      const deferDelaySeconds = 15 * 60;

      const pick = await pickRendererForJob_();
      const rendererId = String(pick?.rid || "gasA").trim() || "gasA";

      const desiredImmediate = Math.min(10, guestsClean.length);
      const remainingSoft = Math.max(0, Number(pick?.remainingSoft ?? 0));
      const immediateLimit = Math.min(desiredImmediate, remainingSoft);

      let status = "queued";
      let mode = "immediate";
      let nextRunAt = 0;

      if (immediateLimit <= 0) {
        status = "quota_wait";
        mode = "quota_wait";
        nextRunAt = Math.max(Number(pick?.nextResetAt || 0), Date.now() + 60 * 60 * 1000);
      }


      const payload = {
        rendererId,
        ticketId,
        status,
        mode,
        immediateLimit,
        deferDelaySeconds,
        nextRunAt,
        createdAt: Date.now(),
        requestedCount: guestsClean.length,
        doneCount: 0,
        errorCount: 0,
        cursor: 0,
        chunkSize: 4,
        guests: guestsClean,
        lock: { owner: null, expiresAt: 0 },
        results: {},
      };

      await jobRef.set(payload);

      await ticketPdfRef.update({
        latestJobId: jobId,
        rendererId,
        status: status === "quota_wait" ? "quota_wait" : "queued",
        jobStatus: status,
        requestedCount: payload.requestedCount,
        doneCount: 0,
        errorCount: 0,
        nextRunAt: payload.nextRunAt || 0,
        updatedAt: Date.now(),

      });

      const delaySec = status === "quota_wait" ? Math.max(5, Math.ceil((nextRunAt - Date.now()) / 1000)) : 0;
      await enqueueRunPdfChunk(jobId, 0, delaySec, rendererId);

      return res.json({
        jobId,
        rendererId,
        plan: {
          immediateCount: immediateLimit,
          deferredCount: Math.max(0, guestsClean.length - immediateLimit),
          status,
          nextRunAt,
        },
      });
        } catch (e) {
      const status = Number(e?.statusCode || e?.status || 0);
      const msg = String(e?.message || e);

      if (status === 401 || status === 403) {
        return res.status(status).json({ error: msg });
      }

      // Important: requireAuthUid throws -> this returns 401-style responses, not "Invalid token"
      if (msg.includes("Missing Authorization")) {
        return res.status(401).json({ error: msg });
      }

      if (msg.includes("Invalid auth token")) {
        return res.status(401).json({ error: msg });
      }

      console.log("[startPdfJobV2] error:", e?.stack || msg);
      return res.status(500).json({ error: msg });
    }
  }
);
// ==================== END POLICY BLOCK ====================
// ===================startPdfJobV2===============================

//XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX:::END:::::::Beginning of Block Policy:::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
//%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%


function buildPrvtInviteUrl({ appOrigin, ticketId, guestName, token, tVal }) {
  const candidate = String(tVal?.assets?.invitationUrl || "").trim();

  // Only accept the stored URL if it really points to the invite page (NOT storage).
  const looksLikeInvitePage =
    candidate.includes("/invite/prvt-invite.html") || candidate.includes("prvt-invite.html");

  const base = looksLikeInvitePage ? candidate : `${appOrigin}/invite/prvt-invite.html`;

  // Use URL to safely set/override query params
  const u = new URL(base, appOrigin);
  u.searchParams.set("ticket", ticketId);
  u.searchParams.set("guest", guestName);
  if (token) u.searchParams.set("token", token);

  return u.toString();
}


exports.reconcilePdfJobV2 = onRequestV2(
  { region: "europe-west1", timeoutSeconds: 300 },
  async (req, res) => {
    if (applyCors_(req, res)) return;

    try {
      const body =
        typeof req.body === "string"
          ? JSON.parse(req.body || "{}")
          : (req.body || {});

      const ticketId = String(body.ticketId || "").trim();
      const jobId = String(body.jobId || "").trim();

      if (!ticketId || !jobId) {
        return res.status(400).json({
          ok: false,
          error: "ticketId and jobId are required",
        });
      }

      const ticketPdfRef = admin.database().ref(`tickets/${ticketId}/pdf`);
      const jobRef = admin.database().ref(`pdfJobs/${jobId}`);

      const jobSnap = await jobRef.get();
      if (!jobSnap.exists()) {
        return res.status(404).json({
          ok: false,
          error: "PDF job not found",
        });
      }

      const job = jobSnap.val() || {};
      const rendererId = String(job.rendererId || "gasA");

      const requestedCount = Number(
        job.requestedCount ||
        (Array.isArray(job.guests) ? job.guests.length : 0)
      );

      const readyOk = await finalizeTicketPdfState_(
        ticketPdfRef,
        jobRef,
        ticketId,
        jobId,
        rendererId,
        requestedCount
      );

      if (readyOk) {
        await admin.database().ref(`tickets/${ticketId}/access`).transaction((cur) => {
          cur = cur || {};

          return {
            ...cur,
            isFinalized: true,
            finalizedAt: Date.now(),
            finalizedReason: "pdf_ready_reconciled",
            finalizedJobId: jobId,
          };
        });

        const shouldSend = await markPdfReadyEmailSentOnce(ticketId);

        if (shouldSend) {
          try {
            const tSnap2 = await admin.database().ref(`tickets/${ticketId}`).get();
            const tVal2 = tSnap2.val() || {};

            const folderLink = String(
              tVal2?.pdf?.drive?.ticketFolderLink ||
              tVal2?.pdf?.folderLinkUsed ||
              tVal2?.pdf?.driveFolderLink ||
              ""
            ).trim();

            if (!folderLink) {
              throw new Error("folderLink missing");
            }

            await notifyHostPdfsReadyFolderOnly_({
              ticketId,
              tVal: tVal2,
              folderLink,
            });

            await syncPdfReadyStatusMirror_(ticketId);
          } catch (e) {
            console.warn(
              "[pdfReadyEmail] failed; will allow retry",
              ticketId,
              String(e?.message || e)
            );

            await admin.database().ref(`tickets/${ticketId}/status`).update({
              pdfReadyEmailSent: false,
              pdfReadyEmailSentAt: 0,
            });
          }
        } else {
          // Email was already marked sent from a previous successful run.
          // Repair/align stale status fields such as:
          // - pdfReady = false
          // - pdfReadyEmailSentAt = 0
          await syncPdfReadyStatusMirror_(ticketId);
        }

        const pdfSnap = await ticketPdfRef.get();
        const pdfVal = pdfSnap.val() || {};

        return res.status(200).json({
          ok: true,
          ready: true,
          ticketId,
          jobId,
          driveVerifiedCount: Number(pdfVal.driveVerifiedCount || 0),
          driveExpectedCount: Number(pdfVal.driveExpectedCount || 0),
          folderIdUsed: pdfVal.folderIdUsed || null,
          folderLinkUsed: pdfVal.folderLinkUsed || null,
          candidateFolderIds: pdfVal.candidateFolderIds || [],
          fileNameSamples: pdfVal.fileNameSamples || [],
        });
      }

      const pdfSnap = await ticketPdfRef.get();
      const pdfVal = pdfSnap.val() || {};

      return res.status(200).json({
        ok: true,
        ready: false,
        ticketId,
        jobId,
        driveVerifiedCount: Number(pdfVal.driveVerifiedCount || 0),
        driveExpectedCount: Number(pdfVal.driveExpectedCount || 0),
        missingPdfCount: Number(pdfVal.missingPdfCount || 0),
        missingPdfExamples: pdfVal.missingPdfExamples || [],

        folderIdUsed: pdfVal.folderIdUsed || null,
        folderLinkUsed: pdfVal.folderLinkUsed || null,
        candidateFolderIds: pdfVal.candidateFolderIds || [],
        fileNameSamples: pdfVal.fileNameSamples || [],

        lastError: pdfVal.lastError || null,
      });
    } catch (e) {
      console.error("[reconcilePdfJobV2] failed:", e);

      return res.status(500).json({
        ok: false,
        error: String(e?.message || e),
      });
    }
  }
);

//::::::::::this calls  Apps Script Web App
//::::::::::This is the intended v2 design: Cloud Function → 
//::::::::::Apps Script “PDF Overlay Renderer” → returns PDF bytes.


/**
 * renderInvitationPdfBuffer_SLIDES 2026-01-31 v2.1-folder-enforced
 * - Builds QR PNG (base64) in Cloud Function
 * - Passes event fields + note placeholders
 * - Forces GAS output folder via outputFolderId
 * - Sends secret in BODY as: secret: msiSecret  (per your rule)
 * - Uses GAS_URL variable (per your rule)
 *
 * Expects GAS JSON:
 * { ok:true, pdfFileId, webViewLink, downloadLink, debug?: {...} }
 */
/**
 * renderInvitationPdfBuffer_SLIDES 2026-02-01 v2.2
 * Fixes:
 * - defines msiSecret in-scope (prevents "msiSecret is not defined")
 * - always passes outputFolderId to GAS
 * - logs GAS_URL + gasVersion/debug if returned
 */

// functions/index.js
// Replace your entire renderInvitationPdfBuffer_SLIDES() with this version.

async function renderInvitationPdfBuffer_SLIDES({
  ticketId,
  guestName,
  rendererId = "gasA",
  tVal,
  jobId,
  index,

  // passed from runPdfJobChunkV2
  outputFolderId,
  subFolderName,
  filename,


  //section1PngBase64 = "",

  // optional
  qrPngBase64,
  hostEmail = "",
  shareRole = "writer",
  // ✅ new
  inviteTitle,
  bg1,
  bg2,
  hero,
}) {
  // ---------- Config ----------
  const GAS_URL = await getRendererEndpointUrl_(rendererId);
  if (!GAS_URL) throw new Error(`Missing endpointUrl for renderer: ${rendererId}`);

  const msiSecret =
    typeof MSI_PDF_SECRET?.value === "function" ? MSI_PDF_SECRET.value() : "";

  console.log("[PDF] rendererId:", rendererId);
  console.log("[PDF] MSI_PDF_SECRET len:", msiSecret ? msiSecret.length : 0);
  console.log("[PDF] GAS_URL:", GAS_URL);

  // ---------- Ticket data ----------
  const form = tVal?.form || {};
  const access = tVal?.access || {};
  const assets = tVal?.assets || {};

  // ---------- Deterministic token (QR + auditing) ----------
  const ticketToken = String(access?.invitationToken || "").trim();
  if (!ticketToken) throw new Error(`Missing access.invitationToken for ticket ${ticketId}`);

  // ---------- Host Name (section2 requirement: blank) ----------
  const hostName = "";

  // ---------- Event type ----------
  const eventType = String(
    form.eventType ||
    form.EventType ||
    tVal?.invitationType ||
    form.type ||
    "Invitation"
  ).trim();

  // ---------- Primary event (Event 1) ----------
  const pick = (obj, ...keys) => {
    if (!obj || typeof obj !== "object") return "";
    for (const k of keys) {
      const v = obj[k];
      if (v != null && String(v).trim() !== "") return String(v).trim();
    }
    return "";
  };

  const e1 = (Array.isArray(form?.events) && form.events[0]) || form?.event1 || {};
  const eventDate = pick(e1, "Date", "date");
  const eventTime = pick(e1, "Time", "time");
  const eventDateTime = [eventDate, eventTime].filter(Boolean).join(" ");

  const eventCountry = pick(e1, "Country", "country");
  const eventCity = pick(e1, "City", "city");
  const eventAddress = pick(e1, "Address", "address", "location");

  const eventNote = "Please visit the event website (QR) to see full details.";

  // ---------- Build canonical invite URL ----------
  const appOrigin = String(process.env.APP_ORIGIN || "https://www.myspecialinvitation.com").replace(/\/+$/, "");
  const candidate = String(assets?.invitationUrl || assets?.invitePageUrl || "").trim();

  const looksLikeInvitePage =
    /prvt-invite\.html/i.test(candidate) || /\/invite\//i.test(candidate);

  const base = looksLikeInvitePage
    ? candidate.split("#")[0].split("?")[0]
    : `${appOrigin}/invite/prvt-invite.html`;

  const inviteUrlObj = new URL(base);
  inviteUrlObj.searchParams.set("ticket", ticketId);
  inviteUrlObj.searchParams.set("guest", guestName);
  inviteUrlObj.searchParams.set("token", ticketToken);

  const inviteUrl = inviteUrlObj.toString();
  console.log("[PDF] QR url:", inviteUrl);

  // ---------- QR (base64 only; strip prefix if present) ----------
  const stripPngPrefix = (s) => String(s || "").replace(/^data:image\/png;base64,/, "").trim();

  let finalQrPngBase64 = qrPngBase64 ? stripPngPrefix(qrPngBase64) : "";
  if (!finalQrPngBase64) {
    const qrData = await makeQrPngBase64(inviteUrl);
    finalQrPngBase64 = stripPngPrefix(qrData);
  }
  if (!finalQrPngBase64) throw new Error("QR generation produced empty qrPngBase64");

  // ---------- Folder + file naming ----------
  const outFolder = String(outputFolderId || process.env.PDF_OUTPUT_FOLDER_ID || "").trim();
  if (!outFolder) throw new Error("Missing PDF_OUTPUT_FOLDER_ID (or outputFolderId param)");

  const subFolder = String(subFolderName || ticketId).trim();
  if (!subFolder) throw new Error("Missing subFolderName (or ticketId)");

  const finalFilename =
    filename ||
    `${safeFilePart(guestName)}_${ticketId}_p${String(index + 1).padStart(2, "0")}.pdf`;


  //const inviteTitle = computeInviteTitle_(tVal);







  // ---------- Payload to GAS ----------
  // Replacement: define seeding rule + value ONCE, in the same scope as payload

  // NOTE: use your REAL section1 screenshot base64 variable here (NOT finalQrPngBase64)

  // Define once
  const hostEmailResolved = String(tVal?.ownerEmail || tVal?.access?.ownerEmail || "").trim();
  const shareRoleResolved = "reader"; // or "writer" if you really want edit rights

  const payload = {
    ticketId,
    guestName,

    hostName,
    eventType,
    eventDateTime,
    eventCountry,
    eventCity,
    eventAddress,
    eventNote,

    token: ticketToken,
    inviteUrl,
    qrPngBase64: finalQrPngBase64,


    outputFolderId: outFolder,
    subFolderName: subFolder,
    filename: finalFilename,

    hostEmail: hostEmailResolved,
    shareRole: shareRoleResolved,

    jobId,
    index,

    // ✅ NEW Section1 composition fields
    inviteTitle,
    ...(bg1.b64 ? { frameBg1Base64: bg1.b64, frameBg1Mime: bg1.mime } : {}),
    ...(bg2.b64 ? { frameBg2Base64: bg2.b64, frameBg2Mime: bg2.mime } : {}),
    ...(hero.b64 ? { heroImgBase64: hero.b64, heroImgMime: hero.mime } : {}),

    secret: msiSecret,
  };

  // ---------- Call GAS ----------
  const resp = await fetch(GAS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(msiSecret ? { "X-MSI-SECRET": msiSecret } : {}),
    },
    body: JSON.stringify(payload),
  });

  const text = await resp.text();
  console.log("[GAS status]", resp.status);


  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`GAS returned non-JSON: ${String(text).slice(0, 200)}`);
  }

  console.log("[GAS gasVersion]", data?.gasVersion);
  console.log("[GAS debug]", data?.debug);

  if (!data?.ok) throw new Error(`GAS error: ${data?.error || "unknown"}`);
  if (!data?.pdfFileId) throw new Error(`GAS missing pdfFileId: ${String(text).slice(0, 300)}`);

  return {
    pdfFileId: data.pdfFileId,
    webViewLink: data.webViewLink,
    downloadLink: data.downloadLink,
    ticketFolderId: data.ticketFolderId || null,
    ticketFolderLink: data.ticketFolderLink || null,
  };
}

function expectedPdfSuffixForIndex_(ticketId, index) {
  return `_${String(ticketId || "").toLowerCase()}_p${String(index + 1).padStart(2, "0")}.pdf`;
}

function findDrivePdfMatch_(files, expectedName, ticketId, index) {
  const exact = normalizeDrivePdfName_(expectedName);
  const suffix = expectedPdfSuffixForIndex_(ticketId, index);

  const exactHit = files.find(f => normalizeDrivePdfName_(f.name) === exact);
  if (exactHit) return exactHit;

  // Fallback for older/variant filename prefixes:
  // e.g. guest-name changed but _T-xxx_p05.pdf still identifies the intended slot.
  const candidates = files
    .filter(f => normalizeDrivePdfName_(f.name).endsWith(suffix))
    .sort((a, b) => String(b.modifiedTime || "").localeCompare(String(a.modifiedTime || "")));

  return candidates[0] || null;
}







//This reconciliation does not care whether a RTDB result row says error. 
// It asks the deterministic question: does the expected file exist in Drive?

function normalizeDrivePdfName_(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function expectedPdfFilenameForGuest_(guestName, ticketId, index) {
  return `${safeFilePart(guestName)}_${ticketId}_p${String(index + 1).padStart(2, "0")}.pdf`;
}

async function listPdfFilesInDriveFolder_(folderId) {
  if (!folderId) return [];

  const drive = await getDriveClientForPdf_();

  const files = [];
  let pageToken = null;

  do {
    const resp = await drive.files.list({
      q:
        `'${folderId}' in parents ` +
        `and trashed = false ` +
        `and mimeType = 'application/pdf'`,
      fields: "nextPageToken, files(id, name, webViewLink, webContentLink, modifiedTime)",
      pageSize: 1000,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
      pageToken,
    });

    files.push(...(resp.data.files || []));
    pageToken = resp.data.nextPageToken || null;
  } while (pageToken);

  return files;
}

//parse folder ID from Drive folder link
function extractDriveFolderIdFromLink_(link) {
  const s = String(link || "").trim();
  if (!s) return "";

  // https://drive.google.com/drive/folders/<folderId>
  let m = s.match(/\/folders\/([^/?#]+)/i);
  if (m && m[1]) return decodeURIComponent(m[1]);

  // fallback: ?id=<folderId>
  m = s.match(/[?&]id=([^&#]+)/i);
  if (m && m[1]) return decodeURIComponent(m[1]);

  return "";
}


/*
Current logic:
  trust only ticket.pdf.drive.ticketFolderId/link

New logic:
  try ticket folder ID/link
  try job-level folder ID/link
  try result-level folder ID/link
  infer parent folder from existing pdfFileId
  choose folder with the highest number of matches
*/
async function reconcilePdfJobAgainstDrive_({ ticketId, jobRef, tVal, requestedCount }) {
  const jobSnap = await jobRef.get();
  const job = jobSnap.val() || {};

  const guests = normalizeGuests_(job.guests || tVal?.form?.guestList || []);
  const expectedGuests = guests.slice(0, requestedCount);

  const candidateFolderIds = await collectCandidatePdfFolderIds_({ tVal, job });

  let best = {
    ok: false,
    folderId: "",
    folderLink: String(tVal?.pdf?.drive?.ticketFolderLink || tVal?.pdf?.driveFolderLink || "").trim(),
    actualCount: 0,
    expectedCount: expectedGuests.length,
    missing: expectedGuests.map((guestName, index) => ({
      index,
      guestName,
      expectedName: expectedPdfFilenameForGuest_(guestName, ticketId, index),
    })),
    matched: [],
    files: [],
    fileNameSamples: [],
    candidateFolderIds,
  };

  for (const folderId of candidateFolderIds) {
    let files = [];

    try {
      files = await listPdfFilesInDriveFolder_(folderId);
    } catch (e) {
      console.warn("[PDF reconcile] folder list failed:", {
        ticketId,
        folderId,
        error: String(e?.message || e),
      });
      continue;
    }

    const missing = [];
    const matched = [];

    expectedGuests.forEach((guestName, index) => {
      const expectedName = expectedPdfFilenameForGuest_(guestName, ticketId, index);
      const hit = findDrivePdfMatch_(files, expectedName, ticketId, index);

      if (hit) {
        matched.push({
          index,
          guestName,
          expectedName,
          fileId: hit.id,
          actualName: hit.name || null,
          webViewLink: hit.webViewLink || null,
          downloadLink: hit.webContentLink || null,
        });
      } else {
        missing.push({
          index,
          guestName,
          expectedName,
        });
      }
    });

    const current = {
      ok: expectedGuests.length > 0 && missing.length === 0,
      folderId,
      folderLink: `https://drive.google.com/drive/folders/${folderId}`,
      actualCount: matched.length,
      expectedCount: expectedGuests.length,
      missing,
      matched,
      files,
      fileNameSamples: files.slice(0, 10).map(f => f.name),
      candidateFolderIds,
    };

    // Perfect match: return immediately.
    if (current.ok) return current;

    // Otherwise keep the best folder for diagnostics.
    if (current.actualCount > best.actualCount) {
      best = current;
    }
  }

  return best;
}
//::::::::::::::::::::End:::::::::::::::::::::::::::::::

// ---------------------------------------------------------
// Gmail helper (simple, local JSON, no Secret Manager)
// ---------------------------------------------------------



//:::::::::::::Begin runPdfJobChunk (worker)

/**Endpoint 2 — runPdfJobChunk (HTTP, called only by Cloud Tasks)
Purpose: process the next slice cursor..cursor+chunkSize-1, persist results, enqueue next chunk until done.
Critical requirements:
idempotent: if the same chunk runs twice, results do not duplicate.
leases/locks: only one worker processes a job at a time.
 */



/**
 * runPdfJobChunk 2026-01-29 v2-slides-json
 * - Uses Apps Script "PDF Overlay Renderer" that returns JSON:
 *   { ok:true, pdfFileId, webViewLink, downloadLink }
 * - Writes results into RTDB pdfJobs/{jobId}/results/{i}
 * - No pdfBuffer / no uploadPdfToTicketFolder.
 */

function normalizeGuests_(raw) {
  if (Array.isArray(raw)) {
    return raw.map(v => String(v ?? "").trim()).filter(Boolean);
  }
  if (!raw || typeof raw !== "object") return [];

  // If stored as object with numeric keys (and possibly stray keys), rebuild array from numeric keys only
  const keys = Object.keys(raw)
    .filter(k => /^\d+$/.test(k))
    .sort((a, b) => Number(a) - Number(b));

  return keys.map(k => String(raw[k] ?? "").trim()).filter(Boolean);
}

///::::::::derive folder ID from existing PDF file IDs:::::::
//backend can ask Drive: Which folder is this PDF file inside?
//::::: Then it can reconcile against that parent folder.

function uniqNonEmpty_(arr) {
  return Array.from(
    new Set(
      (arr || [])
        .map(x => String(x || "").trim())
        .filter(Boolean)
    )
  );
}

async function getDriveParentFolderIdsForFile_(fileId) {
  const id = String(fileId || "").trim();
  if (!id) return [];

  const drive = await getDriveClientForPdf_();

  const resp = await drive.files.get({
    fileId: id,
    fields: "id, name, parents",
    supportsAllDrives: true,
  });

  return Array.isArray(resp?.data?.parents) ? resp.data.parents : [];
}

async function collectCandidatePdfFolderIds_({ tVal, job }) {
  const pdf = tVal?.pdf || {};
  const drive = pdf?.drive || {};
  const results = job?.results || {};

  const rows = Object.values(results || {}).filter(Boolean);

  const folderLinks = [
    drive.ticketFolderLink,
    pdf.driveFolderLink,

    // ✅ Important: diagnostics written by reconciliation
    pdf.folderLinkUsed,

    job.ticketFolderLink,
    ...rows.map(r => r.ticketFolderLink),
  ];

  const directIds = [
    drive.ticketFolderId,
    pdf.ticketFolderId,

    // ✅ Important: diagnostics written by reconciliation
    pdf.folderIdUsed,

    job.ticketFolderId,
    ...rows.map(r => r.ticketFolderId),
    ...folderLinks.map(extractDriveFolderIdFromLink_),
  ];

  const parentIds = [];

  const pdfFileIds = rows
    .filter(r => String(r?.status || "").toLowerCase() === "done" && r?.pdfFileId)
    .map(r => r.pdfFileId)
    .slice(0, 5);

  for (const fileId of pdfFileIds) {
    try {
      const parents = await getDriveParentFolderIdsForFile_(fileId);
      parentIds.push(...parents);
    } catch (e) {
      console.warn("[PDF reconcile] could not read parents for pdfFileId:", {
        fileId,
        error: String(e?.message || e),
      });
    }
  }

  return uniqNonEmpty_([...directIds, ...parentIds]);
}

///////End::::::::::::::::::::::::::::::::::::::::






/*
This (finalizeTicketPdfState_) solves your exact case
Your ticket 2 had:

RTDB: done=99/100, errors=1
Drive: apparently 100 PDFs exist

With the patched function:

Drive reconciliation finds 100/100 expected files
→ error row gets repaired to done
→ ticket pdf.status becomes ready
→ ready email sends

That is deterministic.
*/

async function finalizeTicketPdfState_(ticketPdfRef, jobRef, ticketId, jobId, rendererId, requestedCount) {
  const resultsSnap = await jobRef.child("results").get();
  const results = resultsSnap.val() || {};

  const rows = Object.values(results);
  const rtdbDoneCount = rows.filter(r => String(r?.status || "").toLowerCase() === "done").length;
  const rtdbErrorCount = rows.filter(r => String(r?.status || "").toLowerCase() === "error").length;

  const tSnap = await admin.database().ref(`tickets/${ticketId}`).get();
  const tVal = tSnap.val() || {};

  const recon = await reconcilePdfJobAgainstDrive_({
    ticketId,
    jobRef,
    tVal,
    requestedCount,
  });

  const now = Date.now();

  if (recon.ok) {
    const latest = recon.matched[recon.matched.length - 1] || null;

    const repairUpdates = {};

    for (const m of recon.matched) {
      const row = results?.[m.index] || {};

      if (String(row?.status || "").toLowerCase() !== "done") {
        repairUpdates[`results/${m.index}`] = {
          ...row,
          guestName: m.guestName,
          status: "done",
          pdfFileId: m.fileId,
          webViewLink: m.webViewLink || null,
          downloadLink: m.downloadLink || null,
          ticketFolderId: recon.folderId || row.ticketFolderId || null,
          ticketFolderLink: recon.folderLink || row.ticketFolderLink || null,
          reconciledFromDrive: true,
          reconciledAt: now,
          updatedAt: now,
        };
      }
    }

    if (Object.keys(repairUpdates).length) {
      await jobRef.update(repairUpdates);
    }

    await ticketPdfRef.update({
      status: "ready",
      jobStatus: "done",
      latestJobId: jobId,
      rendererId,

      requestedCount,
      doneCount: recon.actualCount,
      errorCount: 0,

      driveVerifiedCount: recon.actualCount,
      driveExpectedCount: recon.expectedCount,
      driveReconciledAt: now,
      driveReconciled: true,
      artifactsConfirmed: true,

      folderIdUsed: recon.folderId || null,
      folderLinkUsed: recon.folderLink || null,
      candidateFolderIds: recon.candidateFolderIds || [],
      fileNameSamples: recon.fileNameSamples || [],

      missingPdfCount: 0,
      missingPdfExamples: [],

      nextRunAt: 0,
      updatedAt: now,
      readyAt: now,

      latestPdfLink: latest?.downloadLink || null,
      latestWebViewLink: latest?.webViewLink || null,
      lastError: null,
    });

    return true;
  }

  const technicalError =
    `PDF completion check failed after Drive reconciliation ` +
    `(drive=${recon.actualCount}/${recon.expectedCount}, ` +
    `rtdbDone=${rtdbDoneCount}/${requestedCount}, rtdbErrors=${rtdbErrorCount}).`;

  const supportCode = buildPdfSupportCode_(ticketId, jobId);
  const publicError = buildPdfPublicFailureMessage_(supportCode);

  await ticketPdfRef.update({
    status: "error",
    jobStatus: "incomplete",
    latestJobId: jobId,
    rendererId,

    requestedCount,
    doneCount: recon.actualCount,
    errorCount: Math.max(rtdbErrorCount, recon.missing.length),

    driveVerifiedCount: recon.actualCount,
    driveExpectedCount: recon.expectedCount,
    driveReconciledAt: now,
    driveReconciled: true,
    artifactsConfirmed: false,

    missingPdfCount: recon.missing.length,
    missingPdfExamples: recon.missing.slice(0, 5),

    folderIdUsed: recon.folderId || null,
    folderLinkUsed: recon.folderLink || null,
    candidateFolderIds: recon.candidateFolderIds || [],
    fileNameSamples: recon.fileNameSamples || [],

    nextRunAt: 0,
    updatedAt: now,

    publicStatus: "support_required",
    canRetry: false,
    publicError,
    supportCode,
    supportContact: getPdfSupportEmail_(),
    supportRequestedAt: now,

    lastError: technicalError,
  });

  await notifyPdfGenerationFailureOnce_({
    ticketId,
    jobId,
    rendererId,
    ticket: tVal,
    job: {
      requestedCount,
      errorCount: rtdbErrorCount,
      results,
    },
    technicalError,
    supportCode,
  });

  return false;
}



exports.runPdfJobChunkV2 = onRequestV2(
  { region: "europe-west1", secrets: [MSI_PDF_SECRET], timeoutSeconds: 540 },
  async (req, res) => {
    if (applyCors_(req, res)) return;
    // Robust body parsing (Cloud Tasks can deliver bytes that become a string)
    let body = req.body || {};
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch { body = {}; }
    }

    const { jobId, cursor: cursorOverride, rendererId: rendererOverride } = body;
    if (!jobId) return res.status(400).json({ error: "jobId required" });

    const jobRef = admin.database().ref(`pdfJobs/${jobId}`);
    const jobSnap = await jobRef.get();
    if (!jobSnap.exists()) return res.status(404).json({ error: "Job not found" });

    const job = jobSnap.val() || {};
    const now = Date.now();
    const LEASE_MS = 10 * 60 * 1000;

    const ticketId = String(job.ticketId || "").trim();
    if (!ticketId) return res.status(400).json({ error: "Job missing ticketId" });

    // Pin renderer on job; allow override only if missing
    let rendererId = String(job.rendererId || rendererOverride || "gasA").trim() || "gasA";
    const ticketPdfRef = ticketId ? admin.database().ref(`tickets/${ticketId}/pdf`) : null;

    // Acquire lock (transaction)
    const lockOk = await jobRef.child("lock").transaction((lock) => {
      const cur = lock || { owner: "", expiresAt: 0 };
      if (cur.expiresAt && cur.expiresAt > now) return; // abort
      return { owner: `exec-${now}`, expiresAt: now + LEASE_MS };
    });

    if (!lockOk.committed) {
      res.set("Retry-After", "5");
      return res.status(429).json({ ok: false, retry: "locked" });
    }

    try {
      await refreshRendererCache_(false);

      // Pin renderer once if missing
      if (!job.rendererId) await jobRef.update({ rendererId });

      // ---- CURRENT-JOB GUARD (supersede old jobs) ----
      // Only the ticket's latestJobId may continue.
      if (ticketPdfRef) {
        try {
          const latestSnap = await ticketPdfRef.child("latestJobId").get();
          const latestJobId = String(latestSnap.val() || "").trim();

          if (latestJobId && latestJobId !== String(jobId)) {
            await jobRef.update({
              status: "superseded",
              supersededAt: Date.now(),
              supersededBy: latestJobId,
            });

            return res.status(200).json({
              ok: true,
              stopped: "superseded",
              jobId,
              latestJobId,
            });
          }
        } catch (e) {
          console.log("[CURRENT-JOB GUARD] warning:", String(e?.message || e));
        }
      }

      const guests = normalizeGuests_(job.guests);

      const cursor = Number.isFinite(Number(cursorOverride))
        ? Number(cursorOverride)
        : Number(job.cursor || 0);

      const chunkSize = Number(job.chunkSize || 4);

      // delivery controls (read from job)
      const immediateLimit = Number.isFinite(Number(job.immediateLimit)) ? Number(job.immediateLimit) : 10;
      const deferDelaySeconds = Number.isFinite(Number(job.deferDelaySeconds)) ? Number(job.deferDelaySeconds) : 15 * 60;

      let mode = String(job.mode || "immediate"); // "immediate" | "deferred" | "quota_wait"

      // ---- quota_wait guard ----
      if (mode === "quota_wait") {
        const nextRunAt = Number(job.nextRunAt || 0);

        // If invoked early, re-schedule for nextRunAt and exit
        if (nextRunAt && now < nextRunAt) {
          const delaySec = Math.max(5, Math.ceil((nextRunAt - now) / 1000));

          if (ticketPdfRef) {
            await ticketPdfRef.update({
              status: "quota_wait",
              nextRunAt,
              latestJobId: jobId,
              rendererId,
              updatedAt: Date.now(),
            });
          }

          await enqueueRunPdfChunk(jobId, cursor, delaySec, rendererId);
          return res.status(200).json({ ok: true, paused: "quota_wait", cursor, nextRunAt, delaySec, rendererId });
        }

        // Past nextRunAt → resume into the correct mode for the cursor
        const resumeMode = cursor >= immediateLimit ? "deferred" : "immediate";
        mode = resumeMode;
        console.log("[JOB PLAN]", { jobId, mode, cursor, immediateLimit, chunkSize, nextRunAt });
        await jobRef.update({
          mode: resumeMode,
          status: "running",
          nextRunAt: 0,
        });

        if (ticketPdfRef) {
          await ticketPdfRef.update({
            status: "running",
            latestJobId: jobId,
            rendererId,
            updatedAt: Date.now(),
          });
        }
      }

      // If already complete
      if (cursor >= guests.length) {
        await jobRef.update({ status: "done", mode, cursor: guests.length });

        if (ticketPdfRef) {
          const readyOk = await finalizeTicketPdfState_(
            ticketPdfRef,
            jobRef,
            ticketId,
            jobId,
            rendererId,
            guests.length
          );

          if (!readyOk) {
            return res.status(409).json({
              error: "PDF completion check failed. Ticket summary not marked ready.",
              jobId,
              rendererId,
            });
          }
        }

        return res.status(200).json({ ok: true, done: true, rendererId });
      }

      // ticket visible state
      if (ticketPdfRef) {
        await ticketPdfRef.update({
          status: "running",
          latestJobId: jobId,
          rendererId,
          updatedAt: Date.now(),
        });
      }

      // If invoked beyond immediateLimit while still immediate → defer
      if (mode === "immediate" && cursor >= immediateLimit && cursor < guests.length) {
        const nextRunAt = Date.now() + deferDelaySeconds * 1000;

        await jobRef.update({ status: "deferred", mode: "deferred", nextRunAt });

        if (ticketPdfRef) {
          await ticketPdfRef.update({
            status: "deferred",
            nextRunAt,
            latestJobId: jobId,
            rendererId,
            updatedAt: Date.now(),
          });
        }

        await enqueueRunPdfChunk(jobId, cursor, deferDelaySeconds, rendererId);
        return res.status(200).json({ ok: true, deferred: true, cursor, nextRunAt, rendererId });
      }

      // Compute chunk end
      let end = Math.min(cursor + chunkSize, guests.length);
      if (mode === "immediate") end = Math.min(end, immediateLimit);

      if (end <= cursor) {
        const nextRunAt = Date.now() + deferDelaySeconds * 1000;
        await jobRef.update({ status: "deferred", mode: "deferred", nextRunAt });
        await enqueueRunPdfChunk(jobId, cursor, deferDelaySeconds, rendererId);
        return res.status(200).json({ ok: true, deferred: true, cursor, nextRunAt, rendererId });
      }

      // Load ticket once
      const tSnap = await admin.database().ref(`tickets/${ticketId}`).get();
      if (!tSnap.exists()) throw new Error(`Ticket not found: ${ticketId}`);
      const tVal = tSnap.val() || {};

      //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
      //:::::::::::::::::::::compute once per invocation (outside the guest loop)::::::::::::::::
      //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
      const templateId = String(tVal?.form?.templateId || tVal?.templateId || "").trim();
      const inviteTitle = computeHostNameForTicket(tVal); // you already have this helper :contentReference[oaicite:11]{index=11}

      // BG layers from JSON (private category)
      const slideAssets = await loadPrivateSlideAssets_();
      const row = slideAssets[templateId] || {};
      const bgArr = Array.isArray(row.frameBg) ? row.frameBg : [];
      const bg1Path = bgArr[0] || "";
      const bg2Path = bgArr[1] || "";

      const [bg1Exists] = bg1Path ? await bucket.file(bg1Path).exists() : [false];
      const [bg2Exists] = bg2Path ? await bucket.file(bg2Path).exists() : [false];
      console.log("[BG exists]", { bg1Path, bg1Exists, bg2Path, bg2Exists });

      // Download BG assets from Storage
      const bg1 = bg1Path ? await downloadBucketImageAsBase64_(bg1Path) : { b64: "", mime: "" };
      const bg2 = bg2Path ? await downloadBucketImageAsBase64_(bg2Path) : { b64: "", mime: "" };

      // HERO: user upload if present, otherwise parse merged HTML and extract the resolved src
      const heroUrl =
        String(tVal?.assets?.uploadedImageUrl || tVal?.form?.uploadedImageUrl || "").trim() ||
        await extractHeroUrlFromMergedHtml_(tVal);

      let hero = { b64: "", mime: "" };
      if (heroUrl) {
        const heroBuf = await fetchUrlAsBuffer_(heroUrl);
        hero = { b64: heroBuf.toString("base64"), mime: detectMimeFromBuffer_(heroBuf) };
      }

      //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
      //:::::::::::::::::::::compute once per invocation (outside the guest loop)::::::::::::::::
      //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::




      const outFolderId = String(process.env.PDF_OUTPUT_FOLDER_ID || "").trim();
      if (!outFolderId) throw new Error("Missing env PDF_OUTPUT_FOLDER_ID");

      const baseDone = Number(job.doneCount || 0);
      const baseErr = Number(job.errorCount || 0);
      let doneIncr = 0;
      let errIncr = 0;


      // ---- Process guests (single loop: idempotent + quota-aware) ----
      for (let i = cursor; i < end; i++) {
        const guestNameRaw = String(guests[i] ?? "").trim() || "General Invitation";
        const guestNameFile = safeFilePart(guestNameRaw, "General_Invitation");

        // Idempotency: skip if already done
        const rSnap = await jobRef.child(`results/${i}`).get();
        if (rSnap.exists() && rSnap.val()?.status === "done") {
          await jobRef.child("lock").update({ expiresAt: Date.now() + LEASE_MS });
          continue;
        }

        // ---- QUOTA GATE (1 token per guest) ----
        const tok = await consumeGasTokens_(rendererId, 1);

        const used = Number(tok?.state?.used || 0);
        const softCap = Number(tok?.state?.softCap || 1300);
        const softCapHit = used >= softCap || Number(tok?.remainingSoft || 0) <= 0;

        const candidate = softCapHit
          ? Number(tok?.nextResetAt || 0)
          : Number(tok?.nextAllowedAtMs || 0);

        const nextRunAtQuota = Math.max(candidate || 0, Date.now() + 5_000);

        if (Number(tok?.granted || 0) < 1) {
          await jobRef.update({
            cursor: i,
            status: "quota_wait",
            mode: "quota_wait",
            nextRunAt: nextRunAtQuota,
            updatedAt: Date.now(),
          });

          if (ticketPdfRef) {
            await ticketPdfRef.update({
              status: "quota_wait",
              nextRunAt: nextRunAtQuota,
              latestJobId: jobId,
              rendererId,
              updatedAt: Date.now(),
            });
          }

          const delaySec = Math.max(5, Math.ceil((nextRunAtQuota - Date.now()) / 1000));
          await enqueueRunPdfChunk(jobId, i, delaySec, rendererId);

          return res.status(200).json({
            ok: true,
            paused: "quota_wait",
            cursor: i,
            nextRunAt: nextRunAtQuota,
            delaySec,
            rendererId,
            softCapHit,
            used,
            softCap,
            tokens: Number(tok?.state?.tokens || 0),
          });
        }

        // ---- Render + persist result ----
        try {
          const pdfInfo = await renderInvitationPdfBuffer_SLIDES({
            rendererId,
            ticketId,
            guestName: guestNameRaw,
            tVal,
            jobId,
            index: i,
            outputFolderId: outFolderId,
            subFolderName: ticketId,
            filename: `${guestNameFile}_${ticketId}_p${String(i + 1).padStart(2, "0")}.pdf`,

            // extra context/assets already computed outside the loop
            inviteTitle,
            bg1,
            bg2,
            hero,
          });

          await admin.database().ref(`tickets/${ticketId}/pdf/drive`).transaction((cur) => {
            if (cur && cur.ticketFolderLink) return; // already stored
            return {
              ticketFolderId: pdfInfo.ticketFolderId || null,
              ticketFolderLink: pdfInfo.ticketFolderLink || null,
              shareVerified: pdfInfo?.debug?.shareVerified === true,
              shareError: pdfInfo?.debug?.shareError || null,
              updatedAt: admin.database.ServerValue.TIMESTAMP,
            };
          });

          //fixing the “set folder once” transaction
          // Make ticket folder link available for HostAdmin + email (set once)
          //This prevents partial Drive metadata from becoming permanent.
          if (pdfInfo?.ticketFolderLink || pdfInfo?.ticketFolderId) {
            const driveRef = admin.database().ref(`tickets/${ticketId}/pdf/drive`);

            await driveRef.transaction((cur) => {
              cur = cur || {};

              // Only skip if both important fields are already present.
              if (cur.ticketFolderId && cur.ticketFolderLink) {
                return cur;
              }

              return {
                ...cur,
                ticketFolderId: cur.ticketFolderId || pdfInfo.ticketFolderId || null,
                ticketFolderLink: cur.ticketFolderLink || pdfInfo.ticketFolderLink || null,
                updatedAt: admin.database.ServerValue.TIMESTAMP,
              };
            });
          }
          //::::::::::::::::::::::::::::::::::::::::::::::::::::

          //:::::::::store folder info in each job result row::::::::
          await jobRef.child(`results/${i}`).set({
            guestName: guestNameRaw,
            status: "done",
            pdfFileId: pdfInfo.pdfFileId,
            webViewLink: pdfInfo.webViewLink || null,
            downloadLink: pdfInfo.downloadLink || null,

            // Important for deterministic Drive reconciliation.
            ticketFolderId: pdfInfo.ticketFolderId || null,
            ticketFolderLink: pdfInfo.ticketFolderLink || null,

            updatedAt: Date.now(),
          });
          //::::::::::::::::::::::::::::::::::::::::

          doneIncr++;
        } catch (e) {
          await jobRef.child(`results/${i}`).set({
            guestName: guestNameRaw,
            status: "error",
            error: String(e?.message || e),
            updatedAt: Date.now(),
          });

          errIncr++;
        }

        // Extend lock during long runs
        await jobRef.child("lock").update({ expiresAt: Date.now() + LEASE_MS });
      }

      // Decide next status
      let nextStatus = "running";
      let nextMode = mode;
      let nextRunAt = 0;

      if (end >= guests.length) {
        nextStatus = "done";
      } else if (mode === "immediate" && end >= immediateLimit) {
        nextStatus = "deferred";
        nextMode = "deferred";
        nextRunAt = Date.now() + deferDelaySeconds * 1000;
      }

      const updateObj = {
        cursor: end,
        status: nextStatus,
        mode: nextMode,
        doneCount: baseDone + doneIncr,
        errorCount: baseErr + errIncr,
      };
      if (nextStatus === "deferred") updateObj.nextRunAt = nextRunAt;
      else updateObj.nextRunAt = 0;

      await jobRef.update(updateObj);


      // ticket summary
      if (ticketPdfRef) {
        if (nextStatus === "done") {
          const readyOk = await finalizeTicketPdfState_(
            ticketPdfRef,
            jobRef,
            ticketId,
            jobId,
            rendererId,
            guests.length
          );

          if (!readyOk) {
            await jobRef.update({
              status: "error",
              mode: "failed",
              cursor: guests.length,
              updatedAt: Date.now(),
            });

            return res.status(200).json({
              ok: true,
              failed: true,
              error: "PDF completion check failed. Ticket summary marked incomplete.",
              jobId,
              rendererId,
            });
          }


          // ✅ Finalize ticket after PDFs are ready (prevents future modifications/publish)
          await admin.database().ref(`tickets/${ticketId}/access`).transaction((cur) => {
            cur = cur || {};
            if (cur.isFinalized === true) return; // already finalized
            return {
              ...cur,
              isFinalized: true,
              finalizedAt: Date.now(),
              finalizedReason: "pdf_ready_v2",
              finalizedJobId: jobId,
            };
          });

          // email after ready (custom email)
          const shouldSend = await markPdfReadyEmailSentOnce(ticketId);
          if (shouldSend) {
            try {
              const tSnap2 = await admin.database().ref(`tickets/${ticketId}`).get();
              const tVal2 = tSnap2.val() || {};
              const folderLink = String(tVal2?.pdf?.drive?.ticketFolderLink || "").trim();
              if (!folderLink) throw new Error("folderLink missing");

              await notifyHostPdfsReadyFolderOnly_({ ticketId, tVal: tVal2, folderLink });
              await syncPdfReadyStatusMirror_(ticketId);
            } catch (e) {
              console.warn("[pdfReadyEmail] failed; will allow retry", ticketId, String(e?.message || e));
              await admin.database().ref(`tickets/${ticketId}/status/pdfReadyEmailSent`).set(false);
            }
          }
        } else if (nextStatus === "deferred") {
          await ticketPdfRef.update({
            status: "deferred",
            nextRunAt,
            latestJobId: jobId,
            rendererId,
            updatedAt: Date.now(),
          });
        } else {
          await ticketPdfRef.update({
            status: "running",
            latestJobId: jobId,
            rendererId,
            updatedAt: Date.now(),
            nextRunAt: 0,
          });
        }
      }


      // Enqueue next chunk
      if (end < guests.length) {
        if (nextStatus === "deferred") {
          await enqueueRunPdfChunk(jobId, end, deferDelaySeconds, rendererId);
        } else {
          await enqueueRunPdfChunk(jobId, end, 8, rendererId);
        }
      }

      return res.status(200).json({ ok: true, cursor: end, total: guests.length, rendererId });

    } catch (e) {
      const technicalError = String(e?.message || e);

      console.log(
        "[runPdfJobChunkV2] terminal error:",
        e?.stack || technicalError
      );

      let supportState = {
        supportCode: buildPdfSupportCode_(ticketId, jobId),
        publicError: buildPdfPublicFailureMessage_(
          buildPdfSupportCode_(ticketId, jobId)
        ),
      };

      try {
        supportState = await markPdfFailureSupportRequired_({
          ticketId,
          jobId,
          rendererId,
          technicalError,
          job,
          jobStatus: "error",
        });
      } catch (supportError) {
        console.error(
          "[runPdfJobChunkV2] support escalation failed:",
          supportError?.stack || String(supportError)
        );

        try {
          await jobRef.update({
            status: "error",
            mode: "failed",
            nextRunAt: 0,
            updatedAt: Date.now(),
          });
        } catch { }

        try {
          if (ticketPdfRef) {
            await ticketPdfRef.update({
              status: "error",
              jobStatus: "error",
              latestJobId: jobId,
              rendererId,
              nextRunAt: 0,
              updatedAt: Date.now(),

              publicStatus: "support_required",
              canRetry: false,
              publicError: supportState.publicError,
              supportCode: supportState.supportCode,
              supportContact: getPdfSupportEmail_(),
              supportRequestedAt: Date.now(),

              lastError: technicalError.slice(0, 4000),
            });
          }
        } catch { }
      }

      // This job is now deliberately terminal and assigned to administration.
      // HTTP 200 prevents Cloud Tasks from retrying the same configuration failure.
      return res.status(200).json({
        ok: false,
        failed: true,
        supportRequired: true,
        code: "pdf_support_required",
        supportCode: supportState.supportCode,
        publicError: supportState.publicError,
        jobId,
        rendererId,
      });

    } finally {
      try {
        await jobRef.child("lock").set({ owner: "", expiresAt: 0 });
      } catch { }
    }
  }
);

// ✅ THIS is the closing you need




//::::::::::::::::::::::END runPdfJobChunk::::::::::::::::::::::::::::::::::::::::::::

//%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%

//::::::::::::::::::::::getPdfJobStatus::::::::::::::::::::::::::::::::::::::::::::
/**Endpoint 3 — getPdfJobStatus (HTTP, called by hostadmin.js)
Purpose: return progress:
status, doneCount, errorCount, requestedCount, cursor, and optionally a compact results map.
*/
//exports.getPdfJobStatus = async (req, res) => {
/*
This was converted to Gen2 (below)
exports.getPdfJobStatus = functions.region("europe-west1").https.onRequest(async (req, res) => { 
*/

exports.getPdfJobStatusV2 = onRequestV2({ region: "europe-west1", secrets: [MSI_PDF_SECRET] }, async (req, res) => {
  if (applyCors_(req, res)) return;
  try {
    const jobId = String(req.query.jobId || "").trim();
    if (!jobId) return res.status(400).json({ error: "jobId required" });

    const snap = await admin.database().ref(`pdfJobs/${jobId}`).get();
    if (!snap.exists()) return res.status(404).json({ error: "Job not found" });

    const j = snap.val() || {};
    return res.json({
      jobId,
      ticketId: j.ticketId,
      status: j.status,
      requestedCount: j.requestedCount || 0,
      doneCount: j.doneCount || 0,
      errorCount: j.errorCount || 0,
      cursor: j.cursor || 0
      // optionally return results if you need
    });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
});

//:::::::::::::::::::::::::::End getPdfJobStatus ::::::::::::::::::::::::::::::::::::


//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//:::::::::::::::::::::::END*********Version2*************Google Solution Helpers***************:::::::::::::::::::::::::::
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

// Notify internal team when a new ticket is created.
// You can tweak the "to" address and the HTML formatting anytime.
// Helper: notify internal mailbox(es) whenever a new ticket is created.
async function notifyNewTicketCreated(ticketId, payload) {
  try {
    const subject = `New ticket created: ${ticketId}`;

    const ownerEmail =
      (payload && (
        payload.email ||
        (payload.user && payload.user.email)
      )) ||
      null;

    const category =
      payload?.category ||
      payload?.invitationCategory ||
      "private";

    const invitationType =
      payload?.invitationType ||
      payload?.type ||
      "wedding";

    const htmlParts = [
      `<p>Hello,</p>`,
      `<p>A new ticket has been created in <strong>MySpecialInvitation</strong>.</p>`,
      `<ul>`,
      `<li><strong>Ticket ID:</strong> ${ticketId}</li>`,
      `<li><strong>Category:</strong> ${category}</li>`,
      `<li><strong>Invitation type:</strong> ${invitationType}</li>`,
      ownerEmail
        ? `<li><strong>Owner email:</strong> ${ownerEmail}</li>`
        : "",
      `</ul>`,
      `<p>Best regards,<br/>MySpecialInvitation backend</p>`,
    ].filter(Boolean);

    const html = htmlParts.join("\n");

    await sendSupportEmailWithTimeout(
      {
        to: ["info@myspecialinvitation.com", "support@myspecialinvitation.com"],
        subject,
        html,
      },
      15000 // timeout in ms
    );

    console.log("[notifyNewTicketCreated] sent for", ticketId);
  } catch (err) {
    console.error("[notifyNewTicketCreated] FAILED for", ticketId, err);
  }
}



function escHtml_(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

//:::::::::::::::::::::::PDF folder email send helper::::::::::::::::::::::::
async function notifyHostPdfsReadyFolderOnly_({ ticketId, tVal, folderLink }) {
  const ownerEmail = String(tVal?.ownerEmail || tVal?.access?.ownerEmail || "").trim();
  if (!ownerEmail) return;

  const subject = `PDFs ready: ${ticketId}`;

  const inviteTitle =
    (String(tVal?.form?.bride || "").trim() && String(tVal?.form?.groom || "").trim())
      ? `${String(tVal.form.bride).trim()} & ${String(tVal.form.groom).trim()}`
      : String(tVal?.invitationType || tVal?.form?.type || "Invitation").trim();

  const html = [
    `<p>Hello,</p>`,
    `<p>Your PDFs are ready.</p>`,
    `<ul>`,
    `<li><strong>Ticket:</strong> ${escHtml_(ticketId)}</li>`,
    `<li><strong>Invitation:</strong> ${escHtml_(inviteTitle)}</li>`,
    `<li><strong>PDF folder:</strong> <a href="${escHtml_(folderLink)}">Open in Drive</a></li>`,
    `</ul>`,
    `<p>Best regards,<br/>MySpecialInvitation</p>`,
  ].join("\n");

  await sendSupportEmailWithTimeout(
    {
      to: [ownerEmail, "support@myspecialinvitation.com"], // optional support copy
      subject,
      html,
      replyTo: "support@myspecialinvitation.com",
    },
    15000
  );
}
//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::


//::::::::::: Fix the idempotency logic (server): reserve → send → mark sent
async function reservePublishEmailSendOnce(ticketId) {
  const sentRef = admin.database().ref(`tickets/${ticketId}/status/publishEmailSent`);
  const lockRef = admin.database().ref(`tickets/${ticketId}/status/publishEmailLock`);

  // If already sent, skip fast
  const sentSnap = await sentRef.get();
  if (sentSnap.exists() && sentSnap.val() === true) return false;

  // Acquire a simple lock (prevents double-send in parallel publishes)
  const tx = await lockRef.transaction((cur) => {
    if (cur) return; // abort (locked)
    return admin.database.ServerValue.TIMESTAMP; // lock acquired
  });

  return !!tx.committed;
}

async function markPublishEmailSent(ticketId) {
  const statusRef = admin.database().ref(`tickets/${ticketId}/status`);
  await statusRef.update({
    publishEmailSent: true,
    publishEmailSentAt: admin.database.ServerValue.TIMESTAMP,
    publishEmailLock: null, // release lock
  });
}

async function releasePublishEmailLock(ticketId) {
  await admin.database().ref(`tickets/${ticketId}/status/publishEmailLock`).set(null);
}




/** Server-side resolver for template paths. */
function resolveTemplatePathOnServer(templateId, group) {
  const families = ["wedtmplts", "bdaytmplts", "evnttmplts", "corptmplts"];
  const groups = group ? [group] : ["mis", "usr"];

  const candidates = [];
  for (const fam of families) {
    for (const grp of groups) {
      candidates.push(`public/htmltmplts/privateinvis/${fam}/coretmplts/${grp}/${templateId}.html`);
    }
  }
  return candidates;
}


exports.testSupportEmail = functionsV1
  .region("europe-west1")
  .https.onRequest(async (req, res) => {
    try {
      const to =
        req.query.to ||
        "greg.zoke.private@gmail.com"; // change to your address

      return res.status(200).json({ ok: true, to });
    } catch (err) {
      console.error("[testSupportEmail] error", err);
      return res.status(500).json({ error: String(err?.message || err) });
    }
  });


async function readTemplateFromHosting_(pathLike) {
  if (!pathLike) return null;

  const clean = String(pathLike).trim().replace(/^\/+/, "");
  const hostingPath = "/" + clean.replace(/^public\//, "");
  const url = `${APP_ORIGIN}${hostingPath}`;

  const resp = await fetch(url, { method: "GET" });
  if (!resp.ok) return null;

  return {
    html: await resp.text(),
    sourcePath: clean,
    sourceKind: "hosting",
  };
}

async function resolveTemplatePathOnServer(templateId, group) {
  const families = ["wedtmplts", "bdaytmplts", "evnttmplts", "corptmplts"];
  const groups = group ? [group] : ["mis", "usr"];

  for (const fam of families) {
    for (const grp of groups) {
      const candidate = `public/htmltmplts/privateinvis/${fam}/coretmplts/${grp}/${templateId}.html`;
      const [exists] = await bucket.file(candidate).exists();
      if (exists) return candidate;
    }
  }
  return null;
}






/* =========================== mergeAndPublishV2 =========================== */
// 1) Shared handler (paste your existing Gen1 body inside, unchanged)

  async function mergeAndPublishHandler_(req, res) {

  const { preflightHandled } = setCors(req, res);
  if (preflightHandled) return;

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    await requireValidAppCheck_(req); // this makes the function reject requests that do not include a valid: X-Firebase-AppCheck header, before the function does any real work.

    const ctype = (req.get("content-type") || "").toLowerCase();
    if (!ctype.includes("application/json")) {
      return res.status(400).json({ error: "Use application/json" });
    }  
    // ---------- AUTH (REQUIRED) ----------
    const authHeader = String(req.headers.authorization || "");
    const m = authHeader.match(/^Bearer\s+(.+)$/i);
    const idToken = m ? m[1] : "";
    if (!idToken) {
      return res.status(401).json({ error: "Missing Authorization Bearer token" });
    }

    const decoded = await admin.auth().verifyIdToken(idToken);
    const authUid = decoded?.uid || null;
    if (!authUid) {
      return res.status(401).json({ error: "Invalid auth token" });
    }
    // -----------------------------------

    let {
      ticketId,
      templateId: rawTemplateId,
      uid, // will be overridden by authUid for safety
      placeholders,
      doNotEscape = [],
      debugNoScripts = false,
      group,
      sourcePath: clientPath,
      language: requestLanguage,
      preferredLanguage: requestPreferredLanguage,

      // NEW: publish email request flag from frontend
      requestPublishEmail = false,
    } = req.body || {};

    // Enforce uid from verified token (prevents spoofing)
    uid = authUid;

    if (!placeholders || typeof placeholders !== "object") {
      placeholders = {};
    }

    // Ensure doNotEscape is an array of strings
    if (!Array.isArray(doNotEscape)) {
      if (doNotEscape && typeof doNotEscape === "object") {
        doNotEscape = Object.values(doNotEscape).map(String);
      } else {
        doNotEscape = [];
      }
    }

    if (!ticketId || !rawTemplateId || !uid || typeof placeholders !== "object") {
      return res.status(400).json({
        error: "Missing ticketId, templateId, uid, or placeholders",
      });
    }

    const templateId = String(rawTemplateId).trim().replace(/\.html$/i, "");
    const htmlFile = `${templateId}.html`;
    const safeGroup = (group === "usr") ? "usr" : "mis";

    const ticketIdSafe = String(ticketId || "").trim();
    if (!ticketIdSafe) {
      return res.status(400).json({ error: "Invalid ticketId" });
    }

    // ---------- OWNER CHECK + DELETED CHECK (BEFORE PUBLISH) ----------
    const tRef = admin.database().ref(`tickets/${ticketIdSafe}`);
    const tSnap = await tRef.get();
    if (!tSnap.exists()) {
      return res.status(404).json({ error: "Ticket not found" });
    }

    const tVal = tSnap.val() || {};
    const ownerUid = tVal?.ownerUid || null;

    if (!ownerUid || ownerUid !== uid) {
      return res.status(403).json({ error: "Not allowed" });
    }

    if (tVal?.access?.isDeleted === true) {
      return res.status(409).json({ error: "Ticket is deleted; cannot publish." });
    }

    const ownerEmail =
      String(tVal?.ownerEmail || tVal?.access?.ownerEmail || "").trim() || null;

    console.log("[mergeAndPublishV2] publishEmail inputs:", {
      requestPublishEmail,
      ownerEmail,
      publishEmailSent: tVal?.status?.publishEmailSent,
    });

    // ---------------------------------------------------------------

    // ✅ FINALIZATION GATE: once PDFs are generated, invitation cannot be modified/published again
    if (tVal?.access?.isFinalized === true || String(tVal?.pdf?.status || "") === "ready") {
      console.warn("[mergeAndPublishV2] blocked: ticket is finalized", ticketIdSafe);
      return res.status(409).json({
        error: "Invitation finalized",
        message:
          "This invitation has been finalized because PDFs were generated. Modification/publishing is not allowed.",
      });
    }

    // 1) Prefer client-provided sourcePath from Hosting
    let sourcePath = clientPath || null;

    if (sourcePath) {
      const [exists] = await bucket.file(sourcePath).exists();
      if (!exists) {
        console.warn("[mergeAndPublishV2] client sourcePath not found in Storage, falling back:", sourcePath);
        sourcePath = null;
      }
    }

    // 2) Fallback resolver
    if (!sourcePath) {
      sourcePath = await resolveTemplatePathOnServer(templateId, group);
    }

    if (!sourcePath) {
      return res.status(404).json({
        error: `Template not found for ${templateId} (group=${group || "any"})`,
      });
    }

    const html = await readTextFile(sourcePath);

    console.log("[mergeAndPublishV2] template resolved from storage:", sourcePath);

    // Merge
    let merged = injectBase(html, ASSET_BASE);

    // ---------- HERO IMAGE FALLBACK FOR {{cell4a}} ----------
    if (merged.includes("{{cell4a}}") && !placeholders["{{cell4a}}"]) {
      const assets = tVal.assets || {};
      const form = tVal.form || {};

      const heroUrl =
        assets.uploadedImageUrl ||
        form.uploadedImageUrl ||
        form.imageUrl ||
        null;

      if (heroUrl) {
        placeholders["{{cell4a}}"] = heroUrl;
        if (!doNotEscape.includes("{{cell4a}}")) {
          doNotEscape.push("{{cell4a}}");
        }
        console.log("[mergeAndPublishV2] hero fallback → {{cell4a}} from RTDB:", ticketIdSafe, heroUrl);
      } else {
        console.log("[mergeAndPublishV2] no heroUrl found in RTDB for", ticketIdSafe);
      }
    }

    // ---------- END HERO FALLBACK ----------

    // ---------- LOCALIZED TEMPLATE TEXT ----------
    const templateTextLang = normalizeTemplateTextLang_(
      requestLanguage ||
      requestPreferredLanguage ||
      tVal?.form?.language ||
      tVal?.language ||
      "en"
    );

    const templateTextMap = await loadTemplateTextAll_();

    const localizedTemplateText = pickLocalizedTemplateText_(
      templateTextMap,
      templateId,
      templateTextLang
    );

    for (const [key, value] of Object.entries(localizedTemplateText)) {
      placeholders[`{{${key}}}`] = value;
    }

    console.log("[TemplateText] applied:", {
      ticketId: ticketIdSafe,
      templateId,
      templateTextLang,
      keys: Object.keys(localizedTemplateText),
      hasIntro: Boolean(localizedTemplateText.tplIntroText),
      hasClosing: Boolean(localizedTemplateText.tplClosingText),
    });

    // ---------- END LOCALIZED TEMPLATE TEXT ----------

    // Replace tokens
    let replacementsApplied = 0;


    for (const [token, rawVal] of Object.entries(placeholders)) {
      const safe = doNotEscape.includes(token)
        ? String(rawVal ?? "")
        : htmlEscape(rawVal ?? "");
      const tokenEsc = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const before = merged;
      merged = merged.replace(new RegExp(tokenEsc, "g"), safe);
      if (merged !== before) replacementsApplied++;
    }

    // Remove empty Event 2/3
    const EV2 = ["{{cell6a}}", "{{cell6b}}", "{{cell6c}}", "{{cell6d}}", "{{cell6e}}", "{{cell6f}}", "{{cell6g}}"];
    const EV3 = ["{{cell7a}}", "{{cell7b}}", "{{cell7c}}", "{{cell7d}}", "{{cell7e}}", "{{cell7f}}", "{{cell7g}}"];

    if (groupIsEmpty(placeholders, EV2)) {
      merged = removeBlockByMarkers(merged, "<!-- MSI:EVENT2-START -->", "<!-- MSI:EVENT2-END -->");
    }
    if (groupIsEmpty(placeholders, EV3)) {
      merged = removeBlockByMarkers(merged, "<!-- MSI:EVENT3-START -->", "<!-- MSI:EVENT3-END -->");
    }

    merged = removeBlockIfVisuallyEmpty(merged, "<!-- MSI:EVENT2-START -->", "<!-- MSI:EVENT2-END -->");
    merged = removeBlockIfVisuallyEmpty(merged, "<!-- MSI:EVENT3-START -->", "<!-- MSI:EVENT3-END -->");

    // Tidy
    merged = scrubSelectEventTypeLabels(merged);
    let outputHtml = merged;
    outputHtml = stripOrphanLabels(outputHtml);
    outputHtml = purgeUnresolvedPlaceholders(outputHtml);
    outputHtml = tidyShells(outputHtml);
    outputHtml = sweepStrayLabels(outputHtml);

    if (debugNoScripts || req.query.noscripts) {
      outputHtml = outputHtml
        .replace(/<script\b[\s\S]*?<\/script>/gi, "")
        .replace(/<link\b[^>]*rel=["']?preload["']?[^>]*>/gi, "");
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const outName = `${templateId}-${uid}-${stamp}.html`;

    // Later change, diversifying output folder per invitation category
    // Decide output folder from ticket metadata (fallbacks keep current behavior)
    const typeKey =
      (tVal?.typeKey || tVal?.form?.typeKey || tVal?.invitationType || tVal?.form?.type || "wedding");

    const categoryKey =
      String(tVal?.category || tVal?.access?.category || "private").toLowerCase();

    const categoryFolder = categoryKey.includes("corp") ? "corporateinvis" : "privateinvis";
    const family = familyFromTypeKey_(typeKey);

    const outPath = `public/htmltmplts/${categoryFolder}/${family}/coretmplts/copyfolder/${outName}`;
    //::::::::::: End  Later change, diversifying output folder per invitation category ::::::::::::

    const publicUrl = await writeTextFile(outPath, outputHtml);

    // 6) Read invitationToken from RTDB (if present)
    let invitationToken = null;
    try {
      const tokenSnap = await admin
        .database()
        .ref(`tickets/${ticketIdSafe}/access/invitationToken`)
        .get();

      if (tokenSnap.exists()) {
        invitationToken = tokenSnap.val();
      } else {
        console.warn("[mergeAndPublishV2] No invitationToken found for ticket:", ticketIdSafe);
      }
    } catch (e) {
      console.warn("[mergeAndPublishV2] Failed to read invitationToken for ticket:", ticketIdSafe, e);
    }

    // 7) Update RTDB ticket with the invitation URL + path + FINALIZE FLAGS
    await tRef.update({
      "status/templateReady": true,
      "status/lifecycle": "final",
      "status/rsvpReady": true,

      "access/isPublic": true,

      "assets/invitationUrl": publicUrl,
      "assets/invitationPath": outPath,
    });

    // 7.5) Publish email ONCE (best-effort; never break publish)
    if (requestPublishEmail) {
      try {
        const canSend = await reservePublishEmailSendOnce(ticketIdSafe);

        if (!canSend) {
          console.log("[publishEmail] skip (already sent or locked) for", ticketIdSafe);
        } else {
          const viewerBase = "/invite/prvt-invite.html";
          const viewerRel = invitationToken
            ? `${viewerBase}?ticket=${encodeURIComponent(ticketIdSafe)}&token=${encodeURIComponent(invitationToken)}`
            : `${viewerBase}?ticket=${encodeURIComponent(ticketIdSafe)}`;

          // Always build absolute URL using the canonical app origin
          const viewerUrlAbs = `${APP_ORIGIN}${viewerRel}`;

          // IMPORTANT: tVal must be in scope where this runs. If not guaranteed, re-read ticket here.
          const ownerEmail =
            (tVal && tVal.ownerEmail) ||
            (tVal && tVal.access && tVal.access.ownerEmail) ||
            null;

          const invitationType = (tVal && tVal.invitationType) || "wedding";

          await notifyOwnerPublished({
            ticketId: ticketIdSafe,
            ownerEmail,
            viewerUrlAbs,
            publicUrl,
            invitationType,
          });

          // Mark only after successful send
          await markPublishEmailSent(ticketIdSafe);

          console.log("[publishEmail] sent + marked for", ticketIdSafe);
        }
      } catch (e) {
        console.error("[publishEmail] failed (non-fatal):", e);
        try { await releasePublishEmailLock(ticketIdSafe); } catch { }
      }
    }


    // 8) Respond to the client
    return res.status(200).json({
      ok: true,
      url: publicUrl,
      path: outPath,
      bucket: bucket.name,
      replacementsApplied,
      debugNoScripts: !!debugNoScripts || !!req.query.noscripts,
      templateId,
      htmlFile,
      safeGroup,
      sourcePath,
      invitationToken: invitationToken || null,
    });
  

   } catch (err) {
    const status = Number(err?.statusCode || err?.status || 500);

    console.error("[mergeAndPublishV2] Error:", {
      status,
      error: err?.message || String(err),
    });

    return res.status(status).json({
      error: err?.message || "Internal server error",
    });
  }
}

// 3) Gen2 sibling (new name)
exports.mergeAndPublishV2 = onRequestV2(
  v2Opts_({ timeoutSeconds: 180, memory: "512MiB" }),
  mergeAndPublishHandler_
);

//:::::::::::::::::::::::::::::END of mergeAndPublishV2 ::::::::::::::::::::::::::::::::::::::::::
//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::



// ---------- Shared handler (Gen1 + Gen2) ----------
async function requestRsvpEmailCodeHandler_(req, res) {
  const { preflightHandled } = setCors(req, res);
  if (preflightHandled) return;

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const { ticketId, email } = req.body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanTicket = String(ticketId || "").trim();

    if (!cleanTicket || !cleanEmail) {
      return res.status(400).json({ error: "Missing ticketId or email" });
    }

    // Generate a 6-digit numeric code
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const now = Date.now();
    const ttlMs = 15 * 60 * 1000; // 15 minutes
    const expiresAt = now + ttlMs;

    const key = normalizeEmailKey(cleanEmail);
    const codeRef = admin.database().ref(`rsvpEmailCodes/${cleanTicket}/${key}`);

    await codeRef.set({
      code,
      createdAt: now,
      expiresAt,
      attempts: 0,
    });

    // Email body
    const subject = `Your RSVP update code for ticket ${cleanTicket}`;
    const bodyLines = [
      "Hello,",
      "",
      `You requested to update your RSVP for ticket: ${cleanTicket}.`,
      `Your verification code is: ${code}`,
      "",
      "This code is valid for 15 minutes.",
      "",
      "If you did not request this, you can ignore this email.",
      "",
      "Best regards,",
      "MySpecialInvitation Support",
    ];
    const bodyText = bodyLines.join("\n");

    // Text → HTML is handled by sendSupportMail
    const html = String(bodyText || "").replace(/\n/g, "<br/>");
    await sendSupportEmail({
      to: cleanEmail,
      subject,
      html,
      replyTo: "support@myspecialinvitation.com",
    });

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("[requestRsvpEmailCode] error:", err);
    return res.status(500).json({ error: String(err?.message || err) });
  }
}

// ---------- Gen1 (keep existing name) ----------
exports.requestRsvpEmailCode = functionsV1
  .region("europe-west1")
  .https.onRequest(requestRsvpEmailCodeHandler_);

// ---------- Gen2 (new name) ----------
exports.requestRsvpEmailCodeV2 = onRequestV2(
  v2Opts_({
    timeoutSeconds: 60,
    memory: "256MiB",

    // IMPORTANT:
    // If sendSupportMail reads a Secret Manager secret (e.g., a service-account JSON key),
    // include it here. Example:
    // secrets: [SUPPORT_EMAIL_SA_KEY_SECRET],
  }),
  requestRsvpEmailCodeHandler_
);


// ---------- Shared handler (Gen1 + Gen2) ----------
async function verifyRsvpEmailCodeHandler_(req, res) {
  const { preflightHandled } = setCors(req, res);
  if (preflightHandled) return;

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const { ticketId, email, code } = req.body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanTicket = String(ticketId || "").trim();
    const providedCode = String(code || "").trim();

    if (!cleanTicket || !cleanEmail || !providedCode) {
      return res.status(400).json({ error: "Missing ticketId, email or code" });
    }

    const key = normalizeEmailKey(cleanEmail);
    const codeRef = admin.database().ref(`rsvpEmailCodes/${cleanTicket}/${key}`);

    const snap = await codeRef.get();
    if (!snap.exists()) {
      return res.status(400).json({ ok: false, reason: "no_code" });
    }

    const data = snap.val() || {};
    const now = Date.now();

    if (typeof data.expiresAt === "number" && now > data.expiresAt) {
      await codeRef.remove();
      return res.status(400).json({ ok: false, reason: "expired" });
    }

    const attempts = Number(data.attempts || 0);
    if (attempts >= 5) {
      await codeRef.remove();
      return res.status(400).json({ ok: false, reason: "too_many_attempts" });
    }

    if (String(data.code) !== providedCode) {
      await codeRef.update({ attempts: attempts + 1 });
      return res.status(400).json({ ok: false, reason: "invalid_code" });
    }

    await codeRef.remove();
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("[verifyRsvpEmailCode] error:", err);
    return res.status(500).json({ error: String(err?.message || err) });
  }
}

// ---------- Gen1 (keep existing name) ----------
exports.verifyRsvpEmailCode = functionsV1
  .region("europe-west1")
  .https.onRequest(verifyRsvpEmailCodeHandler_);

// ---------- Gen2 (new name) ----------
exports.verifyRsvpEmailCodeV2 = onRequestV2(
  v2Opts_({ timeoutSeconds: 60, memory: "256MiB" }),
  verifyRsvpEmailCodeHandler_
);



/* ======================== submitTicketIdempotent ======================= */
/**:::::::::::::::::::What this does now::::::::::::::::::::
 * Keeps your existing idempotency behavior:
 * First POST with a new idempotencyKey:
 * Creates a Firestore doc in ticket_submissions.
 * Creates a corresponding RTDB record under /tickets/{ticketId}.
 * Returns { created: true, ticketId }.
 * Any later POST with the same idempotencyKey:
 * Short-circuits using the existing Firestore doc.
 * Returns { created: false, duplicateOf: ticketId }.
 * Uses the same code in both dev and prod projects:
 * Dev functions write to the dev RTDB.
 * Prod functions write to the prod RTDB.
 * It does not modify your existing UsersAuthList or _authTokenCheck nodes.
*/
/* ======================== submitTicketIdempotent ======================= */


/* ======================== submitTicketIdempotent ======================= */
/**
 * Idempotent ticket submission:
 *  - First POST with a new idempotencyKey:
 *      * Creates a Firestore doc in ticket_submissions
 *      * Kicks off RTDB /tickets/{ticketId} creation in the background
 *      * Returns { created: true, ticketId }
 *  - Later POSTs with the same idempotencyKey:
 *      * Return { created: false, duplicateOf: ticketId }
 * 
 * This matches your current Gen1 behavior (create Firestore doc + skeleton RTDB
 *  + background update + immediate response) index 
 while adding the safe “duplicate → RTDB missing → recreate” self-heal.
 */

// ---------- Shared handler (Gen1 + Gen2) ----------
async function submitTicketIdempotentHandler_(req, res) {
  const { allowed, preflightHandled } = setCors(req, res);
  if (preflightHandled) return;
  if (!allowed) {
    console.warn("[submitTicketIdempotent] Origin not allowed:", req.headers.origin);
    return res.status(403).json({ error: "Origin not allowed" });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

   try {
    await requireValidAppCheck_(req);

    const { idempotencyKey, payload } = req.body || {};
    if (!idempotencyKey || String(idempotencyKey).length < 16) {
      console.warn("[submitTicketIdempotent] Bad idempotencyKey:", idempotencyKey);
      return res.status(400).json({ error: "idempotencyKey too short" });
    }

    const db = admin.firestore();
    const docRef = db.collection("ticket_submissions").doc(String(idempotencyKey));
    console.log("[submitTicketIdempotent] lookup doc:", docRef.path);

    const snap = await docRef.get();

    // Fast path: already exists → return existing ticketId
    if (snap.exists) {
      const data = snap.data() || {};
      const tid = data.ticketId || data.duplicateOf || null;

      console.log("[submitTicketIdempotent] duplicate key → existing ticket:", tid);

      // ✅ Self-heal (non-blocking):
      // If RTDB ticket was deleted but Firestore anchor remains, recreate skeleton + kick off update.
      if (tid) {
        admin.database().ref(`tickets/${tid}`).get()
          .then(async (tSnap) => {
            if (!tSnap.exists()) {
              console.warn("[submitTicketIdempotent] RTDB ticket missing for duplicate key; recreating:", tid);
              try { await createRtdbSkeletonTicket(tid, payload || {}); } catch (e) { console.error(e); }
              kickOffTicketRecordUpdate(tid, payload || {});
            }
          })
          .catch((e) => console.error("[submitTicketIdempotent] RTDB existence check failed:", e));
      }

      return res.status(200).json({
        created: false,
        ticketId: tid,
        duplicateOf: tid,
      });
    }

    // No submission yet for this key → create a new ticket id
    const ticketId = `T-${Date.now()}`;
    console.log("[submitTicketIdempotent] creating new", { ticketId });

    // 1) Create Firestore submission record (idempotency anchor)
    await docRef.create({
      ticketId,
      payload,
      createdAt: FieldValue.serverTimestamp(),
    });
    console.log("[submitTicketIdempotent] Firestore doc created for", ticketId);

    // 2) Immediately create a skeleton ticket in RTDB (best effort)
    try {
      await createRtdbSkeletonTicket(ticketId, payload || {});
    } catch (err) {
      console.error("[submitTicketIdempotent] createRtdbSkeletonTicket FAILED for", ticketId, err);
      // continue; the client can retry / we will kick off write below
    }

    // 3) Kick off RTDB ticket creation/update in background (non-blocking)
    kickOffTicketRecordUpdate(ticketId, payload || {});

    // 4) Fire-and-forget notification email
    notifyNewTicketCreated(ticketId, payload || {}).catch((err) => {
      console.error("[submitTicketIdempotent] notifyNewTicketCreated FAILED for", ticketId, err);
    });

    // 5) Return immediately
    return res.status(200).json({
      created: true,
      ticketId,
    });

    } catch (err) {
    const status = Number(err?.statusCode || err?.status || 500);

    console.error("[submitTicketIdempotent] ERROR:", {
      status,
      error: err?.message || String(err),
    });

    return res.status(status).json({
      error: String(err?.message || err || "Unknown error"),
    });
  }
}

// ---------- Gen1 (keep existing name + same runWith) ----------
exports.submitTicketIdempotent = functionsV1
  .region("europe-west1")
  .runWith({
    timeoutSeconds: 30,
    memory: "512MB",
  })
  .https.onRequest(submitTicketIdempotentHandler_);

// ---------- Gen2 (new name) ----------
exports.submitTicketIdempotentV2 = onRequestV2(
  v2Opts_({ timeoutSeconds: 30, memory: "512MiB" }),
  submitTicketIdempotentHandler_
);



// ---------- Shared handler (Gen1 + Gen2) ----------
async function requestRsvpUpdateCodeHandler_(req, res) {
  const { allowed, preflightHandled } = setCors(req, res);
  if (preflightHandled) return;
  if (!allowed) return res.status(403).json({ error: "Origin not allowed" });

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const ctype = (req.get("content-type") || "").toLowerCase();
  if (!ctype.includes("application/json")) {
    return res.status(400).json({ error: "Use application/json" });
  }

  try {
    const { ticketId, email } = req.body || {};
    const tid = String(ticketId || "").trim();
    const rawEmail = String(email || "").trim().toLowerCase();

    if (!tid || !rawEmail) {
      return res.status(400).json({ error: "Missing ticketId or email" });
    }

    const rtdb = admin.database();

    // 1) Ticket must exist
    const ticketSnap = await rtdb.ref(`tickets/${tid}`).get();
    if (!ticketSnap.exists()) {
      return res.status(404).json({ error: "Ticket not found" });
    }

    // 2) Existing RSVP for that email must exist
    const rsvpSnap = await rtdb.ref(`rsvpResponses/${tid}`).get();
    if (!rsvpSnap.exists()) {
      return res.status(404).json({ error: "No RSVP found for this ticket/email" });
    }

    const all = rsvpSnap.val() || {};
    const emailNorm = rawEmail;
    let hasEmail = false;

    for (const value of Object.values(all)) {
      const vEmail = String(value?.email || "").trim().toLowerCase();
      if (vEmail && vEmail === emailNorm) {
        hasEmail = true;
        break;
      }
    }

    if (!hasEmail) {
      return res.status(404).json({ error: "No RSVP found for this ticket/email" });
    }

    // 3) Generate and store code
    const safeKey = makeSafeEmailKey(rawEmail);
    const otpRef = rtdb.ref(`rsvpOtp/${tid}/${safeKey}`);

    const code = String(Math.floor(100000 + Math.random() * 900000)); // 6 digits
    const nowMs = Date.now();
    const ttlMinutes = 15;
    const expiresAt = nowMs + ttlMinutes * 60 * 1000;

    await otpRef.set({
      code,
      createdAt: admin.database.ServerValue.TIMESTAMP,
      expiresAt,
      attempts: 0,
    });

    // 4) Send code by email
    await sendSupportEmail({
      to: rawEmail,
      subject: "Confirm your RSVP update",
      text: `Use this code to confirm your RSVP update: ${code}\n\nThis code expires in ${ttlMinutes} minutes.`,
      html: `
        <p>Use this code to confirm your RSVP update:</p>
        <p><strong style="font-size:18px;">${code}</strong></p>
        <p>This code expires in ${ttlMinutes} minutes.</p>
      `,
    });

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("[requestRsvpUpdateCode] error", err);
    return res.status(500).json({ error: String(err?.message || err) });
  }
}

// ---------- Gen1 (keep existing name) ----------
exports.requestRsvpUpdateCode = functionsV1
  .region("europe-west1")
  .https.onRequest(requestRsvpUpdateCodeHandler_);

// ---------- Gen2 (new name) ----------
exports.requestRsvpUpdateCodeV2 = onRequestV2(
  v2Opts_({ timeoutSeconds: 60, memory: "256MiB" }),
  requestRsvpUpdateCodeHandler_
);







/* =============================== NOTES ================================ */
/* =============================== NOTES ================================ */
/**
 * - CORS is now centralized in setCors(). Do NOT set headers anywhere else.
 * - Works for both prod and dev projects automatically (based on projectId).
 * - Client should call europe-west1 endpoints for both functions.
 * - Deploy:
 *   firebase deploy --only functions:mergeAndPublishV2,functions:submitTicketIdempotent
 */


/* -------------------------------------------------------------------------- */
/* ✅ Notes for future maintenance                                            */
/* -------------------------------------------------------------------------- */
/**
 * 🧩 Adding more functions:
 * Simply define a new `exports.functionName = functions.region(...).https.onRequest(...)`
 *
 * ⚙️ Deploy commands:
 *   - Deploy both:   firebase deploy --only functions
 *   - Deploy one:    firebase deploy --only functions:mergeAndPublishV2
 *                    firebase deploy --only functions:submitTicketIdempotent
 *
 * 🔒 Security:
 *   - Firestore rules don’t apply to Admin SDK (runs with full privileges).
 *   - CORS restricted to https://www.myspecialinvitation.com — add localhost if needed.
 */





// validate code and update RSVP
// ---------- Shared handler (Gen1 + Gen2) ----------
async function confirmRsvpUpdateHandler_(req, res) {
  const { allowed, preflightHandled } = setCors(req, res);
  if (preflightHandled) return;
  if (!allowed) return res.status(403).json({ error: "Origin not allowed" });

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const ctype = (req.get("content-type") || "").toLowerCase();
  if (!ctype.includes("application/json")) {
    return res.status(400).json({ error: "Use application/json" });
  }

  try {
    const { ticketId, email, code, rsvpData } = req.body || {};
    const tid = String(ticketId || "").trim();
    const rawEmail = String(email || "").trim().toLowerCase();
    const userCode = String(code || "").trim();

    if (!tid || !rawEmail || !userCode) {
      return res.status(400).json({ error: "Missing ticketId, email or code" });
    }

    const rtdb = admin.database();
    const safeKey = makeSafeEmailKey(rawEmail);
    const otpRef = rtdb.ref(`rsvpOtp/${tid}/${safeKey}`);
    const otpSnap = await otpRef.get();

    if (!otpSnap.exists()) {
      return res.status(400).json({ error: "No active code. Please request a new one." });
    }

    const otp = otpSnap.val() || {};
    const nowMs = Date.now();
    const expiresAt = Number(otp.expiresAt || 0);
    const attempts = Number(otp.attempts || 0);

    if (expiresAt && nowMs > expiresAt) {
      await otpRef.remove().catch(() => { });
      return res.status(400).json({ error: "This code has expired. Please request a new one." });
    }

    const MAX_ATTEMPTS = 5;
    if (attempts >= MAX_ATTEMPTS) {
      await otpRef.remove().catch(() => { });
      return res.status(400).json({ error: "Too many invalid attempts. Please request a new code." });
    }

    if (String(otp.code || "").trim() !== userCode) {
      await otpRef.update({ attempts: attempts + 1 }).catch(() => { });
      return res.status(400).json({ error: "Invalid code. Please try again." });
    }

    // Code is valid → find RSVP by email
    const responsesRef = rtdb.ref(`rsvpResponses/${tid}`);
    const rsvpSnap = await responsesRef.get();
    if (!rsvpSnap.exists()) {
      return res.status(404).json({ error: "No RSVP found for this ticket/email" });
    }

    const all = rsvpSnap.val() || {};
    const emailNorm = rawEmail;
    let matchedKey = null;

    for (const [key, value] of Object.entries(all)) {
      const vEmail = String(value?.email || "").trim().toLowerCase();
      if (vEmail && vEmail === emailNorm) {
        matchedKey = key;
        break;
      }
    }

    if (!matchedKey) {
      return res.status(404).json({ error: "No RSVP found for this ticket/email" });
    }

    const targetRef = rtdb.ref(`rsvpResponses/${tid}/${matchedKey}`);
    await targetRef.set({
      ...(rsvpData && typeof rsvpData === "object" ? rsvpData : {}),
      email: rawEmail,
      updatedAt: admin.database.ServerValue.TIMESTAMP,
    });

    // One-time use: remove OTP
    await otpRef.remove().catch(() => { });

    return res.status(200).json({ ok: true, mode: "updated", rsvpKey: matchedKey });
  } catch (err) {
    console.error("[confirmRsvpUpdate] error", err);
    return res.status(500).json({ error: String(err?.message || err) });
  }
}

// ---------- Gen1 (keep existing name) ----------
exports.confirmRsvpUpdate = functionsV1
  .region("europe-west1")
  .https.onRequest(confirmRsvpUpdateHandler_);

// ---------- Gen2 (new name) ----------
exports.confirmRsvpUpdateV2 = onRequestV2(
  v2Opts_({ timeoutSeconds: 60, memory: "256MiB" }),
  confirmRsvpUpdateHandler_
);


// Send a confirmation email to the guest when a new RSVP is created.
// Path: rsvpResponses/{ticketId}/{rsvpId}
/*
What this does:
Triggers only on new RSVP entries (your first submission, not updates).
Sends a structured confirmation email to the guest.
Summarises:
Attendance (“yes”/“no”).
Which events they’re attending (if you use attendEvents).
Their message.
Whether they opted into updates.
It uses the same Gmail infrastructure you already have for ticket notifications, so no extra configuration.

::: How this behaves with your current update flow ::
Your Level-2 “email code” update flow does:
Find existing RSVP by email.
Verify code via Cloud Function.
updateExistingRsvp(...) the same rsvpResponses/{ticketId}/{rsvpKey} node.
That is an update, not a new push. So:
onCreate does not fire on update.
Guests get a confirmation email only on the first RSVP, exactly as you wanted.
If in future you want a “Your RSVP was updated” email as well, we can add a second trigger on .onUpdate.
*/


async function onRsvpCreatedSendConfirmationCore_(ticketId, rsvpId, rsvp, source) {
  const guestEmail = String(rsvp.email || "").trim();
  if (!guestEmail) {
    console.log("[onRsvpCreatedSendConfirmation] No email on RSVP", ticketId, rsvpId);
    return;
  }

  // ---- SEND-ONCE GUARD ----
  const claim = await claimRsvpConfirmationSend_(ticketId, rsvpId, source);
  if (!claim.ok) {
    console.log("[onRsvpCreatedSendConfirmation] Skip (already sent or locked)", ticketId, rsvpId);
    return;
  }

  const attemptId = claim.attemptId;

  try {
    const guestName = String((rsvp.guestName || "Guest")).trim();

    // Load ticket metadata to make the email nicer
    let ticket = null;
    try {
      const ticketSnap = await admin.database().ref(`tickets/${ticketId}`).get();
      ticket = ticketSnap.exists() ? ticketSnap.val() : null;
    } catch (err) {
      console.error("[onRsvpCreatedSendConfirmation] Failed to load ticket", ticketId, err);
    }

    const form = (ticket && ticket.form) || {};
    const events = Array.isArray(form.events) ? form.events : [];

    const bride = form.BrideNm || form.Bride || form.brideName || form.bride || "";
    const groom = form.BridegrmNm || form.Bridegroom || form.Groom || form.groom || "";
    const invitationType =
      ticket?.invitationType || form["Invitation Type"] || ticket?.category || "Invitation";

    let titlePart = invitationType;
    if (bride && groom) titlePart = `${bride} & ${groom} ${invitationType}`;
    else if (bride || groom) titlePart = `${bride || groom} ${invitationType}`;

    const subject = `Your RSVP has been received ${titlePart}`;

    // Build event list with per-event attendance if available
    const attendEvents = rsvp.attendEvents || {};
    let eventListHtml = "";

    if (events.length > 0) {
      eventListHtml += "<p>Your response for the event(s):</p><ul>";
      events.forEach((ev, idx) => {
        const idxKey = String(idx + 1);
        const attendingThis = attendEvents[idxKey] === true;

        const typeRaw = ev.type || ev.Type || "";
        const label =
          ev.typeFriendly ||
          toFriendlyEventType(typeRaw) ||
          `Event ${idx + 1}`;

        const date = ev.Date || ev.date || "";
        const time = ev.Time || ev.time || "";
        const city = ev.City || ev.city || "";
        const country = ev.Country || ev.country || "";

        const whereBits = [date, time, city, country].filter(Boolean);
        const whereStr = whereBits.length ? " – " + whereBits.join(" · ") : "";

        eventListHtml += `<li>${attendingThis ? "✅" : "❌"} ${escapeHtml(label)}${escapeHtml(whereStr)}</li>`;
      });
      eventListHtml += "</ul>";
    }

    let attendingText;
    if (rsvp.attending === "yes") attendingText = "We are happy that you will attend this event.";
    else if (rsvp.attending === "no") attendingText = "We are sorry that you cannot attend, but thank you for letting us know.";
    else attendingText = "Your response has been recorded.";

    const guestMsgHtml = rsvp.message
      ? `<p><strong>Your message:</strong><br>${escapeHtml(rsvp.message)}</p>`
      : "";

    const notifyPart =
      typeof rsvp.notifyAboutUpdates === "boolean"
        ? `<p>Updates about this event: <strong>${rsvp.notifyAboutUpdates ? "Yes" : "No"}</strong></p>`
        : "";

    const html = `
      <p>Dear ${escapeHtml(guestName)},</p>
      <p>${attendingText}</p>
      ${eventListHtml}
      ${guestMsgHtml}
      ${notifyPart}
      <p>If you need to change your RSVP, please use the same link you used to submit this response.</p>
      <p>Best regards,<br/>MySpecialInvitation</p>
    `;

    await sendSupportEmail({ to: guestEmail, subject, html });

    await markRsvpConfirmationSent_(ticketId, rsvpId, attemptId);

    console.log("[onRsvpCreatedSendConfirmation] Email sent to", guestEmail, "for", ticketId, rsvpId);
  } catch (err) {
    console.error("[onRsvpCreatedSendConfirmation] FAILED", ticketId, rsvpId, err);
    await markRsvpConfirmationFailed_(ticketId, rsvpId, attemptId, err);

    // Optional: throw to encourage platform retry (safe due to lock logic)
    // throw err;
  }
}

// v1 (existing name kept)
exports.onRsvpCreatedSendConfirmation = functionsV1
  .region("europe-west1")
  .database.ref("/rsvpResponses/{ticketId}/{rsvpId}")
  .onCreate(async (snap, context) => {
    const { ticketId, rsvpId } = context.params;
    const rsvp = snap.val() || {};
    await onRsvpCreatedSendConfirmationCore_(ticketId, rsvpId, rsvp, "v1");
    return null;
  });

// v2 (new name)
exports.onRsvpCreatedSendConfirmationV2 = onValueCreated(
  { region: "europe-west1", ref: "/rsvpResponses/{ticketId}/{rsvpId}" },
  async (event) => {
    const { ticketId, rsvpId } = event.params;
    const rsvp = event.data?.val() || {};
    await onRsvpCreatedSendConfirmationCore_(ticketId, rsvpId, rsvp, "v2");
  }
);


//const admin = require("firebase-admin");
const logger = require("firebase-functions/logger");
const { onValueUpdated } = require("firebase-functions/database");

if (!admin.apps.length) {
  admin.initializeApp();
}

//const rtdb = admin.database();
const fs = admin.firestore();


const { onRequest } = require("firebase-functions/v2/https");

exports.saveLatestNewsAndNotify = onRequest(
  { region: "europe-west1", cors: true },
  async (req, res) => {
    try {
      if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
      }

      await requireValidAppCheck_(req);

      const authHeader = String(req.headers.authorization || "");

      const match = authHeader.match(/^Bearer\s+(.+)$/i);
      if (!match) {
        return res.status(401).json({ error: "Missing bearer token" });
      }

      const decoded = await admin.auth().verifyIdToken(match[1]);
      const uid = decoded.uid;

      const ticketId = String(req.body?.ticketId || "").trim();
      const text = String(req.body?.text || "").trim();

      if (!ticketId || !text) {
        return res.status(400).json({ error: "ticketId and text are required" });
      }

      const ticketRef = rtdb.ref(`tickets/${ticketId}`);
      const ticketSnap = await ticketRef.get();
      if (!ticketSnap.exists()) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const ticket = ticketSnap.val() || {};
      if (String(ticket.ownerUid || "") !== uid) {
        return res.status(403).json({ error: "Not allowed for this ticket" });
      }

      const now = Date.now();

      await ticketRef.child("latestNews").set({
        text,
        updatedAt: now,
        updatedByUid: uid,
      });

      const rsvpSnap = await rtdb.ref(`rsvpResponses/${ticketId}`).get();
      const rsvpMap = rsvpSnap.exists() ? (rsvpSnap.val() || {}) : {};

      const recipients = Object.values(rsvpMap).filter((row) => {
        const email = String(row?.email || "").trim();
        const attending = String(row?.attending || "").trim().toLowerCase();
        return email && row?.notifyAboutUpdates === true && attending === "yes";
      });

      const hostName = computeHostNameForTicket(ticket);
      const eventLabel = String(ticket?.invitationType || ticket?.form?.type || "Invitation").trim();

      const subjectLine = hostName && hostName !== "Host"
        ? `New update for ${hostName} - ${eventLabel}`
        : `New update for ${eventLabel}`;

      const token = String(ticket?.access?.invitationToken || "").trim();
      const invitationUrl = token
        ? `https://www.myspecialinvitation.com/invite/prvt-invite.html?ticket=${encodeURIComponent(ticketId)}&token=${encodeURIComponent(token)}`
        : `https://www.myspecialinvitation.com/invite/prvt-invite.html?ticket=${encodeURIComponent(ticketId)}`;

      let notified = 0;

      for (const row of recipients) {
        const to = String(row.email || "").trim();
        if (!to) continue;

        const html = [
          `<p>A new alert message was posted for <strong>${escapeHtml(hostName)}</strong> - <strong>${escapeHtml(eventLabel)}</strong>.</p>`,
          `<p><a href="${invitationUrl}">Open the invitation</a></p>`,
          `<p><em>The message is available on the invitation homepage.</em></p>`
        ].join("\n");

        await sendSupportEmail({
          to,
          subject: subjectLine,
          html,
          replyTo: "no-reply@myspecialinvitation.com",
        });

        notified += 1;
      }



      return res.status(200).json({
        ok: true,
        ticketId,
        notified
      });
        } catch (err) {
      const status = Number(err?.statusCode || err?.status || 500);

      console.error("[saveLatestNewsAndNotify] failed:", {
        status,
        error: err?.message || String(err),
      });

      return res.status(status).json({
        error: err?.message || "Unknown error"
      });
    }
  }
);

//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
/*:::::::::::::::::::::::::::::::::::::::::SCANNER SOLUTION:::::::::::::::::::::::::::::::::::::::::::::::::::::::::
This uses the Admin SDK method Firebase documents for custom claims and a callable function, 
which Firebase documents for client-to-backend calls from web apps.
*/
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::


// const logger = require("firebase-functions/logger");  //already defined
// const admin = require("firebase-admin");  //already defined

if (!admin.apps.length) {
  admin.initializeApp();
}

function getBootstrapEmails() {
  return String(process.env.BOOTSTRAP_ADMIN_EMAILS || "")
    .split(",")
    .map(v => v.trim().toLowerCase())
    .filter(Boolean);
}

function canManageRoles(request) {
  const email = String(request.auth?.token?.email || "").toLowerCase();
  const claims = request.auth?.token || {};
  const bootstrapEmails = getBootstrapEmails();

  return !!claims.admin || bootstrapEmails.includes(email);
}

exports.setUserRole = onCall(
  { region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
   },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    if (!canManageRoles(request)) {
      throw new HttpsError("permission-denied", "You are not allowed to manage roles.");
    }

    const data = request.data || {};
    const uid = String(data.uid || "").trim();
    const email = String(data.email || "").trim().toLowerCase();
    const role = String(data.role || "").trim().toLowerCase();
    const enabled = data.enabled !== false;


    if (!["scanner", "admin", "host"].includes(role)) {
      throw new HttpsError("invalid-argument", "Role must be scanner, admin, or host.");
    }

    const auth = admin.auth();

    let userRecord;

    try {
      if (uid) {
        userRecord = await auth.getUser(uid);
      } else if (email) {
        userRecord = await auth.getUserByEmail(email);
      } else {
        throw new HttpsError("invalid-argument", "Provide uid or email.");
      }
    } catch (err) {
      if (err?.code === "auth/user-not-found") {
        throw new HttpsError(
          "not-found",
          `No Firebase Auth user found for ${uid || email}.`
        );
      }

      console.error("setUserRole lookup failed:", err);
      throw new HttpsError("internal", "User lookup failed.");
    }

    const existingClaims = userRecord.customClaims || {};
    const nextClaims = { ...existingClaims };

    if (enabled) {
      nextClaims[role] = true;
    } else {
      delete nextClaims[role];
    }

    await auth.setCustomUserClaims(userRecord.uid, nextClaims);

    logger.info("Role updated", {
      byUid: request.auth.uid,
      byEmail: request.auth.token?.email || null,
      targetUid: userRecord.uid,
      targetEmail: userRecord.email || null,
      role,
      enabled
    });


    return {
      ok: true,
      message: `Role ${role} ${enabled ? "granted" : "removed"} for ${userRecord.email || userRecord.uid}.`,
      uid: userRecord.uid,
      email: userRecord.email || null,
      claims: nextClaims
    };
  }
);


// ======================================================================================
// QR / CHECK-IN HELPERS
// ======================================================================================

//const crypto = require("crypto");

function lower_(v) {
  return String(v || "").trim().toLowerCase();
}

function tokenHash_(token) {
  return crypto
    .createHash("sha256")
    .update(String(token || ""))
    .digest("hex")
    .slice(0, 40);
}

function firstNonEmpty_(...vals) {
  for (const v of vals) {
    const s = String(v || "").trim();
    if (s) return s;
  }
  return "";
}

//ownership helpers

function ticketOwnerUid_(ticket) {
  return firstNonEmpty_(
    ticket?.ownerUid,
    ticket?.owner?.uid,
    ticket?.owner?.ownerUid,
    ticket?.meta?.ownerUid,
    ticket?.access?.ownerUid
  );
}

function ticketOwnerEmail_(ticket) {
  return firstNonEmpty_(
    ticket?.ownerEmail,
    ticket?.owner?.email,
    ticket?.meta?.ownerEmail,
    ticket?.access?.ownerEmail
  );
}

async function assertTicketScanAccess_(request, db, ticket) {
  const claims = request.auth?.token || {};

  if (claims.admin) {
    return {
      isAdmin: true,
      ownerUid: ticketOwnerUid_(ticket),
      ownerEmail: ticketOwnerEmail_(ticket),
      viaDelegate: false
    };
  }

  const callerUid = String(request.auth?.uid || "").trim();
  const callerEmail = lower_(request.auth?.token?.email || "");
  const ownerUid = ticketOwnerUid_(ticket);
  const ownerEmail = lower_(ticketOwnerEmail_(ticket));

  const matchesOwnerUid =
    !!callerUid &&
    !!ownerUid &&
    callerUid === ownerUid;

  const matchesOwnerEmail =
    !ownerUid &&
    !!callerEmail &&
    !!ownerEmail &&
    callerEmail === ownerEmail;

  if (matchesOwnerUid || matchesOwnerEmail) {
    return {
      isAdmin: false,
      ownerUid,
      ownerEmail,
      viaDelegate: false
    };
  }

  if (ownerUid && callerUid) {
    const delegateAssignment = await getActiveDelegateAssignment_(db, ownerUid, callerUid);
    if (delegateAssignment) {
      return {
        isAdmin: false,
        ownerUid,
        ownerEmail,
        viaDelegate: true
      };
    }
  }

  throw new HttpsError(
    "permission-denied",
    "You don't have access to this invitation."
  );
}

//:::::::::::::::::::::::::::::::::

function nowMs_() {
  return Date.now();
}

function isActiveWindow_(validFrom, validTo, now = nowMs_()) {
  const fromOk = !validFrom || Number(validFrom) <= now;
  const toOk = !validTo || Number(validTo) >= now;
  return fromOk && toOk;
}

async function getOwnerActiveEntitlement_(db, ownerUid) {
  const snap = await db.ref(`scannerEntitlements/${ownerUid}`).once("value");
  if (!snap.exists()) return null;

  const all = snap.val() || {};
  const now = nowMs_();

  const entries = Object.entries(all)
    .map(([id, v]) => ({ id, ...(v || {}) }))
    .filter(row =>
      lower_(row.status) === "active" &&
      isActiveWindow_(row.validFrom, row.validTo, now)
    )
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));

  return entries[0] || null;
}


// Used to solve possible double payment clicks for MSI-QR
async function getOwnerPendingScannerCheckout_(db, ownerUid) {
  const snap = await db.ref(`scannerEntitlements/${ownerUid}`).once("value");
  if (!snap.exists()) return null;

  const all = snap.val() || {};
  const now = nowMs_();
  const PENDING_WINDOW_MS = 30 * 60 * 1000; // 30 minutes

  const entries = Object.entries(all)
    .map(([id, v]) => ({ id, ...(v || {}) }))
    .filter((row) => {
      const status = lower_(row.status || "");
      const paymentStatus = lower_(row.paymentStatus || row?.payment?.status || "");
      const checkoutCreatedAt =
        Number(row?.payment?.checkoutCreatedAt || 0) ||
        Number(row?.checkoutCreatedAt || 0) ||
        0;

      const looksPending =
        status === "pending_payment" ||
        paymentStatus === "pending" ||
        paymentStatus === "checkout_created";

      const stillFresh =
        checkoutCreatedAt > 0 &&
        (now - checkoutCreatedAt) < PENDING_WINDOW_MS;

      return looksPending && stillFresh;
    })
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));

  return entries[0] || null;
}



async function countActiveDelegates_(db, ownerUid, entitlementId = "") {
  const snap = await db.ref(`scannerAssignments/${ownerUid}`).once("value");
  if (!snap.exists()) return 0;

  const all = snap.val() || {};
  const now = nowMs_();

  return Object.values(all).filter(v => {
    const row = v || {};
    const sameEntitlement = !entitlementId || String(row.entitlementId || "") === String(entitlementId);
    return (
      lower_(row.status) === "active" &&
      sameEntitlement &&
      isActiveWindow_(row.validFrom, row.validTo, now)
    );
  }).length;
}

async function getActiveDelegateAssignment_(db, ownerUid, delegateUid) {
  const snap = await db.ref(`scannerAssignments/${ownerUid}/${delegateUid}`).once("value");
  if (!snap.exists()) return null;

  const row = snap.val() || {};
  if (lower_(row.status) !== "active") return null;
  if (!isActiveWindow_(row.validFrom, row.validTo)) return null;

  return row;
}

async function assertHostOwnsSeats_(db, hostUid) {
  const entitlement = await getOwnerActiveEntitlement_(db, hostUid);
  if (!entitlement) {
    throw new HttpsError(
      "failed-precondition",
      "No active scanner entitlement found for this host."
    );
  }
  return entitlement;
}

async function countActiveAssignmentsForDelegate_(db, delegateUid) {
  const snap = await db.ref("scannerAssignments").once("value");
  if (!snap.exists()) return 0;

  const allOwners = snap.val() || {};
  const now = nowMs_();
  let count = 0;

  for (const ownerAssignments of Object.values(allOwners)) {
    const row = ownerAssignments?.[delegateUid];
    if (
      row &&
      lower_(row.status) === "active" &&
      isActiveWindow_(row.validFrom, row.validTo, now)
    ) {
      count += 1;
    }
  }

  return count;
}


async function assertCanManageDelegates_(request, db, ownerUid) {
  const claims = request.auth?.token || {};
  if (claims.admin) return;

  const callerUid = String(request.auth?.uid || "").trim();
  if (!callerUid || callerUid !== String(ownerUid || "").trim()) {
    throw new HttpsError(
      "permission-denied",
      "Only the host owner or an admin can manage delegates."
    );
  }

  await assertHostOwnsSeats_(db, callerUid);
}

//::::::Begin Access-scope rebuild helpers:::::::::::::::::::

// derive normalized portal scopes from RTDB source-of-truth records
// so people.html and protected pages can read accessScopes/{uid}.
function deepMergeScopeMaps_(target, source) {
  for (const [uid, scopes] of Object.entries(source || {})) {
    target[uid] ||= {};
    Object.assign(target[uid], scopes || {});
  }
  return target;
}

function buildHostScope_({ validFrom, validTo, ticketCount }) {
  return {
    scopeId: "HOST-PORTAL",
    kind: "host",
    label: "Host Admin",
    landingUrl: "/admin/hostadmin.html",
    status: "active",
    targetId: "HOST-PORTAL",
    validFrom,
    validTo,
    meta: {
      source: "tickets",
      ticketCount,
    },
  };
}

// Build the normalized AGENT-PORTAL scope object stored under accessScopes/{uid}.
// Rebuild agent portal scope from agentAccounts/{uid} and materialize it into accessScopes/{uid}.
function buildAgentScope_({ uid, agentId, validFrom, validTo, assignedCodesCount }) {
  return {
    scopeId: "AGENT-PORTAL",
    kind: "agent",
    label: "Agent Dashboard",
    landingUrl: "/agent/agent-dashboard.html",
    status: "active",
    targetId: agentId || uid,
    validFrom,
    validTo,
    meta: {
      source: "agentAccounts",
      agentId: agentId || null,
      assignedCodesCount: Number(assignedCodesCount || 0),
    },
  };
}

// Recompute the agent portal scope from agentAccounts/{uid}.
// Returns AGENT-PORTAL only when the account is active and within its validity window.
async function rebuildAgentScopeFromAccount_(uid) {
  if (!uid) return { [uid]: {} };

  const out = { [uid]: {} };
  const snap = await rtdb.ref(`agentAccounts/${uid}`).get();
  if (!snap.exists()) return out;

  const row = snap.val() || {};
  const status = lower_(row.status || "");
  const role = lower_(row.role || "agent");
  const validFrom = Number(row.validFrom || 0);
  const validTo = Number(row.validTo || 0);

  if (role && role !== "agent") return out;
  if (status !== "active") return out;
  if (!isActiveWindow_(validFrom, validTo, nowMs_())) return out;

  const assignedCodesCount = Object.keys(row.assignedCodes || {}).length;

  out[uid]["AGENT-PORTAL"] = buildAgentScope_({
    uid,
    agentId: String(row.agentId || "").trim() || uid,
    validFrom,
    validTo,
    assignedCodesCount,
  });

  return out;
}


// Rebuild and write only the agent scope for one UID while preserving other scope kinds.
async function rebuildAndApplyAgentScopesForUid_(uid) {
  if (!uid) return {};

  const agentScopeMap = await rebuildAgentScopeFromAccount_(uid);
  const nextAgentScopes = agentScopeMap[uid] || {};

  console.log("[agentScope] nextAgentScopes before write:", {
    uid,
    nextAgentScopes,
  });

  const merged = await replaceScopesOfKindForUid_(uid, nextAgentScopes, "agent");

  console.log("[agentScope] accessScopes after agent replace:", {
    uid,
    merged,
  });

  return nextAgentScopes;
}



function buildScannerOwnerScope_({ ownerUid, entitlementId, validFrom, validTo }) {
  return {
    scopeId: `SCN-OWNER-${entitlementId}`,
    kind: "scanner",
    label: "MSI QR Code",
    landingUrl: "https://www.msiqrcode.com/scanner.html",
    status: "active",
    targetId: entitlementId,
    validFrom,
    validTo,
    meta: {
      source: "scannerEntitlements",
      accessMode: "owner",
      ownerUid,
      entitlementId,
    },
  };
}

function buildScannerDelegateScope_({
  ownerUid,
  delegateUid,
  entitlementId,
  validFrom,
  validTo,
}) {
  return {
    scopeId: `SCN-DELEGATE-${entitlementId}`,
    kind: "scanner",
    label: "MSI QR Code",
    landingUrl: "https://www.msiqrcode.com/scanner.html",
    status: "active",
    targetId: entitlementId,
    validFrom,
    validTo,
    meta: {
      source: "scannerAssignments",
      accessMode: "delegate",
      ownerUid,
      delegateUid,
      entitlementId,
    },
  };
}

// Rebuild host portal scope from current paid, non-deleted, unexpired tickets for one owner UID.
async function rebuildHostScopeFromTickets_(ownerUid) {
  if (!ownerUid) return {};

  const now = Date.now();
  const out = { [ownerUid]: {} };

  const snap = await rtdb.ref("tickets").get();
  const tickets = snap.val() || {};

  const qualifying = [];

  for (const [ticketId, ticket] of Object.entries(tickets)) {
    if (!ticket || String(ticket.ownerUid || "") !== String(ownerUid)) continue;

    const access = ticket.access || {};
    const paymentStatus = String(access.paymentStatus || "").toLowerCase();
    const expiresAt = Number(access.expiresAt || 0);
    const isDeleted = access.isDeleted === true;

    //if (paymentStatus !== "paid") continue;
    if (!["pending", "paid"].includes(paymentStatus)) continue;
    if (isDeleted) continue;
    if (!expiresAt || expiresAt <= now) continue;

    qualifying.push({
      ticketId,
      createdAt: Number(ticket.createdAt || access.createdAt || now),
      expiresAt,
    });
  }

  console.log("[hostScope] qualifying tickets after scan:", {
    ownerUid,
    count: qualifying.length,
    qualifying,
  });

  if (!qualifying.length) {

    console.log("[hostScope] rebuildHostScopeFromTickets_ returning:", out);
    return out;
  }



  const validFrom = Math.min(...qualifying.map(x => x.createdAt));
  const validTo = Math.max(...qualifying.map(x => x.expiresAt));

  out[ownerUid]["HOST-PORTAL"] = buildHostScope_({
    validFrom,
    validTo,
    ticketCount: qualifying.length,
  });

  return out;
}

/*
This works with the helper you already added earlier for preserving other scope kinds. 
It updates only kind: "host" scopes and keeps scanner, agent, or admin scopes intact.
*/
async function rebuildAndApplyHostScopesForOwnerUid_(ownerUid) {
  if (!ownerUid) return {};

  const hostScopeMap = await rebuildHostScopeFromTickets_(ownerUid);
  const nextHostScopes = hostScopeMap[ownerUid] || {};

  console.log("[hostScope] nextHostScopes before write:", {
    ownerUid,
    nextHostScopes,
  });

  const merged = await replaceScopesOfKindForUid_(ownerUid, nextHostScopes, "host");

  console.log("[hostScope] accessScopes after host replace:", {
    ownerUid,
    merged,
  });

  return nextHostScopes;
}

async function rebuildScannerOwnerAndDelegates_(ownerUid) {
  if (!ownerUid) return {};

  const now = nowMs_();
  const out = {};

  const [entSnap, asgSnap] = await Promise.all([
    rtdb.ref(`scannerEntitlements/${ownerUid}`).get(),
    rtdb.ref(`scannerAssignments/${ownerUid}`).get(),
  ]);

  const entitlements = entSnap.val() || {};
  const assignments = asgSnap.val() || {};

  // Owner scopes
  for (const [entitlementId, ent] of Object.entries(entitlements)) {
    if (!ent) continue;

    const status = ent.status;
    const validFrom = Number(ent.validFrom || 0);
    const validTo = Number(ent.validTo || 0);

    if (!isActiveWindow_(validFrom, validTo, now) || lower_(status) !== "active") continue;

    out[ownerUid] ||= {};
    out[ownerUid][`SCN-OWNER-${entitlementId}`] = buildScannerOwnerScope_({
      ownerUid,
      entitlementId,
      validFrom,
      validTo,
    });
  }

  // Delegate scopes
  for (const [delegateUid, assignment] of Object.entries(assignments)) {
    if (!assignment) continue;

    const assignmentStatus = assignment.status;
    const assignmentValidFrom = Number(assignment.validFrom || 0);
    const assignmentValidTo = Number(assignment.validTo || 0);
    const entitlementId = String(assignment.entitlementId || "").trim();

    if (!delegateUid || !entitlementId) continue;
    if (!isActiveWindow_(assignmentValidFrom, assignmentValidTo, now) || lower_(assignmentStatus) !== "active") continue;

    const ent = entitlements[entitlementId];
    if (!ent) continue;

    const entStatus = ent.status;
    const entValidFrom = Number(ent.validFrom || 0);
    const entValidTo = Number(ent.validTo || 0);

    if (!isActiveWindow_(entValidFrom, entValidTo, now) || lower_(entStatus) !== "active") continue;

    const validFrom = Math.max(assignmentValidFrom || 0, entValidFrom || 0);
    const validTo = Math.min(
      assignmentValidTo || Number.MAX_SAFE_INTEGER,
      entValidTo || Number.MAX_SAFE_INTEGER
    );

    if (validTo <= now) continue;

    out[delegateUid] ||= {};
    out[delegateUid][`SCN-DELEGATE-${entitlementId}`] = buildScannerDelegateScope_({
      ownerUid,
      delegateUid,
      entitlementId,
      validFrom,
      validTo,
    });
  }

  return out;
}
//::::::::::::::::::::::::::::::::::::::::::::::::::::
//::::::End Access-scope rebuild helpers:::::::::::::::::::
//::::::::::::::::::::::::::::::::::::::::::::::::::::::::



/*
What this does:
replaces only kind: "scanner" scopes
keeps existing host, agent, or admin scopes intact
That is important now that one user can have multiple links on people.html.
*/
async function replaceScopesOfKindForUid_(uid, nextScopesForUid = {}, kindToReplace = "scanner") {
  if (!uid) return {};

  const ref = rtdb.ref(`accessScopes/${uid}`);
  const snap = await ref.get();
  const existing = snap.val() || {};

  const kept = {};
  for (const [scopeId, scope] of Object.entries(existing)) {
    const kind = lower_(scope?.kind || "");
    if (kind !== lower_(kindToReplace)) {
      kept[scopeId] = scope;
    }
  }

  const merged = {
    ...kept,
    ...(nextScopesForUid || {})
  };

  console.log("[hostScope] replaceScopesOfKindForUid_ input:", {
    uid,
    kindToReplace,
    existing,
    nextScopesForUid,
    merged,
  });

  await ref.set(merged);
  return merged;
}

async function applyScopeMapPreservingOtherKinds_(scopeMap = {}, kindToReplace = "scanner") {
  const writes = Object.entries(scopeMap).map(([uid, scopes]) =>
    replaceScopesOfKindForUid_(uid, scopes || {}, kindToReplace)
  );

  await Promise.all(writes);
}

/* What it does:
removes only scanner scopes
preserves host / agent / admin scopes
// Remove one scope kind for a specific UID while preserving all other portal scopes.
*/
async function clearScopesOfKindForUid_(uid, kindToClear = "scanner") {
  if (!uid) return {};

  const ref = rtdb.ref(`accessScopes/${uid}`);
  const snap = await ref.get();
  const existing = snap.val() || {};

  const kept = {};
  for (const [scopeId, scope] of Object.entries(existing)) {
    const kind = lower_(scope?.kind || "");
    if (kind !== lower_(kindToClear)) {
      kept[scopeId] = scope;
    }
  }

  await ref.set(kept);
  return kept;
}
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::



exports.syncAgentScopeFromAccount = functionsV1
  .region("europe-west1")
  .database.ref("/agentAccounts/{uid}")
  .onWrite(async (change, context) => {
    const uid = String(context.params.uid || "").trim();
    if (!uid) return null;

    try {
      if (!change.after.exists()) {
        await replaceScopesOfKindForUid_(uid, {}, "agent");
        console.log("[agentScope] cleared after agentAccounts delete:", { uid });
        return null;
      }

      await rebuildAndApplyAgentScopesForUid_(uid);
      console.log("[agentScope] rebuilt from agentAccounts write:", { uid });
      return null;
    } catch (err) {
      console.error("[agentScope] syncAgentScopeFromAccount failed:", {
        uid,
        err: err?.message || String(err),
      });
      return null;
    }
  });



function normalizeGuestNameForScan_(value) {
  return String(value || "").trim();
}

// Manual callable helper to accrue one agent sale from a ticket.
// Used for testing/admin repair before automatic payment-trigger wiring is added.
// Allows admin or the ticket owner to trigger sale accrual for a paid ticket.
exports.accrueAgentSaleForTicket = onCall(
  { region: "europe-west1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const data = request.data || {};
    const ticketId = String(data.ticketId || "").trim();

    if (!ticketId) {
      throw new HttpsError("invalid-argument", "ticketId is required.");
    }

    const db = admin.database();
    const ticketSnap = await db.ref(`tickets/${ticketId}`).get();

    if (!ticketSnap.exists()) {
      throw new HttpsError("not-found", "Ticket not found.");
    }

    const ticket = ticketSnap.val() || {};
    const ownerUid = String(ticket.ownerUid || "").trim();
    const claims = request.auth.token || {};

    // For now: allow admin OR the ticket owner to run the accrual manually
    if (!claims.admin && String(request.auth.uid || "") !== ownerUid) {
      throw new HttpsError(
        "permission-denied",
        "Admin or ticket owner access required."
      );
    }

    return await upsertAgentSaleFromTicket_(ticketId);
  }
);

// Automatically accrue one agent sale when a ticket payment status changes to "paid".
// - Watches /tickets/{ticketId}/access/paymentStatus
// - Runs only on a real transition into "paid"
// - Uses the existing upsertAgentSaleFromTicket_ helper
// - Keeps the manual callable available for repair/testing
exports.accrueAgentSaleOnPaymentStatus = functionsV1
  .region("europe-west1")
  .database.ref("/tickets/{ticketId}/access/paymentStatus")
  .onWrite(async (change, context) => {
    const ticketId = String(context.params.ticketId || "").trim();
    const before = lower_(change.before.val() || "");
    const after = lower_(change.after.val() || "");

    if (!ticketId) return null;

    // Only react to a transition into paid.
    if (after !== "paid") return null;
    if (before === "paid") return null;

    try {
      const ticketSnap = await admin.database().ref(`tickets/${ticketId}`).get();

      if (!ticketSnap.exists()) {
        console.warn("[paymentStatusPaid] ticket not found:", ticketId);
        return null;
      }

      let ticket = ticketSnap.val() || {};

      // Backfill paid metadata for manual_review/manual RTDB confirmation.
      await backfillPaidPaymentMetadata_(ticketId, ticket, "payment-status-trigger");

      // Reload after backfill so receipt uses the latest payment fields.
      const freshSnap = await admin.database().ref(`tickets/${ticketId}`).get();
      ticket = freshSnap.exists() ? freshSnap.val() || {} : ticket;

      // Agent accrual is attempted, but receipt must still be sent even for no-promo tickets.
      const agentResult = await upsertAgentSaleFromTicket_(ticketId);

      const confirmationResult = await notifyHostPaymentConfirmationOnce_({
        ticketId,
        ticket,
        source: "payment-status-trigger",
      });

      console.log("[paymentStatusPaid] completed:", {
        ticketId,
        before,
        after,
        agentResult,
        confirmationResult,
      });

      return null;
    } catch (err) {
      console.error("[paymentStatusPaid] failed:", {
        ticketId,
        before,
        after,
        err: err?.message || String(err),
      });
      return null;
    }

  });



function getScannedGuestName_(data) {
  return firstNonEmpty_(
    data?.scanGuestName,
    data?.guestName,
    data?.guest,
    data?.inviteeName,
    data?.attendeeName,
    data?.name
  );
}

function resolveGuestNameForScan_(data, ticket) {
  const form = ticket?.form || {};

  return firstNonEmpty_(
    data?.scanGuestName,
    data?.guestName,
    data?.guest,
    data?.inviteeName,
    data?.attendeeName,
    ticket?.guestName,
    form?.guestName,
    form?.guest,
    form?.attendeeName,
    form?.inviteeName,
    form?.recipientName
  );
}

function normalizeGuestKey_(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "");
}

function buildCheckinKey_(token, scannedGuestName = "") {
  const tokenKey = tokenHash_(token);
  const guestKey = normalizeGuestKey_(scannedGuestName);
  return guestKey ? `${tokenKey}__${guestKey}` : `${tokenKey}__ticket`;
}

// ======================================================================================
// VALIDATE QR CHECK-IN
// ======================================================================================
exports.validateQrCheckin = onCall(
  { region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
   },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const claims = request.auth.token || {};
    if (!claims.admin && !claims.scanner && !claims.host) {
      throw new HttpsError("permission-denied", "Host/scanner/admin access required.");
    }

    const data = request.data || {};
    const ticketId = String(data.ticketId || "").trim();
    const token = String(data.token || "").trim();

    if (!ticketId || !token) {
      throw new HttpsError("invalid-argument", "ticketId and token are required.");
    }

    const db = admin.database();

    let ticket;
    try {
      const ticketSnap = await db.ref(`tickets/${ticketId}`).once("value");
      if (!ticketSnap.exists()) {
        return {
          ok: false,
          status: "not_found",
          message: "This is not a valid MSI invitation.",
          ticketId,
          guestName: effectiveGuestName,
          eventLabel: "",
          paymentStatus: "",
          alreadyCheckedIn: false,
          checkedInAt: null,
          expiresAt: null
        };
      }
      ticket = ticketSnap.val() || {};
    } catch (err) {
      logger.error("validateQrCheckin ticket lookup failed", { ticketId, err });
      throw new HttpsError("internal", "Could not read invitation data.");
    }

    await assertTicketScanAccess_(request, db, ticket);

    const access = ticket.access || {};
    const status = ticket.status || {};
    const form = ticket.form || {};

    const storedToken = firstNonEmpty_(
      access.invitationToken,
      access.token,
      ticket.invitationToken,
      ticket.token
    );

    const paymentStatus = lower_(
      access.paymentStatus ||
      status.paymentStatus ||
      ticket.paymentStatus
    );

    const expiresAtRaw =
      access.expiresAt ??
      ticket.expiresAt ??
      status.expiresAt ??
      null;

    const expiresAt =
      expiresAtRaw == null || expiresAtRaw === ""
        ? null
        : Number(expiresAtRaw);

    const isDeleted =
      !!access.isDeleted ||
      !!status.isDeleted ||
      !!ticket.isDeleted;

    const lifecycle = lower_(status.lifecycle || status.overall || ticket.lifecycle);

    const eventLabel = firstNonEmpty_(
      ticket.invitationType,
      form.typeKey,
      form.type,
      ticket.category
    );

    const scannedGuestName = getScannedGuestName_(data);
    const guestName = resolveGuestNameForScan_(data, ticket);
    const effectiveGuestName = scannedGuestName || guestName;

    const checkKey = buildCheckinKey_(token, effectiveGuestName);
    let existingCheckin = null;

    try {
      const checkSnap = await db.ref(`checkins/${ticketId}/${checkKey}`).once("value");
      existingCheckin = checkSnap.exists() ? (checkSnap.val() || {}) : null;
    } catch (err) {
      logger.warn("validateQrCheckin checkin lookup failed", { ticketId, err });
    }

    const alreadyCheckedIn = !!existingCheckin?.checkedIn;
    const checkedInAt = existingCheckin?.checkedInAt || null;

    if (!storedToken) {
      return {
        ok: false,
        status: "invalid",
        message: "Ticket token is missing in RTDB.",
        ticketId,
        guestName,
        eventLabel,
        paymentStatus,
        alreadyCheckedIn: false,
        checkedInAt: null
      };
    }

    if (String(storedToken).trim() !== token) {
      return {
        ok: false,
        status: "invalid",
        message: "Token does not match ticket.",
        ticketId,
        guestName,
        eventLabel,
        paymentStatus,
        alreadyCheckedIn: false,
        checkedInAt: null
      };
    }

    if (isDeleted || lifecycle === "deleted" || lifecycle === "cancelled") {
      return {
        ok: false,
        status: "deleted",
        message: "Ticket is deleted or cancelled.",
        ticketId,
        guestName,
        eventLabel,
        paymentStatus,
        alreadyCheckedIn: false,
        checkedInAt: null
      };
    }

    if (Number.isFinite(expiresAt) && Date.now() > expiresAt) {
      return {
        ok: false,
        status: "expired",
        message: alreadyCheckedIn
          ? "Ticket has expired and was already checked in earlier."
          : "Ticket has expired.",
        ticketId,
        guestName,
        eventLabel,
        paymentStatus,
        alreadyCheckedIn,
        checkedInAt,
        expiresAt
      };
    }

    if (paymentStatus && !["paid", "gifted"].includes(paymentStatus)) {
      return {
        ok: false,
        status: "not_paid",
        message: `Ticket is not eligible for check-in. Payment status: ${paymentStatus}.`,
        ticketId,
        guestName,
        eventLabel,
        paymentStatus,
        alreadyCheckedIn,
        checkedInAt,
        expiresAt
      };
    }


    return {
      ok: true,
      status: alreadyCheckedIn ? "already_checked_in" : "valid",
      message: alreadyCheckedIn ? "Ticket already checked in." : "Ticket is valid.",
      ticketId,
      guestName,
      eventLabel,
      paymentStatus: paymentStatus || "paid",
      alreadyCheckedIn,
      checkedInAt
    };
  }
);




exports.confirmQrCheckin = onCall(
  { region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
   },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const claims = request.auth.token || {};
    if (!claims.admin && !claims.scanner && !claims.host) {
      throw new HttpsError("permission-denied", "Host/scanner/admin access required.");
    }

    const data = request.data || {};
    const ticketId = String(data.ticketId || "").trim();
    const token = String(data.token || "").trim();

    if (!ticketId || !token) {
      throw new HttpsError("invalid-argument", "ticketId and token are required.");
    }

    const db = admin.database();

    let ticket;
    try {
      const ticketSnap = await db.ref(`tickets/${ticketId}`).once("value");
      if (!ticketSnap.exists()) {
        return {
          ok: false,
          status: "not_found",
          message: "This is not a valid MSI invitation.",
          ticketId,
          guestName: effectiveGuestName,
          eventLabel: "",
          paymentStatus: "",
          alreadyCheckedIn: false,
          checkedInAt: null,
          expiresAt: null
        };
      }
      ticket = ticketSnap.val() || {};
    } catch (err) {
      logger.error("confirmQrCheckin ticket lookup failed", { ticketId, err });
      throw new HttpsError("internal", "Could not read invitation data.");
    }

    await assertTicketScanAccess_(request, db, ticket);

    const access = ticket.access || {};
    const status = ticket.status || {};
    const form = ticket.form || {};

    const storedToken = firstNonEmpty_(
      access.invitationToken,
      access.token,
      ticket.invitationToken,
      ticket.token
    );

    const paymentStatus = lower_(
      access.paymentStatus ||
      status.paymentStatus ||
      ticket.paymentStatus
    );

    const expiresAtRaw =
      access.expiresAt ??
      ticket.expiresAt ??
      status.expiresAt ??
      null;

    const expiresAt =
      expiresAtRaw == null || expiresAtRaw === ""
        ? null
        : Number(expiresAtRaw);

    const isDeleted =
      !!access.isDeleted ||
      !!status.isDeleted ||
      !!ticket.isDeleted;

    const lifecycle = lower_(status.lifecycle || status.overall || ticket.lifecycle);

    const eventLabel = firstNonEmpty_(
      ticket.invitationType,
      form.typeKey,
      form.type,
      ticket.category
    );

    const guestName = guestNameFromTicket_(ticket);

    if (!storedToken) {
      return {
        ok: false,
        status: "invalid",
        message: "Ticket token is missing in RTDB.",
        ticketId,
        guestName,
        eventLabel,
        paymentStatus,
        alreadyCheckedIn: false,
        checkedInAt: null,
        expiresAt
      };
    }

    if (String(storedToken).trim() !== token) {
      return {
        ok: false,
        status: "invalid",
        message: "Token does not match ticket.",
        ticketId,
        guestName,
        eventLabel,
        paymentStatus,
        alreadyCheckedIn: false,
        checkedInAt: null,
        expiresAt
      };
    }

    if (isDeleted || lifecycle === "deleted" || lifecycle === "cancelled") {
      return {
        ok: false,
        status: "deleted",
        message: "Ticket is deleted or cancelled.",
        ticketId,
        guestName,
        eventLabel,
        paymentStatus,
        alreadyCheckedIn: false,
        checkedInAt: null,
        expiresAt
      };
    }

    if (Number.isFinite(expiresAt) && Date.now() > expiresAt) {
      return {
        ok: false,
        status: "expired",
        message: "Ticket has expired.",
        ticketId,
        guestName,
        eventLabel,
        paymentStatus,
        alreadyCheckedIn: false,
        checkedInAt: expiresAt,
        expiresAt
      };
    }

    if (paymentStatus && !["paid", "gifted"].includes(paymentStatus)) {
      return {
        ok: false,
        status: "not_paid",
        message: `Ticket is not eligible for check-in. Payment status: ${paymentStatus}.`,
        ticketId,
        guestName,
        eventLabel,
        paymentStatus,
        alreadyCheckedIn: false,
        checkedInAt: null,
        expiresAt
      };
    }

    const scannedGuestName = getScannedGuestName_(data);
    const effectiveGuestName = scannedGuestName || guestName;

    const checkKey = buildCheckinKey_(token, effectiveGuestName);
    const checkRef = db.ref(`checkins/${ticketId}/${checkKey}`);
    const logRef = db.ref(`checkinLogs/${ticketId}`).push();

    const existingSnap = await checkRef.once("value");
    const existingCheckin = existingSnap.exists() ? (existingSnap.val() || {}) : null;

    if (existingCheckin?.checkedIn) {
      return {
        ok: true,
        status: "already_checked_in",
        message: "Ticket already checked in.",
        ticketId,
        guestName,
        eventLabel,
        paymentStatus: paymentStatus || "paid",
        alreadyCheckedIn: true,
        checkedInAt: existingCheckin.checkedInAt || null,
        expiresAt
      };
    }

    const now = Date.now();
    const actorUid = request.auth.uid || null;
    const actorEmail = request.auth.token?.email || null;

    const checkinPayload = {
      checkedIn: true,
      checkedInAt: now,
      checkedInByUid: actorUid,
      checkedInByEmail: actorEmail,
      guestName: effectiveGuestName,
      scannedGuestName: scannedGuestName || null,
      eventLabel,
      paymentStatus: paymentStatus || "paid",
      tokenHash: tokenHash_(token),
      checkKey,
      lastScanAt: now,
      scanCount: (existingCheckin?.scanCount || 0) + 1
    };

    await checkRef.set(checkinPayload);

    await logRef.set({
      action: "checkin_confirmed",
      ticketId,
      tokenHash: tokenHash_(token),
      checkKey,
      guestName: effectiveGuestName,
      scannedGuestName: scannedGuestName || null,
      eventLabel,
      paymentStatus: paymentStatus || "paid",
      checkedInAt: now,
      byUid: actorUid,
      byEmail: actorEmail
    });

    return {
      ok: true,
      status: "checked_in",
      message: "Ticket successfully checked in.",
      ticketId,
      guestName: effectiveGuestName,
      eventLabel,
      paymentStatus: paymentStatus || "paid",
      alreadyCheckedIn: false,
      checkedInAt: now
    };
  }
);

exports.lookupTicketForStaff = onCall(
  { region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
   },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const claims = request.auth.token || {};
    if (!claims.admin && !claims.scanner && !claims.host) {
      throw new HttpsError("permission-denied", "Host/scanner/admin access required.");
    }

    const data = request.data || {};
    const ticketId = String(data.ticketId || "").trim();

    if (!ticketId) {
      throw new HttpsError("invalid-argument", "ticketId is required.");
    }

    const db = admin.database();
    const ticketSnap = await db.ref(`tickets/${ticketId}`).once("value");

    if (!ticketSnap.exists()) {
      return {
        ok: false,
        status: "not_found",
        message: "This is not a valid MSI invitation.",
        ticketId,
        guestName: "",
        eventLabel: "",
        paymentStatus: "",
        alreadyCheckedIn: false,
        checkedInAt: null,
        expiresAt: null
      };
    }

    const ticket = ticketSnap.val() || {};
    await assertTicketScanAccess_(request, db, ticket);


    const access = ticket.access || {};
    const status = ticket.status || {};
    const form = ticket.form || {};

    const storedToken = firstNonEmpty_(
      access.invitationToken,
      access.token,
      ticket.invitationToken,
      ticket.token
    );

    const paymentStatus = lower_(
      access.paymentStatus ||
      status.paymentStatus ||
      ticket.paymentStatus
    );

    const expiresAtRaw =
      access.expiresAt ??
      ticket.expiresAt ??
      status.expiresAt ??
      null;

    const expiresAt =
      expiresAtRaw == null || expiresAtRaw === ""
        ? null
        : Number(expiresAtRaw);

    const eventLabel = firstNonEmpty_(
      ticket.invitationType,
      form.typeKey,
      form.type,
      ticket.category
    );

    const guestName = resolveGuestNameForScan_(data, ticket);

    let alreadyCheckedIn = false;
    let checkedInAt = null;

    if (storedToken) {
      const checkKey = buildCheckinKey_(storedToken, guestName);
      const checkSnap = await db.ref(`checkins/${ticketId}/${checkKey}`).once("value");
      const existingCheckin = checkSnap.exists() ? (checkSnap.val() || {}) : null;

      alreadyCheckedIn = !!existingCheckin?.checkedIn;
      checkedInAt = existingCheckin?.checkedInAt || null;
    }

    return {
      ok: true,
      status: "found",
      message: "Staff lookup completed. Token still required for full validation/check-in.",
      ticketId,
      guestName,
      eventLabel,
      paymentStatus: paymentStatus || "paid",
      alreadyCheckedIn,
      checkedInAt,
      expiresAt
    };
  }
);

exports.createScannerInvite = onCall(
  { region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
   },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const db = admin.database();
    const callerUid = String(request.auth.uid || "").trim();
    const callerEmail = lower_(request.auth.token?.email || "");

    const data = request.data || {};
    const ownerUid = String(data.ownerUid || callerUid).trim();
    const inviteeEmail = lower_(data.inviteeEmail || "");
    const preferredLanguage = normalizeEmailLanguage(
      data.preferredLanguage ||
      data.language ||
      "en"
    );

    if (!inviteeEmail) {
      throw new HttpsError("invalid-argument", "inviteeEmail is required.");
    }

    await assertCanManageDelegates_(request, db, ownerUid);

    const entitlement = await assertHostOwnsSeats_(db, ownerUid);
    const maxDelegateSeats = Number(entitlement.maxDelegateSeats || 0);

    if (maxDelegateSeats <= 0) {
      throw new HttpsError(
        "failed-precondition",
        "No delegate seats are available for this scanner package."
      );
    }

    const usedDelegateSeats = await countActiveDelegates_(db, ownerUid, entitlement.id);
    if (usedDelegateSeats >= maxDelegateSeats) {
      throw new HttpsError(
        "failed-precondition",
        "All delegate seats are already in use."
      );
    }

    const ownerEmail = lower_(firstNonEmpty_(entitlement.ownerEmail, callerEmail));
    if (inviteeEmail === ownerEmail) {
      throw new HttpsError(
        "invalid-argument",
        "Host email cannot be used as delegate email."
      );
    }

    const pendingSnap = await db
      .ref("scannerInvites")
      .orderByChild("inviteeEmail")
      .equalTo(inviteeEmail)
      .once("value");

    const pending = pendingSnap.val() || {};
    const now = nowMs_();

    for (const [inviteId, row] of Object.entries(pending)) {
      const v = row || {};
      if (
        String(v.ownerUid || "") === ownerUid &&
        lower_(v.status) === "pending" &&
        Number(v.expiresAt || 0) > now
      ) {
        return {
          ok: true,
          status: "already_pending",
          message: "A pending invite already exists for this delegate.",
          inviteId,
          ownerUid,
          inviteeEmail,
          validTo: entitlement.validTo || null
        };
      }
    }

    const inviteRef = db.ref("scannerInvites").push();
    const inviteId = inviteRef.key;

    const expiresAt = Math.min(
      Number(entitlement.validTo || now + 7 * 24 * 60 * 60 * 1000),
      now + 7 * 24 * 60 * 60 * 1000
    );

    const payload = {
      ownerUid,
      ownerEmail: ownerEmail || callerEmail || null,
      inviteeEmail,
      status: "pending",
      createdAt: now,
      expiresAt,
      entitlementId: entitlement.id,
      validFrom: entitlement.validFrom || now,
      validTo: entitlement.validTo || null,
      createdByUid: callerUid,
      createdByEmail: callerEmail || null,
      preferredLanguage
    };

    await inviteRef.set(payload);

    let emailDelivery = {
      sent: false,
      acceptUrl: buildScannerInviteAcceptUrl_(inviteId),
      landingUrl: buildScannerInviteLandingUrl_(inviteId),
      messageId: null,
      error: null
    };

    try {
      const emailResult = await sendScannerInviteEmail_({
        inviteId,
        ownerUid,
        ownerEmail: payload.ownerEmail,
        inviteeEmail,
        validTo: payload.validTo,
        expiresAt,
        preferredLanguage: payload.preferredLanguage || "en"
      });

      emailDelivery = {
        sent: true,
        acceptUrl: emailResult.acceptUrl,
        landingUrl: emailResult.landingUrl,
        messageId: emailResult.messageId,
        error: null
      };

      await inviteRef.update({
        emailSentAt: nowMs_(),
        emailMessageId: emailResult.messageId || null,
        acceptUrl: emailResult.acceptUrl,
        landingUrl: emailResult.landingUrl || null
      });
    } catch (err) {
      logger.error("createScannerInvite email send failed", {
        inviteId,
        ownerUid,
        inviteeEmail,
        err: err?.message || String(err)
      });

      await inviteRef.update({
        emailErrorAt: nowMs_(),
        emailErrorMessage: err?.message || String(err),
        acceptUrl: emailDelivery.acceptUrl,
        landingUrl: emailDelivery.landingUrl || null
      });

      emailDelivery.error = err?.message || String(err);
    }

    return {
      ok: true,
      status: emailDelivery.sent ? "invite_created" : "invite_created_email_failed",
      message: emailDelivery.sent
        ? "Delegate invite created and email sent."
        : "Delegate invite created, but email delivery failed.",
      inviteId,
      ownerUid,
      inviteeEmail,
      validTo: payload.validTo,
      expiresAt,
      acceptUrl: emailDelivery.acceptUrl,
      landingUrl: emailDelivery.landingUrl || null,
      emailSent: emailDelivery.sent,
      emailErrorMessage: emailDelivery.error || null
    };
  }
);

exports.acceptScannerInvite = onCall(
  { region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
   },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const db = admin.database();
    const delegateUid = String(request.auth.uid || "").trim();
    const delegateEmail = lower_(request.auth.token?.email || "");

    const data = request.data || {};
    const inviteId = String(data.inviteId || "").trim();

    if (!inviteId) {
      throw new HttpsError("invalid-argument", "inviteId is required.");
    }

    const inviteRef = db.ref(`scannerInvites/${inviteId}`);
    const inviteSnap = await inviteRef.once("value");

    if (!inviteSnap.exists()) {
      throw new HttpsError("not-found", "Scanner invite not found.");
    }

    const invite = inviteSnap.val() || {};
    const now = nowMs_();

    if (lower_(invite.status) !== "pending") {
      throw new HttpsError("failed-precondition", "This invite is no longer pending.");
    }

    if (Number(invite.expiresAt || 0) && now > Number(invite.expiresAt)) {
      throw new HttpsError("failed-precondition", "This invite has expired.");
    }

    if (lower_(invite.inviteeEmail || "") !== delegateEmail) {
      throw new HttpsError(
        "permission-denied",
        "This invite was not issued for your signed-in email."
      );
    }

    const ownerUid = String(invite.ownerUid || "").trim();
    if (!ownerUid) {
      throw new HttpsError("failed-precondition", "Invite is missing owner information.");
    }

    const entitlement = await assertHostOwnsSeats_(db, ownerUid);
    const maxDelegateSeats = Number(entitlement.maxDelegateSeats || 0);
    const usedDelegateSeats = await countActiveDelegates_(db, ownerUid, entitlement.id);

    const existingAssignment = await getActiveDelegateAssignment_(db, ownerUid, delegateUid);
    if (!existingAssignment && usedDelegateSeats >= maxDelegateSeats) {
      throw new HttpsError(
        "failed-precondition",
        "No delegate seats are currently available."
      );
    }


    const assignment = {
      status: "active",
      delegateEmail,
      assignedAt: now,
      assignedByUid: String(invite.createdByUid || ownerUid),
      assignedByEmail: lower_(invite.createdByEmail || invite.ownerEmail || ""),
      entitlementId: String(invite.entitlementId || entitlement.id || ""),
      validFrom: invite.validFrom || entitlement.validFrom || now,
      validTo: invite.validTo || entitlement.validTo || null,
      sourceInviteId: inviteId
    };

    const updates = {};
    updates[`scannerAssignments/${ownerUid}/${delegateUid}`] = assignment;
    updates[`scannerInvites/${inviteId}/status`] = "accepted";
    updates[`scannerInvites/${inviteId}/acceptedAt`] = now;
    updates[`scannerInvites/${inviteId}/acceptedByUid`] = delegateUid;

    await db.ref().update(updates);

    const scannerScopeMap = await rebuildScannerOwnerAndDelegates_(ownerUid);
    await applyScopeMapPreservingOtherKinds_(scannerScopeMap, "scanner");

    // Ensure accepted delegates can access scanner.html
    const userRecord = await admin.auth().getUser(delegateUid);
    const existingClaims = userRecord.customClaims || {};
    await admin.auth().setCustomUserClaims(delegateUid, {
      ...existingClaims,
      scanner: true
    });

    return {
      ok: true,
      status: "invite_accepted",
      message: "Delegate access activated.",
      ownerUid,
      delegateUid,
      delegateEmail,
      validTo: assignment.validTo
    };
  }
);

exports.revokeScannerDelegate = onCall(
  { region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
   },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const db = admin.database();
    const data = request.data || {};

    const ownerUid = String(data.ownerUid || request.auth.uid || "").trim();
    const delegateUid = String(data.delegateUid || "").trim();

    if (!delegateUid) {
      throw new HttpsError("invalid-argument", "delegateUid is required.");
    }

    await assertCanManageDelegates_(request, db, ownerUid);

    const assignRef = db.ref(`scannerAssignments/${ownerUid}/${delegateUid}`);
    const assignSnap = await assignRef.once("value");

    if (!assignSnap.exists()) {
      throw new HttpsError("not-found", "Delegate assignment not found.");
    }

    const existing = assignSnap.val() || {};
    const now = nowMs_();

    await assignRef.update({
      status: "revoked",
      revokedAt: now,
      revokedByUid: String(request.auth.uid || ""),
      revokedByEmail: lower_(request.auth.token?.email || "")
    });

    const scannerScopeMap = await rebuildScannerOwnerAndDelegates_(ownerUid);
    await applyScopeMapPreservingOtherKinds_(scannerScopeMap, "scanner");


    /*With the explicit clear:
     old scanner scope is removed from accessScopes/{delegateUid}
     other scope kinds stay intact  */

    // IMPORTANT:
    // the revoked delegate may no longer appear in scannerScopeMap because only active
    // scopes are returned. So explicitly clear scanner scopes for that UID.
    if (!scannerScopeMap[delegateUid]) {
      await clearScopesOfKindForUid_(delegateUid, "scanner");
    }



    try {
      const remainingActiveAssignments = await countActiveAssignmentsForDelegate_(db, delegateUid);
      const userRecord = await admin.auth().getUser(delegateUid);
      const existingClaims = userRecord.customClaims || {};

      if (
        remainingActiveAssignments === 0 &&
        !existingClaims.admin &&
        !existingClaims.host
      ) {
        const nextClaims = { ...existingClaims };
        delete nextClaims.scanner;
        await admin.auth().setCustomUserClaims(delegateUid, nextClaims);
      }
    } catch (err) {
      logger.error("revokeScannerDelegate claim cleanup failed", {
        ownerUid,
        delegateUid,
        err: err?.message || String(err)
      });
    }

    return {
      ok: true,
      status: "delegate_revoked",
      message: "Delegate access revoked.",
      ownerUid,
      delegateUid,
      delegateEmail: existing.delegateEmail || null
    };

  }
);


async function buildHostScanSummary_(db, ownerUid, limit = 20) {
  const ticketsSnap = await db.ref("tickets").once("value");
  const tickets = ticketsSnap.val() || {};

  const ownerTicketIds = Object.entries(tickets)
    .filter(([, ticket]) => String(ticketOwnerUid_(ticket || {})) === String(ownerUid || ""))
    .map(([ticketId]) => ticketId);

  if (!ownerTicketIds.length) {
    return {
      totals: {
        confirmedCheckins: 0,
        uniqueTickets: 0,
        uniqueScanners: 0,
        lastCheckedInAt: null
      },
      perEvent: [],
      recentScans: []
    };
  }

  const logSnaps = await Promise.all(
    ownerTicketIds.map(ticketId => db.ref(`checkinLogs/${ticketId}`).once("value"))
  );

  const rows = [];
  for (const snap of logSnaps) {
    if (!snap.exists()) continue;
    for (const [id, row] of Object.entries(snap.val() || {})) {
      const item = row || {};
      if (lower_(item.action) !== "checkin_confirmed") continue;
      rows.push({ id, ...item });
    }
  }

  rows.sort((a, b) => Number(b.checkedInAt || 0) - Number(a.checkedInAt || 0));

  const uniqueTickets = new Set(rows.map(r => String(r.ticketId || "")).filter(Boolean));
  const uniqueScanners = new Set(rows.map(r => String(r.byEmail || r.byUid || "")).filter(Boolean));
  const perEventMap = new Map();

  for (const row of rows) {
    const eventLabel = firstNonEmpty_(row.eventLabel, "-");
    perEventMap.set(eventLabel, (perEventMap.get(eventLabel) || 0) + 1);
  }

  const perEvent = Array.from(perEventMap.entries())
    .map(([eventLabel, count]) => ({ eventLabel, count }))
    .sort((a, b) => Number(b.count || 0) - Number(a.count || 0));

  return {
    totals: {
      confirmedCheckins: rows.length,
      uniqueTickets: uniqueTickets.size,
      uniqueScanners: uniqueScanners.size,
      lastCheckedInAt: rows[0]?.checkedInAt || null
    },
    perEvent,
    recentScans: rows.slice(0, limit)
  };
}






exports.listScannerDelegates = onCall(
  { region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
   },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const db = admin.database();
    const data = request.data || {};
    const ownerUid = String(data.ownerUid || request.auth.uid || "").trim();

    await assertCanManageDelegates_(request, db, ownerUid);

    const entitlement = await assertHostOwnsSeats_(db, ownerUid);

    const [assignSnap, inviteSnap, scanSummary] = await Promise.all([
      db.ref(`scannerAssignments/${ownerUid}`).once("value"),
      db.ref("scannerInvites").once("value"),
      buildHostScanSummary_(db, ownerUid)
    ]);

    const now = nowMs_();

    const delegates = Object.entries(assignSnap.val() || {}).map(([delegateUid, row]) => ({
      delegateUid,
      ...(row || {})
    }));

    const activeDelegates = delegates
      .filter(row =>
        lower_(row.status) === "active" &&
        isActiveWindow_(row.validFrom, row.validTo, now)
      )
      .sort((a, b) => Number(b.assignedAt || 0) - Number(a.assignedAt || 0));

    const pendingInvites = Object.entries(inviteSnap.val() || {})
      .map(([inviteId, row]) => ({ inviteId, ...(row || {}) }))
      .filter(row =>
        String(row.ownerUid || "") === ownerUid &&
        lower_(row.status) === "pending" &&
        Number(row.expiresAt || 0) > now
      )
      .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));

    return {
      ok: true,
      status: "listed",
      ownerUid,
      entitlement: {
        entitlementId: entitlement.id,
        hostSeatIncluded: !!entitlement.hostSeatIncluded,
        maxDelegateSeats: Number(entitlement.maxDelegateSeats || 0),
        usedDelegateSeats: activeDelegates.length,
        validFrom: entitlement.validFrom || null,
        validTo: entitlement.validTo || null,
        planCode: entitlement.planCode || null
      },
      activeDelegates,
      pendingInvites,
      scanSummary
    };
  }
);




/*


function getScannerFromAddress_() {
  const fromName = String(process.env.MSI_QR_FROM_NAME || "MSI QR Code").trim();
  const fromEmail = String(process.env.MSI_QR_FROM_EMAIL || "").trim();
  return fromEmail ? `"${fromName}" <${fromEmail}>` : fromName;
}

function getScannerMailer_() {
  if (scannerMailer_) return scannerMailer_;

  const host = String(process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = boolFromEnv_(process.env.SMTP_SECURE, false);
  const user = String(process.env.SMTP_USER || "").trim();
  const pass = String(process.env.SMTP_PASS || "").trim();

  if (!host || !port || !user || !pass) {
    throw new Error("SMTP configuration is incomplete.");
  }

  scannerMailer_ = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass
    }
  });

  return scannerMailer_;
}

*/


function getScannerBaseUrl_() {
  return String(process.env.MSI_QR_BASE_URL || "https://www.msiqrcode.com").replace(/\/+$/, "");
}

function getScannerFromName_() {
  return String(process.env.MSI_QR_FROM_NAME || "MSI QR Code").trim();
}

function getScannerFromEmail_() {
  return String(process.env.MSI_QR_FROM_EMAIL || "support@myspecialinvitation.com").trim();
}

function buildScannerInviteAcceptUrl_(inviteId) {
  const base = getScannerBaseUrl_();
  return `${base}/accept-invite.html?inviteId=${encodeURIComponent(inviteId)}`;
}

// Reuse the same delegated Workspace/Gmail API pattern MSI already uses.
// IMPORTANT: supportEmailServiceAccount must already exist in this backend,
// just like your current MSI email flow.
async function getScannerGmailClient_() {
  const auth = new google.auth.JWT({
    email: supportEmailServiceAccount.client_email,
    key: supportEmailServiceAccount.private_key,
    scopes: ["https://www.googleapis.com/auth/gmail.send"],

    // Keep using the primary Workspace mailbox for delegated send.
    subject: "support@cloudpeoplesoft.com"
  });

  await auth.authorize();
  return google.gmail({ version: "v1", auth });
}

function toBase64UrlUtf8_(text) {
  return Buffer.from(String(text || ""), "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function sendRawGmailMessage_({ to, subject, text, html }) {
  const gmail = await getScannerGmailClient_();

  const fromName = getScannerFromName_();
  const fromEmail = getScannerFromEmail_();
  const boundary = `msi_qr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const safeSubject = encodeMimeHeaderUtf8_(sanitizeSubject(subject));
  const textPart = String(text || "");
  const htmlPart = String(html || "");

  const rawMessage = [
    `From: "${fromName}" <${fromEmail}>`,
    `To: ${to}`,
    `Subject: ${safeSubject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: 7bit",
    "",
    textPart,
    "",
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: 7bit",
    "",
    htmlPart,
    "",
    `--${boundary}--`
  ].join("\n");

  const encodedMessage = toBase64UrlUtf8_(rawMessage);

  const res = await gmail.users.messages.send({
    userId: "me",
    requestBody: {
      raw: encodedMessage
    }
  });

  return {
    messageId: res?.data?.id || null
  };
}

async function sendScannerInviteEmail_({
  inviteId,
  ownerUid,
  ownerEmail,
  inviteeEmail,
  validTo,
  expiresAt,
  preferredLanguage = "en"
}) {
  const acceptUrl = buildScannerInviteAcceptUrl_(inviteId);
  const landingUrl = buildScannerInviteLandingUrl_(inviteId);

  const lang = normalizeEmailLanguage(preferredLanguage || "en");
  const localeForDates = lang === "it" ? "it-IT" : "en-GB";

  const validToText = validTo
    ? new Date(Number(validTo)).toLocaleString(localeForDates)
    : "-";

  const expiresAtText = expiresAt
    ? new Date(Number(expiresAt)).toLocaleString(localeForDates)
    : "-";

  const template = getEmailTemplate("scanner_delegate_invite", lang);

  const vars = {
    ownerDisplay: String(ownerEmail || ownerUid || "-"),
    inviteId: String(inviteId || ""),
    landingUrl: String(landingUrl || ""),
    expiresAtText: String(expiresAtText || "-"),
    validToText: String(validToText || "-")
  };

  const subject = renderTemplate(template.subject, vars);
  const text = renderTemplate(template.text || "", vars);
  const html = renderTemplate(template.html || "", vars);

  const info = await sendRawGmailMessage_({
    to: inviteeEmail,
    subject,
    text,
    html
  });

  return {
    acceptUrl,
    landingUrl,
    messageId: info?.messageId || null
  };
}



function buildScannerInviteAcceptUrl_(inviteId) {
  const base = getScannerBaseUrl_();
  return `${base}/accept-invite.html?inviteId=${encodeURIComponent(inviteId)}`;
}



exports.getScannerInvitePublic = onCall(
  { region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
   },
  async (request) => {
    const data = request.data || {};
    const inviteId = String(data.inviteId || "").trim();

    if (!inviteId) {
      throw new HttpsError("invalid-argument", "inviteId is required.");
    }

    const db = admin.database();
    const inviteSnap = await db.ref(`scannerInvites/${inviteId}`).once("value");

    if (!inviteSnap.exists()) {
      return {
        ok: false,
        status: "not_found",
        message: "Invitation not found."
      };
    }

    const invite = inviteSnap.val() || {};
    const now = nowMs_();

    const status = lower_(invite.status || "pending");
    const expired =
      Number(invite.expiresAt || 0) > 0 &&
      now > Number(invite.expiresAt || 0);

    return {
      ok: true,
      status,
      message:
        status === "accepted"
          ? "This invitation has already been accepted."
          : expired
            ? "This invitation has expired."
            : "Invitation loaded.",
      inviteId,
      ownerEmail: invite.ownerEmail || "",
      inviteeEmail: invite.inviteeEmail || "",
      expiresAt: invite.expiresAt || null,
      validTo: invite.validTo || null,
      accepted: status === "accepted",
      expired
    };
  }
);
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//:::::::::::::::::::::::::::::::::::::::::SCANNER SOLUTION:::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::


function setClientErrorReportCors_(req, res) {
  const origin = String(req.headers.origin || "").trim();

  const allowedOrigins = new Set([
    "https://www.savemysidate.com",
    "https://savemysidate.com",
    "https://savemysidate-721a9.web.app",
    "https://savemysidate-721a9.firebaseapp.com",

    "https://savemysidate-dev.web.app",

    "https://www.myspecialinvitation.com",
    "https://myspecialinvitation.com",
    "https://myspecialinvitation-1c8dd.web.app",
    "https://myspecialinvitation-1c8dd.firebaseapp.com",

    "https://myspecialinvitation-dev.web.app"
  ]);

  if (allowedOrigins.has(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
  }

  res.set("Vary", "Origin");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set(
    "Access-Control-Allow-Headers",
    "Content-Type, X-Firebase-AppCheck"
  );
  res.set("Access-Control-Max-Age", "3600");

  return allowedOrigins.has(origin);
}













/**
 * This stores the incident in RTDB and logs it in Cloud Functions.

Alerting options

After storing the report, you have three options:

Option 1: Cloud Logging alert on "[CLIENT_ERROR_REPORT]"
Option 2: Send an admin email from reportClientError
Option 3: Send Slack/Telegram/WhatsApp notification later

The quickest is Cloud Logging alert.

Set an alert for logs containing:

CLIENT_ERROR_REPORT
firebase_client_api_blocked
securetoken.googleapis.com
API_KEY_SERVICE_BLOCKED

Then route it to your email.
 * 
 */


exports.reportClientError = onRequest(
  {
    region: "europe-west1"
  },
  async (req, res) => {
    const originAllowed = setClientErrorReportCors_(req, res);

    if (req.method === "OPTIONS") {
      return res.status(originAllowed ? 204 : 403).send("");
    }

    if (!originAllowed) {
      return res.status(403).json({
        ok: false,
        error: "Origin not allowed"
      });
    }

    try {
      if (req.method !== "POST") {
        return res.status(405).json({
          ok: false,
          error: "Method not allowed"
        });
      }

      const body = req.body || {};
      const message = String(body.message || "").slice(0, 2000);
      const href = String(body.href || "").slice(0, 1000);
      const origin = String(body.origin || "").slice(0, 300);
      const app = String(body.app || "unknown").slice(0, 80);
      const source = String(body.source || "unknown").slice(0, 120);
      const userAgent = String(body.userAgent || "").slice(0, 500);

      const important =
        /api_key_service_blocked/i.test(message) ||
        /requests-to-this-api/i.test(message) ||
        /securetoken\.googleapis\.com/i.test(message) ||
        /identitytoolkit\.googleapis\.com/i.test(message) ||
        /firebaseinstallations\.googleapis\.com/i.test(message) ||
        /firebaseappcheck\.googleapis\.com/i.test(message);

      if (!important) {
        return res.status(204).send("");
      }

      const now = Date.now();

      await admin.database().ref(`clientErrorReports/${now}`).set({
        app,
        source,
        message,
        href,
        origin,
        userAgent,
        createdAt: now,
        severity: "high",
        category: "firebase_client_api_blocked"
      });

      console.error("[CLIENT_ERROR_REPORT]", {
        app,
        source,
        origin,
        href,
        message
      });

      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error("[reportClientError] failed:", err);
      return res.status(500).json({ ok: false });
    }
  }
);