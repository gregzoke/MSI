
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

// ADD — account-deletion Google Drive actuator (project-specific GAS web app).
const MSI_DRIVE_DELETE_GAS_URL = defineString("MSI_DRIVE_DELETE_GAS_URL");
const MSI_DRIVE_DELETE_SECRET = defineSecret("MSI_DRIVE_DELETE_SECRET");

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


// ADD — One shared account-deletion source for DEV and PROD. Project-specific
// Firebase deployments select their own confirmation contract and GAS
// environment at runtime. Unknown projects fail closed.
const ACCOUNT_DELETION_RUNTIME_BY_PROJECT_ =
  Object.freeze({
    "myspecialinvitation-dev":
      Object.freeze({
        projectId:
          "myspecialinvitation-dev",
        environment:
          "dev",
        label:
          "DEV",
        confirmations:
          Object.freeze({
            rtdb:
              "DELETE_DEV_RTDB_OPERATIONAL_DATA",
            firestore:
              "DELETE_DEV_FIRESTORE_OPERATIONAL_DATA",
            storage:
              "DELETE_DEV_STORAGE_OPERATIONAL_DATA",
            drive:
              "DELETE_DEV_GOOGLE_DRIVE_OPERATIONAL_DATA",
            auth:
              "DELETE_DEV_FIREBASE_AUTH_ACCOUNT",
          }),
      }),

    "myspecialinvitation-1c8dd":
      Object.freeze({
        projectId:
          "myspecialinvitation-1c8dd",
        environment:
          "prod",
        label:
          "PROD",
        confirmations:
          Object.freeze({
            rtdb:
              "DELETE_PROD_RTDB_OPERATIONAL_DATA",
            firestore:
              "DELETE_PROD_FIRESTORE_OPERATIONAL_DATA",
            storage:
              "DELETE_PROD_STORAGE_OPERATIONAL_DATA",
            drive:
              "DELETE_PROD_GOOGLE_DRIVE_OPERATIONAL_DATA",
            auth:
              "DELETE_PROD_FIREBASE_AUTH_ACCOUNT",
          }),
      }),
  });


function accountDeletionRuntimeConfig_() {
  const config =
    ACCOUNT_DELETION_RUNTIME_BY_PROJECT_[
      String(
        firebaseProjectId ||
        ""
      ).trim()
    ];


  if (!config) {
    const err =
      new Error(
        "Account deletion is not configured for this Firebase project."
      );


    err.statusCode = 403;
    throw err;
  }


  return config;
}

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


/* ============================================================================
   ACCOUNT LIFECYCLE - NON-DESTRUCTIVE INVENTORY / DRY RUN

   IMPORTANT:
   - READS ONLY.
   - Does NOT delete data.
   - Does NOT anonymize data.
   - Does NOT disable the account.
   - Does NOT modify Firebase Auth.
   - Does NOT write to RTDB.

   This is the first safety stage before account deletion is implemented.
   ============================================================================ */

const ACCOUNT_LIFECYCLE_POLICY_VERSION_ =
  "msi-account-lifecycle-2026-09-v1";

// ADD — Bounded capacity for complete large-account deletion manifests.
// Accounts above this limit still fail closed through existing truncation and
// inventory-consistency guards.
const ACCOUNT_INVENTORY_ID_LIMIT_ = 1000;




// ============================================================================
// ACCOUNT LIFECYCLE WRITE LOCK — PHASE 3A-1
//
// Central account-level write lock used while permanent account deletion is
// being prepared/executed.
//
// IMPORTANT:
// - The document key is SHA-256(uid); raw UID/email are not stored here.
// - This phase does NOT yet connect the guard to MSI/SMD/MSIQRCode writes.
// - The DEV test endpoint below only proves lock creation/idempotency.
// ============================================================================

const ACCOUNT_LIFECYCLE_LOCK_COLLECTION_ =
  "accountLifecycleLocks";

const ACCOUNT_LIFECYCLE_LOCK_STATE_DELETION_ =
  "deletion_in_progress";



const ACCOUNT_WRITE_LEASE_TTL_MS_ = 5 * 60 * 1000;

function accountActiveWriteLeases_(record = {}, now = Date.now()) {
  const raw = record?.activeWriteLeases;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const out = {};

  for (const [leaseId, rowValue] of Object.entries(raw)) {
    const row =
      rowValue && typeof rowValue === "object"
        ? rowValue
        : {};

    const expiresAt =
      Number(row.expiresAt || 0);

    if (
      !leaseId ||
      !Number.isFinite(expiresAt) ||
      expiresAt <= now
    ) {
      continue;
    }

    out[leaseId] = {
      operation:
        String(row.operation || "account_write"),

      acquiredAt:
        Number(row.acquiredAt || 0) || null,

      expiresAt,
    };
  }

  return out;
}


function verifyAccountLifecycleRecord_(record, uidHash) {
  const sourceUidHash =
    String(record?.sourceUidHash || "").trim();

  const sourceProjectId =
    String(record?.sourceProjectId || "").trim();


  if (
    sourceUidHash &&
    sourceUidHash !== uidHash
  ) {
    const err =
      new Error(
        "Account lifecycle lock ownership verification failed."
      );

    err.statusCode = 409;
    throw err;
  }


  if (
    sourceProjectId &&
    sourceProjectId !== firebaseProjectId
  ) {
    const err =
      new Error(
        "Account lifecycle lock project verification failed."
      );

    err.statusCode = 409;
    throw err;
  }
}


function accountLifecycleLockRef_(uid) {
  const cleanUid =
    String(uid || "").trim();

  if (!cleanUid) {
    const err =
      new Error(
        "Missing authenticated UID."
      );

    err.statusCode = 401;

    throw err;
  }

  const uidHash =
    accountSha256_(
      cleanUid
    );

  return {
    uidHash,

    docRef:
      admin
        .firestore()
        .collection(
          ACCOUNT_LIFECYCLE_LOCK_COLLECTION_
        )
        .doc(uidHash),
  };
}


async function readAccountLifecycleWriteLock_(uid) {
  const {
    uidHash,
    docRef
  } =
    accountLifecycleLockRef_(
      uid
    );

  const snap =
    await docRef.get();

  if (!snap.exists) {
    return {
      exists: false,
      writeLocked: false,
      state: "active",
      activeWriteCount: 0,
      uidHash,
    };
  }

  const record =
    snap.data() || {};

  const sourceUidHash =
    String(
      record.sourceUidHash || ""
    ).trim();

  const sourceProjectId =
    String(
      record.sourceProjectId || ""
    ).trim();


  if (
    sourceUidHash &&
    sourceUidHash !== uidHash
  ) {
    const err =
      new Error(
        "Account lifecycle lock ownership verification failed."
      );

    err.statusCode = 409;

    throw err;
  }


  if (
    sourceProjectId &&
    sourceProjectId !==
    firebaseProjectId
  ) {
    const err =
      new Error(
        "Account lifecycle lock project verification failed."
      );

    err.statusCode = 409;

    throw err;
  }

  const activeWriteCount =
    Object.keys(
      accountActiveWriteLeases_(record)
    ).length;


  return {
    exists: true,

    writeLocked:
      record.writeLocked === true,

    activeWriteCount,

    state:
      String(
        record.state || "unknown"
      ).trim() || "unknown",

    reason:
      String(
        record.reason || ""
      ).trim() || null,

    policyVersion:
      String(
        record.policyVersion || ""
      ).trim() || null,

    lockedAt:
      Number(
        record.lockedAt || 0
      ) || null,

    updatedAt:
      Number(
        record.updatedAt || 0
      ) || null,

    uidHash,
  };
}


async function assertAccountWritesAllowed_(
  uid,
  operation = "account_write"
) {
  const lock =
    await readAccountLifecycleWriteLock_(
      uid
    );

  if (
    lock.writeLocked !== true
  ) {
    return lock;
  }


  const err =
    new Error(
      "Account deletion is in progress. New account changes are disabled."
    );

  err.statusCode = 409;

  err.code =
    "account/deletion-in-progress";

  err.operation =
    String(
      operation ||
      "account_write"
    );

  err.accountLifecycleState =
    lock.state;

  throw err;
}



async function beginAccountWriteLease_(
  uid,
  operation = "account_write",
  ttlMs = ACCOUNT_WRITE_LEASE_TTL_MS_
) {
  const {
    uidHash,
    docRef
  } =
    accountLifecycleLockRef_(uid);

  const now =
    Date.now();

  const leaseId =
    require("crypto")
      .randomBytes(16)
      .toString("hex");

  const requestedTtlMs =
    Number(ttlMs);

  const effectiveTtlMs =
    Number.isFinite(requestedTtlMs) &&
      requestedTtlMs > 0
      ? requestedTtlMs
      : ACCOUNT_WRITE_LEASE_TTL_MS_;

  const expiresAt =
    now + effectiveTtlMs;


  await admin.firestore().runTransaction(
    async (tx) => {

      const snap =
        await tx.get(docRef);

      const existing =
        snap.exists
          ? (snap.data() || {})
          : {};


      if (snap.exists) {
        verifyAccountLifecycleRecord_(
          existing,
          uidHash
        );
      }


      if (existing.writeLocked === true) {
        const err =
          new Error(
            "Account deletion is in progress. New account changes are disabled."
          );

        err.statusCode = 409;
        err.code =
          "account/deletion-in-progress";

        err.operation =
          String(
            operation ||
            "account_write"
          );

        throw err;
      }


      const state =
        String(
          existing.state || "active"
        ).trim() || "active";


      if (
        snap.exists &&
        state !== "active"
      ) {
        const err =
          new Error(
            "Account lifecycle state does not allow new writes."
          );

        err.statusCode = 409;
        err.code =
          "account/lifecycle-write-blocked";

        throw err;
      }


      const activeWriteLeases =
        accountActiveWriteLeases_(
          existing,
          now
        );


      activeWriteLeases[leaseId] = {
        operation:
          String(
            operation ||
            "account_write"
          ),

        acquiredAt:
          now,

        expiresAt,
      };


      tx.set(
        docRef,
        {
          schemaVersion: 2,

          policyVersion:
            ACCOUNT_LIFECYCLE_POLICY_VERSION_,

          sourceProjectId:
            firebaseProjectId,

          sourceUidHash:
            uidHash,

          state:
            "active",

          reason:
            null,

          writeLocked:
            false,

          lockedAt:
            null,

          completedAt:
            null,

          updatedAt:
            now,

          activeWriteLeases,
        },
        {
          merge: true
        }
      );
    }
  );


  return {
    uidHash,
    leaseId,
    operation,
    acquiredAt: now,
    expiresAt,
  };
}


async function endAccountWriteLease_(
  uid,
  leaseId
) {
  const cleanLeaseId =
    String(
      leaseId || ""
    ).trim();


  if (!cleanLeaseId) {
    return {
      released: false,
      reason:
        "lease_id_missing",
    };
  }


  const {
    uidHash,
    docRef
  } =
    accountLifecycleLockRef_(uid);

  const now =
    Date.now();


  return admin.firestore().runTransaction(
    async (tx) => {

      const snap =
        await tx.get(docRef);


      if (!snap.exists) {
        return {
          released: false,
          reason:
            "lifecycle_record_missing",
        };
      }


      const existing =
        snap.data() || {};


      verifyAccountLifecycleRecord_(
        existing,
        uidHash
      );


      // Never weaken a deletion lock during late lease cleanup.
      if (existing.writeLocked === true) {
        return {
          released: false,
          reason:
            "deletion_lock_active",
        };
      }


      const activeWriteLeases =
        accountActiveWriteLeases_(
          existing,
          now
        );


      const released =
        Object.prototype
          .hasOwnProperty.call(
            activeWriteLeases,
            cleanLeaseId
          );


      delete activeWriteLeases[
        cleanLeaseId
      ];


      if (
        Object.keys(
          activeWriteLeases
        ).length === 0
      ) {

        tx.delete(docRef);

      } else {

        tx.update(
          docRef,
          {
            activeWriteLeases,
            updatedAt: now,
          }
        );
      }


      return {
        released,

        reason:
          released
            ? "released"
            : "lease_not_active",
      };
    }
  );
}



async function acquireAccountDeletionWriteLock_(uid) {
  const {
    uidHash,
    docRef
  } =
    accountLifecycleLockRef_(uid);

  const now =
    Date.now();


  const outcome =
    await admin
      .firestore()
      .runTransaction(
        async (tx) => {

          const snap =
            await tx.get(docRef);

          const existing =
            snap.exists
              ? (snap.data() || {})
              : {};


          if (snap.exists) {

            verifyAccountLifecycleRecord_(
              existing,
              uidHash
            );


            if (
              existing.writeLocked ===
              true
            ) {

              return {
                created: false,

                state:
                  String(
                    existing.state ||
                    "unknown"
                  ).trim() ||
                  "unknown",
              };
            }


            const state =
              String(
                existing.state ||
                "active"
              ).trim() ||
              "active";


            if (state !== "active") {

              const err =
                new Error(
                  "Account lifecycle state cannot be promoted to deletion lock."
                );

              err.statusCode = 409;

              err.code =
                "account/lifecycle-lock-conflict";

              throw err;
            }


            const activeWriteLeases =
              accountActiveWriteLeases_(
                existing,
                now
              );


            const activeWriteCount =
              Object.keys(
                activeWriteLeases
              ).length;


            if (
              activeWriteCount > 0
            ) {

              const err =
                new Error(
                  "Account changes are still being completed. Please retry account deletion shortly."
                );

              err.statusCode = 409;

              err.code =
                "account/writes-in-progress";

              err.activeWriteCount =
                activeWriteCount;

              throw err;
            }
          }


          tx.set(
            docRef,
            {
              schemaVersion: 2,

              policyVersion:
                ACCOUNT_LIFECYCLE_POLICY_VERSION_,

              sourceProjectId:
                firebaseProjectId,

              sourceUidHash:
                uidHash,

              state:
                ACCOUNT_LIFECYCLE_LOCK_STATE_DELETION_,

              reason:
                "account_deletion",

              writeLocked:
                true,

              activeWriteLeases:
                {},

              lockedAt:
                now,

              updatedAt:
                now,

              completedAt:
                null,
            }
          );


          return {
            created: true,

            state:
              ACCOUNT_LIFECYCLE_LOCK_STATE_DELETION_,
          };
        }
      );


  return {
    ok: true,

    writeLocked:
      true,

    state:
      outcome.state,

    existing:
      !outcome.created,

    writesPerformed:
      outcome.created
        ? 1
        : 0,

    uidHash,
  };
}



// Release ONLY a newly acquired deletion lock when preparation cannot
// proceed and no frozen deletion job exists.
//
// This is intentionally conservative:
// - it never unlocks an account that already has an accountDeletionJobs doc;
// - it verifies UID hash and Firebase project ownership;
// - it only removes the expected deletion_in_progress lock.
async function releaseAccountDeletionWriteLockIfUnprepared_(uid) {
  const {
    uidHash,
    docRef: lockRef
  } =
    accountLifecycleLockRef_(
      uid
    );

  const fs =
    admin.firestore();

  const jobRef =
    fs
      .collection(
        "accountDeletionJobs"
      )
      .doc(uidHash);

  const outcome =
    await fs.runTransaction(
      async (tx) => {

        const lockSnap =
          await tx.get(
            lockRef
          );

        const jobSnap =
          await tx.get(
            jobRef
          );

        if (!lockSnap.exists) {
          return {
            released: false,
            reason: "lock_missing",
          };
        }

        const lock =
          lockSnap.data() || {};

        const sourceUidHash =
          String(
            lock.sourceUidHash || ""
          ).trim();

        const sourceProjectId =
          String(
            lock.sourceProjectId || ""
          ).trim();

        if (
          sourceUidHash &&
          sourceUidHash !== uidHash
        ) {
          const err =
            new Error(
              "Account lifecycle lock ownership verification failed."
            );

          err.statusCode = 409;

          throw err;
        }

        if (
          sourceProjectId &&
          sourceProjectId !==
          firebaseProjectId
        ) {
          const err =
            new Error(
              "Account lifecycle lock project verification failed."
            );

          err.statusCode = 409;

          throw err;
        }

        if (jobSnap.exists) {
          return {
            released: false,
            reason: "deletion_job_exists",
          };
        }

        if (
          lock.writeLocked !== true ||
          String(
            lock.state || ""
          ).trim() !==
          ACCOUNT_LIFECYCLE_LOCK_STATE_DELETION_
        ) {
          return {
            released: false,
            reason: "not_active_deletion_lock",
          };
        }

        tx.delete(
          lockRef
        );

        return {
          released: true,
          reason: "unprepared_lock_released",
        };
      }
    );

  return {
    ok: true,
    ...outcome,
    uidHash,
  };
}



// DEV-only validation for the writer-lease primitive.
exports.testAccountWriteLease = onRequestV2(
  {
    region: REGION,
    cors: false,
    timeoutSeconds: 30,
    memory: "256MiB"
  },

  async (req, res) => {

    const {
      allowed,
      preflightHandled
    } =
      setCors(req, res);


    if (preflightHandled) return;


    if (
      String(
        req.headers.origin || ""
      ).trim() &&
      !allowed
    ) {
      return res.status(403).json({
        ok: false,
        error:
          "Origin not allowed.",
      });
    }


    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error:
          "Method not allowed.",
      });
    }


    if (
      firebaseProjectId !==
      "myspecialinvitation-dev"
    ) {
      return res.status(403).json({
        ok: false,
        error:
          "This validation endpoint is DEV-only.",
      });
    }


    if (
      String(
        req.body?.confirmation ||
        ""
      ).trim() !==
      "TEST_DEV_ACCOUNT_WRITE_LEASE"
    ) {
      return res.status(400).json({
        ok: false,
        error:
          "Missing DEV writer-lease confirmation.",
      });
    }


    let uid = null;
    let lease = null;


    try {

      await requireValidAppCheck_(req);

      uid =
        await requireAuthUid(req);


      lease =
        await beginAccountWriteLease_(
          uid,
          "dev_writer_lease_test"
        );


      const during =
        await readAccountLifecycleWriteLock_(
          uid
        );


      const released =
        await endAccountWriteLease_(
          uid,
          lease.leaseId
        );


      lease = null;


      const after =
        await readAccountLifecycleWriteLock_(
          uid
        );


      return res.status(200).json({
        ok: true,

        devTestOnly: true,

        destructive: false,

        customerDataWritten:
          false,

        leaseAcquired:
          true,

        activeWriteCountDuring:
          during.activeWriteCount,

        leaseReleased:
          released.released === true,

        lifecycleRecordExistsAfter:
          after.exists,

        writeLockedAfter:
          after.writeLocked,

        stateAfter:
          after.state,
      });


    } catch (err) {

      if (
        uid &&
        lease?.leaseId
      ) {
        try {
          await endAccountWriteLease_(
            uid,
            lease.leaseId
          );
        } catch (_) { }
      }


      return res
        .status(
          Number(
            err?.statusCode ||
            err?.status ||
            500
          )
        )
        .json({
          ok: false,

          devTestOnly: true,

          destructive: false,

          error:
            String(
              err?.message ||
              err ||
              "Internal error."
            ),

          code:
            err?.code || null,

          activeWriteCount:
            Number(
              err?.activeWriteCount ||
              0
            ) || 0,
        });
    }
  }
);





// DEV-only validation endpoint for Phase 3A-1.
//
// Creates NO deletion job.
// Deletes NO customer data.
// It only creates/verifies the account lifecycle write-lock record.

exports.testAccountDeletionWriteLock =

  onRequestV2(

    {
      region: REGION,
      cors: false,
      timeoutSeconds: 30,
      memory: "256MiB",
    },

    async (req, res) => {

      const {
        allowed,
        preflightHandled
      } =
        setCors(
          req,
          res
        );


      if (preflightHandled) {
        return;
      }


      const origin =
        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res
          .status(403)
          .json({
            ok: false,
            error:
              "Origin not allowed.",
          });
      }


      if (
        req.method !== "POST"
      ) {

        return res
          .status(405)
          .json({
            ok: false,
            error:
              "Method not allowed.",
          });
      }


      // Absolute DEV safety guard.
      if (
        firebaseProjectId !==
        "myspecialinvitation-dev"
      ) {

        return res
          .status(403)
          .json({
            ok: false,
            error:
              "This validation endpoint is DEV-only.",
          });
      }


      if (
        String(
          req.body?.confirmation ||
          ""
        ).trim() !==
        "LOCK_DEV_ACCOUNT_WRITES_FOR_DELETION"
      ) {

        return res
          .status(400)
          .json({
            ok: false,
            error:
              "Missing DEV write-lock confirmation.",
          });
      }


      try {

        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        const result =
          await acquireAccountDeletionWriteLock_(
            uid
          );


        const verified =
          await readAccountLifecycleWriteLock_(
            uid
          );


        console.log(
          "[accountDeletion][writeLockTest] completed",
          {
            projectId:
              firebaseProjectId,

            created:
              !result.existing,

            writeLocked:
              verified.writeLocked,

            state:
              verified.state,
          }
        );


        return res
          .status(200)
          .json({

            ok: true,

            devTestOnly:
              true,

            destructive:
              false,

            deletionJobCreated:
              false,

            customerDataDeleted:
              false,

            writeLocked:
              verified.writeLocked ===
              true,

            state:
              verified.state,

            existing:
              result.existing,

            writesPerformed:
              result.writesPerformed,

          });


      } catch (err) {

        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        const status =
          Number(
            err?.statusCode ||
            err?.status ||
            500
          );


        console.error(
          "[accountDeletion][writeLockTest] failed",
          {
            status,
            error:
              message,
          }
        );


        return res
          .status(status)
          .json({

            ok: false,

            devTestOnly:
              true,

            destructive:
              false,

            error:
              message,

            code:
              err?.code ||
              null,

          });
      }
    }
  );




function accountInventoryKeys_(
  snap,
  limit = ACCOUNT_INVENTORY_ID_LIMIT_
) {
  const value =
    snap?.exists?.()
      ? (snap.val() || {})
      : {};

  const keys =
    value && typeof value === "object"
      ? Object.keys(value)
      : [];

  return {
    count: keys.length,
    ids: keys.slice(0, limit),
    truncated: keys.length > limit,
  };
}


function accountInventoryEmail_(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}


// Classify one MSI ticket without changing it.
function accountTicketPaymentStatus_(ticket = {}) {
  const access =
    ticket?.access || {};

  const payment =
    ticket?.payment || {};

  return String(
    access.paymentStatus ||
    payment.status ||
    ticket?.paymentStatus ||
    "pending"
  )
    .trim()
    .toLowerCase() || "pending";
}


function accountTicketFinancialEvidence_(ticket = {}) {
  const access =
    ticket?.access || {};

  const payment =
    ticket?.payment || {};

  const amountCandidates = [
    Number(payment.amountPaidMinor || 0),
    Number(access.amountPaidMinor || 0),
    Number(ticket?.amountPaidMinor || 0),

    Math.round(
      Number(payment.amountPaid || 0) * 100
    ),

    Math.round(
      Number(access.amountPaid || 0) * 100
    ),

    Math.round(
      Number(ticket?.amountPaid || 0) * 100
    ),
  ].filter(Number.isFinite);

  const amountPaidMinor =
    Math.max(
      0,
      ...amountCandidates
    );

  const paidAt =
    Number(
      payment.paidAt ||
      access.paidAt ||
      ticket?.paidAt ||
      0
    );

  const paymentRef =
    String(
      payment.paymentRef ||
      access.paymentRef ||
      ticket?.paymentRef ||
      ""
    ).trim();

  const paymentStatus =
    accountTicketPaymentStatus_(ticket);

  const financialStatus =
    [
      "paid",
      "refunded",
    ].includes(
      paymentStatus
    );

  return {
    hasFinancialEvidence:
      financialStatus ||
      amountPaidMinor > 0 ||
      paidAt > 0 ||
      !!paymentRef,

    amountPaidMinor,

    paidAtPresent:
      paidAt > 0,

    paymentRefPresent:
      !!paymentRef,
  };
}


function classifyAccountTicket_(ticket = {}) {
  const paymentStatus =
    accountTicketPaymentStatus_(ticket);

  const financial =
    accountTicketFinancialEvidence_(ticket);

  const commercial =
    ticket?.commercial;

  const commercialSnapshotPresent =
    !!commercial &&
    typeof commercial === "object" &&
    Object.keys(commercial).length > 0;


  /*
    Financial evidence always wins.

    This includes:
      - paid
      - refunded
      - actual amountPaid
      - paidAt
      - paymentRef

    Gifted without monetary evidence is not automatically
    treated as a financial record.
  */
  if (
    financial.hasFinancialEvidence
  ) {
    return {
      paymentStatus,
      classification:
        "RETAIN_FINANCIAL",

      reason:
        "Payment or financial transaction evidence exists.",

      commercialSnapshotPresent,

      ...financial,
    };
  }


  const deleteStatuses =
    new Set([
      "pending",
      "draft",
      "checkout_created",
      "review",
      "preparing",
      "unpaid",
      "payment_error",
      "checkout_completed_unpaid",
      "gifted",
      "cancelled",
    ]);


  if (
    deleteStatuses.has(
      paymentStatus
    )
  ) {
    return {
      paymentStatus,
      classification:
        "DELETE",

      reason:
        "No financial transaction evidence was found.",

      commercialSnapshotPresent,

      ...financial,
    };
  }


  // Unknown lifecycle states must never be automatically
  // assigned to deletion.
  return {
    paymentStatus,
    classification:
      "REVIEW",

    reason:
      "Unrecognized payment state requires manual review.",

    commercialSnapshotPresent,

    ...financial,
  };
}


// ADD — Save My Date account-deletion retention classification.
function accountSmdPaymentStatus_(order = {}) {
  const status =
    String(
      order?.payment?.status ||
      order?.access?.paymentStatus ||
      order?.status?.overall ||
      "draft"
    )
      .trim()
      .toLowerCase();

  return status || "draft";
}


// ADD — Detect actual SMD financial evidence.
// A created checkout session by itself is NOT financial evidence.
function accountSmdFinancialEvidence_(order = {}) {
  const payment =
    order?.payment || {};

  const access =
    order?.access || {};


  const amountCandidates = [
    Number(
      payment.amountPaidMinor || 0
    ),

    Number(
      access.amountPaidMinor || 0
    ),

    Math.round(
      Number(
        payment.amountPaid || 0
      ) * 100
    ),

    Math.round(
      Number(
        access.amountPaid || 0
      ) * 100
    ),
  ].filter(
    Number.isFinite
  );


  const amountPaidMinor =
    Math.max(
      0,
      ...amountCandidates
    );


  const paidAt =
    Number(
      payment.paidAt ||
      access.paidAt ||
      0
    );


  const paymentRef =
    String(
      payment.paymentRef ||
      access.paymentRef ||
      ""
    ).trim();


  const paymentStatus =
    accountSmdPaymentStatus_(
      order
    );


  const financialStatus =
    [
      "paid",
      "refunded",
    ].includes(
      paymentStatus
    );


  return {
    hasFinancialEvidence:
      financialStatus ||
      amountPaidMinor > 0 ||
      paidAt > 0 ||
      !!paymentRef,

    amountPaidMinor,

    paidAtPresent:
      paidAt > 0,

    paymentRefPresent:
      !!paymentRef,
  };
}


// ADD — Classify SMD records before account deletion.
function classifyAccountSmdOrder_(
  order = {}
) {
  const paymentStatus =
    accountSmdPaymentStatus_(
      order
    );

  const financial =
    accountSmdFinancialEvidence_(
      order
    );


  if (
    financial.hasFinancialEvidence
  ) {
    return {
      paymentStatus,

      classification:
        "RETAIN_FINANCIAL",

      reason:
        "SMD payment or financial transaction evidence exists.",

      ...financial,
    };
  }


  const deleteStatuses =
    new Set([
      "pending",
      "draft",
      "checkout_created",
      "review",
      "pending_payment",
      "unpaid",
      "payment_error",
      "checkout_completed_unpaid",
      "gifted",
      "cancelled",
    ]);


  if (
    deleteStatuses.has(
      paymentStatus
    )
  ) {
    return {
      paymentStatus,

      classification:
        "DELETE",

      reason:
        "No SMD financial transaction evidence was found.",

      ...financial,
    };
  }


  return {
    paymentStatus,

    classification:
      "REVIEW",

    reason:
      "Unrecognized SMD payment state requires manual review.",

    ...financial,
  };
}


// ADD — MSI QR entitlement payment-state resolver.
function accountScannerEntitlementPaymentStatus_(
  entitlement = {}
) {
  const status =
    String(
      entitlement?.paymentStatus ||
      entitlement?.payment?.status ||
      entitlement?.status ||
      "pending"
    )
      .trim()
      .toLowerCase();

  return status || "pending";
}


// ADD — Detect genuine MSI QR financial evidence.
function accountScannerEntitlementFinancialEvidence_(
  entitlement = {}
) {
  const payment =
    entitlement?.payment || {};


  const amountCandidates = [
    Number(
      payment.amountPaidMinor || 0
    ),

    Number(
      entitlement?.amountPaidMinor || 0
    ),

    Math.round(
      Number(
        payment.amountPaid || 0
      ) * 100
    ),

    Math.round(
      Number(
        entitlement?.amountPaid || 0
      ) * 100
    ),
  ].filter(
    Number.isFinite
  );


  const amountPaidMinor =
    Math.max(
      0,
      ...amountCandidates
    );


  const paidAt =
    Number(
      payment.paidAt ||
      entitlement?.paidAt ||
      0
    );


  const paymentRef =
    String(
      payment.paymentRef ||
      entitlement?.paymentRef ||
      ""
    ).trim();


  const paymentStatus =
    accountScannerEntitlementPaymentStatus_(
      entitlement
    );


  const financialStatus =
    [
      "paid",
      "refunded",
    ].includes(
      paymentStatus
    );


  return {
    hasFinancialEvidence:
      financialStatus ||
      amountPaidMinor > 0 ||
      paidAt > 0 ||
      !!paymentRef,

    amountPaidMinor,

    paidAtPresent:
      paidAt > 0,

    paymentRefPresent:
      !!paymentRef,
  };
}


// ADD — Classify MSI QR entitlements before account deletion.
function classifyAccountScannerEntitlement_(
  entitlement = {}
) {
  const paymentStatus =
    accountScannerEntitlementPaymentStatus_(
      entitlement
    );

  const financial =
    accountScannerEntitlementFinancialEvidence_(
      entitlement
    );


  if (
    financial.hasFinancialEvidence
  ) {
    return {
      paymentStatus,

      classification:
        "RETAIN_FINANCIAL",

      reason:
        "MSI QR payment or financial transaction evidence exists.",

      ...financial,
    };
  }


  const deleteStatuses =
    new Set([
      "pending",
      "draft",
      "checkout_created",
      "review",
      "pending_payment",
      "unpaid",
      "payment_error",
      "checkout_completed_unpaid",
      "cancelled",
    ]);


  if (
    deleteStatuses.has(
      paymentStatus
    )
  ) {
    return {
      paymentStatus,

      classification:
        "DELETE",

      reason:
        "No MSI QR financial transaction evidence was found.",

      ...financial,
    };
  }


  return {
    paymentStatus,

    classification:
      "REVIEW",

    reason:
      "Unrecognized MSI QR payment state requires manual review.",

    ...financial,
  };
}



function accountStorageObjectPathFromUrl_(
  rawUrl,
  expectedBucketName
) {
  const text =
    String(rawUrl || "").trim();

  const bucketName =
    String(expectedBucketName || "").trim();

  if (!text || !bucketName) {
    return "";
  }


  try {

    // gs://bucket-name/path/to/file
    if (text.startsWith("gs://")) {

      const rest =
        text.slice(5);

      const slashIndex =
        rest.indexOf("/");

      if (slashIndex < 1) {
        return "";
      }

      const urlBucket =
        rest.slice(
          0,
          slashIndex
        );

      if (urlBucket !== bucketName) {
        return "";
      }

      return rest
        .slice(slashIndex + 1)
        .replace(/^\/+/, "");
    }


    const url =
      new URL(text);


    // Firebase Storage download URL:
    //
    // https://firebasestorage.googleapis.com/v0/b/BUCKET/o/PATH
    //
    if (
      url.hostname ===
      "firebasestorage.googleapis.com"
    ) {

      const match =
        url.pathname.match(
          /^\/v0\/b\/([^/]+)\/o\/(.+)$/
        );

      if (!match) {
        return "";
      }

      const urlBucket =
        decodeURIComponent(
          match[1]
        );

      if (urlBucket !== bucketName) {
        return "";
      }

      return decodeURIComponent(
        match[2]
      ).replace(
        /^\/+/,
        ""
      );
    }


    // Direct Google Storage URL:
    //
    // https://storage.googleapis.com/BUCKET/PATH
    //
    if (
      url.hostname ===
      "storage.googleapis.com"
    ) {

      const rawPath =
        url.pathname
          .replace(/^\/+/, "");

      const slashIndex =
        rawPath.indexOf("/");

      if (slashIndex < 1) {
        return "";
      }

      const urlBucket =
        decodeURIComponent(
          rawPath.slice(
            0,
            slashIndex
          )
        );

      if (urlBucket !== bucketName) {
        return "";
      }

      return decodeURIComponent(
        rawPath.slice(
          slashIndex + 1
        )
      ).replace(
        /^\/+/,
        ""
      );
    }

  } catch (_) {
    return "";
  }


  return "";
}



async function buildAccountStorageInventory_(
  uid,
  ticketsRoot = {}
) {
  const cleanUid =
    String(uid || "").trim();

  const bucketName =
    String(bucket?.name || "").trim();

  const userUploadPrefix =
    cleanUid
      ? `private/customer-img-upld/${cleanUid}/`
      : "";


  const result = {

    bucketName,

    userUploadPrefix,


    userUploads: {
      count: 0,
      paths: [],
      truncated: false,
    },


    ticketInvitationHtml: {
      referencedCount: 0,
      existingCount: 0,
      missingCount: 0,
      existingPaths: [],
      missingPaths: [],
      truncated: false,
    },


    ticketReferencedImages: {
      referencedCount: 0,
      currentBucketCount: 0,
      existingCount: 0,
      missingCount: 0,
      existingPaths: [],
      missingPaths: [],
      truncated: false,
    },


    queryError: false,
  };


  try {

    // ==========================================================
    // 1. UID-SCOPED CUSTOMER UPLOADS
    //
    // Read/list only.
    // No Storage deletion is performed.
    // ==========================================================

    if (
      userUploadPrefix
    ) {

      const [userFiles] =
        await bucket.getFiles({
          prefix:
            userUploadPrefix,
        });


      const userUploadPaths =
        userFiles
          .map(
            (file) =>
              String(
                file?.name || ""
              ).trim()
          )
          .filter(Boolean);


      result.userUploads = {

        count:
          userUploadPaths.length,

        paths:
          userUploadPaths.slice(
            0,
            ACCOUNT_INVENTORY_ID_LIMIT_
          ),

        truncated:
          userUploadPaths.length >
          ACCOUNT_INVENTORY_ID_LIMIT_,
      };
    }


    // ==========================================================
    // 2. EXACT TICKET-GENERATED INVITATION HTML PATHS
    // ==========================================================

    const invitationPaths =
      new Set();


    // ==========================================================
    // 3. IMAGE URLs REFERENCED BY TICKETS
    //
    // We resolve only URLs belonging to the current Firebase
    // Storage bucket. External/template URLs are not treated as
    // account-owned Storage objects.
    // ==========================================================

    const ticketImageUrls =
      new Set();

    const ticketImagePaths =
      new Set();


    for (
      const ticketValue
      of Object.values(
        ticketsRoot || {}
      )
    ) {

      const ticket =
        ticketValue || {};

      const assets =
        ticket.assets || {};

      const form =
        ticket.form || {};


      const invitationPath =
        String(
          assets.invitationPath || ""
        )
          .trim()
          .replace(
            /^\/+/,
            ""
          );


      if (
        invitationPath
      ) {
        invitationPaths.add(
          invitationPath
        );
      }


      const imageUrls = [

        assets.uploadedImageUrl,

        assets.userImageUrl,

        form.uploadedImageUrl,

        form.imageUrl,

        ticket.uploadedImageUrl,

      ];


      for (
        const imageUrlValue
        of imageUrls
      ) {

        const imageUrl =
          String(
            imageUrlValue || ""
          ).trim();


        if (!imageUrl) {
          continue;
        }


        ticketImageUrls.add(
          imageUrl
        );


        const objectPath =
          accountStorageObjectPathFromUrl_(
            imageUrl,
            bucketName
          );


        if (
          objectPath
        ) {
          ticketImagePaths.add(
            objectPath
          );
        }
      }
    }


    // ==========================================================
    // EXACT OBJECT EXISTENCE CHECK HELPER
    // ==========================================================

    async function inspectExactStoragePaths_(
      pathSet
    ) {

      const paths =
        Array.from(
          pathSet
        );


      const rows =
        await Promise.all(
          paths.map(
            async (objectPath) => {

              try {

                const [exists] =
                  await bucket
                    .file(objectPath)
                    .exists();


                return {
                  objectPath,
                  exists:
                    exists === true,
                };

              } catch (_) {

                return {
                  objectPath,
                  exists: false,
                };
              }
            }
          )
        );


      const existingPaths =
        rows
          .filter(
            (row) =>
              row.exists === true
          )
          .map(
            (row) =>
              row.objectPath
          );


      const missingPaths =
        rows
          .filter(
            (row) =>
              row.exists !== true
          )
          .map(
            (row) =>
              row.objectPath
          );


      return {
        referencedCount:
          paths.length,

        existingCount:
          existingPaths.length,

        missingCount:
          missingPaths.length,

        existingPaths:
          existingPaths.slice(
            0,
            ACCOUNT_INVENTORY_ID_LIMIT_
          ),

        missingPaths:
          missingPaths.slice(
            0,
            ACCOUNT_INVENTORY_ID_LIMIT_
          ),

        truncated:
          paths.length >
          ACCOUNT_INVENTORY_ID_LIMIT_,
      };
    }


    result.ticketInvitationHtml =
      await inspectExactStoragePaths_(
        invitationPaths
      );


    const ticketImageInspection =
      await inspectExactStoragePaths_(
        ticketImagePaths
      );


    result.ticketReferencedImages = {

      referencedCount:
        ticketImageUrls.size,

      currentBucketCount:
        ticketImagePaths.size,

      existingCount:
        ticketImageInspection
          .existingCount,

      missingCount:
        ticketImageInspection
          .missingCount,

      existingPaths:
        ticketImageInspection
          .existingPaths,

      missingPaths:
        ticketImageInspection
          .missingPaths,

      truncated:
        ticketImageInspection
          .truncated,
    };


    return result;

  } catch (err) {

    result.queryError =
      true;

    result.error =
      String(
        err?.message ||
        err ||
        "Storage inventory failed."
      ).slice(
        0,
        500
      );


    return result;
  }
}


async function buildAccountDependentDataInventory_(ticketsRoot = {}) {
  const ticketIds = Object.keys(
    ticketsRoot && typeof ticketsRoot === "object"
      ? ticketsRoot
      : {}
  );

  const ticketIdSet =
    new Set(ticketIds);


  // ==========================================================
  // RTDB TICKET-CHILD DATA
  // ==========================================================

  const perTicket =
    await Promise.all(
      ticketIds.map(
        async (ticketId) => {

          const [
            rsvpSnap,
            otpSnap,
            emailCodesSnap,
            checkinsSnap,
            checkinLogsSnap,
          ] = await Promise.all([

            rtdb
              .ref(`rsvpResponses/${ticketId}`)
              .get(),

            rtdb
              .ref(`rsvpOtp/${ticketId}`)
              .get(),

            rtdb
              .ref(`rsvpEmailCodes/${ticketId}`)
              .get(),

            rtdb
              .ref(`checkins/${ticketId}`)
              .get(),

            rtdb
              .ref(`checkinLogs/${ticketId}`)
              .get(),
          ]);


          return {
            ticketId,

            rsvpResponses:
              accountInventoryKeys_(
                rsvpSnap
              ).count,

            rsvpOtp:
              accountInventoryKeys_(
                otpSnap
              ).count,

            rsvpEmailCodes:
              accountInventoryKeys_(
                emailCodesSnap
              ).count,

            checkins:
              accountInventoryKeys_(
                checkinsSnap
              ).count,

            checkinLogs:
              accountInventoryKeys_(
                checkinLogsSnap
              ).count,
          };
        }
      )
    );


  const totals =
    perTicket.reduce(
      (acc, row) => {

        acc.rsvpResponses +=
          Number(
            row.rsvpResponses || 0
          );

        acc.rsvpOtp +=
          Number(
            row.rsvpOtp || 0
          );

        acc.rsvpEmailCodes +=
          Number(
            row.rsvpEmailCodes || 0
          );

        acc.checkins +=
          Number(
            row.checkins || 0
          );

        acc.checkinLogs +=
          Number(
            row.checkinLogs || 0
          );

        return acc;
      },

      {
        rsvpResponses: 0,
        rsvpOtp: 0,
        rsvpEmailCodes: 0,
        checkins: 0,
        checkinLogs: 0,
      }
    );


  // ==========================================================
  // PDF JOB / DRIVE REFERENCE INVENTORY
  //
  // DEV DISCOVERY ONLY:
  // This currently reads the pdfJobs root and filters in memory.
  // Do not promote this implementation to PROD unchanged.
  // ==========================================================

  const pdfJobsSnap =
    await rtdb
      .ref("pdfJobs")
      .get();


  const pdfJobsRoot =
    pdfJobsSnap.exists()
      ? (pdfJobsSnap.val() || {})
      : {};


  const relatedPdfJobIds = [];

  let pdfResultRows = 0;

  let drivePdfFileReferences = 0;

  let driveTicketFolderReferences = 0;

  // ADD — Read-only unique Google Drive reference inventory.
  // This does NOT query, modify, or delete anything in Drive.
  const drivePdfFileIds =
    new Set();

  const driveTicketFolderIds =
    new Set();

  const driveArtifactManifestByJob = [];

  for (
    const [jobId, jobValue]
    of Object.entries(pdfJobsRoot)
  ) {

    const job =
      jobValue || {};

    const ticketId =
      String(
        job.ticketId || ""
      ).trim();


    if (
      !ticketIdSet.has(ticketId)
    ) {
      continue;
    }


    relatedPdfJobIds.push(
      jobId
    );


    const results =
      job.results &&
        typeof job.results === "object"
        ? job.results
        : {};

    // ADD — Per-job Drive reference diagnostics.
    const jobPdfFileIds =
      new Set();

    const jobTicketFolderIds =
      new Set();

    let jobPdfFileReferences = 0;
    let jobTicketFolderReferences = 0;


    for (
      const rowValue
      of Object.values(results)
    ) {

      const row =
        rowValue || {};

      pdfResultRows += 1;


      if (
        String(
          row.pdfFileId || ""
        ).trim()
      ) {
        const pdfFileId =
          String(
            row.pdfFileId || ""
          ).trim();

        drivePdfFileReferences += 1;

        // ADD — Track both reference count and unique object ID.
        jobPdfFileReferences += 1;

        jobPdfFileIds.add(
          pdfFileId
        );

        drivePdfFileIds.add(
          pdfFileId
        );
      }


      if (
        String(
          row.ticketFolderId || ""
        ).trim()
      ) {
        const ticketFolderId =
          String(
            row.ticketFolderId || ""
          ).trim();

        driveTicketFolderReferences += 1;

        // ADD — Track both reference count and unique folder ID.
        jobTicketFolderReferences += 1;

        jobTicketFolderIds.add(
          ticketFolderId
        );

        driveTicketFolderIds.add(
          ticketFolderId
        );
      }

    }

    if (
      String(
        job.ticketFolderId || ""
      ).trim()
    ) {
      const ticketFolderId =
        String(
          job.ticketFolderId || ""
        ).trim();

      driveTicketFolderReferences += 1;

      // ADD — Job-level folder reference may duplicate
      // result-row folder references.
      jobTicketFolderReferences += 1;

      jobTicketFolderIds.add(
        ticketFolderId
      );

      driveTicketFolderIds.add(
        ticketFolderId
      );
    }


    // ADD — Read-only per-job Drive reference manifest.
    driveArtifactManifestByJob.push({
      jobId,
      ticketId,

      pdfFileReferences:
        jobPdfFileReferences,

      uniquePdfFileCount:
        jobPdfFileIds.size,

      pdfFileIds:
        Array.from(
          jobPdfFileIds
        ).slice(
          0,
          ACCOUNT_INVENTORY_ID_LIMIT_
        ),

      ticketFolderReferences:
        jobTicketFolderReferences,

      uniqueTicketFolderCount:
        jobTicketFolderIds.size,

      ticketFolderIds:
        Array.from(
          jobTicketFolderIds
        ).slice(
          0,
          ACCOUNT_INVENTORY_ID_LIMIT_
        ),
    });


  }


  // ==========================================================
  // FIRESTORE ticket_submissions INVENTORY
  //
  // Read only.
  // Query batches are kept at 10 ticket IDs.
  // ==========================================================

  const firestore = {

    submissionAnchors: 0,

    ticketIdsWithAnchors: [],

    queryError: false,
  };


  if (
    ticketIds.length
  ) {

    try {

      const fs =
        admin.firestore();


      const ticketIdsWithAnchors =
        new Set();


      for (
        let i = 0;
        i < ticketIds.length;
        i += 10
      ) {

        const batch =
          ticketIds.slice(
            i,
            i + 10
          );


        const querySnap =
          await fs
            .collection(
              "ticket_submissions"
            )
            .where(
              "ticketId",
              "in",
              batch
            )
            .get();


        firestore
          .submissionAnchors +=
          querySnap.size;


        querySnap.forEach(
          (doc) => {

            const row =
              doc.data() || {};

            const ticketId =
              String(
                row.ticketId || ""
              ).trim();


            if (
              ticketIdSet.has(
                ticketId
              )
            ) {
              ticketIdsWithAnchors
                .add(ticketId);
            }
          }
        );
      }


      firestore
        .ticketIdsWithAnchors =
        Array.from(
          ticketIdsWithAnchors
        ).slice(
          0,
          ACCOUNT_INVENTORY_ID_LIMIT_
        );

    } catch (err) {

      firestore.queryError =
        true;

      firestore.error =
        String(
          err?.message ||
          err ||
          "Firestore inventory failed."
        ).slice(
          0,
          500
        );
    }
  }


  return {

    tickets: {

      count:
        ticketIds.length,

      perTicket,

      totals,
    },


    pdfJobs: {

      count:
        relatedPdfJobIds.length,

      ids:
        relatedPdfJobIds.slice(
          0,
          ACCOUNT_INVENTORY_ID_LIMIT_
        ),

      truncated:
        relatedPdfJobIds.length >
        ACCOUNT_INVENTORY_ID_LIMIT_,

      resultRows:
        pdfResultRows,

      drivePdfFileReferences,

      driveTicketFolderReferences,

      // ADD — Unique Drive references; still read-only.
      uniqueDrivePdfFileCount:
        drivePdfFileIds.size,

      uniqueDrivePdfFileIds:
        Array.from(
          drivePdfFileIds
        ).slice(
          0,
          ACCOUNT_INVENTORY_ID_LIMIT_
        ),

      uniqueDriveTicketFolderCount:
        driveTicketFolderIds.size,

      uniqueDriveTicketFolderIds:
        Array.from(
          driveTicketFolderIds
        ).slice(
          0,
          ACCOUNT_INVENTORY_ID_LIMIT_
        ),

      duplicateDrivePdfFileReferences:
        Math.max(
          0,
          drivePdfFileReferences -
          drivePdfFileIds.size
        ),

      duplicateDriveTicketFolderReferences:
        Math.max(
          0,
          driveTicketFolderReferences -
          driveTicketFolderIds.size
        ),

      uniqueReferencedDriveObjectCount:
        drivePdfFileIds.size +
        driveTicketFolderIds.size,

      artifactManifestByJob:
        driveArtifactManifestByJob,


    },


    firestore,
  };
}



// ADD — Build the cross-product financial-retention preview
// for Save My Date and MSI QR.
// READ ONLY. No archive is written here.
function buildCrossProductFinancialArchivePreview_(
  smdOrderRows = [],
  scannerEntitlementsRoot = {}
) {
  const records = [];


  // ==========================================================
  // SAVE MY DATE
  // ==========================================================

  for (
    const row
    of Array.isArray(smdOrderRows)
      ? smdOrderRows
      : []
  ) {
    if (
      !row?.exists ||
      !row?.order
    ) {
      continue;
    }


    const orderId =
      String(
        row.orderId || ""
      ).trim();

    const order =
      row.order || {};


    if (!orderId) {
      continue;
    }


    const classification =
      classifyAccountSmdOrder_(
        order
      );


    if (
      classification.classification !==
      "RETAIN_FINANCIAL"
    ) {
      continue;
    }


    const payment =
      order.payment || {};

    const access =
      order.access || {};

    const commercial =
      order.commercial || {};


    const amountPaidMinor =
      Math.max(
        0,
        Number(
          payment.amountPaidMinor ||
          access.amountPaidMinor ||
          0
        ) || 0
      );


    records.push({
      recordType:
        "smd_financial",

      product:
        "save_my_date",

      orderId,

      paymentStatus:
        classification.paymentStatus,

      payment: {
        currency:
          String(
            payment.currency ||
            access.currency ||
            commercial.currency ||
            "EUR"
          )
            .trim()
            .toUpperCase(),

        amountPaidMinor,

        amountPaid:
          amountPaidMinor / 100,

        provider:
          String(
            payment.provider ||
            payment.paymentProvider ||
            access.paymentProvider ||
            ""
          ).trim() || null,

        paymentRef:
          String(
            payment.paymentRef ||
            access.paymentRef ||
            ""
          ).trim() || null,

        checkoutSessionId:
          String(
            payment.checkoutSessionId ||
            access.checkoutSessionId ||
            ""
          ).trim() || null,

        paidAt:
          Number(
            payment.paidAt ||
            access.paidAt ||
            0
          ) || null,
      },

      commercial: {
        pricingVersion:
          String(
            commercial.pricingVersion ||
            ""
          ).trim() || null,

        pricingSource:
          String(
            commercial.pricingSource ||
            ""
          ).trim() || null,

        packageKey:
          String(
            commercial.packageKey ||
            ""
          ).trim() || null,

        category:
          String(
            order.category ||
            ""
          ).trim() || null,

        finalAmountMinor:
          Number(
            commercial.finalAmountMinor ||
            0
          ) || 0,
      },
    });
  }


  // ==========================================================
  // MSI QR
  // ==========================================================

  for (
    const [
      entitlementId,
      entitlementValue
    ]
    of Object.entries(
      scannerEntitlementsRoot || {}
    )
  ) {
    const entitlement =
      entitlementValue || {};


    const classification =
      classifyAccountScannerEntitlement_(
        entitlement
      );


    if (
      classification.classification !==
      "RETAIN_FINANCIAL"
    ) {
      continue;
    }


    const payment =
      entitlement.payment || {};


    const amountPaidMinor =
      Math.max(
        0,
        Number(
          payment.amountPaidMinor ||
          entitlement.amountPaidMinor ||
          0
        ) || 0
      );


    records.push({
      recordType:
        "msiqr_entitlement_financial",

      product:
        "msi_qrcode",

      entitlementId,

      paymentStatus:
        classification.paymentStatus,

      payment: {
        currency:
          String(
            payment.currency ||
            entitlement.currency ||
            "EUR"
          )
            .trim()
            .toUpperCase(),

        amountPaidMinor,

        amountPaid:
          amountPaidMinor / 100,

        provider:
          String(
            payment.provider ||
            payment.paymentProvider ||
            entitlement.paymentProvider ||
            ""
          ).trim() || null,

        paymentRef:
          String(
            payment.paymentRef ||
            entitlement.paymentRef ||
            ""
          ).trim() || null,

        checkoutSessionId:
          String(
            payment.checkoutSessionId ||
            ""
          ).trim() || null,

        paidAt:
          Number(
            payment.paidAt ||
            entitlement.paidAt ||
            0
          ) || null,
      },

      commercial: {
        pricingVersion:
          String(
            entitlement.pricingVersion ||
            ""
          ).trim() || null,

        pricingSource:
          String(
            entitlement.pricingSource ||
            ""
          ).trim() || null,

        planCode:
          String(
            entitlement.planCode ||
            ""
          ).trim() || null,

        finalAmountMinor:
          Number(
            entitlement.finalAmountMinor ||
            0
          ) || 0,

        scanAllowance:
          Number(
            entitlement.scanAllowance ||
            0
          ),

        maxDelegateSeats:
          Number(
            entitlement.maxDelegateSeats ||
            0
          ),
      },
    });
  }


  const smdCount =
    records.filter(
      (row) =>
        row.recordType ===
        "smd_financial"
    ).length;


  const qrCount =
    records.filter(
      (row) =>
        row.recordType ===
        "msiqr_entitlement_financial"
    ).length;


  return {
    mode:
      "preview_only",

    destructive:
      false,

    writesPerformed:
      0,

    count:
      records.length,

    byType: {
      saveMyDate:
        smdCount,

      msiQrCode:
        qrCount,
    },

    records,

    personalServiceDataIncluded:
      false,

    note:
      "Preview of minimal SMD and MSI QR financial records " +
      "that may require retention after account deletion. " +
      "No archive is written by this function.",
  };
}




function buildRetainedCommercialArchivePreview_(
  ticketsRoot = {}
) {
  const records = [];


  for (
    const [ticketId, ticketValue]
    of Object.entries(
      ticketsRoot || {}
    )
  ) {

    const ticket =
      ticketValue || {};

    const classification =
      classifyAccountTicket_(
        ticket
      );


    if (
      classification.classification !==
      "RETAIN_FINANCIAL"
    ) {
      continue;
    }


    const commercial =
      ticket.commercial || {};

    const payment =
      ticket.payment || {};

    const access =
      ticket.access || {};


    const amountPaidMinor =
      Math.max(
        0,

        Number(
          payment.amountPaidMinor ||
          access.amountPaidMinor ||
          ticket.amountPaidMinor ||
          commercial.finalAmountMinor ||
          0
        ) || 0
      );


    const paidAtRaw =
      Number(
        payment.paidAt ||
        access.paidAt ||
        ticket.paidAt ||
        0
      );


    const paymentProvider =
      String(
        payment.provider ||
        payment.paymentProvider ||
        access.paymentProvider ||
        ""
      )
        .trim()
        .toLowerCase();


    const paymentRef =
      String(
        payment.paymentRef ||
        access.paymentRef ||
        ticket.paymentRef ||
        ""
      ).trim();


    const checkoutSessionId =
      String(
        payment.checkoutSessionId ||
        access.checkoutSessionId ||
        ""
      ).trim();


    const serviceAmount =
      Number(
        commercial.serviceAmount || 0
      ) || 0;

    const originalAmount =
      Number(
        commercial.originalAmount || 0
      ) || 0;

    const discountAmount =
      Number(
        commercial.discountAmount || 0
      ) || 0;

    const finalAmount =
      Number(
        commercial.finalAmount || 0
      ) || 0;

    const pdfQrAmount =
      Number(
        commercial.pdfQrAmount || 0
      ) || 0;


    const serviceAmountMinor =
      Number(
        commercial.serviceAmountMinor
      ) > 0
        ? Number(
          commercial.serviceAmountMinor
        )
        : Math.round(
          serviceAmount * 100
        );


    const originalAmountMinor =
      Number(
        commercial.originalAmountMinor
      ) > 0
        ? Number(
          commercial.originalAmountMinor
        )
        : Math.round(
          originalAmount * 100
        );


    const discountAmountMinor =
      Number(
        commercial.discountAmountMinor
      ) > 0
        ? Number(
          commercial.discountAmountMinor
        )
        : Math.round(
          discountAmount * 100
        );


    const finalAmountMinor =
      Number(
        commercial.finalAmountMinor
      ) > 0
        ? Number(
          commercial.finalAmountMinor
        )
        : Math.round(
          finalAmount * 100
        );


    const pdfQrAmountMinor =
      Number(
        commercial.pdfQrAmountMinor
      ) > 0
        ? Number(
          commercial.pdfQrAmountMinor
        )
        : Math.round(
          pdfQrAmount * 100
        );





    records.push({

      recordType:
        "msi_invitation_financial",

      ticketId,

      paymentStatus:
        classification.paymentStatus,


      payment: {

        currency:
          String(
            payment.currency ||
            access.currency ||
            commercial.currency ||
            "EUR"
          )
            .trim()
            .toUpperCase(),

        amountPaidMinor,

        amountPaid:
          amountPaidMinor / 100,

        provider:
          paymentProvider || null,

        paymentRef:
          paymentRef || null,

        checkoutSessionId:
          checkoutSessionId || null,

        paidAt:
          paidAtRaw > 0
            ? paidAtRaw
            : null,
      },


      commercial: {

        pricingVersion:
          String(
            commercial.pricingVersion ||
            ""
          ).trim() || null,

        pricingSource:
          String(
            commercial.pricingSource ||
            ""
          ).trim() || null,

        pricingModel:
          String(
            commercial.pricingModel ||
            ""
          ).trim() || null,


        packageKey:
          String(
            commercial.packageKey ||
            ""
          ).trim() || null,

        invitationPackageKey:
          String(
            commercial.invitationPackageKey ||
            ""
          ).trim() || null,

        invitationPackageLabel:
          String(
            commercial.invitationPackageLabel ||
            ""
          ).trim() || null,


        category:
          String(
            commercial.category ||
            ticket.category ||
            ""
          ).trim() || null,


        serviceAmount,

        serviceAmountMinor,

        originalAmount,

        originalAmountMinor,


        discountPercent:
          Number(
            commercial.discountPercent || 0
          ),
        discountAmount,

        discountAmountMinor,


        finalAmount,

        finalAmountMinor,


        pdfQrQuantity:
          Number(
            commercial.pdfQrQuantity || 0
          ),

        pdfQrUnitAmount:
          Number(
            commercial.pdfQrUnitAmount || 0
          ),

        pdfQrAmount,

        pdfQrAmountMinor,


        promoCode:
          String(
            commercial.promoCode ||
            ""
          ).trim() || null,

        promoType:
          String(
            commercial.promoType ||
            ""
          ).trim() || null,


        agentPayoutPercent:
          Number(
            commercial.agentPayoutPercent || 0
          ),

        agentPayoutBaseAmount:
          Number(
            commercial.agentPayoutBaseAmount || 0
          ),

        agentPayoutAmount:
          Number(
            commercial.agentPayoutAmount || 0
          ),

        agentPayoutAmountMinor:
          Number(
            commercial.agentPayoutAmountMinor || 0
          ),


        saleStatus:
          String(
            commercial.saleStatus ||
            ""
          ).trim() || null,
      },
    });
  }


  return {

    mode:
      "preview_only",

    destructive:
      false,

    writesPerformed:
      0,

    policyVersion:
      ACCOUNT_LIFECYCLE_POLICY_VERSION_,

    count:
      records.length,

    records,

    personalServiceDataIncluded:
      false,

    note:
      "Preview of minimal MSI financial/commercial records " +
      "that may be retained after account deletion. " +
      "No archive is written by this function.",
  };
}





// ============================================================================
// ACCOUNT RETENTION ARCHIVE — PHASE 2E
//
// First account-lifecycle write operation.
//
// IMPORTANT:
// - Writes ONLY minimal retained financial/commercial records.
// - Does NOT delete or anonymize anything.
// - Records are immutable/idempotent.
// ============================================================================

function accountCanonicalizeForHash_(value) {

  if (Array.isArray(value)) {
    return value.map(
      (item) =>
        accountCanonicalizeForHash_(item)
    );
  }


  if (
    value &&
    typeof value === "object"
  ) {

    const out = {};

    for (
      const key
      of Object.keys(value).sort()
    ) {

      out[key] =
        accountCanonicalizeForHash_(
          value[key]
        );
    }

    return out;
  }


  return value;
}


function accountSha256_(value) {

  const crypto =
    require("crypto");

  return crypto
    .createHash("sha256")
    .update(
      String(value ?? ""),
      "utf8"
    )
    .digest("hex");
}


function accountRetentionRecordHash_(record) {

  const canonical =
    accountCanonicalizeForHash_(
      record
    );

  return accountSha256_(
    JSON.stringify(canonical)
  );
}


async function persistAccountRetentionArchive_(
  uid,
  preview
) {

  const cleanUid =
    String(uid || "").trim();


  if (!cleanUid) {

    const err =
      new Error(
        "Missing authenticated UID for retention archive."
      );

    err.statusCode = 401;

    throw err;
  }


  if (
    !preview ||
    preview.mode !== "preview_only" ||
    preview.destructive !== false ||
    !Array.isArray(preview.records)
  ) {

    const err =
      new Error(
        "Invalid retained-commercial archive preview."
      );

    err.statusCode = 409;

    throw err;
  }


  const records =
    preview.records;


  const sourceUidHash =
    accountSha256_(
      cleanUid
    );


  const fs =
    admin.firestore();


  const collectionName =
    "accountRetentionFinancial";


  const archivedAt =
    Date.now();


  let createdCount = 0;

  let existingCount = 0;


  const ticketIds = [];


  for (
    const record
    of records
  ) {

    const ticketId =
      String(
        record?.ticketId || ""
      ).trim();


    if (!ticketId) {

      const err =
        new Error(
          "Retention archive record is missing ticketId."
        );

      err.statusCode = 500;

      throw err;
    }


    const recordType =
      String(
        record?.recordType || ""
      ).trim();


    if (
      recordType !==
      "msi_invitation_financial"
    ) {

      const err =
        new Error(
          `Unexpected retention record type for ${ticketId}.`
        );

      err.statusCode = 409;

      throw err;
    }


    const recordHash =
      accountRetentionRecordHash_(
        record
      );


    const docRef =
      fs
        .collection(
          collectionName
        )
        .doc(ticketId);


    const outcome =
      await fs.runTransaction(
        async (tx) => {

          const snap =
            await tx.get(
              docRef
            );


          if (snap.exists) {

            const existing =
              snap.data() || {};


            const existingUidHash =
              String(
                existing.sourceUidHash ||
                ""
              ).trim();


            const existingRecordHash =
              String(
                existing.recordHash ||
                ""
              ).trim();


            if (
              existingUidHash !==
              sourceUidHash
            ) {

              const err =
                new Error(
                  `Retention archive ownership conflict for ${ticketId}.`
                );

              err.statusCode = 409;

              throw err;
            }


            if (
              existingRecordHash !==
              recordHash
            ) {

              const err =
                new Error(
                  `Retention archive content conflict for ${ticketId}.`
                );

              err.statusCode = 409;

              throw err;
            }


            // Exact same immutable record already exists.
            // Do not overwrite it.
            return "existing";
          }


          tx.set(
            docRef,
            {

              schemaVersion: 1,

              policyVersion:
                ACCOUNT_LIFECYCLE_POLICY_VERSION_,

              recordType,

              ticketId,

              sourceProjectId:
                firebaseProjectId,

              // Do not retain the raw Firebase UID here.
              // This is only a pseudonymous internal linkage.
              sourceUidHash,

              recordHash,

              archivedAt,

              retentionStatus:
                "retained_financial",

              retentionReason:
                "transaction_accounting_dispute",

              record,
            }
          );


          return "created";
        }
      );


    if (
      outcome === "created"
    ) {
      createdCount += 1;
    } else {
      existingCount += 1;
    }


    ticketIds.push(
      ticketId
    );
  }


  return {

    ok: true,

    archivePersisted: true,

    destructive: false,

    collection:
      collectionName,

    policyVersion:
      ACCOUNT_LIFECYCLE_POLICY_VERSION_,

    expectedCount:
      records.length,

    createdCount,

    existingCount,

    writesPerformed:
      createdCount,

    ticketIds:
      ticketIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),
  };
}


// ============================================================================
// PHASE 2E2 — VERIFY RETAINED FINANCIAL ARCHIVE
//
// READ ONLY.
// Performs independent Firestore read-back and hash verification.
// ============================================================================

exports.verifyAccountRetentionArchive =

  onRequestV2(

    {

      region: REGION,

      cors: false,

      timeoutSeconds: 60,

      memory: "256MiB",

    },

    async (req, res) => {

      const {

        allowed,

        preflightHandled

      } = setCors(req, res);


      if (preflightHandled) {

        return;

      }


      const origin =

        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res

          .status(403)

          .json({

            ok: false,

            error:
              "Origin not allowed.",

          });

      }


      if (
        req.method !== "POST"
      ) {

        return res

          .status(405)

          .json({

            ok: false,

            error:
              "Method not allowed.",

          });

      }


      try {

        await requireValidAppCheck_(
          req
        );


        const uid =

          await requireAuthUid(
            req
          );


        // Rebuild expected records independently
        // from current authoritative server-side ticket data.

        const inventoryResult =

          await buildAccountDeletionInventory_(
            uid
          );


        const preview =

          inventoryResult

            ?.inventory

            ?.retention

            ?.retainedCommercialArchivePreview ||

          null;


        const verification =

          await verifyAccountRetentionArchive_(
            uid,
            preview
          );


        console.log(

          "[accountDeletion][retentionVerify] completed",

          {

            projectId:
              firebaseProjectId,

            verified:
              verification.verified,

            expectedCount:
              verification.expectedCount,

            matchedCount:
              verification.matchedCount,

            missingCount:
              verification.missingCount,

            conflictCount:
              verification.conflictCount,

            unexpectedCount:
              verification.unexpectedCount,

          }

        );


        return res

          .status(
            verification.verified
              ? 200
              : 409
          )

          .json({

            ok:
              verification.verified,

            archiveVerified:
              verification.verified,

            ...verification,

          });


      } catch (err) {

        const message =

          String(

            err?.message ||

            err ||

            "Internal error."

          );


        let status =

          Number(

            err?.statusCode ||

            err?.status ||

            0

          );


        if (!status) {

          status =

            /Authorization Bearer token|auth token/i.test(
              message
            )

              ? 401

              : 500;

        }


        console.error(

          "[accountDeletion][retentionVerify] failed",

          {

            status,

            error:
              message,

          }

        );


        return res

          .status(status)

          .json({

            ok: false,

            archiveVerified:
              false,

            destructive: false,

            writesPerformed: 0,

            error:
              message,

          });

      }

    }

  );
/**
This performs only Firestore reads.
It verifies both:
stored recordHash == expected hash
and:
hash(stored record itself) == expected hash
So merely having the correct recordHash field is insufficient if the stored financial record was altered. 
*/
async function verifyAccountRetentionArchive_(
  uid,
  preview
) {

  const cleanUid =
    String(uid || "").trim();


  if (!cleanUid) {

    const err =
      new Error(
        "Missing authenticated UID for retention verification."
      );

    err.statusCode = 401;

    throw err;
  }


  if (
    !preview ||
    preview.mode !== "preview_only" ||
    !Array.isArray(preview.records)
  ) {

    const err =
      new Error(
        "Invalid retained-commercial archive preview."
      );

    err.statusCode = 409;

    throw err;
  }


  const sourceUidHash =
    accountSha256_(
      cleanUid
    );


  const fs =
    admin.firestore();


  const collectionName =
    "accountRetentionFinancial";


  const expectedRecords =
    preview.records;


  const expectedTicketIds =
    new Set(
      expectedRecords.map(
        (record) =>
          String(
            record?.ticketId || ""
          ).trim()
      )
    );


  let matchedCount = 0;

  let missingCount = 0;

  let conflictCount = 0;


  const missingTicketIds = [];

  const conflictTicketIds = [];


  for (
    const expectedRecord
    of expectedRecords
  ) {

    const ticketId =
      String(
        expectedRecord?.ticketId || ""
      ).trim();


    if (!ticketId) {

      conflictCount += 1;

      continue;
    }


    const expectedHash =
      accountRetentionRecordHash_(
        expectedRecord
      );


    const docRef =
      fs
        .collection(
          collectionName
        )
        .doc(ticketId);


    const snap =
      await docRef.get();


    if (!snap.exists) {

      missingCount += 1;

      missingTicketIds.push(
        ticketId
      );

      continue;
    }


    const stored =
      snap.data() || {};


    const storedRecord =
      stored.record || {};


    const storedRecordHash =
      accountRetentionRecordHash_(
        storedRecord
      );


    const metadataMatches =

      String(
        stored.ticketId || ""
      ).trim() === ticketId &&

      String(
        stored.recordType || ""
      ).trim() ===
      String(
        expectedRecord.recordType ||
        ""
      ).trim() &&

      String(
        stored.policyVersion || ""
      ).trim() ===
      ACCOUNT_LIFECYCLE_POLICY_VERSION_ &&

      String(
        stored.sourceUidHash || ""
      ).trim() ===
      sourceUidHash;


    const hashMatches =

      String(
        stored.recordHash || ""
      ).trim() === expectedHash &&

      storedRecordHash ===
      expectedHash;


    if (
      metadataMatches &&
      hashMatches
    ) {

      matchedCount += 1;

    } else {

      conflictCount += 1;

      conflictTicketIds.push(
        ticketId
      );
    }
  }


  // Also detect unexpected MSI financial archive records
  // associated with this pseudonymous account linkage.

  const relatedSnap =
    await fs
      .collection(
        collectionName
      )
      .where(
        "sourceUidHash",
        "==",
        sourceUidHash
      )
      .get();


  const relatedMsiDocs =
    relatedSnap.docs.filter(
      (doc) => {

        const row =
          doc.data() || {};

        return String(
          row.recordType || ""
        ).trim() ===
          "msi_invitation_financial";
      }
    );


  const unexpectedTicketIds =
    relatedMsiDocs

      .map(
        (doc) =>
          String(
            doc.id || ""
          ).trim()
      )

      .filter(
        (ticketId) =>
          ticketId &&
          !expectedTicketIds.has(
            ticketId
          )
      );


  const unexpectedCount =
    unexpectedTicketIds.length;


  const expectedCount =
    expectedRecords.length;


  const relatedArchiveCount =
    relatedMsiDocs.length;


  const verified =

    expectedCount ===
    matchedCount &&

    missingCount === 0 &&

    conflictCount === 0 &&

    unexpectedCount === 0 &&

    relatedArchiveCount ===
    expectedCount;


  return {

    verified,

    destructive: false,

    writesPerformed: 0,

    collection:
      collectionName,

    policyVersion:
      ACCOUNT_LIFECYCLE_POLICY_VERSION_,

    expectedCount,

    relatedArchiveCount,

    matchedCount,

    missingCount,

    conflictCount,

    unexpectedCount,

    missingTicketIds:
      missingTicketIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),

    conflictTicketIds:
      conflictTicketIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),

    unexpectedTicketIds:
      unexpectedTicketIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),
  };
}

// ============================================================================
// ADD — CROSS-PRODUCT FINANCIAL RETENTION
//
// Covers:
// - Save My Date paid financial records
// - MSI QR paid entitlement financial records
//
// This does NOT delete source data.
// This does NOT delete Firebase Auth.
// This does NOT alter the existing MSI invitation financial archive.
// ============================================================================


// ADD — Resolve one deterministic Firestore document identity.
function accountCrossProductRetentionIdentity_(record = {}) {
  const recordType =
    String(
      record?.recordType || ""
    ).trim();


  let sourceRecordId = "";
  let prefix = "";


  if (
    recordType ===
    "smd_financial"
  ) {
    sourceRecordId =
      String(
        record?.orderId || ""
      ).trim();

    prefix = "smd";

  } else if (
    recordType ===
    "msiqr_entitlement_financial"
  ) {
    sourceRecordId =
      String(
        record?.entitlementId || ""
      ).trim();

    prefix = "msiqr";

  } else {
    const err =
      new Error(
        `Unexpected cross-product retention record type: ${recordType || "(missing)"}.`
      );

    err.statusCode = 409;
    throw err;
  }


  if (
    !sourceRecordId ||
    sourceRecordId.includes("/") ||
    sourceRecordId.length > 180
  ) {
    const err =
      new Error(
        `Invalid cross-product retention record identifier for ${recordType}.`
      );

    err.statusCode = 409;
    throw err;
  }


  return {
    recordType,
    sourceRecordId,

    documentId:
      `${prefix}__${sourceRecordId}`,
  };
}


// ============================================================================
// ADD — Persist SMD / MSI QR financial records.
//
// Immutable + idempotent.
// Existing identical record => accepted.
// Existing conflicting record => rejected.
// ============================================================================
async function persistCrossProductRetentionArchive_(
  uid,
  preview
) {
  const cleanUid =
    String(uid || "").trim();


  if (!cleanUid) {
    const err =
      new Error(
        "Missing authenticated UID for cross-product retention archive."
      );

    err.statusCode = 401;
    throw err;
  }


  if (
    !preview ||
    preview.mode !== "preview_only" ||
    preview.destructive !== false ||
    !Array.isArray(preview.records)
  ) {
    const err =
      new Error(
        "Invalid cross-product financial archive preview."
      );

    err.statusCode = 409;
    throw err;
  }


  const records =
    preview.records;


  const sourceUidHash =
    accountSha256_(
      cleanUid
    );


  const fs =
    admin.firestore();


  const collectionName =
    "accountRetentionFinancial";


  const archivedAt =
    Date.now();


  let createdCount = 0;
  let existingCount = 0;


  const documentIds = [];
  const sourceRecordIds = [];


  for (
    const record
    of records
  ) {
    const identity =
      accountCrossProductRetentionIdentity_(
        record
      );


    const {
      recordType,
      sourceRecordId,
      documentId,
    } = identity;


    const recordHash =
      accountRetentionRecordHash_(
        record
      );


    const docRef =
      fs
        .collection(
          collectionName
        )
        .doc(
          documentId
        );


    const outcome =
      await fs.runTransaction(
        async (tx) => {
          const snap =
            await tx.get(
              docRef
            );


          if (
            snap.exists
          ) {
            const existing =
              snap.data() || {};


            const ownershipMatches =
              String(
                existing.sourceUidHash ||
                ""
              ).trim() ===
              sourceUidHash;


            const typeMatches =
              String(
                existing.recordType ||
                ""
              ).trim() ===
              recordType;


            const sourceIdMatches =
              String(
                existing.sourceRecordId ||
                ""
              ).trim() ===
              sourceRecordId;


            const hashMatches =
              String(
                existing.recordHash ||
                ""
              ).trim() ===
              recordHash;


            if (
              !ownershipMatches ||
              !typeMatches ||
              !sourceIdMatches
            ) {
              const err =
                new Error(
                  `Cross-product retention archive ownership/identity conflict for ${sourceRecordId}.`
                );

              err.statusCode = 409;
              throw err;
            }


            if (
              !hashMatches
            ) {
              const err =
                new Error(
                  `Cross-product retention archive content conflict for ${sourceRecordId}.`
                );

              err.statusCode = 409;
              throw err;
            }


            // Exact immutable record already exists.
            return "existing";
          }


          tx.set(
            docRef,
            {
              schemaVersion: 1,

              policyVersion:
                ACCOUNT_LIFECYCLE_POLICY_VERSION_,

              recordType,

              sourceRecordId,

              sourceProjectId:
                firebaseProjectId,

              // Raw UID is deliberately not retained.
              sourceUidHash,

              recordHash,

              archivedAt,

              retentionStatus:
                "retained_financial",

              retentionReason:
                "transaction_accounting_dispute",

              record,
            }
          );


          return "created";
        }
      );


    if (
      outcome === "created"
    ) {
      createdCount += 1;

    } else {
      existingCount += 1;
    }


    documentIds.push(
      documentId
    );

    sourceRecordIds.push(
      sourceRecordId
    );
  }


  return {
    ok: true,

    archivePersisted: true,

    destructive: false,

    collection:
      collectionName,

    policyVersion:
      ACCOUNT_LIFECYCLE_POLICY_VERSION_,

    expectedCount:
      records.length,

    createdCount,

    existingCount,

    writesPerformed:
      createdCount,

    byType:
      preview?.byType || {},

    documentIds:
      documentIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),

    sourceRecordIds:
      sourceRecordIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),
  };
}


// ============================================================================
// ADD — Independently verify SMD / MSI QR financial archive.
//
// READ ONLY.
// Verifies:
// 1. expected document exists
// 2. owner hash
// 3. record type
// 4. source record ID
// 5. policy version
// 6. source project
// 7. stored recordHash
// 8. hash of stored record content
// 9. no unexpected cross-product financial docs for this UID
// ============================================================================
async function verifyCrossProductRetentionArchive_(
  uid,
  preview
) {
  const cleanUid =
    String(uid || "").trim();


  if (!cleanUid) {
    const err =
      new Error(
        "Missing authenticated UID for cross-product retention verification."
      );

    err.statusCode = 401;
    throw err;
  }


  if (
    !preview ||
    preview.mode !== "preview_only" ||
    !Array.isArray(preview.records)
  ) {
    const err =
      new Error(
        "Invalid cross-product financial archive preview."
      );

    err.statusCode = 409;
    throw err;
  }


  const sourceUidHash =
    accountSha256_(
      cleanUid
    );


  const fs =
    admin.firestore();


  const collectionName =
    "accountRetentionFinancial";


  const expectedRecords =
    preview.records;


  const expectedDocumentIds =
    new Set();


  let matchedCount = 0;
  let missingCount = 0;
  let conflictCount = 0;


  const missingDocumentIds = [];
  const conflictDocumentIds = [];


  for (
    const expectedRecord
    of expectedRecords
  ) {
    const identity =
      accountCrossProductRetentionIdentity_(
        expectedRecord
      );


    const {
      recordType,
      sourceRecordId,
      documentId,
    } = identity;


    expectedDocumentIds.add(
      documentId
    );


    const expectedHash =
      accountRetentionRecordHash_(
        expectedRecord
      );


    const docRef =
      fs
        .collection(
          collectionName
        )
        .doc(
          documentId
        );


    const snap =
      await docRef.get();


    if (
      !snap.exists
    ) {
      missingCount += 1;

      missingDocumentIds.push(
        documentId
      );

      continue;
    }


    const stored =
      snap.data() || {};


    const storedRecord =
      stored.record || {};


    const storedRecordHash =
      accountRetentionRecordHash_(
        storedRecord
      );


    const metadataMatches =
      String(
        stored.recordType ||
        ""
      ).trim() ===
      recordType &&

      String(
        stored.sourceRecordId ||
        ""
      ).trim() ===
      sourceRecordId &&

      String(
        stored.policyVersion ||
        ""
      ).trim() ===
      ACCOUNT_LIFECYCLE_POLICY_VERSION_ &&

      String(
        stored.sourceProjectId ||
        ""
      ).trim() ===
      firebaseProjectId &&

      String(
        stored.sourceUidHash ||
        ""
      ).trim() ===
      sourceUidHash;


    const hashMatches =
      String(
        stored.recordHash ||
        ""
      ).trim() ===
      expectedHash &&

      storedRecordHash ===
      expectedHash;


    if (
      metadataMatches &&
      hashMatches
    ) {
      matchedCount += 1;

    } else {
      conflictCount += 1;

      conflictDocumentIds.push(
        documentId
      );
    }
  }


  // ADD — Detect archived SMD / QR records linked to this
  // pseudonymous account that are not in the current preview.
  const relatedSnap =
    await fs
      .collection(
        collectionName
      )
      .where(
        "sourceUidHash",
        "==",
        sourceUidHash
      )
      .get();


  const allowedRecordTypes =
    new Set([
      "smd_financial",
      "msiqr_entitlement_financial",
    ]);


  const relatedCrossProductDocs =
    relatedSnap.docs.filter(
      (doc) => {
        const row =
          doc.data() || {};

        return allowedRecordTypes.has(
          String(
            row.recordType ||
            ""
          ).trim()
        );
      }
    );


  const unexpectedDocumentIds =
    relatedCrossProductDocs
      .map(
        (doc) =>
          String(
            doc.id || ""
          ).trim()
      )
      .filter(
        (documentId) =>
          documentId &&
          !expectedDocumentIds.has(
            documentId
          )
      );


  const unexpectedCount =
    unexpectedDocumentIds.length;


  const expectedCount =
    expectedRecords.length;


  const relatedArchiveCount =
    relatedCrossProductDocs.length;


  const verified =
    expectedCount ===
    matchedCount &&

    missingCount === 0 &&

    conflictCount === 0 &&

    unexpectedCount === 0 &&

    relatedArchiveCount ===
    expectedCount;


  return {
    verified,

    destructive: false,

    writesPerformed: 0,

    collection:
      collectionName,

    policyVersion:
      ACCOUNT_LIFECYCLE_POLICY_VERSION_,

    expectedCount,

    relatedArchiveCount,

    matchedCount,

    missingCount,

    conflictCount,

    unexpectedCount,

    missingDocumentIds:
      missingDocumentIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),

    conflictDocumentIds:
      conflictDocumentIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),

    unexpectedDocumentIds:
      unexpectedDocumentIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),
  };
}


// ============================================================================
// ADD — DEV-testable persistence endpoint.
// Writes ONLY immutable financial-retention records.
// ============================================================================
exports.persistCrossProductRetentionArchive =
  onRequestV2(
    {
      region: REGION,
      cors: false,
      timeoutSeconds: 60,
      memory: "256MiB",
    },

    async (req, res) => {
      const {
        allowed,
        preflightHandled
      } = setCors(
        req,
        res
      );


      if (
        preflightHandled
      ) {
        return;
      }


      const origin =
        String(
          req.headers.origin ||
          ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {
        return res
          .status(403)
          .json({
            ok: false,
            error:
              "Origin not allowed.",
          });
      }


      if (
        req.method !== "POST"
      ) {
        return res
          .status(405)
          .json({
            ok: false,
            error:
              "Method not allowed.",
          });
      }


      try {
        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        // Never accept financial records from the browser.
        // Rebuild them from authoritative backend data.
        const inventoryResult =
          await buildAccountDeletionInventory_(
            uid
          );


        const inventory =
          inventoryResult
            ?.inventory || {};


        const classification =
          inventory
            ?.classification || {};


        const smdClassification =
          classification
            ?.saveMyDateOrders || {};


        const qrClassification =
          classification
            ?.scannerEntitlements || {};


        const reviewRequiredCount =
          Number(
            smdClassification
              ?.reviewRequired
              ?.count || 0
          ) +
          Number(
            qrClassification
              ?.reviewRequired
              ?.count || 0
          );


        if (
          reviewRequiredCount > 0
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              destructive: false,
              archivePersisted: false,

              error:
                "SMD or MSI QR records require manual financial classification review.",

              reviewRequiredCount,
            });
        }


        const retainFinancialCount =
          Number(
            smdClassification
              ?.retainFinancial
              ?.count || 0
          ) +
          Number(
            qrClassification
              ?.retainFinancial
              ?.count || 0
          );


        const preview =
          inventory
            ?.retention
            ?.retainedCrossProductFinancialPreview ||
          null;


        if (
          !preview ||
          preview.mode !==
          "preview_only" ||
          preview.destructive !==
          false ||
          !Array.isArray(
            preview.records
          )
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              destructive: false,
              archivePersisted: false,

              error:
                "Valid SMD / MSI QR financial-retention preview is unavailable.",
            });
        }


        const previewCount =
          Number(
            preview.count || 0
          );


        if (
          previewCount !==
          retainFinancialCount
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              destructive: false,
              archivePersisted: false,

              error:
                "Cross-product retention preview count does not match RETAIN_FINANCIAL classification.",

              retainFinancialCount,
              previewCount,
            });
        }


        const result =
          await persistCrossProductRetentionArchive_(
            uid,
            preview
          );


        return res
          .status(200)
          .json(result);


      } catch (err) {
        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        const status =
          Number(
            err?.statusCode ||
            err?.status ||
            500
          );


        console.error(
          "[accountDeletion][crossProductRetentionPersist] failed",
          {
            status,
            error:
              message,
          }
        );


        return res
          .status(status)
          .json({
            ok: false,

            archivePersisted:
              false,

            destructive:
              false,

            error:
              message,
          });
      }
    }
  );


// ============================================================================
// ADD — Independent SMD / MSI QR archive verification endpoint.
// READ ONLY.
// ============================================================================
exports.verifyCrossProductRetentionArchive =
  onRequestV2(
    {
      region: REGION,
      cors: false,
      timeoutSeconds: 60,
      memory: "256MiB",
    },

    async (req, res) => {
      const {
        allowed,
        preflightHandled
      } = setCors(
        req,
        res
      );


      if (
        preflightHandled
      ) {
        return;
      }


      const origin =
        String(
          req.headers.origin ||
          ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {
        return res
          .status(403)
          .json({
            ok: false,
            error:
              "Origin not allowed.",
          });
      }


      if (
        req.method !== "POST"
      ) {
        return res
          .status(405)
          .json({
            ok: false,
            error:
              "Method not allowed.",
          });
      }


      try {
        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        const inventoryResult =
          await buildAccountDeletionInventory_(
            uid
          );


        const preview =
          inventoryResult
            ?.inventory
            ?.retention
            ?.retainedCrossProductFinancialPreview ||
          null;


        const verification =
          await verifyCrossProductRetentionArchive_(
            uid,
            preview
          );


        return res
          .status(
            verification.verified
              ? 200
              : 409
          )
          .json({
            ok:
              verification.verified,

            archiveVerified:
              verification.verified,

            ...verification,
          });


      } catch (err) {
        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        const status =
          Number(
            err?.statusCode ||
            err?.status ||
            500
          );


        console.error(
          "[accountDeletion][crossProductRetentionVerify] failed",
          {
            status,
            error:
              message,
          }
        );


        return res
          .status(status)
          .json({
            ok: false,

            archiveVerified:
              false,

            destructive:
              false,

            writesPerformed:
              0,

            error:
              message,
          });
      }
    }
  );

// ============================================================================
// PHASE 2F1 — ACCOUNT DELETION EXECUTION PLAN
//
// READ ONLY.
//
// Produces the exact proposed deletion manifest.
// Does NOT delete, update, anonymize, or disable anything.
// ============================================================================

exports.planAccountDeletion =

  onRequestV2(

    {

      region: REGION,

      cors: false,

      timeoutSeconds: 60,

      memory: "256MiB",
      // ADD — required for read-only Workspace GAS Drive inventory.
      secrets: [MSI_DRIVE_DELETE_SECRET],

    },

    async (req, res) => {

      const {

        allowed,

        preflightHandled

      } = setCors(req, res);


      if (preflightHandled) {

        return;

      }


      const origin =

        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res

          .status(403)

          .json({

            ok: false,

            error:
              "Origin not allowed.",

          });

      }


      if (
        req.method !== "POST"
      ) {

        return res

          .status(405)

          .json({

            ok: false,

            error:
              "Method not allowed.",

          });

      }


      try {

        await requireValidAppCheck_(
          req
        );


        const uid =

          await requireAuthUid(
            req
          );


        const inventoryResult =

          await buildAccountDeletionInventory_(
            uid
          );


        const plan =

          await buildAccountDeletionPlan_(
            uid,
            inventoryResult
          );

        console.log(

          "[accountDeletion][plan] completed",

          {

            projectId:
              firebaseProjectId,

            eligibleForDeletion:
              plan
                ?.eligibleForDeletion === true,

            blockerCount:
              Array.isArray(
                plan?.blockers
              )
                ? plan.blockers.length
                : 0,

            ticketCount:
              Number(
                plan
                  ?.counts
                  ?.tickets || 0
              ),

            storageUserUploads:
              Number(
                plan
                  ?.counts
                  ?.storageUserUploads || 0
              ),

            storageInvitationHtml:
              Number(
                plan
                  ?.counts
                  ?.storageInvitationHtml || 0
              ),

          }

        );


        return res

          .status(200)

          .json({

            ok: true,

            ...plan,

          });


      } catch (err) {

        const message =

          String(

            err?.message ||

            err ||

            "Internal error."

          );


        let status =

          Number(

            err?.statusCode ||

            err?.status ||

            0

          );


        if (!status) {

          status =

            /Authorization Bearer token|auth token/i.test(
              message
            )

              ? 401

              : 500;

        }


        console.error(

          "[accountDeletion][plan] failed",

          {

            status,

            error:
              message,

          }

        );


        return res

          .status(status)

          .json({

            ok: false,

            mode:
              "deletion_plan_only",

            destructive:
              false,

            writesPerformed:
              0,

            eligibleForDeletion:
              false,

            error:
              message,

          });

      }

    }

  );


// ============================================================================
// PHASE 2G0 — PREPARE ACCOUNT DELETION JOB
//
// First execution-journal step.
//
// WRITES a temporary frozen deletion plan.
// DELETES NOTHING.
// DOES NOT touch Firebase Auth.
// ============================================================================

exports.prepareAccountDeletion =

  onRequestV2(

    {

      region: REGION,

      cors: false,

      // ADD — Large accounts require two authoritative inventory/plan passes.
      timeoutSeconds: 300,

      // ADD — Full inventory for high-volume accounts exceeds 256 MiB.
      memory: "512MiB",
    // ADD — required for read-only Workspace GAS Drive inventory.
      secrets: [MSI_DRIVE_DELETE_SECRET],

    },

    async (req, res) => {

      const {

        allowed,

        preflightHandled

      } = setCors(req, res);


      if (preflightHandled) {

        return;

      }


      const origin =
        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res
          .status(403)
          .json({

            ok: false,

            error:
              "Origin not allowed.",

          });

      }


      if (
        req.method !== "POST"
      ) {

        return res
          .status(405)
          .json({

            ok: false,

            error:
              "Method not allowed.",

          });

      }


      try {

        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );




        // Phase 3A-2:
        // 1) Preflight eligibility while the account is still active.
        // 2) Acquire the account-level deletion write lock.
        // 3) Rebuild inventory + plan under the lock.
        // 4) Freeze only that post-lock authoritative plan.
        //
        // Never trust a deletion manifest from the browser.

        const preflightInventory =
          await buildAccountDeletionInventory_(
            uid
          );


        const preflightPlan =
          await buildAccountDeletionPlan_(
            uid,
            preflightInventory
          );


        if (
          preflightPlan
            ?.eligibleForDeletion !== true
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              jobPrepared:
                false,

              destructive:
                false,

              writesPerformed:
                0,

              writeLockAcquired:
                false,

              error:
                "Account is not eligible for deletion preparation.",

              blockers:
                Array.isArray(
                  preflightPlan?.blockers
                )
                  ? preflightPlan.blockers
                  : [],

            });

        }


        const writeLock =
          await acquireAccountDeletionWriteLock_(
            uid
          );


        // Rebuild AFTER the lock is active.
        // This second plan is the only plan that may be frozen.
        const lockedInventory =
          await buildAccountDeletionInventory_(
            uid
          );


        const plan =
          await buildAccountDeletionPlan_(
            uid,
            lockedInventory
          );


        if (
          plan
            ?.eligibleForDeletion !== true
        ) {

          let releaseResult =
            null;


          // Only release a lock created by THIS preparation attempt.
          // A pre-existing lock may belong to an earlier/retry workflow.
          if (
            writeLock.existing !== true
          ) {

            releaseResult =
              await releaseAccountDeletionWriteLockIfUnprepared_(
                uid
              );

          }


          return res
            .status(409)
            .json({

              ok: false,

              jobPrepared:
                false,

              destructive:
                false,

              writesPerformed:
                0,

              writeLockAcquired:
                true,

              writeLockExisting:
                writeLock.existing === true,

              writeLockReleased:
                releaseResult?.released === true,

              error:
                "Account changed during deletion preparation and is no longer eligible.",

              blockers:
                Array.isArray(
                  plan?.blockers
                )
                  ? plan.blockers
                  : [],

            });

        }


        const preparedBase =
          await prepareAccountDeletionJob_(
            uid,
            plan
          );


        const verifiedLock =
          await readAccountLifecycleWriteLock_(
            uid
          );


        if (
          verifiedLock.writeLocked !== true ||
          verifiedLock.state !==
          ACCOUNT_LIFECYCLE_LOCK_STATE_DELETION_
        ) {

          const err =
            new Error(
              "Deletion preparation completed without the required account write lock."
            );

          err.statusCode = 409;
          err.code =
            "account/deletion-lock-missing";

          throw err;
        }


        const prepared = {
          ...preparedBase,

          writeLocked:
            true,

          writeLockState:
            verifiedLock.state,

          writeLockExisting:
            writeLock.existing === true,

          lockWritesPerformed:
            writeLock.writesPerformed,
        };






        console.log(

          "[accountDeletion][prepare] completed",

          {

            projectId:
              firebaseProjectId,

            jobPrepared:
              prepared.jobPrepared,

            existing:
              prepared.existing,

            writesPerformed:
              prepared.writesPerformed,

          }

        );


        return res
          .status(200)
          .json(
            prepared
          );


      } catch (err) {

        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        let status =
          Number(
            err?.statusCode ||
            err?.status ||
            0
          );


        if (!status) {

          status =
            /Authorization Bearer token|auth token/i.test(
              message
            )
              ? 401
              : 500;

        }


        console.error(

          "[accountDeletion][prepare] failed",

          {

            status,

            error:
              message,

          }

        );


        return res
          .status(status)
          .json({

            ok: false,

            jobPrepared:
              false,

            destructive:
              false,

            error:
              message,

          });

      }

    }

  );

// ============================================================================
// PHASE 2G1 — DELETE ACCOUNT RTDB OPERATIONAL DATA
//
// DESTRUCTIVE.
//
// PROD account-deletion executor.
//
// Deletes ONLY the RTDB paths frozen inside the prepared
// account-deletion job.
//
// DOES NOT delete:
// - Firestore ticket_submissions
// - accountRetentionFinancial
// - Firebase Storage
// - Google Drive artifacts
// - Firebase Auth
// ============================================================================

exports.executeAccountDeletionRtdb =

  onRequestV2(

    {

      region: REGION,

      cors: false,

      // ADD — Large accounts require full live revalidation before RTDB deletion.
      timeoutSeconds: 300,

      // ADD — Final live revalidation uses the same full inventory.
      memory: "512MiB",
      // ADD — required for read-only Workspace GAS Drive inventory.
      secrets: [MSI_DRIVE_DELETE_SECRET],

    },

    async (req, res) => {

      const {

        allowed,

        preflightHandled

      } = setCors(req, res);


      if (preflightHandled) {
        return;
      }


      const origin =
        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res
          .status(403)
          .json({

            ok: false,

            error:
              "Origin not allowed.",

          });
      }


      if (
        req.method !== "POST"
      ) {

        return res
          .status(405)
          .json({

            ok: false,

            error:
              "Method not allowed.",

          });
      }


      try {

        // ADD — Select the exact DEV/PROD contract from the deployed project.
        const accountDeletionRuntime =
          accountDeletionRuntimeConfig_();


        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        // ======================================================
        // EXPLICIT DESTRUCTIVE CONFIRMATION
        // ======================================================

        const confirmation =
          String(
            req
              ?.body
              ?.confirmation ||
            ""
          ).trim();


        if (
          confirmation !==
          accountDeletionRuntime.confirmations.rtdb
        ) {

          return res
            .status(400)
            .json({

              ok: false,

              destructive:
                false,

              error:
                `Explicit ${accountDeletionRuntime.label} RTDB deletion confirmation is required.`,

            });
        }


        const uidHash =
          accountSha256_(
            uid
          );


        const fs =
          admin.firestore();


        const jobRef =
          fs
            .collection(
              "accountDeletionJobs"
            )
            .doc(uidHash);


        let jobSnap =
          await jobRef.get();


        if (
          !jobSnap.exists
        ) {

          return res
            .status(404)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Prepared account deletion job was not found.",

            });
        }


        let job =
          jobSnap.data() || {};


        const jobUidHash =
          String(
            job.sourceUidHash || ""
          ).trim();


        if (
          jobUidHash !==
          uidHash
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Deletion job ownership verification failed.",

            });
        }


        const sourceProjectId =
          String(
            job.sourceProjectId || ""
          ).trim();


        if (
          sourceProjectId !==
          firebaseProjectId
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Deletion job project verification failed.",

            });
        }


        const frozenPlan =
          job.executionPlan;


        if (
          !frozenPlan ||
          frozenPlan
            ?.eligibleForDeletion !== true ||
          frozenPlan
            ?.destructive !== false
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Frozen deletion plan is invalid or not eligible.",

            });
        }


        const frozenPlanHash =
          accountDeletionPlanHash_(
            frozenPlan
          );


        const storedPlanHash =
          String(
            job.planHash || ""
          ).trim();


        if (
          frozenPlanHash !==
          storedPlanHash
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Frozen deletion-plan hash verification failed.",

            });
        }


        let jobStatus =
          String(
            job.status || ""
          ).trim();


        // ======================================================
        // IDEMPOTENT ALREADY-COMPLETE RESULT
        // ======================================================

        if (
          [
            "rtdb_deleted",
            "executing_firestore",
            "firestore_deleted",
            "executing_storage",
            "storage_deleted",
            "executing_drive",
            "drive_deleted",
            "auth_deleting",
            "operational_deleted",
            "auth_pending",
            "completed",
          ].includes(
            jobStatus
          )
        ) {

          // ADD — A delayed/in-flight writer can recreate an exact frozen RTDB
          // path after the initial atomic delete and after the job advances.
          // Reconcile only the immutable, validated paths from this job's
          // frozen plan. Never move the durable job status backwards.
          const reconciliationPaths =
            accountDeletionRtdbPathsFromPlan_(
              frozenPlan
            );


          validateAccountDeletionRtdbPaths_(
            reconciliationPaths
          );


          if (
            reconciliationPaths.length > 0
          ) {
            const reconciliationUpdates = {};


            for (
              const path
              of reconciliationPaths
            ) {
              reconciliationUpdates[path] =
                null;
            }


            await rtdb
              .ref()
              .update(
                reconciliationUpdates
              );
          }


          const remainingAfterReconciliation =
            await accountExistingRtdbPaths_(
              reconciliationPaths
            );


          await jobRef.update({
            updatedAt:
              Date.now(),
            rtdbLastReconciledAt:
              Date.now(),
            rtdbReconciliationCount:
              admin.firestore.FieldValue.increment(
                1
              ),
            rtdbRemainingAfterReconciliation:
              remainingAfterReconciliation.length,
          });


          if (
            remainingAfterReconciliation.length > 0
          ) {
            return res
              .status(409)
              .json({
                ok: false,
                destructive: true,
                rtdbDeleted: false,
                retryable: true,
                error:
                  "Exact frozen RTDB paths are still settling after reconciliation.",
                remainingCount:
                  remainingAfterReconciliation.length,
                status:
                  jobStatus,
              });
          }

          return res
            .status(200)
            .json({

              ok: true,

              destructive:
                true,

              rtdbDeleted:
                true,

              alreadyCompleted:
                true,

              reconciled:
                true,

              writesPerformed:
                reconciliationPaths.length,

              status:
                jobStatus,

            });
        }


        if (
          ![
            "prepared",
            "executing_rtdb",
          ].includes(
            jobStatus
          )
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                `Deletion job is in unsupported state: ${jobStatus}`,

            });
        }


        // ======================================================
        // LAST LIVE REVALIDATION
        //
        // Only while status is still "prepared".
        //
        // Once RTDB execution has begun, retries use the frozen
        // plan because live data may already be disappearing.
        // ======================================================

        if (
          jobStatus ===
          "prepared"
        ) {

          const currentInventory =
            await buildAccountDeletionInventory_(
              uid
            );


          const currentPlan =
            await buildAccountDeletionPlan_(
              uid,
              currentInventory
            );


          if (
            currentPlan
              ?.eligibleForDeletion !== true
          ) {

            return res
              .status(409)
              .json({

                ok: false,

                destructive:
                  false,

                error:
                  "Account is no longer eligible for deletion.",

                blockers:
                  Array.isArray(
                    currentPlan
                      ?.blockers
                  )
                    ? currentPlan.blockers
                    : [],

              });
          }


          const currentPlanHash =
            accountDeletionPlanHash_(
              currentPlan
            );


          if (
            currentPlanHash !==
            storedPlanHash
          ) {

            return res
              .status(409)
              .json({

                ok: false,

                destructive:
                  false,

                error:
                  "Account data changed after deletion preparation. Prepare a new deletion plan.",

              });
          }
        }


        // ======================================================
        // EXTRACT + VALIDATE EXACT RTDB PATHS
        // ======================================================

        const rtdbPaths =
          accountDeletionRtdbPathsFromPlan_(
            frozenPlan
          );


        validateAccountDeletionRtdbPaths_(
          rtdbPaths
        );


        const rtdbPathHash =
          accountSha256_(
            JSON.stringify(
              rtdbPaths
            )
          );


        // ======================================================
        // CLAIM EXECUTION
        //
        // Transaction protects against competing calls.
        // ======================================================

        const claimResult =
          await fs.runTransaction(

            async (tx) => {

              const snap =
                await tx.get(
                  jobRef
                );


              if (!snap.exists) {

                const err =
                  new Error(
                    "Deletion job disappeared before execution."
                  );

                err.statusCode = 409;

                throw err;
              }


              const current =
                snap.data() || {};


              const currentStatus =
                String(
                  current.status || ""
                ).trim();


              if (
                currentStatus ===
                "rtdb_deleted"
              ) {

                return {
                  alreadyCompleted:
                    true,
                };
              }


              if (
                ![
                  "prepared",
                  "executing_rtdb",
                ].includes(
                  currentStatus
                )
              ) {

                const err =
                  new Error(
                    `Deletion job cannot enter RTDB execution from state: ${currentStatus}`
                  );

                err.statusCode = 409;

                throw err;
              }


              if (
                String(
                  current.planHash || ""
                ).trim() !==
                storedPlanHash
              ) {

                const err =
                  new Error(
                    "Deletion job plan hash changed before execution."
                  );

                err.statusCode = 409;

                throw err;
              }


              if (
                currentStatus ===
                "prepared"
              ) {

                tx.update(
                  jobRef,
                  {

                    status:
                      "executing_rtdb",

                    executionStartedAt:
                      Date.now(),

                    updatedAt:
                      Date.now(),

                    rtdbPathCountPlanned:
                      rtdbPaths.length,

                    rtdbPathHash,

                  }
                );
              }


              return {
                alreadyCompleted:
                  false,
              };
            }
          );


        if (
          claimResult
            ?.alreadyCompleted === true
        ) {

          return res
            .status(200)
            .json({

              ok: true,

              destructive:
                true,

              rtdbDeleted:
                true,

              alreadyCompleted:
                true,

              writesPerformed:
                0,

              status:
                "rtdb_deleted",

            });
        }


        // ======================================================
        // ATOMIC RTDB MULTI-LOCATION DELETE
        // ======================================================

        if (
          rtdbPaths.length > 0
        ) {

          const updates = {};


          for (
            const path
            of rtdbPaths
          ) {

            updates[path] =
              null;
          }


          await rtdb
            .ref()
            .update(
              updates
            );
        }


        // ======================================================
        // MARK STAGE COMPLETE
        // ======================================================

        await jobRef.update({

          status:
            "rtdb_deleted",

          rtdbDeletedAt:
            Date.now(),

          updatedAt:
            Date.now(),

          rtdbPathCountDeleted:
            rtdbPaths.length,

          rtdbPathHash,

        });


        console.log(

          "[accountDeletion][executeRtdb] completed",

          {

            projectId:
              firebaseProjectId,

            rtdbPathCount:
              rtdbPaths.length,

            planHash:
              storedPlanHash,

          }

        );


        return res
          .status(200)
          .json({

            ok: true,

            destructive:
              true,

            rtdbDeleted:
              true,

            alreadyCompleted:
              false,

            rtdbPathCount:
              rtdbPaths.length,

            rtdbPathHash,

            retainedFinancialArchiveDeleted:
              false,

            firestoreDeleted:
              false,

            storageDeleted:
              false,

            authDeleted:
              false,

            status:
              "rtdb_deleted",

          });


      } catch (err) {

        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        let status =
          Number(
            err?.statusCode ||
            err?.status ||
            0
          );


        if (!status) {

          status =
            /Authorization Bearer token|auth token/i.test(
              message
            )
              ? 401
              : 500;
        }


        console.error(

          "[accountDeletion][executeRtdb] failed",

          {

            status,

            error:
              message,

          }

        );


        return res
          .status(status)
          .json({

            ok: false,

            destructive:
              true,

            rtdbDeleted:
              false,

            authDeleted:
              false,

            error:
              message,

          });
      }

    }

  );


// ============================================================================
// PHASE 2G2 — DELETE FIRESTORE OPERATIONAL DATA
//
// DESTRUCTIVE.
//
// PROD account-deletion executor.
//
// Deletes ONLY frozen ticket_submissions documents.
//
// DOES NOT delete:
// - accountRetentionFinancial
// - accountDeletionJobs
// - Firebase Storage
// - Google Drive artifacts
// - Firebase Auth
// ============================================================================

exports.executeAccountDeletionFirestore =

  onRequestV2(

    {

      region: REGION,

      cors: false,

      timeoutSeconds: 60,

      memory: "256MiB",

    },

    async (req, res) => {

      const {

        allowed,

        preflightHandled

      } = setCors(req, res);


      if (preflightHandled) {
        return;
      }


      const origin =
        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res
          .status(403)
          .json({

            ok: false,

            error:
              "Origin not allowed.",

          });
      }


      if (
        req.method !== "POST"
      ) {

        return res
          .status(405)
          .json({

            ok: false,

            error:
              "Method not allowed.",

          });
      }


      try {

        // ADD — Select the exact DEV/PROD contract from the deployed project.
        const accountDeletionRuntime =
          accountDeletionRuntimeConfig_();


        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        // ======================================================
        // EXPLICIT DESTRUCTIVE CONFIRMATION
        // ======================================================

        const confirmation =
          String(
            req
              ?.body
              ?.confirmation ||
            ""
          ).trim();


        if (
          confirmation !==
          accountDeletionRuntime.confirmations.firestore
        ) {

          return res
            .status(400)
            .json({

              ok: false,

              destructive:
                false,

              error:
                `Explicit ${accountDeletionRuntime.label} Firestore deletion confirmation is required.`,

            });
        }


        const uidHash =
          accountSha256_(
            uid
          );


        const fs =
          admin.firestore();


        const jobRef =
          fs
            .collection(
              "accountDeletionJobs"
            )
            .doc(uidHash);


        let jobSnap =
          await jobRef.get();


        if (
          !jobSnap.exists
        ) {

          return res
            .status(404)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Prepared account deletion job was not found.",

            });
        }


        let job =
          jobSnap.data() || {};


        if (
          String(
            job.sourceUidHash || ""
          ).trim() !==
          uidHash
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Deletion job ownership verification failed.",

            });
        }


        if (
          String(
            job.sourceProjectId || ""
          ).trim() !==
          firebaseProjectId
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Deletion job project verification failed.",

            });
        }


        const frozenPlan =
          job.executionPlan;


        if (
          !frozenPlan ||
          frozenPlan
            ?.eligibleForDeletion !== true
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Frozen deletion plan is invalid.",

            });
        }


        const storedPlanHash =
          String(
            job.planHash || ""
          ).trim();


        const calculatedPlanHash =
          accountDeletionPlanHash_(
            frozenPlan
          );


        if (
          !storedPlanHash ||
          storedPlanHash !==
          calculatedPlanHash
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Frozen deletion-plan hash verification failed.",

            });
        }


        let jobStatus =
          String(
            job.status || ""
          ).trim();


        // ======================================================
        // IDEMPOTENT COMPLETION
        // ======================================================

        if (
          [
            "firestore_deleted",
            "executing_storage",
            "storage_deleted",
            "executing_drive",
            "drive_deleted",
            "auth_deleting",
            "operational_deleted",
            "auth_pending",
            "completed",
          ].includes(
            jobStatus
          )
        ) {

          return res
            .status(200)
            .json({

              ok: true,

              destructive:
                true,

              firestoreOperationalDeleted:
                true,

              alreadyCompleted:
                true,

              writesPerformed:
                0,

              status:
                jobStatus,

            });
        }


        if (
          ![
            "rtdb_deleted",
            "executing_firestore",
          ].includes(
            jobStatus
          )
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                `Firestore deletion cannot run from state: ${jobStatus}`,

            });
        }


        // ======================================================
        // RETAINED FINANCIAL ARCHIVE MUST STILL BE HEALTHY
        // ======================================================

        const retentionBefore =
          await verifyFrozenAccountRetentionArchive_(
            uid,
            frozenPlan
          );


        if (
          retentionBefore
            ?.verified !== true
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Retained financial archive verification failed before Firestore deletion.",

              retentionVerification:
                retentionBefore,

            });
        }


        let submissionPaths = [];


        // ======================================================
        // FIRST EXECUTION:
        // Resolve exact ticket_submissions docs and freeze them.
        // ======================================================

        if (
          jobStatus ===
          "rtdb_deleted"
        ) {

          const resolved =
            await resolveFrozenTicketSubmissionPaths_(
              frozenPlan
            );


          submissionPaths =
            resolved.paths;


          validateAccountDeletionFirestorePaths_(
            submissionPaths
          );


          const submissionPathHash =
            accountSha256_(
              JSON.stringify(
                submissionPaths
              )
            );


          await fs.runTransaction(

            async (tx) => {

              const snap =
                await tx.get(
                  jobRef
                );


              if (!snap.exists) {

                const err =
                  new Error(
                    "Deletion job disappeared before Firestore execution."
                  );

                err.statusCode = 409;

                throw err;
              }


              const current =
                snap.data() || {};


              const currentStatus =
                String(
                  current.status || ""
                ).trim();


              if (
                currentStatus ===
                "rtdb_deleted"
              ) {

                tx.update(
                  jobRef,
                  {

                    status:
                      "executing_firestore",

                    firestoreExecutionStartedAt:
                      Date.now(),

                    updatedAt:
                      Date.now(),

                    firestoreSubmissionDocPaths:
                      submissionPaths,

                    firestoreSubmissionDocPathHash:
                      submissionPathHash,

                    firestoreSubmissionDocCountPlanned:
                      submissionPaths.length,

                  }
                );

                return;
              }


              if (
                currentStatus !==
                "executing_firestore"
              ) {

                const err =
                  new Error(
                    `Deletion job changed state before Firestore execution: ${currentStatus}`
                  );

                err.statusCode = 409;

                throw err;
              }
            }
          );


          jobSnap =
            await jobRef.get();


          job =
            jobSnap.data() || {};


          jobStatus =
            String(
              job.status || ""
            ).trim();
        }


        // ======================================================
        // RETRY PATH:
        // Use only the exact document paths already journaled.
        // ======================================================

        if (
          jobStatus ===
          "executing_firestore"
        ) {

          submissionPaths =
            accountPlanUniqueStrings_(
              job
                ?.firestoreSubmissionDocPaths
            ).sort();


          validateAccountDeletionFirestorePaths_(
            submissionPaths
          );


          const calculatedPathHash =
            accountSha256_(
              JSON.stringify(
                submissionPaths
              )
            );


          const storedPathHash =
            String(
              job
                ?.firestoreSubmissionDocPathHash ||
              ""
            ).trim();


          if (
            !storedPathHash ||
            calculatedPathHash !==
            storedPathHash
          ) {

            return res
              .status(409)
              .json({

                ok: false,

                destructive:
                  false,

                error:
                  "Frozen Firestore document-path hash verification failed.",

              });
          }
        }


        // ======================================================
        // DELETE ONLY DOCUMENTS THAT STILL EXIST
        //
        // Chunked batches make retries safe if a previous call
        // committed deletions but failed before updating the job.
        // ======================================================

        let documentsDeleted = 0;


        for (
          let i = 0;
          i < submissionPaths.length;
          i += 400
        ) {

          const chunk =
            submissionPaths.slice(
              i,
              i + 400
            );


          const existingPaths =
            await accountExistingFirestorePaths_(
              chunk
            );


          if (
            existingPaths.length === 0
          ) {
            continue;
          }


          const batch =
            fs.batch();


          for (
            const path
            of existingPaths
          ) {

            batch.delete(
              fs.doc(path)
            );
          }


          await batch.commit();


          documentsDeleted +=
            existingPaths.length;
        }


        // ======================================================
        // READ-BACK: ALL FROZEN OPERATIONAL DOCS MUST BE GONE
        // ======================================================

        const remainingPaths =
          await accountExistingFirestorePaths_(
            submissionPaths
          );


        if (
          remainingPaths.length > 0
        ) {

          return res
            .status(500)
            .json({

              ok: false,

              destructive:
                true,

              firestoreOperationalDeleted:
                false,

              authDeleted:
                false,

              error:
                "Firestore operational deletion did not remove every frozen document.",

              remainingCount:
                remainingPaths.length,

            });
        }


        // ======================================================
        // RETENTION MUST STILL VERIFY AFTER DELETION
        // ======================================================

        const retentionAfter =
          await verifyFrozenAccountRetentionArchive_(
            uid,
            frozenPlan
          );


        if (
          retentionAfter
            ?.verified !== true
        ) {

          return res
            .status(500)
            .json({

              ok: false,

              destructive:
                true,

              firestoreOperationalDeleted:
                true,

              authDeleted:
                false,

              error:
                "Retained financial archive failed verification after Firestore operational deletion.",

              retentionVerification:
                retentionAfter,

            });
        }


        // ======================================================
        // MARK STAGE COMPLETE
        // ======================================================

        await jobRef.update({

          status:
            "firestore_deleted",

          firestoreDeletedAt:
            Date.now(),

          updatedAt:
            Date.now(),

          firestoreSubmissionDocCountDeleted:
            submissionPaths.length,

          retainedFinancialArchiveVerifiedAt:
            Date.now(),

        });


        console.log(

          "[accountDeletion][executeFirestore] completed",

          {

            projectId:
              firebaseProjectId,

            plannedDocumentCount:
              submissionPaths.length,

            deletedThisCall:
              documentsDeleted,

            retainedFinancialCount:
              retentionAfter
                ?.matchedCount || 0,

          }

        );


        return res
          .status(200)
          .json({

            ok: true,

            destructive:
              true,

            firestoreOperationalDeleted:
              true,

            alreadyCompleted:
              false,

            plannedDocumentCount:
              submissionPaths.length,

            documentsDeletedThisCall:
              documentsDeleted,

            remainingDocumentCount:
              0,

            retainedFinancialArchiveVerified:
              true,

            retainedFinancialArchiveCount:
              retentionAfter
                ?.matchedCount || 0,

            storageDeleted:
              false,

            authDeleted:
              false,

            status:
              "firestore_deleted",

          });


      } catch (err) {

        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        let status =
          Number(
            err?.statusCode ||
            err?.status ||
            0
          );


        if (!status) {

          status =
            /Authorization Bearer token|auth token/i.test(
              message
            )
              ? 401
              : 500;
        }


        console.error(

          "[accountDeletion][executeFirestore] failed",

          {

            status,

            error:
              message,

          }

        );


        return res
          .status(status)
          .json({

            ok: false,

            destructive:
              true,

            firestoreOperationalDeleted:
              false,

            authDeleted:
              false,

            error:
              message,

          });
      }

    }

  );


// ============================================================================
// PHASE 2G3 — DELETE FIREBASE STORAGE OPERATIONAL DATA
//
// DESTRUCTIVE.
//
// PROD account-deletion executor.
//
// Deletes ONLY exact Storage objects frozen in the prepared
// account-deletion manifest.
//
// DOES NOT delete:
// - accountRetentionFinancial
// - accountDeletionJobs
// - Google Drive artifacts
// - Firebase Auth
// ============================================================================

exports.executeAccountDeletionStorage =

  onRequestV2(

    {

      region: REGION,

      cors: false,

      timeoutSeconds: 120,

      memory: "256MiB",

    },

    async (req, res) => {

      const {

        allowed,

        preflightHandled

      } = setCors(req, res);


      if (preflightHandled) {
        return;
      }


      const origin =
        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res
          .status(403)
          .json({

            ok: false,

            error:
              "Origin not allowed.",

          });
      }


      if (
        req.method !== "POST"
      ) {

        return res
          .status(405)
          .json({

            ok: false,

            error:
              "Method not allowed.",

          });
      }


      try {

        // ADD — Select the exact DEV/PROD contract from the deployed project.
        const accountDeletionRuntime =
          accountDeletionRuntimeConfig_();


        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        // ======================================================
        // EXPLICIT DESTRUCTIVE CONFIRMATION
        // ======================================================

        const confirmation =
          String(
            req
              ?.body
              ?.confirmation ||
            ""
          ).trim();


        if (
          confirmation !==
          accountDeletionRuntime.confirmations.storage
        ) {

          return res
            .status(400)
            .json({

              ok: false,

              destructive:
                false,

              error:
                `Explicit ${accountDeletionRuntime.label} Storage deletion confirmation is required.`,

            });
        }


        const uidHash =
          accountSha256_(
            uid
          );


        const fs =
          admin.firestore();


        const jobRef =
          fs
            .collection(
              "accountDeletionJobs"
            )
            .doc(uidHash);


        let jobSnap =
          await jobRef.get();


        if (!jobSnap.exists) {

          return res
            .status(404)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Prepared account deletion job was not found.",

            });
        }


        let job =
          jobSnap.data() || {};


        if (
          String(
            job.sourceUidHash || ""
          ).trim() !==
          uidHash
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Deletion job ownership verification failed.",

            });
        }


        if (
          String(
            job.sourceProjectId || ""
          ).trim() !==
          firebaseProjectId
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Deletion job project verification failed.",

            });
        }


        const frozenPlan =
          job.executionPlan;


        if (
          !frozenPlan ||
          frozenPlan
            ?.eligibleForDeletion !== true
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Frozen deletion plan is invalid.",

            });
        }


        const storedPlanHash =
          String(
            job.planHash || ""
          ).trim();


        const calculatedPlanHash =
          accountDeletionPlanHash_(
            frozenPlan
          );


        if (
          !storedPlanHash ||
          storedPlanHash !==
          calculatedPlanHash
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Frozen deletion-plan hash verification failed.",

            });
        }


        let jobStatus =
          String(
            job.status || ""
          ).trim();


        // ======================================================
        // IDEMPOTENT COMPLETION
        // ======================================================

        if (
          [
            "storage_deleted",
            "executing_drive",
            "drive_deleted",
            "auth_deleting",
            "operational_deleted",
            "auth_pending",
            "completed",
          ].includes(
            jobStatus
          )
        ) {

          return res
            .status(200)
            .json({

              ok: true,

              destructive:
                true,

              storageOperationalDeleted:
                true,

              alreadyCompleted:
                true,

              objectsDeletedThisCall:
                0,

              status:
                jobStatus,

            });
        }


        if (
          ![
            "firestore_deleted",
            "executing_storage",
          ].includes(
            jobStatus
          )
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                `Storage deletion cannot run from state: ${jobStatus}`,

            });
        }


        // ======================================================
        // RETAINED FINANCIAL ARCHIVE MUST STILL VERIFY
        // ======================================================

        const retentionBefore =
          await verifyFrozenAccountRetentionArchive_(
            uid,
            frozenPlan
          );


        if (
          retentionBefore
            ?.verified !== true
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Retained financial archive verification failed before Storage deletion.",

              retentionVerification:
                retentionBefore,

            });
        }


        let manifest = null;


        // ======================================================
        // FIRST EXECUTION — FREEZE EXACT STORAGE OBJECTS
        // ======================================================

        if (
          jobStatus ===
          "firestore_deleted"
        ) {

          manifest =
            buildFrozenAccountStorageManifest_(
              uid,
              frozenPlan
            );


          validateFrozenAccountStorageManifest_(
            uid,
            manifest
          );


          const expectedUserUploads =
            Number(
              frozenPlan
                ?.counts
                ?.storageUserUploads || 0
            );


          const expectedInvitationHtml =
            Number(
              frozenPlan
                ?.counts
                ?.storageInvitationHtml || 0
            );


          const expectedReferencedImages =
            Number(
              frozenPlan
                ?.counts
                ?.storageReferencedImages || 0
            );


          if (
            manifest
              .userUploads
              .length !==
            expectedUserUploads ||

            manifest
              .generatedInvitationHtml
              .length !==
            expectedInvitationHtml ||

            manifest
              .ticketReferencedImages
              .length !==
            expectedReferencedImages
          ) {

            return res
              .status(409)
              .json({

                ok: false,

                destructive:
                  false,

                error:
                  "Frozen Storage object counts do not match the deletion-plan summary.",

              });
          }


          const manifestHash =
            accountSha256_(
              JSON.stringify(
                accountCanonicalizeForHash_(
                  manifest
                )
              )
            );


          await fs.runTransaction(

            async (tx) => {

              const snap =
                await tx.get(
                  jobRef
                );


              if (!snap.exists) {

                const err =
                  new Error(
                    "Deletion job disappeared before Storage execution."
                  );

                err.statusCode = 409;

                throw err;
              }


              const current =
                snap.data() || {};


              const currentStatus =
                String(
                  current.status || ""
                ).trim();


              if (
                currentStatus ===
                "firestore_deleted"
              ) {

                tx.update(
                  jobRef,
                  {

                    status:
                      "executing_storage",

                    storageExecutionStartedAt:
                      Date.now(),

                    updatedAt:
                      Date.now(),

                    storageDeletionManifest:
                      manifest,

                    storageDeletionManifestHash:
                      manifestHash,

                    storageObjectCountPlanned:
                      manifest
                        .allPaths
                        .length,

                  }
                );

                return;
              }


              if (
                currentStatus !==
                "executing_storage"
              ) {

                const err =
                  new Error(
                    `Deletion job changed state before Storage execution: ${currentStatus}`
                  );

                err.statusCode = 409;

                throw err;
              }
            }
          );


          jobSnap =
            await jobRef.get();


          job =
            jobSnap.data() || {};


          jobStatus =
            String(
              job.status || ""
            ).trim();
        }


        // ======================================================
        // RETRY — USE ONLY JOURNALED STORAGE MANIFEST
        // ======================================================

        if (
          jobStatus ===
          "executing_storage"
        ) {

          manifest =
            job
              ?.storageDeletionManifest ||
            null;


          if (!manifest) {

            return res
              .status(409)
              .json({

                ok: false,

                destructive:
                  false,

                error:
                  "Frozen Storage deletion manifest is missing.",

              });
          }


          validateFrozenAccountStorageManifest_(
            uid,
            manifest
          );


          const calculatedManifestHash =
            accountSha256_(
              JSON.stringify(
                accountCanonicalizeForHash_(
                  manifest
                )
              )
            );


          const storedManifestHash =
            String(
              job
                ?.storageDeletionManifestHash ||
              ""
            ).trim();


          if (
            !storedManifestHash ||
            calculatedManifestHash !==
            storedManifestHash
          ) {

            return res
              .status(409)
              .json({

                ok: false,

                destructive:
                  false,

                error:
                  "Frozen Storage manifest hash verification failed.",

              });
          }
        }


        const allPaths =
          accountPlanUniqueStrings_(
            manifest?.allPaths
          ).sort();


        // ======================================================
        // DELETE ONLY OBJECTS THAT STILL EXIST
        // ======================================================

        const existingBefore =
          await accountExistingStoragePaths_(
            allPaths
          );


        let objectsDeleted = 0;


        for (
          const path
          of existingBefore
        ) {

          try {

            await bucket
              .file(path)
              .delete();


            objectsDeleted += 1;

          } catch (err) {

            const code =
              Number(
                err?.code || 0
              );


            // Retry-safe if another attempt already removed it.
            if (
              code === 404
            ) {
              continue;
            }


            throw err;
          }
        }


        // ======================================================
        // READ-BACK — EVERY FROZEN STORAGE OBJECT MUST BE GONE
        // ======================================================

        const remaining =
          await accountExistingStoragePaths_(
            allPaths
          );


        if (
          remaining.length > 0
        ) {

          return res
            .status(500)
            .json({

              ok: false,

              destructive:
                true,

              storageOperationalDeleted:
                false,

              remainingObjectCount:
                remaining.length,

              authDeleted:
                false,

              error:
                "Storage deletion did not remove every frozen object.",

            });
        }


        // ======================================================
        // RETENTION MUST STILL VERIFY AFTER STORAGE DELETION
        // ======================================================

        const retentionAfter =
          await verifyFrozenAccountRetentionArchive_(
            uid,
            frozenPlan
          );


        if (
          retentionAfter
            ?.verified !== true
        ) {

          return res
            .status(500)
            .json({

              ok: false,

              destructive:
                true,

              storageOperationalDeleted:
                true,

              authDeleted:
                false,

              error:
                "Retained financial archive failed verification after Storage deletion.",

              retentionVerification:
                retentionAfter,

            });
        }


        // ======================================================
        // MARK STAGE COMPLETE
        // ======================================================

        await jobRef.update({

          status:
            "storage_deleted",

          storageDeletedAt:
            Date.now(),

          updatedAt:
            Date.now(),

          storageObjectCountDeleted:
            allPaths.length,

          retainedFinancialArchiveVerifiedAt:
            Date.now(),

        });


        console.log(

          "[accountDeletion][executeStorage] completed",

          {

            projectId:
              firebaseProjectId,

            plannedObjectCount:
              allPaths.length,

            deletedThisCall:
              objectsDeleted,

            retainedFinancialCount:
              retentionAfter
                ?.matchedCount || 0,

          }

        );


        return res
          .status(200)
          .json({

            ok: true,

            destructive:
              true,

            storageOperationalDeleted:
              true,

            alreadyCompleted:
              false,

            plannedObjectCount:
              allPaths.length,

            objectsExistingBefore:
              existingBefore.length,

            objectsDeletedThisCall:
              objectsDeleted,

            remainingObjectCount:
              0,

            retainedFinancialArchiveVerified:
              true,

            retainedFinancialArchiveCount:
              retentionAfter
                ?.matchedCount || 0,

            authDeleted:
              false,

            status:
              "storage_deleted",

          });


      } catch (err) {

        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        let status =
          Number(
            err?.statusCode ||
            err?.status ||
            0
          );


        if (!status) {

          status =
            /Authorization Bearer token|auth token/i.test(
              message
            )
              ? 401
              : 500;
        }


        console.error(

          "[accountDeletion][executeStorage] failed",

          {

            status,

            error:
              message,

          }

        );


        return res
          .status(status)
          .json({

            ok: false,

            destructive:
              true,

            storageOperationalDeleted:
              false,

            authDeleted:
              false,

            error:
              message,

          });
      }

    }

  );


// ============================================================================
// PHASE 2G3B — DELETE GOOGLE DRIVE ACCOUNT ARTIFACTS
//
// DESTRUCTIVE.
// PROD account-deletion executor.
//
// Uses ONLY exact IDs frozen in the prepared deletion plan.
// It never accepts Drive IDs from the browser.
//
// Order:
// 1) exact PDF files
// 2) exact verified MSI share-marker files
// 3) exact ticket folders, only after confirming they are empty
//
// Firebase Auth is NOT touched here.
// ============================================================================

exports.executeAccountDeletionDrive =

  onRequestV2(

    {
      region: REGION,
      cors: false,
      timeoutSeconds: 300,
      // ADD — High-volume frozen Drive manifests exceed 256 MiB.
      memory: "512MiB",
      secrets: [MSI_DRIVE_DELETE_SECRET],

    },

    async (req, res) => {

      const {
        allowed,
        preflightHandled
      } = setCors(req, res);


      if (preflightHandled) {
        return;
      }


      const origin =
        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {
        return res
          .status(403)
          .json({
            ok: false,
            error:
              "Origin not allowed.",
          });
      }


      if (
        req.method !== "POST"
      ) {
        return res
          .status(405)
          .json({
            ok: false,
            error:
              "Method not allowed.",
          });
      }


      try {

        // ADD — Select the exact DEV/PROD contract from the deployed project.
        const accountDeletionRuntime =
          accountDeletionRuntimeConfig_();


        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        // ======================================================
        // EXPLICIT DESTRUCTIVE CONFIRMATION
        // ======================================================

        const confirmation =
          String(
            req?.body?.confirmation ||
            ""
          ).trim();


        if (
          confirmation !==
          accountDeletionRuntime.confirmations.drive
        ) {
          return res
            .status(400)
            .json({
              ok: false,
              destructive: false,
              error:
                `Explicit ${accountDeletionRuntime.label} Google Drive deletion confirmation is required.`,
            });
        }


        const uidHash =
          accountSha256_(uid);


        const fs =
          admin.firestore();


        const jobRef =
          fs
            .collection(
              "accountDeletionJobs"
            )
            .doc(uidHash);


        let jobSnap =
          await jobRef.get();


        if (!jobSnap.exists) {
          return res
            .status(404)
            .json({
              ok: false,
              destructive: false,
              error:
                "Prepared account deletion job was not found.",
            });
        }


        let job =
          jobSnap.data() || {};


        if (
          String(
            job.sourceUidHash || ""
          ).trim() !==
          uidHash
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              destructive: false,
              error:
                "Deletion job ownership verification failed.",
            });
        }


        if (
          String(
            job.sourceProjectId || ""
          ).trim() !==
          firebaseProjectId
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              destructive: false,
              error:
                "Deletion job project verification failed.",
            });
        }


        const frozenPlan =
          job.executionPlan;


        if (
          !frozenPlan ||
          frozenPlan
            ?.eligibleForDeletion !== true
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              destructive: false,
              error:
                "Frozen deletion plan is invalid.",
            });
        }


        const storedPlanHash =
          String(
            job.planHash || ""
          ).trim();


        const calculatedPlanHash =
          accountDeletionPlanHash_(
            frozenPlan
          );


        if (
          !storedPlanHash ||
          storedPlanHash !==
          calculatedPlanHash
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              destructive: false,
              error:
                "Frozen deletion-plan hash verification failed.",
            });
        }


        let jobStatus =
          String(
            job.status || ""
          ).trim();


        // ======================================================
        // IDEMPOTENT COMPLETION
        // ======================================================

        if (
          [
            "drive_deleted",
            "auth_deleting",
            "completed",
          ].includes(
            jobStatus
          )
        ) {
          return res
            .status(200)
            .json({
              ok: true,
              destructive: true,
              driveOperationalDeleted: true,
              alreadyCompleted: true,
              objectsDeletedThisCall: 0,
              status:
                jobStatus,
            });
        }


        if (
          ![
            "storage_deleted",
            "executing_drive",
          ].includes(
            jobStatus
          )
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              destructive: false,
              error:
                `Google Drive deletion cannot run from state: ${jobStatus}`,
            });
        }


        // ======================================================
        // RETAINED FINANCIAL ARCHIVE MUST STILL VERIFY
        // ======================================================

        const retentionBefore =
          await verifyFrozenAccountRetentionArchive_(
            uid,
            frozenPlan
          );


        if (
          retentionBefore
            ?.verified !== true
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              destructive: false,
              error:
                "Retained financial archive verification failed before Google Drive deletion.",
              retentionVerification:
                retentionBefore,
            });
        }


        const manifest =
          accountFrozenDriveManifestFromPlan_(
            frozenPlan
          );


        const manifestHash =
          accountDriveDeletionManifestHash_(
            manifest
          );


        // ======================================================
        // FIRST EXECUTION — REVALIDATE EVERY FROZEN DRIVE OBJECT
        // ======================================================

        if (
          jobStatus ===
          "storage_deleted"
        ) {
          const preDelete =
            await verifyFrozenAccountDriveBeforeDelete_(
              frozenPlan,
              {
                allowMissing:
                  false,
              }
            );


          if (
            preDelete
              ?.safeForDeletion !== true
          ) {
            return res
              .status(409)
              .json({
                ok: false,
                destructive: false,
                error:
                  "Frozen Google Drive manifest failed pre-delete verification.",
                driveVerification:
                  preDelete,
              });
          }


          await fs.runTransaction(
            async (tx) => {
              const snap =
                await tx.get(
                  jobRef
                );


              if (!snap.exists) {
                const err =
                  new Error(
                    "Deletion job disappeared before Google Drive execution."
                  );

                err.statusCode = 409;
                throw err;
              }


              const current =
                snap.data() || {};


              const currentStatus =
                String(
                  current.status || ""
                ).trim();


              if (
                currentStatus ===
                "storage_deleted"
              ) {
                tx.update(
                  jobRef,
                  {
                    status:
                      "executing_drive",
                    driveExecutionStartedAt:
                      Date.now(),
                    updatedAt:
                      Date.now(),
                    driveDeletionManifestHash:
                      manifestHash,
                    driveObjectCountPlanned:
                      manifest.allIds.length,
                    drivePdfCountPlanned:
                      manifest.pdfFileIds.length,
                    driveShareMarkerCountPlanned:
                      manifest.shareMarkerIds.length,

                    // ADD
                    driveTrashedChildCountPlanned:
                      manifest.trashedChildIds.length,

                    driveFolderCountPlanned:
                      manifest.ticketFolderIds.length,
                  }
                );

                return;
              }


              if (
                currentStatus !==
                "executing_drive"
              ) {
                const err =
                  new Error(
                    `Deletion job changed state before Google Drive execution: ${currentStatus}`
                  );

                err.statusCode = 409;
                throw err;
              }
            }
          );


          jobSnap =
            await jobRef.get();

          job =
            jobSnap.data() || {};

          jobStatus =
            String(
              job.status || ""
            ).trim();
        }


        // ======================================================
        // RETRY — MANIFEST HASH MUST MATCH THE FROZEN PLAN
        // ======================================================

        if (
          jobStatus ===
          "executing_drive"
        ) {
          const storedManifestHash =
            String(
              job
                ?.driveDeletionManifestHash ||
              ""
            ).trim();


          if (
            !storedManifestHash ||
            storedManifestHash !==
            manifestHash
          ) {
            return res
              .status(409)
              .json({
                ok: false,
                destructive: false,
                error:
                  "Frozen Google Drive manifest hash verification failed.",
              });
          }


          const retrySafety =
            await verifyFrozenAccountDriveBeforeDelete_(
              frozenPlan,
              {
                allowMissing:
                  true,
              }
            );


          if (
            retrySafety
              ?.safeForDeletion !== true
          ) {
            return res
              .status(409)
              .json({
                ok: false,
                destructive: false,
                error:
                  "Google Drive retry safety verification failed.",
                driveVerification:
                  retrySafety,
              });
          }
        }


        // ======================================================
        // DESTRUCTIVE ACTUATOR — GOOGLE APPS SCRIPT / WORKSPACE MANAGER
        //
        // Firebase supplies ONLY the exact frozen manifest. GAS independently
        // validates root/parent/type constraints, manifest hash, delete authority,
        // delete order, empty folders, settling, and idempotent missing IDs.
        // ======================================================

        // ADD — A valid account can have no generated PDFs and therefore no
        // frozen Drive objects. In that case there is nothing destructive to
        // send to GAS and nothing for the Firebase Drive identity to settle.
        // The existing post-delete and retention verification still run below
        // before the job is allowed to advance to drive_deleted.
        let deletedThisCall = 0;


        if (
          manifest.allIds.length > 0
        ) {
          let gasDelete;


          try {
            gasDelete =
              await callAccountDeletionDriveGas_({
                uidHash,
                manifestHash,
                manifest,
                preflightVerified:
                  String(
                    job
                      ?.driveGasPreflightManifestHash ||
                    ""
                  ) === manifestHash,
                phase:
                  String(
                    job?.driveGasPhase ||
                    "children"
                  ),
                cursor:
                  Number(
                    job?.driveGasCursor ||
                    0
                  ),
              });
          } catch (gasErr) {
            // ADD — A destructive GAS batch can finish while the Apps Script
            // response gateway returns HTML, an empty body, 404/5xx, or times
            // out. Reconcile the exact frozen IDs before deciding whether to
            // finish or safely request the same idempotent batch again.
            if (
              !isIndeterminateAccountDeletionDriveGasError_(
                gasErr
              )
            ) {
              throw gasErr;
            }


            const drive =
              await getDriveClientForPdf_();


            const reconciliation =
              await waitForAccountDriveObjectsMissing_(
                drive,
                manifest.allIds,
                {
                  timeoutMs: 20_000,
                  intervalMs: 2_000,
                }
              );


            await jobRef.update({
              status:
                "executing_drive",
              updatedAt:
                Date.now(),
              driveLastAmbiguousGasResponseAt:
                Date.now(),
              driveAmbiguousGasResponseCount:
                admin.firestore.FieldValue.increment(
                  1
                ),
              driveRemainingObjectCount:
                Number(
                  reconciliation
                    ?.remainingObjectCount ||
                  0
                ),
              driveLastAmbiguousGasError:
                String(
                  gasErr?.message ||
                  gasErr ||
                  "Unknown GAS response failure."
                ).slice(0, 500),
            });


            if (
              reconciliation
                ?.settled === true
            ) {
              // ADD — Firebase independently proved that the complete frozen
              // manifest is absent. Continue through the normal verification.
              gasDelete = {
                ok: true,
                complete: true,
                destructive: true,
                deletedThisCall: 0,
                alreadyMissing:
                  manifest.allIds.length,
                remainingObjectCount: 0,
                reconciledAfterAmbiguousResponse:
                  true,
              };
            } else {
              // ADD — Return the normal resumable state instead of a hard 502.
              // The existing browser loop requests the exact idempotent batch
              // again without requiring a manual refresh.
              return res
                .status(200)
                .json({
                  ok: true,
                  destructive: true,
                  driveOperationalDeleted: false,
                  retryable: true,
                  batchComplete: false,
                  ambiguousGasResponse: true,
                  objectsDeletedThisCall: 0,
                  remainingObjectCount:
                    Number(
                      reconciliation
                        ?.remainingObjectCount ||
                      manifest.allIds.length
                    ),
                  lookupErrorCount:
                    Number(
                      reconciliation
                        ?.lookupErrorCount ||
                      0
                    ),
                  status:
                    "executing_drive",
                });
            }
          }


          if (
            gasDelete?.ok !== true
          ) {
            return res
              .status(409)
              .json({
                ok: false,
                destructive:
                  gasDelete?.destructive === true,
                driveOperationalDeleted: false,
                retryable:
                  gasDelete?.retryable === true,
                error:
                  String(
                    gasDelete?.error ||
                    "Google Apps Script Drive deletion did not complete."
                  ),
                gasDeletion: {
                  deletedThisCall:
                    Number(
                      gasDelete?.deletedThisCall ||
                      0
                    ),
                  alreadyMissing:
                    Number(
                      gasDelete?.alreadyMissing ||
                      0
                    ),
                  remainingObjectCount:
                    Number(
                      gasDelete?.remainingObjectCount ||
                      0
                    ),
                  remainingObjectIds:
                    Array.isArray(
                      gasDelete?.remainingObjectIds
                    )
                      ? gasDelete.remainingObjectIds
                      : [],
                },
              });
          }


          deletedThisCall =
            Number(
              gasDelete?.deletedThisCall ||
              0
            );


          // ADD — A successful bounded GAS batch is progress, not an error.
          // Keep the frozen job resumable and let the client request the next
          // idempotent batch. Full Firebase read-back runs only after GAS says
          // the complete frozen manifest is absent.
          if (
            gasDelete?.complete === false
          ) {
            const remainingObjectCount =
              Math.max(
                0,
                Number(
                  gasDelete
                    ?.remainingObjectCount ||
                  0
                )
              );


            const partialUpdate = {
              status:
                "executing_drive",
              updatedAt:
                Date.now(),
              driveLastBatchAt:
                Date.now(),
              driveLastBatchDeleted:
                deletedThisCall,
              driveRemainingObjectCount:
                remainingObjectCount,
              driveObjectsDeletedAcrossCalls:
                admin.firestore.FieldValue.increment(
                  deletedThisCall
                ),
            };


            // ADD — Persist the one-time GAS safety attestation and the next
            // bounded phase against this exact immutable manifest hash.
            if (
              gasDelete?.preflightVerified === true
            ) {
              partialUpdate
                .driveGasPreflightManifestHash =
                  manifestHash;

              partialUpdate
                .driveGasPreflightVerifiedAt =
                  Date.now();
            }


            const nextPhase =
              String(
                gasDelete?.nextPhase ||
                "children"
              );


            partialUpdate.driveGasPhase =
              nextPhase === "folders"
                ? "folders"
                : "children";


            partialUpdate.driveGasCursor =
              Math.max(
                0,
                Math.floor(
                  Number(
                    gasDelete?.nextCursor ||
                    0
                  )
                )
              );


            await jobRef.update(
              partialUpdate
            );


            return res
              .status(200)
              .json({
                ok: true,
                destructive:
                  gasDelete?.destructive === true,
                driveOperationalDeleted: false,
                retryable: true,
                batchComplete: true,
                objectsDeletedThisCall:
                  deletedThisCall,
                remainingObjectCount,
                status:
                  "executing_drive",
              });
          }


          // ====================================================
          // FIREBASE-SIDE SETTLING — INDEPENDENT READ IDENTITY
          //
          // GAS success is not sufficient by itself. The Firebase Drive
          // identity must also observe every frozen ID as missing.
          // ====================================================

          const drive =
            await getDriveClientForPdf_();


          const firebaseDriveSettle =
            await waitForAccountDriveObjectsMissing_(
              drive,
              manifest.allIds
            );


          if (
            firebaseDriveSettle
              ?.settled !== true
          ) {
            return res
              .status(409)
              .json({
                ok: false,
                destructive: true,
                driveOperationalDeleted: false,
                retryable: true,
                error:
                  "Google Apps Script reported deletion success, but Firebase independent Drive read-back has not fully settled yet.",
                settleVerification:
                  firebaseDriveSettle,
              });
          }
        }


        // ======================================================
        // INDEPENDENT POST-DELETE READ-BACK
        // ======================================================

        const postDelete =
          await verifyFrozenAccountDriveDeleted_(
            frozenPlan
          );


        if (
          postDelete
            ?.verified !== true
        ) {
          return res
            .status(500)
            .json({
              ok: false,
              destructive: true,
              driveOperationalDeleted: false,
              error:
                "Google Drive deletion did not remove every frozen object.",
              driveVerification:
                postDelete,
            });
        }


        const retentionAfter =
          await verifyFrozenAccountRetentionArchive_(
            uid,
            frozenPlan
          );


        if (
          retentionAfter
            ?.verified !== true
        ) {
          return res
            .status(500)
            .json({
              ok: false,
              destructive: true,
              driveOperationalDeleted: true,
              error:
                "Retained financial archive failed verification after Google Drive deletion.",
              retentionVerification:
                retentionAfter,
            });
        }


        // ======================================================
        // MARK STAGE COMPLETE
        // ======================================================

        await jobRef.update({
          status:
            "drive_deleted",
          driveDeletedAt:
            Date.now(),
          updatedAt:
            Date.now(),
          driveObjectCountDeleted:
            manifest.allIds.length,
          drivePostDeleteVerifiedAt:
            Date.now(),
          retainedFinancialArchiveVerifiedAt:
            Date.now(),
        });


        console.log(
          "[accountDeletion][executeDrive] completed",
          {
            projectId:
              firebaseProjectId,
            plannedObjectCount:
              manifest.allIds.length,
            deletedThisCall,
            retainedFinancialCount:
              retentionAfter
                ?.matchedCount || 0,
          }
        );


        return res
          .status(200)
          .json({
            ok: true,
            destructive: true,
            driveOperationalDeleted: true,
            alreadyCompleted: false,
            plannedObjectCount:
              manifest.allIds.length,
            objectsDeletedThisCall:
              deletedThisCall,
            remainingObjectCount:
              0,
            retainedFinancialArchiveVerified:
              true,
            retainedFinancialArchiveCount:
              retentionAfter
                ?.matchedCount || 0,
            authDeleted:
              false,
            status:
              "drive_deleted",
          });


      } catch (err) {
        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        let status =
          Number(
            err?.statusCode ||
            err?.status ||
            0
          );


        if (!status) {
          status =
            /Authorization Bearer token|auth token/i.test(
              message
            )
              ? 401
              : 500;
        }


        console.error(
          "[accountDeletion][executeDrive] failed",
          {
            status,
            error:
              message,
          }
        );


        return res
          .status(status)
          .json({
            ok: false,
            destructive: true,
            driveOperationalDeleted: false,
            authDeleted: false,
            error:
              message,
          });
      }
    }
  );


// ============================================================================
// PHASE 2G3C — INDEPENDENT GOOGLE DRIVE POST-DELETE VERIFIER
//
// READ ONLY.
// PROD read-only verification endpoint.
// ============================================================================

exports.verifyAccountDeletionDrive =

  onRequestV2(

    {
      region: REGION,
      cors: false,
      timeoutSeconds: 120,
      memory: "256MiB",
    },

    async (req, res) => {
      const {
        allowed,
        preflightHandled
      } = setCors(req, res);


      if (preflightHandled) {
        return;
      }


      const origin =
        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {
        return res
          .status(403)
          .json({
            ok: false,
            error:
              "Origin not allowed.",
          });
      }


      if (
        req.method !== "POST"
      ) {
        return res
          .status(405)
          .json({
            ok: false,
            error:
              "Method not allowed.",
          });
      }


      try {
        // ADD — Fail closed outside the two configured Firebase projects.
        accountDeletionRuntimeConfig_();


        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        const uidHash =
          accountSha256_(uid);


        const jobRef =
          admin
            .firestore()
            .collection(
              "accountDeletionJobs"
            )
            .doc(uidHash);


        const jobSnap =
          await jobRef.get();


        if (!jobSnap.exists) {
          return res
            .status(404)
            .json({
              ok: false,
              verified: false,
              destructive: false,
              writesPerformed: 0,
              error:
                "Prepared account deletion job was not found.",
            });
        }


        const job =
          jobSnap.data() || {};


        if (
          String(
            job.sourceUidHash || ""
          ).trim() !==
          uidHash ||
          String(
            job.sourceProjectId || ""
          ).trim() !==
          firebaseProjectId
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              verified: false,
              destructive: false,
              writesPerformed: 0,
              error:
                "Deletion job ownership/project verification failed.",
            });
        }


        const frozenPlan =
          job.executionPlan;


        if (
          !frozenPlan ||
          frozenPlan
            ?.eligibleForDeletion !== true
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              verified: false,
              destructive: false,
              writesPerformed: 0,
              error:
                "Frozen deletion plan is invalid.",
            });
        }


        const storedPlanHash =
          String(
            job.planHash || ""
          ).trim();


        const calculatedPlanHash =
          accountDeletionPlanHash_(
            frozenPlan
          );


        if (
          !storedPlanHash ||
          storedPlanHash !==
          calculatedPlanHash
        ) {
          return res
            .status(409)
            .json({
              ok: false,
              verified: false,
              destructive: false,
              writesPerformed: 0,
              error:
                "Frozen deletion-plan hash verification failed.",
            });
        }


        const manifest =
          accountFrozenDriveManifestFromPlan_(
            frozenPlan
          );


        const manifestHash =
          accountDriveDeletionManifestHash_(
            manifest
          );


        const storedManifestHash =
          String(
            job
              ?.driveDeletionManifestHash ||
            ""
          ).trim();


        const result =
          await verifyFrozenAccountDriveDeleted_(
            frozenPlan
          );


        // ADD — One read-only capability snapshot for every frozen Drive object.
        // This is diagnostic only and performs no Drive writes.
        const drive =
          await getDriveClientForPdf_();


        const pdfIdSet =
          new Set(
            manifest.pdfFileIds
          );


        const markerIdSet =
          new Set(
            manifest.shareMarkerIds
          );

        // ADD
        const trashedChildIdSet =
          new Set(
            manifest.trashedChildIds
          );


        const capabilityRows =
          await Promise.all(
            manifest.allIds.map(
              (objectId) =>
                inspectAccountDriveDeletionCapability_(
                  drive,
                  objectId,
                  pdfIdSet.has(objectId)
                    ? "pdf"
                    : markerIdSet.has(objectId)
                      ? "share_marker"
                      : trashedChildIdSet.has(objectId)
                        ? "trashed_child"
                        : "folder"
                )
            )
          );


        const folderDiagnostics =
          await Promise.all(
            manifest.ticketFolderIds.map(
              async (folderId) => {
                const children =
                  await listAllAccountDriveFolderChildrenIncludingTrashed_(
                    drive,
                    folderId
                  );


                return {
                  folderId,
                  childCount:
                    children.length,
                  trashedChildCount:
                    children.filter(
                      (row) =>
                        row?.trashed === true
                    ).length,
                  childIds:
                    children.map(
                      (row) =>
                        String(
                          row?.id || ""
                        ).trim()
                    ).filter(Boolean),
                };
              }
            )
          );


        const deletionCapabilitySummary = {
          totalCount:
            capabilityRows.length,
          existingCount:
            capabilityRows.filter(
              (row) =>
                row?.exists === true
            ).length,
          ownedByMeCount:
            capabilityRows.filter(
              (row) =>
                row?.ownedByMe === true
            ).length,
          notOwnedByMeCount:
            capabilityRows.filter(
              (row) =>
                row?.exists === true &&
                row?.ownedByMe !== true
            ).length,
          canDeleteCount:
            capabilityRows.filter(
              (row) =>
                row?.capabilities?.canDelete === true
            ).length,
          cannotDeleteCount:
            capabilityRows.filter(
              (row) =>
                row?.exists === true &&
                row?.capabilities?.canDelete !== true
            ).length,
          sharedDriveObjectCount:
            capabilityRows.filter(
              (row) =>
                !!String(
                  row?.driveId || ""
                ).trim()
            ).length,
          lookupErrorCount:
            capabilityRows.filter(
              (row) =>
                row?.exists === null
            ).length,
        };


        const manifestHashVerified =
          !!storedManifestHash &&
          storedManifestHash ===
          manifestHash;


        return res
          .status(200)
          .json({
            ok: true,
            ...result,
            verified:
              result?.verified === true &&
              manifestHashVerified,
            destructive: false,
            writesPerformed: 0,
            jobStatus:
              String(
                job.status || ""
              ).trim(),
            manifestHashVerified,
            deletionCapabilitySummary,
            deletionCapabilityRows:
              capabilityRows,
            folderDiagnostics,
            note:
              "Read-only Google Drive post-delete + deletion-capability verification. No Drive objects were modified.",
          });


      } catch (err) {
        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        const status =
          Number(
            err?.statusCode ||
            err?.status ||
            500
          );


        return res
          .status(status)
          .json({
            ok: false,
            verified: false,
            destructive: false,
            writesPerformed: 0,
            error:
              message,
          });
      }
    }
  );


// ============================================================================
// PHASE 2G4 — FINAL PRE-AUTH ACCOUNT DELETION VERIFICATION
//
// READ ONLY.
//
// Verifies:
// - frozen plan integrity
// - RTDB frozen paths are gone
// - Firestore operational docs are gone
// - Storage frozen objects are gone
// - retained financial archive is intact
// - Firebase Auth user still exists
//
// WRITES NOTHING.
// DELETES NOTHING.
// ============================================================================

exports.verifyAccountDeletionPreAuth =

  onRequestV2(

    {

      region: REGION,

      cors: false,

      timeoutSeconds: 120,

      // ADD — Final high-volume pre-Auth verification exceeds 256 MiB.
      memory: "512MiB",

    },

    async (req, res) => {

      const {

        allowed,

        preflightHandled

      } = setCors(req, res);


      if (preflightHandled) {
        return;
      }


      const origin =
        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res
          .status(403)
          .json({

            ok: false,

            error:
              "Origin not allowed.",

          });
      }


      if (
        req.method !== "POST"
      ) {

        return res
          .status(405)
          .json({

            ok: false,

            error:
              "Method not allowed.",

          });
      }


      try {
        // ADD — Fail closed outside the two configured Firebase projects.
        accountDeletionRuntimeConfig_();


        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        const uidHash =
          accountSha256_(
            uid
          );


        const fs =
          admin.firestore();


        const jobRef =
          fs
            .collection(
              "accountDeletionJobs"
            )
            .doc(uidHash);


        const jobSnap =
          await jobRef.get();


        if (!jobSnap.exists) {

          return res
            .status(404)
            .json({

              ok: false,

              readyForAuthDeletion:
                false,

              error:
                "Prepared account deletion job was not found.",

            });
        }


        const job =
          jobSnap.data() || {};


        if (
          String(
            job.sourceUidHash || ""
          ).trim() !==
          uidHash
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              readyForAuthDeletion:
                false,

              error:
                "Deletion job ownership verification failed.",

            });
        }


        if (
          String(
            job.sourceProjectId || ""
          ).trim() !==
          firebaseProjectId
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              readyForAuthDeletion:
                false,

              error:
                "Deletion job project verification failed.",

            });
        }


        const frozenPlan =
          job.executionPlan;


        if (
          !frozenPlan ||
          frozenPlan
            ?.eligibleForDeletion !== true
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              readyForAuthDeletion:
                false,

              error:
                "Frozen deletion plan is invalid.",

            });
        }


        // ======================================================
        // PLAN HASH
        // ======================================================

        const storedPlanHash =
          String(
            job.planHash || ""
          ).trim();


        const calculatedPlanHash =
          accountDeletionPlanHash_(
            frozenPlan
          );


        const planHashVerified =

          !!storedPlanHash &&

          storedPlanHash ===
          calculatedPlanHash;


        // ======================================================
        // JOB STATUS
        // ======================================================

        const jobStatus =
          String(
            job.status || ""
          ).trim();


        const stageComplete =
          jobStatus ===
          "drive_deleted";


        // ======================================================
        // RTDB READ-BACK
        // ======================================================

        const rtdbPaths =
          accountDeletionRtdbPathsFromPlan_(
            frozenPlan
          );


        validateAccountDeletionRtdbPaths_(
          rtdbPaths
        );


        const remainingRtdbPaths =
          await accountExistingRtdbPaths_(
            rtdbPaths
          );


        // ADD — Root-only diagnostics identify which subsystem recreated a
        // path without exposing ticket IDs, UIDs, or full RTDB paths.
        const remainingRtdbRootCounts =
          remainingRtdbPaths.reduce(
            (counts, path) => {
              const root =
                String(path || "")
                  .split("/")[0] ||
                "unknown";


              counts[root] =
                Number(counts[root] || 0) +
                1;


              return counts;
            },
            {}
          );


        // ======================================================
        // FIRESTORE READ-BACK
        // ======================================================

        const firestorePaths =
          accountPlanUniqueStrings_(
            job
              ?.firestoreSubmissionDocPaths
          ).sort();


        validateAccountDeletionFirestorePaths_(
          firestorePaths
        );


        const remainingFirestorePaths =
          await accountExistingFirestorePaths_(
            firestorePaths
          );


        const expectedFirestoreCount =
          Number(
            frozenPlan
              ?.operations
              ?.firestore
              ?.ticketSubmissions
              ?.expectedDocumentCount || 0
          );


        const firestoreManifestVerified =

          firestorePaths.length ===
          expectedFirestoreCount;


        // ======================================================
        // STORAGE MANIFEST + READ-BACK
        // ======================================================

        const storageManifest =
          job
            ?.storageDeletionManifest ||
          null;


        if (!storageManifest) {

          return res
            .status(409)
            .json({

              ok: false,

              readyForAuthDeletion:
                false,

              error:
                "Frozen Storage deletion manifest is missing.",

            });
        }


        validateFrozenAccountStorageManifest_(
          uid,
          storageManifest
        );


        const calculatedStorageManifestHash =
          accountSha256_(

            JSON.stringify(

              accountCanonicalizeForHash_(
                storageManifest
              )

            )

          );


        const storedStorageManifestHash =
          String(
            job
              ?.storageDeletionManifestHash ||
            ""
          ).trim();


        const storageManifestHashVerified =

          !!storedStorageManifestHash &&

          calculatedStorageManifestHash ===
          storedStorageManifestHash;


        const storagePaths =
          accountPlanUniqueStrings_(
            storageManifest
              ?.allPaths
          ).sort();


        const remainingStoragePaths =
          await accountExistingStoragePaths_(
            storagePaths
          );


        // ======================================================
        // RETAINED FINANCIAL ARCHIVE
        // ======================================================

        const retentionVerification =
          await verifyFrozenAccountRetentionArchive_(
            uid,
            frozenPlan
          );


        // ======================================================
        // GOOGLE DRIVE POST-DELETE VERIFICATION
        // ======================================================

        const driveVerification =
          await verifyFrozenAccountDriveDeleted_(
            frozenPlan
          );


        const driveClear =
          driveVerification
            ?.verified === true;


        // ======================================================
        // FIREBASE AUTH USER MUST STILL EXIST
        // ======================================================

        let authUserExists =
          false;


        try {

          await admin
            .auth()
            .getUser(uid);


          authUserExists =
            true;

        } catch (err) {

          const code =
            String(
              err?.code || ""
            );


          if (
            code !==
            "auth/user-not-found"
          ) {
            throw err;
          }
        }


        // ======================================================
        // FINAL ELIGIBILITY
        // ======================================================

        const readyForAuthDeletion =

          planHashVerified &&

          stageComplete &&

          firestoreManifestVerified &&

          storageManifestHashVerified &&

          remainingRtdbPaths.length ===
          0 &&

          remainingFirestorePaths.length ===
          0 &&

          remainingStoragePaths.length ===
          0 &&

          retentionVerification
            ?.verified === true &&

          driveClear &&

          authUserExists;


        console.log(

          "[accountDeletion][preAuthVerify] completed",

          {

            projectId:
              firebaseProjectId,

            readyForAuthDeletion,

            jobStatus,

            remainingRtdb:
              remainingRtdbPaths.length,

            remainingRtdbRoots:
              remainingRtdbRootCounts,

            remainingFirestore:
              remainingFirestorePaths.length,

            remainingStorage:
              remainingStoragePaths.length,

            retainedFinancialCount:
              retentionVerification
                ?.matchedCount || 0,

            authUserExists,

          }

        );


        return res
          .status(200)
          .json({

            ok: true,

            destructive:
              false,

            writesPerformed:
              0,

            readyForAuthDeletion,

            jobStatus,

            planHashVerified,

            firestoreManifestVerified,

            storageManifestHashVerified,


            operationalDeletion: {

              rtdb: {

                plannedCount:
                  rtdbPaths.length,

                remainingCount:
                  remainingRtdbPaths.length,

                remainingRootCounts:
                  remainingRtdbRootCounts,

              },


              firestore: {

                plannedCount:
                  firestorePaths.length,

                expectedCount:
                  expectedFirestoreCount,

                remainingCount:
                  remainingFirestorePaths.length,

              },


              storage: {

                plannedCount:
                  storagePaths.length,

                remainingCount:
                  remainingStoragePaths.length,

              },

            },


            retention: {

              verified:
                retentionVerification
                  ?.verified === true,

              expectedCount:
                retentionVerification
                  ?.expectedCount || 0,

              matchedCount:
                retentionVerification
                  ?.matchedCount || 0,

              missingCount:
                retentionVerification
                  ?.missingCount || 0,

              conflictCount:
                retentionVerification
                  ?.conflictCount || 0,

            },


            googleDrive: {

              plannedObjectCount:
                Number(
                  driveVerification
                    ?.plannedObjectCount || 0
                ),

              remainingObjectCount:
                Number(
                  driveVerification
                    ?.remainingObjectCount || 0
                ),

              lookupErrorCount:
                Number(
                  driveVerification
                    ?.lookupErrorCount || 0
                ),

              clear:
                driveClear,

            },


            auth: {

              userExists:
                authUserExists,

              deleted:
                false,

            },


            note:
              "Read-only final verification before Firebase Auth deletion.",

          });


      } catch (err) {

        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        let status =
          Number(
            err?.statusCode ||
            err?.status ||
            0
          );


        if (!status) {

          status =
            /Authorization Bearer token|auth token/i.test(
              message
            )
              ? 401
              : 500;
        }


        console.error(

          "[accountDeletion][preAuthVerify] failed",

          {

            status,

            error:
              message,

          }

        );


        return res
          .status(status)
          .json({

            ok: false,

            destructive:
              false,

            writesPerformed:
              0,

            readyForAuthDeletion:
              false,

            error:
              message,

          });
      }

    }

  );











// ============================================================================
// CUSTOMER ACCOUNT DELETION — WORKFLOW STATUS
//
// READ ONLY.
//
// Allows the customer-facing Account Settings page to determine whether
// an existing deletion job should be started or resumed.
//
// Returns no deletion manifest and no personal service data.
// ============================================================================

exports.getAccountDeletionStatus =

  onRequestV2(

    {
      region: REGION,
      cors: false,
      timeoutSeconds: 30,
      memory: "256MiB",
    },

    async (req, res) => {

      const {
        allowed,
        preflightHandled
      } = setCors(req, res);


      if (preflightHandled) {
        return;
      }


      const origin =
        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res
          .status(403)
          .json({
            ok: false,
            error:
              "Origin not allowed.",
          });
      }


      if (
        req.method !== "POST"
      ) {

        return res
          .status(405)
          .json({
            ok: false,
            error:
              "Method not allowed.",
          });
      }


      try {

        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        const uidHash =
          accountSha256_(
            uid
          );


        const jobSnap =
          await admin
            .firestore()
            .collection(
              "accountDeletionJobs"
            )
            .doc(uidHash)
            .get();


        if (!jobSnap.exists) {

          return res
            .status(200)
            .json({

              ok: true,

              destructive:
                false,

              writesPerformed:
                0,

              exists:
                false,

              status:
                "not_prepared",

              canResume:
                false,

            });
        }


        const job =
          jobSnap.data() || {};


        const sourceUidHash =
          String(
            job.sourceUidHash || ""
          ).trim();


        if (
          sourceUidHash &&
          sourceUidHash !==
          uidHash
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Deletion job ownership verification failed.",

            });
        }


        const sourceProjectId =
          String(
            job.sourceProjectId || ""
          ).trim();


        if (
          sourceProjectId &&
          sourceProjectId !==
          firebaseProjectId
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              error:
                "Deletion job project verification failed.",

            });
        }


        const status =
          String(
            job.status || ""
          ).trim() ||
          "unknown";


        const resumableStatuses =
          new Set([

            "prepared",

            "executing_rtdb",

            "rtdb_deleted",

            "executing_firestore",

            "firestore_deleted",

            "executing_storage",

            "storage_deleted",

            "executing_drive",

            "drive_deleted",

            "auth_deleting",

          ]);


        return res
          .status(200)
          .json({

            ok: true,

            destructive:
              false,

            writesPerformed:
              0,

            exists:
              true,

            status,

            canResume:
              resumableStatuses.has(
                status
              ),

            completed:
              status ===
              "completed",

            stages: {

              rtdbComplete:
                [
                  "rtdb_deleted",
                  "executing_firestore",
                  "firestore_deleted",
                  "executing_storage",
                  "storage_deleted",
                  "executing_drive",
                  "drive_deleted",
                  "auth_deleting",
                  "completed",
                ].includes(status),

              firestoreComplete:
                [
                  "firestore_deleted",
                  "executing_storage",
                  "storage_deleted",
                  "executing_drive",
                  "drive_deleted",
                  "auth_deleting",
                  "completed",
                ].includes(status),

              storageComplete:
                [
                  "storage_deleted",
                  "executing_drive",
                  "drive_deleted",
                  "auth_deleting",
                  "completed",
                ].includes(status),

              driveComplete:
                [
                  "drive_deleted",
                  "auth_deleting",
                  "completed",
                ].includes(status),

              authComplete:
                status ===
                "completed",

            },

          });


      } catch (err) {

        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        let status =
          Number(
            err?.statusCode ||
            err?.status ||
            0
          );


        if (!status) {

          status =
            /Authorization Bearer token|auth token/i.test(
              message
            )
              ? 401
              : 500;
        }


        console.error(

          "[accountDeletion][status] failed",

          {
            status,
            error:
              message,
          }

        );


        return res
          .status(status)
          .json({

            ok: false,

            destructive:
              false,

            writesPerformed:
              0,

            error:
              message,

          });
      }

    }

  );



// ============================================================================
// PHASE 2G5 — FINAL FIREBASE AUTH ACCOUNT DELETION
//
// DESTRUCTIVE.
//
// PROD final account-closure executor.
//
// Preconditions:
// - recent authentication
// - frozen plan integrity
// - RTDB deletion verified
// - Firestore deletion verified
// - Storage deletion verified
// - retained financial archive verified
// - frozen Google Drive artifacts deleted and independently verified
//
// Firebase Auth is deleted LAST.
//
// After successful Auth deletion, the temporary execution
// manifest is replaced with a minimal pseudonymous audit.
// ============================================================================

exports.executeAccountDeletionAuth =

  onRequestV2(

    {

      region: REGION,

      cors: false,

      timeoutSeconds: 120,

      // ADD — Final high-volume pre-Auth verification exceeds 256 MiB.
      memory: "512MiB",

    },

    async (req, res) => {

      const {

        allowed,

        preflightHandled

      } = setCors(req, res);


      if (preflightHandled) {
        return;
      }


      const origin =
        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res
          .status(403)
          .json({

            ok: false,

            error:
              "Origin not allowed.",

          });
      }


      if (
        req.method !== "POST"
      ) {

        return res
          .status(405)
          .json({

            ok: false,

            error:
              "Method not allowed.",

          });
      }


      try {

        // ADD — Select the exact DEV/PROD contract from the deployed project.
        const accountDeletionRuntime =
          accountDeletionRuntimeConfig_();


        await requireValidAppCheck_(
          req
        );


        // ======================================================
        // REQUIRE RECENT AUTHENTICATION
        // ======================================================

        const recentAuth =
          await requireRecentAccountAuth_(
            req,
            15 * 60
          );


        const uid =
          recentAuth.uid;


        // ======================================================
        // EXPLICIT FINAL CONFIRMATION
        // ======================================================

        const confirmation =
          String(
            req
              ?.body
              ?.confirmation ||
            ""
          ).trim();


        if (
          confirmation !==
          accountDeletionRuntime.confirmations.auth
        ) {

          return res
            .status(400)
            .json({

              ok: false,

              destructive:
                false,

              authDeleted:
                false,

              error:
                `Explicit final ${accountDeletionRuntime.label} Firebase Auth deletion confirmation is required.`,

            });
        }


        const uidHash =
          accountSha256_(
            uid
          );


        const fs =
          admin.firestore();


        const jobRef =
          fs
            .collection(
              "accountDeletionJobs"
            )
            .doc(uidHash);


        const jobSnap =
          await jobRef.get();


        if (!jobSnap.exists) {

          return res
            .status(404)
            .json({

              ok: false,

              destructive:
                false,

              authDeleted:
                false,

              error:
                "Prepared account deletion job was not found.",

            });
        }


        const job =
          jobSnap.data() || {};


        if (
          String(
            job.sourceUidHash || ""
          ).trim() !==
          uidHash
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              authDeleted:
                false,

              error:
                "Deletion job ownership verification failed.",

            });
        }


        if (
          String(
            job.sourceProjectId || ""
          ).trim() !==
          firebaseProjectId
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              authDeleted:
                false,

              error:
                "Deletion job project verification failed.",

            });
        }


        const jobStatus =
          String(
            job.status || ""
          ).trim();


        if (
          ![
            "drive_deleted",
            "auth_deleting",
          ].includes(
            jobStatus
          )
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              authDeleted:
                false,

              error:
                `Firebase Auth deletion cannot run from state: ${jobStatus}`,

            });
        }


        // ======================================================
        // FINAL SERVER-SIDE READ-BACK
        // ======================================================

        const verification =
          await verifyFrozenDeletionBeforeAuth_(
            uid,
            job
          );


        if (
          verification
            ?.verified !== true
        ) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              authDeleted:
                false,

              error:
                "Final account-deletion verification failed.",

              verification,

            });
        }


        // ======================================================
        // AUTH USER MUST EXIST BEFORE FINAL DELETE
        // ======================================================

        let authUserExists =
          false;


        try {

          await admin
            .auth()
            .getUser(uid);


          authUserExists =
            true;

        } catch (err) {

          const code =
            String(
              err?.code || ""
            );


          if (
            code !==
            "auth/user-not-found"
          ) {
            throw err;
          }
        }


        if (!authUserExists) {

          return res
            .status(409)
            .json({

              ok: false,

              destructive:
                false,

              authDeleted:
                false,

              error:
                "Firebase Auth user is already absent before final execution.",

            });
        }


        // ======================================================
        // JOURNAL FINAL DELETION START
        // ======================================================

        const authDeletionStartedAt =
          Date.now();


        await jobRef.update({

          status:
            "auth_deleting",

          authDeletionStartedAt,

          preAuthVerifiedAt:
            authDeletionStartedAt,

          updatedAt:
            authDeletionStartedAt,

          preAuthVerificationSummary: {

            rtdbRemaining:
              verification
                ?.rtdb
                ?.remainingCount || 0,

            firestoreRemaining:
              verification
                ?.firestore
                ?.remainingCount || 0,

            storageRemaining:
              verification
                ?.storage
                ?.remainingCount || 0,

            retainedFinancialCount:
              verification
                ?.retention
                ?.matchedCount || 0,

            googleDriveClear:
              verification
                ?.googleDrive
                ?.clear === true,

          },

        });


        // ======================================================
        // DELETE FIREBASE AUTH — LAST CUSTOMER DATA SYSTEM
        // ======================================================

        let authWasAlreadyAbsent =
          false;


        try {

          await admin
            .auth()
            .deleteUser(uid);

        } catch (err) {

          const code =
            String(
              err?.code || ""
            );


          if (
            code ===
            "auth/user-not-found"
          ) {

            authWasAlreadyAbsent =
              true;

          } else {

            throw err;
          }
        }


        // ======================================================
        // VERIFY AUTH USER IS NOW ABSENT
        // ======================================================

        let authDeleted =
          false;


        try {

          await admin
            .auth()
            .getUser(uid);


          authDeleted =
            false;

        } catch (err) {

          const code =
            String(
              err?.code || ""
            );


          if (
            code ===
            "auth/user-not-found"
          ) {

            authDeleted =
              true;

          } else {

            throw err;
          }
        }


        if (!authDeleted) {

          return res
            .status(500)
            .json({

              ok: false,

              destructive:
                true,

              authDeleted:
                false,

              error:
                "Firebase Auth user still exists after deletion request.",

            });
        }


        // ======================================================
        // MINIMIZE TEMPORARY DELETION JOB
        //
        // REPLACES:
        // - executionPlan
        // - raw UID-containing operational paths
        // - Firestore document path list
        // - Storage manifest
        //
        // WITH:
        // a narrow pseudonymous deletion audit.
        // ======================================================

        const completedAt =
          Date.now();


        const minimalAudit = {

          schemaVersion: 1,

          policyVersion:
            ACCOUNT_LIFECYCLE_POLICY_VERSION_,

          sourceProjectId:
            firebaseProjectId,

          sourceUidHash:
            uidHash,

          planHash:
            String(
              job.planHash || ""
            ).trim(),

          status:
            "completed",

          destructive:
            true,


          createdAt:
            Number(
              job.createdAt || 0
            ) || null,

          executionStartedAt:
            Number(
              job.executionStartedAt || 0
            ) || null,

          rtdbDeletedAt:
            Number(
              job.rtdbDeletedAt || 0
            ) || null,

          firestoreDeletedAt:
            Number(
              job.firestoreDeletedAt || 0
            ) || null,

          storageDeletedAt:
            Number(
              job.storageDeletedAt || 0
            ) || null,

          authDeletionStartedAt,

          authDeletedAt:
            completedAt,

          completedAt,

          updatedAt:
            completedAt,


          summary: {

            tickets:
              Number(
                job
                  ?.summary
                  ?.tickets || 0
              ),

            rtdbPathCount:
              Number(
                verification
                  ?.rtdb
                  ?.plannedCount || 0
              ),

            firestoreDocumentCount:
              Number(
                verification
                  ?.firestore
                  ?.plannedCount || 0
              ),

            storageObjectCount:
              Number(
                verification
                  ?.storage
                  ?.plannedCount || 0
              ),

            retainedFinancialRecordCount:
              Number(
                verification
                  ?.retention
                  ?.matchedCount || 0
              ),

          },


          hashes: {

            rtdbPathHash:
              String(
                job.rdbPathHash ||
                job.rtdbPathHash ||
                ""
              ).trim(),

            firestorePathHash:
              String(
                job
                  ?.firestoreSubmissionDocPathHash ||
                ""
              ).trim(),

            storageManifestHash:
              String(
                job
                  ?.storageDeletionManifestHash ||
                ""
              ).trim(),

          },


          verification: {

            operationalDataRemaining:
              0,

            retainedFinancialArchiveVerified:
              verification
                ?.retention
                ?.verified === true,

            googleDriveClear:
              verification
                ?.googleDrive
                ?.clear === true,

            firebaseAuthDeleted:
              true,

          },


          retentionStatus:
            "minimal_deletion_audit",

          retentionReason:
            "account_deletion_audit",

          note:
            "Minimal pseudonymous account-deletion audit. Temporary execution manifest removed after completion.",

        };


        // Replace the entire temporary job document.
        await jobRef.set(
          minimalAudit
        );


        console.log(

          "[accountDeletion][executeAuth] completed",

          {

            projectId:
              firebaseProjectId,

            authDeleted,

            retainedFinancialCount:
              verification
                ?.retention
                ?.matchedCount || 0,

            rtdbDeleted:
              verification
                ?.rtdb
                ?.remainingCount === 0,

            firestoreDeleted:
              verification
                ?.firestore
                ?.remainingCount === 0,

            storageDeleted:
              verification
                ?.storage
                ?.remainingCount === 0,

          }

        );


        return res
          .status(200)
          .json({

            ok: true,

            destructive:
              true,

            accountDeletionCompleted:
              true,

            authDeleted:
              true,

            authWasAlreadyAbsent,

            deletionJobMinimized:
              true,

            operationalDataRemaining:
              0,

            retainedFinancialArchiveVerified:
              verification
                ?.retention
                ?.verified === true,

            retainedFinancialArchiveCount:
              verification
                ?.retention
                ?.matchedCount || 0,

            googleDriveClear:
              verification
                ?.googleDrive
                ?.clear === true,

            status:
              "completed",

          });


      } catch (err) {

        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        let status =
          Number(
            err?.statusCode ||
            err?.status ||
            0
          );


        if (!status) {

          status =
            /Recent authentication|required before account deletion/i.test(
              message
            )
              ? 401
              :
              /Authorization Bearer token|auth token/i.test(
                message
              )
                ? 401
                : 500;
        }


        console.error(

          "[accountDeletion][executeAuth] failed",

          {

            status,

            error:
              message,

          }

        );


        return res
          .status(status)
          .json({

            ok: false,

            destructive:
              true,

            accountDeletionCompleted:
              false,

            authDeleted:
              false,

            error:
              message,

          });
      }

    }

  );







function accountPlanUniqueStrings_(values = []) {

  return Array.from(

    new Set(

      (
        Array.isArray(values)
          ? values
          : []
      )

        .map(
          (value) =>
            String(
              value || ""
            ).trim()
        )

        .filter(Boolean)

    )

  );
}


async function buildAccountCrossProductOperationMap_(
  uid,
  inventory = {}
) {

  const cleanUid =
    String(uid || "").trim();


  const access =
    inventory?.access || {};

  const saveMyDate =
    inventory?.saveMyDate || {};

  const msiQrCode =
    inventory?.msiQrCode || {};

  const ambassador =
    inventory?.ambassador || {};

  const marketing =
    inventory?.marketing || {};


  // ADD — Product-specific retention classifications.
  const classification =
    inventory?.classification || {};

  const smdRetentionClassification =
    classification
      ?.saveMyDateOrders || {};

  const qrRetentionClassification =
    classification
      ?.scannerEntitlements || {};


  // ADD — Retained SMD/QR financial records stop blocking
  // only after the immutable archive has been independently verified.
  const crossProductRetentionVerification =
    inventory
      ?.retention
      ?.retainedCrossProductFinancialVerification ||
    {};

  const crossProductFinancialArchiveVerified =
    crossProductRetentionVerification
      ?.verified === true;


  // ==========================================================
  // ACCESS SCOPES
  // ==========================================================

  const accessScopeIds =
    accountPlanUniqueStrings_(
      access
        ?.scopes
        ?.ids
    );


  // ==========================================================
  // SAVE MY DATE
  //
  // Combine direct ownership and UID reverse-index ownership.
  // ==========================================================

  const saveMyDateOwnedIds =
    Array.isArray(
      saveMyDate
        ?.ordersOwned
        ?.ids
    )
      ? saveMyDate
        .ordersOwned
        .ids
      : [];


  const saveMyDateIndexedIds =
    Array.isArray(
      saveMyDate
        ?.ordersIndexedByUid
        ?.ids
    )
      ? saveMyDate
        .ordersIndexedByUid
        .ids
      : [];


  const saveMyDateOrderIds =
    accountPlanUniqueStrings_([
      ...saveMyDateOwnedIds,
      ...saveMyDateIndexedIds,
    ]);


  // ==========================================================
  // MSI QR CODE
  // ==========================================================

  const entitlementIds =
    accountPlanUniqueStrings_(
      msiQrCode
        ?.entitlementsOwned
        ?.ids
    );


  const ownedDelegateIds =
    accountPlanUniqueStrings_(
      msiQrCode
        ?.delegateAssignmentsOwned
        ?.ids
    );


  const relatedInviteIds =
    accountPlanUniqueStrings_(
      msiQrCode
        ?.relatedInvites
        ?.ids
    );


  // delegateAssignmentsAsDelegate currently reports only count.
  // Resolve the exact ownerUid/delegateUid paths here.

  const expectedAsDelegateCount =
    Number(
      msiQrCode
        ?.delegateAssignmentsAsDelegate
        ?.count || 0
    );


  const assignmentsAsDelegatePaths = [];


  let assignmentsAsDelegateScanError =
    false;


  if (
    expectedAsDelegateCount > 0
  ) {

    try {

      const assignmentsSnap =
        await rtdb
          .ref(
            "scannerAssignments"
          )
          .get();


      const assignmentsRoot =
        assignmentsSnap.exists()
          ? (
            assignmentsSnap.val() ||
            {}
          )
          : {};


      for (
        const [
          ownerUid,
          assignmentValue
        ]
        of Object.entries(
          assignmentsRoot
        )
      ) {

        const assignments =
          assignmentValue &&
            typeof assignmentValue ===
            "object"
            ? assignmentValue
            : {};


        if (
          Object.prototype
            .hasOwnProperty
            .call(
              assignments,
              cleanUid
            )
        ) {

          assignmentsAsDelegatePaths.push(
            `scannerAssignments/${ownerUid}/${cleanUid}`
          );
        }
      }

    } catch (_) {

      assignmentsAsDelegateScanError =
        true;
    }
  }


  const uniqueAssignmentsAsDelegatePaths =
    accountPlanUniqueStrings_(
      assignmentsAsDelegatePaths
    );


  // ==========================================================
  // AMBASSADOR
  // ==========================================================

  const agentSaleIds =
    accountPlanUniqueStrings_(
      ambassador
        ?.sales
        ?.ids
    );


  const promoCodeIds =
    accountPlanUniqueStrings_(
      ambassador
        ?.promoCodes
        ?.ids
    );


  // ==========================================================
  // INVENTORY TRUNCATION
  // ==========================================================

  const truncated = [

    access
      ?.scopes
      ?.truncated,

    saveMyDate
      ?.ordersOwned
      ?.truncated,

    saveMyDate
      ?.ordersIndexedByUid
      ?.truncated,

    msiQrCode
      ?.entitlementsOwned
      ?.truncated,

    msiQrCode
      ?.delegateAssignmentsOwned
      ?.truncated,

    msiQrCode
      ?.relatedInvites
      ?.truncated,

    ambassador
      ?.sales
      ?.truncated,

    ambassador
      ?.promoCodes
      ?.truncated,

    ambassador
      ?.promoRequests
      ?.truncated,

  ].some(
    (value) =>
      value === true
  );


  const delegateAssignmentMapComplete =

    assignmentsAsDelegateScanError ===
    false &&

    uniqueAssignmentsAsDelegatePaths
      .length ===
    expectedAsDelegateCount;


  // ==========================================================
  // EXACT OPERATION MAP
  // ==========================================================

  const operations = {

    accessScopes: {

      action:
        "delete_exact_paths",

      paths:
        accessScopeIds.map(
          (scopeId) =>
            `accessScopes/${cleanUid}/${scopeId}`
        ),

    },


    saveMyDate: {

      orders: {

        action:
          "delete_exact_paths",

        paths:
          saveMyDateOrderIds.map(
            (orderId) =>
              `saveMyDateOrders/${orderId}`
          ),

      },


      uidIndexes: {

        action:
          "delete_exact_paths",

        paths:
          saveMyDateOrderIds.map(
            (orderId) =>
              `saveMyDateOrdersByUid/${cleanUid}/${orderId}`
          ),

      },


      responses: {

        action:
          "delete_exact_paths",

        paths:
          saveMyDateOrderIds.map(
            (orderId) =>
              `saveMyDateResponses/${orderId}`
          ),

      },

    },


    msiQrCode: {

      entitlements: {

        action:
          "delete_exact_paths",

        paths:
          entitlementIds.map(
            (entitlementId) =>
              `scannerEntitlements/${cleanUid}/${entitlementId}`
          ),

      },


      assignmentsOwned: {

        action:
          "delete_exact_paths",

        paths:
          ownedDelegateIds.map(
            (delegateUid) =>
              `scannerAssignments/${cleanUid}/${delegateUid}`
          ),

      },


      assignmentsAsDelegate: {

        action:
          "delete_exact_paths",

        expectedCount:
          expectedAsDelegateCount,

        paths:
          uniqueAssignmentsAsDelegatePaths,

      },


      relatedInvites: {

        action:
          "delete_exact_paths",

        paths:
          relatedInviteIds.map(
            (inviteId) =>
              `scannerInvites/${inviteId}`
          ),

      },

    },


    ambassador: {

      agentAccount: {

        action:
          "delete_exact_paths",

        paths:
          ambassador
            ?.agentAccountExists === true
            ? [
              `agentAccounts/${cleanUid}`
            ]
            : [],

      },


      payoutProfile: {

        action:
          "delete_exact_paths",

        paths:
          ambassador
            ?.payoutProfileExists === true
            ? [
              `agentPayoutProfiles/${cleanUid}`
            ]
            : [],

      },


      sales: {

        action:
          "retain_financial_before_delete",

        paths:
          agentSaleIds.map(
            (ticketId) =>
              `agentSalesByUid/${cleanUid}/${ticketId}`
          ),

      },


      promoCodes: {

        action:
          "delete_exact_paths",

        paths:
          promoCodeIds.map(
            (promoCode) =>
              `promoCodes/${promoCode}`
          ),

      },

    },


    marketing: {

      consentRecord: {

        action:
          "withdraw_then_delete",

        paths:
          marketing
            ?.consentRecordExists === true
            ? [
              `marketingConsents/${cleanUid}`
            ]
            : [],

      },

    },

  };


  return {

    complete:
      delegateAssignmentMapComplete,

    truncated,

    assignmentsAsDelegateScanError,

    expectedAssignmentsAsDelegate:
      expectedAsDelegateCount,

    mappedAssignmentsAsDelegate:
      uniqueAssignmentsAsDelegatePaths
        .length,


    unresolvedRetention: {

      // We have not yet implemented financial classification/
      // retention for these products.

      // ADD — Only financially retained or unresolved SMD
      // records should continue to block deletion.
      saveMyDateOrders:
        Number(
          smdRetentionClassification
            ?.reviewRequired
            ?.count || 0
        ) +
        (
          crossProductFinancialArchiveVerified
            ? 0
            : Number(
              smdRetentionClassification
                ?.retainFinancial
                ?.count || 0
            )
        ),

      // ADD — Only financially retained or unresolved MSI QR
      // records should continue to block deletion.
      scannerEntitlements:
        Number(
          qrRetentionClassification
            ?.reviewRequired
            ?.count || 0
        ) +
        (
          crossProductFinancialArchiveVerified
            ? 0
            : Number(
              qrRetentionClassification
                ?.retainFinancial
                ?.count || 0
            )
        ),

      ambassadorSales:
        agentSaleIds.length,


      // Account deletion must revoke marketing and create
      // appropriate suppression/audit handling first.

      marketingConsent:
        marketing
          ?.consentRecordExists === true
          ? 1
          : 0,

    },


    operations,

  };
}


async function buildAccountDeletionPlan_(
  uid,
  inventoryResult = {}
) {

  const cleanUid =
    String(uid || "").trim();


  const inventory =
    inventoryResult
      ?.inventory || {};


  const coverage =
    inventoryResult
      ?.coverage || {};


  const classification =
    inventory
      ?.classification || {};


  const ticketClassification =
    classification
      ?.tickets || {};


  const promoClassification =
    classification
      ?.promoRequests || {};


  const dependentData =
    inventory
      ?.dependentData || {};


  const storage =
    dependentData
      ?.storage || {};


  const firestore =
    dependentData
      ?.firestore || {};


  const pdfJobs =
    dependentData
      ?.pdfJobs || {};


  const retention =
    inventory
      ?.retention || {};


  const archiveVerification =
    retention
      ?.retainedCommercialArchiveVerification ||
    {};

  // ADD — Re-verify the exact Google Drive objects while
  // building the deletion plan. Read-only and fail-closed.
  // Uses the SAME canonical verifier as inspectAccountDriveArtifacts.
    const driveVerification =
    await verifyAccountDriveArtifactsForPlan_(
      pdfJobs,

      accountSha256_(
        cleanUid
      )
    );


  const drivePdfFileIds =
    accountPlanUniqueStrings_(
      driveVerification
        ?.pdfFileIds
    ).sort();


  const driveShareMarkerIds =
    accountPlanUniqueStrings_(
      driveVerification
        ?.verifiedShareMarkerIds
    ).sort();


  // ADD — Exact, already-trashed direct children verified by the
  // canonical Drive safety verifier.
  const driveTrashedChildIds =
    accountPlanUniqueStrings_(
      driveVerification
        ?.verifiedTrashedChildIds
    ).sort();


  const driveTicketFolderIds =
    accountPlanUniqueStrings_(
      driveVerification
        ?.ticketFolderIds
    ).sort();


  const driveReferenceCount =
    Number(
      driveVerification
        ?.referenceCount || 0
    );


  const driveReferencedUniqueObjectCount =
    Number(
      driveVerification
        ?.inventoryUniqueObjectCount || 0
    );


  const driveUniqueObjectCount =
    Number(
      driveVerification
        ?.exactDeletionObjectCount || 0
    );


  // ADD — The Drive executor is enabled only in the two explicitly configured
  // MSI Firebase projects. Any accidental deployment elsewhere fails closed.
  const driveExecutorImplemented =
    !!ACCOUNT_DELETION_RUNTIME_BY_PROJECT_[
      String(
        firebaseProjectId ||
        ""
      ).trim()
    ];


  const crossProduct =
    await buildAccountCrossProductOperationMap_(
      cleanUid,
      inventory
    );


  const deleteTicketIds =
    accountPlanUniqueStrings_(
      ticketClassification
        ?.deleteOnly
        ?.ids
    );


  const retainFinancialTicketIds =
    accountPlanUniqueStrings_(
      ticketClassification
        ?.retainFinancial
        ?.ids
    );


  const reviewTicketIds =
    accountPlanUniqueStrings_(
      ticketClassification
        ?.reviewRequired
        ?.ids
    );


  const allTicketIds =
    accountPlanUniqueStrings_([
      ...deleteTicketIds,
      ...retainFinancialTicketIds,
      ...reviewTicketIds,
    ]);


  const promoDeleteIds =
    accountPlanUniqueStrings_(
      promoClassification
        ?.deletePersonal
        ?.ids
    );


  const promoAnonymizeIds =
    accountPlanUniqueStrings_(
      promoClassification
        ?.anonymize
        ?.ids
    );


  const promoReviewIds =
    accountPlanUniqueStrings_(
      promoClassification
        ?.reviewRequired
        ?.ids
    );


  const blockers = [];


  // ==========================================================
  // COVERAGE GUARDS
  // ==========================================================

  const requiredCoverage = [

    "coreUidOwnedRtdbData",

    "scannerCrossReferences",

    "ambassadorCrossReferences",

    "storageObjects",

    "ticketChildData",

    "checkinAuditHistory",

    "retainedCommercialArchive",

    "retainedCrossProductFinancialArchive",

  ];


  const missingCoverage =
    requiredCoverage.filter(
      (key) =>
        coverage?.[key] !== true
    );


  if (
    missingCoverage.length > 0
  ) {

    blockers.push({

      code:
        "INVENTORY_COVERAGE_INCOMPLETE",

      fields:
        missingCoverage,

    });

  }


  // ==========================================================
  // POLICY GUARDS
  // ==========================================================

  if (
    retention
      ?.legalHoldActive === true
  ) {

    blockers.push({

      code:
        "LEGAL_HOLD_ACTIVE",

      message:
        "A legal hold is active.",

    });

  }

  if (
    reviewTicketIds.length > 0
  ) {

    blockers.push({

      code:
        "TICKET_REVIEW_REQUIRED",

      count:
        reviewTicketIds.length,

    });

  }


  if (
    promoReviewIds.length > 0
  ) {

    blockers.push({

      code:
        "PROMO_REQUEST_REVIEW_REQUIRED",

      count:
        promoReviewIds.length,

    });

  }
  /*
    We should prevent future accounts with approved promo requests requiring anonymization 
    from becoming deletion-eligible before that anonymization workflow exists.
  */
  if (
    promoAnonymizeIds.length > 0
  ) {

    blockers.push({

      code:
        "PROMO_REQUEST_ANONYMIZATION_PENDING",

      count:
        promoAnonymizeIds.length,

    });

  }


  if (

    retainFinancialTicketIds.length > 0 &&

    archiveVerification
      ?.verified !== true

  ) {

    blockers.push({

      code:
        "FINANCIAL_ARCHIVE_NOT_VERIFIED",

      count:
        retainFinancialTicketIds.length,

    });

  }


  // ==========================================================
  // INVENTORY ERROR GUARDS
  // ==========================================================

  if (
    storage
      ?.queryError === true
  ) {

    blockers.push({

      code:
        "STORAGE_INVENTORY_ERROR",

    });

  }


  if (
    firestore
      ?.queryError === true
  ) {

    blockers.push({

      code:
        "FIRESTORE_INVENTORY_ERROR",

    });

  }


  if (

    storage
      ?.userUploads
      ?.truncated === true ||

    storage
      ?.ticketInvitationHtml
      ?.truncated === true ||

    storage
      ?.ticketReferencedImages
      ?.truncated === true ||

    pdfJobs
      ?.truncated === true ||

    crossProduct
      ?.truncated === true

  ) {

    blockers.push({

      code:
        "INVENTORY_TRUNCATED",

    });

  }


  // ==========================================================
  // ADD — GOOGLE DRIVE SAFETY GUARD
  //
  // Exact Drive objects are now independently re-verified.
  //
  // IMPORTANT:
  // Verification does NOT mean deletion has been implemented.
  // Until the dedicated Drive executor exists, accounts with
  // Drive artifacts remain intentionally ineligible.
  // ==========================================================

  if (
    driveVerification
      ?.inventoryConsistent !== true ||
    (
      driveReferenceCount > 0 &&
      driveVerification
        ?.safeForExactDeletion !== true
    )
  ) {
    blockers.push({
      code:
        "GOOGLE_DRIVE_ARTIFACTS_UNRESOLVED",

      count:
        driveUniqueObjectCount ||
        driveReferencedUniqueObjectCount ||
        driveReferenceCount,

      referenceCount:
        driveReferenceCount,

      referencedUniqueObjectCount:
        driveReferencedUniqueObjectCount,

      uniqueObjectCount:
        driveUniqueObjectCount,

      lookupErrorCount:
        Number(
          driveVerification
            ?.lookupErrorCount || 0
        ),

      unresolvedUnexpectedChildCount:
        Number(
          driveVerification
            ?.unresolvedUnexpectedChildCount || 0
        ),

      inventoryConsistent:
        driveVerification
          ?.inventoryConsistent === true,

      verified:
        driveVerification
          ?.verified === true,

      safeForExactDeletion:
        driveVerification
          ?.safeForExactDeletion === true,
    });
  }


  if (
    driveVerification
      ?.safeForExactDeletion === true &&
    driveUniqueObjectCount > 0 &&
    driveExecutorImplemented !== true
  ) {
    blockers.push({
      // ADD — Fail closed outside the dedicated PROD project.
      code:
        "GOOGLE_DRIVE_DELETION_EXECUTOR_PENDING",

      count:
        driveUniqueObjectCount,

      referenceCount:
        driveReferenceCount,

      referencedUniqueObjectCount:
        driveReferencedUniqueObjectCount,

      uniqueObjectCount:
        driveUniqueObjectCount,
    });
  }



  // ==========================================================
  // PHASE 2F2 — CROSS-PRODUCT SAFETY GUARDS
  // ==========================================================

  if (
    crossProduct
      ?.complete !== true
  ) {

    blockers.push({

      code:
        "CROSS_PRODUCT_OPERATION_MAP_INCOMPLETE",

      expectedAssignmentsAsDelegate:
        Number(
          crossProduct
            ?.expectedAssignmentsAsDelegate || 0
        ),

      mappedAssignmentsAsDelegate:
        Number(
          crossProduct
            ?.mappedAssignmentsAsDelegate || 0
        ),

      scanError:
        crossProduct
          ?.assignmentsAsDelegateScanError === true,

    });

  }


  if (
    Number(
      crossProduct
        ?.unresolvedRetention
        ?.saveMyDateOrders || 0
    ) > 0
  ) {

    blockers.push({

      code:
        "SMD_RETENTION_CLASSIFICATION_PENDING",

      count:
        Number(
          crossProduct
            ?.unresolvedRetention
            ?.saveMyDateOrders || 0
        ),

    });

  }


  if (
    Number(
      crossProduct
        ?.unresolvedRetention
        ?.scannerEntitlements || 0
    ) > 0
  ) {

    blockers.push({

      code:
        "QR_RETENTION_CLASSIFICATION_PENDING",

      count:
        Number(
          crossProduct
            ?.unresolvedRetention
            ?.scannerEntitlements || 0
        ),

    });

  }


  if (
    Number(
      crossProduct
        ?.unresolvedRetention
        ?.ambassadorSales || 0
    ) > 0
  ) {

    blockers.push({

      code:
        "AMBASSADOR_FINANCIAL_RETENTION_PENDING",

      count:
        Number(
          crossProduct
            ?.unresolvedRetention
            ?.ambassadorSales || 0
        ),

    });

  }


  if (
    Number(
      crossProduct
        ?.unresolvedRetention
        ?.marketingConsent || 0
    ) > 0
  ) {

    blockers.push({

      code:
        "MARKETING_WITHDRAWAL_WORKFLOW_PENDING",

      count:
        Number(
          crossProduct
            ?.unresolvedRetention
            ?.marketingConsent || 0
        ),

    });

  }



  // ==========================================================
  // STORAGE OBJECTS
  // ==========================================================

  const userUploadPaths =
    accountPlanUniqueStrings_(
      storage
        ?.userUploads
        ?.paths
    );


  const invitationHtmlPaths =
    accountPlanUniqueStrings_(
      storage
        ?.ticketInvitationHtml
        ?.existingPaths
    );


  const referencedImagePaths =
    accountPlanUniqueStrings_(
      storage
        ?.ticketReferencedImages
        ?.existingPaths
    );


  const pdfJobIds =
    accountPlanUniqueStrings_(
      pdfJobs?.ids
    );


  return {

    mode:
      "deletion_plan_only",

    destructive:
      false,

    writesPerformed:
      0,

    policyVersion:
      ACCOUNT_LIFECYCLE_POLICY_VERSION_,


    eligibleForDeletion:
      blockers.length === 0,


    blockers,


    counts: {

      tickets:
        allTicketIds.length,

      ticketsDeleteOnly:
        deleteTicketIds.length,

      ticketsRetainFinancialThenDeleteOperational:
        retainFinancialTicketIds.length,

      firestoreSubmissionAnchors:
        Number(
          firestore
            ?.submissionAnchors || 0
        ),

      storageUserUploads:
        Number(
          storage
            ?.userUploads
            ?.count || 0
        ),

      storageInvitationHtml:
        Number(
          storage
            ?.ticketInvitationHtml
            ?.existingCount || 0
        ),

      storageReferencedImages:
        Number(
          storage
            ?.ticketReferencedImages
            ?.existingCount || 0
        ),

      pdfJobs:
        Number(
          pdfJobs
            ?.count || 0
        ),

      // ADD — Distinguish raw Drive references, referenced
      // inventory objects, verified MSI share markers, and
      // the final exact deletion object count.
      googleDriveReferences:
        driveReferenceCount,

      googleDriveReferencedUniqueObjects:
        driveReferencedUniqueObjectCount,

      googleDriveShareMarkers:
        driveShareMarkerIds.length,

      // ADD
      googleDriveTrashedChildren:
        driveTrashedChildIds.length,

      googleDriveUniqueObjects:
        driveUniqueObjectCount,

      promoRequestsDeletePersonal:
        promoDeleteIds.length,

      promoRequestsAnonymize:
        promoAnonymizeIds.length,

    },


    operations: {

      // ======================================================
      // REALTIME DATABASE
      // ======================================================

      rtdb: {

        ticketRoots:
          allTicketIds.map(
            (ticketId) =>
              `tickets/${ticketId}`
          ),

        rsvpResponses:
          allTicketIds.map(
            (ticketId) =>
              `rsvpResponses/${ticketId}`
          ),

        rsvpOtp:
          allTicketIds.map(
            (ticketId) =>
              `rsvpOtp/${ticketId}`
          ),

        rsvpEmailCodes:
          allTicketIds.map(
            (ticketId) =>
              `rsvpEmailCodes/${ticketId}`
          ),

        checkins:
          allTicketIds.map(
            (ticketId) =>
              `checkins/${ticketId}`
          ),

        checkinLogs:
          allTicketIds.map(
            (ticketId) =>
              `checkinLogs/${ticketId}`
          ),

        pdfJobs:
          pdfJobIds.map(
            (jobId) =>
              `pdfJobs/${jobId}`
          ),

        promoRequestsDelete:
          promoDeleteIds.map(
            (requestId) =>
              `agentPromoRequests/${requestId}`
          ),

        promoRequestsAnonymize:
          promoAnonymizeIds.map(
            (requestId) =>
              `agentPromoRequests/${requestId}`
          ),


        accessScopes:
          crossProduct
            .operations
            .accessScopes,


        saveMyDate:
          crossProduct
            .operations
            .saveMyDate,


        msiQrCode:
          crossProduct
            .operations
            .msiQrCode,


        ambassador:
          crossProduct
            .operations
            .ambassador,


        marketing:
          crossProduct
            .operations
            .marketing,



      },


      // ======================================================
      // FIRESTORE
      // ======================================================

      firestore: {

        ticketSubmissions: {

          action:
            "delete_query_results",

          collection:
            "ticket_submissions",

          field:
            "ticketId",

          ticketIds:
            allTicketIds,

          expectedDocumentCount:
            Number(
              firestore
                ?.submissionAnchors || 0
            ),

        },


        retainedFinancialArchive: {

          action:
            "keep",

          collection:
            "accountRetentionFinancial",

          documents:
            retainFinancialTicketIds.map(
              (ticketId) =>
                `accountRetentionFinancial/${ticketId}`
            ),

          verified:
            archiveVerification
              ?.verified === true,

        },

      },


      // ======================================================
      // FIREBASE STORAGE
      // ======================================================

      storage: {

        bucketName:
          storage
            ?.bucketName || null,


        userUploads: {

          action:
            "delete_exact_objects",

          paths:
            userUploadPaths,

        },


        generatedInvitationHtml: {

          action:
            "delete_exact_objects",

          paths:
            invitationHtmlPaths,

        },


        ticketReferencedImages: {

          action:
            "delete_exact_objects",

          paths:
            referencedImagePaths,

        },

      },


      // ======================================================
      // ADD — GOOGLE DRIVE
      //
      // READ-ONLY PLAN MANIFEST.
      // No Drive deletion is performed by the planner.
      // ======================================================

      googleDrive: {
        action:
          driveUniqueObjectCount > 0
            ? "delete_exact_drive_objects"
            : "none",

        executorImplemented:
          driveExecutorImplemented,

        verified:
          driveVerification
            ?.verified === true,

        safeForExactDeletion:
          driveVerification
            ?.safeForExactDeletion === true,

        sourcePdfJobIds:
          pdfJobIds,

        pdfFiles: {
          action:
            "delete_exact_files",

          ids:
            drivePdfFileIds,
        },

        shareMarkers: {
          action:
            "delete_exact_verified_share_markers",

          ids:
            driveShareMarkerIds,
        },

        // ADD — Exact already-trashed direct children.
        trashedChildren: {
          action:
            "delete_exact_trashed_children",

          ids:
            driveTrashedChildIds,
        },

        ticketFolders: {
          action:
            "delete_exact_folders_after_files",

          ids:
            driveTicketFolderIds,
        },

        deleteOrder: [
          "pdfFiles",
          "shareMarkers",
          "trashedChildren",
          "ticketFolders",
        ],

        referenceCount:
          driveReferenceCount,

        referencedUniqueObjectCount:
          driveReferencedUniqueObjectCount,

        expectedUniqueObjectCount:
          driveUniqueObjectCount,

        verification: {
          expectedPdfCount:
            Number(
              driveVerification
                ?.expectedPdfCount || 0
            ),

          expectedShareMarkerCount:
            Number(
              driveVerification
                ?.expectedShareMarkerCount || 0
            ),

          // ADD
          expectedTrashedChildCount:
            Number(
              driveVerification
                ?.expectedTrashedChildCount || 0
            ),

          expectedFolderCount:
            Number(
              driveVerification
                ?.expectedFolderCount || 0
            ),

          existingPdfCount:
            Number(
              driveVerification
                ?.existingPdfCount || 0
            ),

          existingFolderCount:
            Number(
              driveVerification
                ?.existingFolderCount || 0
            ),

          pdfsInExpectedFolder:
            Number(
              driveVerification
                ?.pdfsInExpectedFolder || 0
            ),

          pdfParentScopeViolationCount:
            Number(
              driveVerification
                ?.pdfParentScopeViolationCount || 0
            ),

          lookupErrorCount:
            Number(
              driveVerification
                ?.lookupErrorCount || 0
            ),

          actualFolderChildCount:
            Number(
              driveVerification
                ?.actualFolderChildCount || 0
            ),

          unexpectedFolderChildCount:
            Number(
              driveVerification
                ?.unexpectedFolderChildCount || 0
            ),

          unexpectedSubfolderCount:
            Number(
              driveVerification
                ?.unexpectedSubfolderCount || 0
            ),

          missingExpectedFolderChildCount:
            Number(
              driveVerification
                ?.missingExpectedFolderChildCount || 0
            ),

          unresolvedUnexpectedChildCount:
            Number(
              driveVerification
                ?.unresolvedUnexpectedChildCount || 0
            ),

          inventoryConsistent:
            driveVerification
              ?.inventoryConsistent === true,

          safeForExactDeletion:
            driveVerification
              ?.safeForExactDeletion === true,
        },
      },


      // ======================================================
      // FIREBASE AUTH
      //
      // AUTH MUST ALWAYS BE LAST.
      // ======================================================

      auth: {

        action:
          "delete_firebase_auth_user_last",

        uidHash:
          cleanUid
            ? accountSha256_(
              cleanUid
            )
            : null,

        executeOnlyAfter: [

          "all operational deletions succeed",

          "retained financial archive re-verifies successfully",

        ],

      },

    },


    // ========================================================
    // CURRENT CROSS-PRODUCT INVENTORY
    //
    // Phase 2F2 will convert these summaries into exact paths.
    // ========================================================

    inventorySectionNames:
      Object.keys(
        inventory
      ).sort(),



    crossProductOperationMap: {

      complete:
        crossProduct
          ?.complete === true,

      truncated:
        crossProduct
          ?.truncated === true,

      expectedAssignmentsAsDelegate:
        Number(
          crossProduct
            ?.expectedAssignmentsAsDelegate || 0
        ),

      mappedAssignmentsAsDelegate:
        Number(
          crossProduct
            ?.mappedAssignmentsAsDelegate || 0
        ),

      unresolvedRetention:
        crossProduct
          ?.unresolvedRetention || {},

      operations:
        crossProduct
          ?.operations || {},

    },



    crossProductInventory: {

      saveMyDate:
        inventory
          ?.saveMyDate || null,

      msiQrCode:
        inventory
          ?.msiQrCode || null,

      ambassador:
        inventory
          ?.ambassador || null,

      marketing:
        inventory
          ?.marketing || null,

    },


    retain: {

      financialArchiveVerified:
        archiveVerification
          ?.verified === true,

      financialTicketIds:
        retainFinancialTicketIds,

    },


    note:
      "Read-only Phase 2F2 deletion plan. " +
      "Exact cross-product operational paths are mapped. " +
      "Accounts with unresolved SMD, QR, ambassador-financial, " +
      "or marketing-retention requirements remain blocked. " +
      "No deletion is enabled.",

  };
}



function accountDeletionPlanHash_(
  plan
) {

  const canonical =
    accountCanonicalizeForHash_(
      plan
    );

  return accountSha256_(
    JSON.stringify(
      canonical
    )
  );
}


async function verifyFrozenAccountRetentionArchive_(
  uid,
  frozenPlan = {}
) {

  const cleanUid =
    String(uid || "").trim();


  if (!cleanUid) {

    const err =
      new Error(
        "Missing authenticated UID for frozen retention verification."
      );

    err.statusCode = 401;

    throw err;
  }


  const expectedTicketIds =
    accountPlanUniqueStrings_(
      frozenPlan
        ?.retain
        ?.financialTicketIds
    );


  const expectedSet =
    new Set(
      expectedTicketIds
    );


  const sourceUidHash =
    accountSha256_(
      cleanUid
    );


  const fs =
    admin.firestore();


  let matchedCount = 0;
  let missingCount = 0;
  let conflictCount = 0;


  const missingTicketIds = [];
  const conflictTicketIds = [];


  for (
    const ticketId
    of expectedTicketIds
  ) {

    const snap =
      await fs
        .collection(
          "accountRetentionFinancial"
        )
        .doc(ticketId)
        .get();


    if (!snap.exists) {

      missingCount += 1;

      missingTicketIds.push(
        ticketId
      );

      continue;
    }


    const row =
      snap.data() || {};


    const storedRecordHash =
      String(
        row.recordHash || ""
      ).trim();


    const calculatedRecordHash =
      accountRetentionRecordHash_(
        row.record || {}
      );


    const metadataMatches =

      String(
        row.ticketId || ""
      ).trim() ===
      ticketId &&

      String(
        row.recordType || ""
      ).trim() ===
      "msi_invitation_financial" &&

      String(
        row.sourceUidHash || ""
      ).trim() ===
      sourceUidHash &&

      String(
        row.sourceProjectId || ""
      ).trim() ===
      firebaseProjectId &&

      String(
        row.policyVersion || ""
      ).trim() ===
      ACCOUNT_LIFECYCLE_POLICY_VERSION_ &&

      String(
        row.retentionStatus || ""
      ).trim() ===
      "retained_financial";


    const hashMatches =

      !!storedRecordHash &&

      storedRecordHash ===
      calculatedRecordHash;


    if (
      metadataMatches &&
      hashMatches
    ) {

      matchedCount += 1;

    } else {

      conflictCount += 1;

      conflictTicketIds.push(
        ticketId
      );
    }
  }


  const relatedSnap =
    await fs
      .collection(
        "accountRetentionFinancial"
      )
      .where(
        "sourceUidHash",
        "==",
        sourceUidHash
      )
      .get();


  const relatedMsiTicketIds =
    relatedSnap.docs

      .filter(
        (doc) => {

          const row =
            doc.data() || {};

          return String(
            row.recordType || ""
          ).trim() ===
            "msi_invitation_financial";
        }
      )

      .map(
        (doc) =>
          String(
            doc.id || ""
          ).trim()
      )

      .filter(Boolean);


  const unexpectedTicketIds =
    relatedMsiTicketIds.filter(
      (ticketId) =>
        !expectedSet.has(
          ticketId
        )
    );


  const unexpectedCount =
    unexpectedTicketIds.length;


  const verified =

    matchedCount ===
    expectedTicketIds.length &&

    missingCount === 0 &&

    conflictCount === 0 &&

    unexpectedCount === 0 &&

    relatedMsiTicketIds.length ===
    expectedTicketIds.length;


  return {

    verified,

    expectedCount:
      expectedTicketIds.length,

    matchedCount,

    missingCount,

    conflictCount,

    unexpectedCount,

    missingTicketIds:
      missingTicketIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),

    conflictTicketIds:
      conflictTicketIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),

    unexpectedTicketIds:
      unexpectedTicketIds.slice(
        0,
        ACCOUNT_INVENTORY_ID_LIMIT_
      ),

  };
}



async function resolveFrozenTicketSubmissionPaths_(
  frozenPlan = {}
) {

  const spec =
    frozenPlan
      ?.operations
      ?.firestore
      ?.ticketSubmissions ||
    {};


  if (
    spec.action !==
    "delete_query_results" ||

    spec.collection !==
    "ticket_submissions" ||

    spec.field !==
    "ticketId"
  ) {

    const err =
      new Error(
        "Frozen ticket-submission operation is invalid."
      );

    err.statusCode = 409;

    throw err;
  }


  const ticketIds =
    accountPlanUniqueStrings_(
      spec.ticketIds
    );


  const expectedDocumentCount =
    Number(
      spec.expectedDocumentCount || 0
    );


  if (
    expectedDocumentCount > 0 &&
    ticketIds.length === 0
  ) {

    const err =
      new Error(
        "Frozen ticket-submission plan has an invalid expected count."
      );

    err.statusCode = 409;

    throw err;
  }


  const fs =
    admin.firestore();


  const paths = [];

  const representedTicketIds =
    new Set();


  // Keep batches at 10 for compatibility with the
  // inventory logic already validated in DEV.

  for (
    let i = 0;
    i < ticketIds.length;
    i += 10
  ) {

    const chunk =
      ticketIds.slice(
        i,
        i + 10
      );


    if (
      chunk.length === 0
    ) {
      continue;
    }


    const snap =
      await fs
        .collection(
          "ticket_submissions"
        )
        .where(
          "ticketId",
          "in",
          chunk
        )
        .get();


    for (
      const doc
      of snap.docs
    ) {

      const row =
        doc.data() || {};


      const ticketId =
        String(
          row.ticketId || ""
        ).trim();


      if (
        !ticketIds.includes(
          ticketId
        )
      ) {

        const err =
          new Error(
            "Unexpected ticket_submissions record returned by frozen query."
          );

        err.statusCode = 409;

        throw err;
      }


      representedTicketIds.add(
        ticketId
      );


      paths.push(
        doc.ref.path
      );
    }
  }


  const uniquePaths =
    accountPlanUniqueStrings_(
      paths
    ).sort();


  if (
    uniquePaths.length !==
    expectedDocumentCount
  ) {

    const err =
      new Error(
        "Resolved ticket_submissions count does not match the frozen deletion plan."
      );

    err.statusCode = 409;

    throw err;
  }


  const missingTicketIds =
    ticketIds.filter(
      (ticketId) =>
        !representedTicketIds.has(
          ticketId
        )
    );


  if (
    missingTicketIds.length > 0
  ) {

    const err =
      new Error(
        "One or more frozen ticket IDs have no ticket_submissions anchor."
      );

    err.statusCode = 409;

    throw err;
  }


  return {

    paths:
      uniquePaths,

    expectedDocumentCount,

    ticketCount:
      ticketIds.length,

  };
}


function validateAccountDeletionFirestorePaths_(
  paths = []
) {

  for (
    const rawPath
    of paths
  ) {

    const path =
      String(
        rawPath || ""
      ).trim();


    const parts =
      path.split("/");


    if (

      parts.length !== 2 ||

      parts[0] !==
      "ticket_submissions" ||

      !parts[1] ||

      path.includes("..")

    ) {

      const err =
        new Error(
          `Unsafe account deletion Firestore path: ${path}`
        );

      err.statusCode = 409;

      throw err;
    }
  }


  return true;
}


async function accountExistingFirestorePaths_(
  paths = []
) {

  const fs =
    admin.firestore();


  const existingPaths = [];


  for (
    let i = 0;
    i < paths.length;
    i += 100
  ) {

    const chunk =
      paths.slice(
        i,
        i + 100
      );


    const refs =
      chunk.map(
        (path) =>
          fs.doc(path)
      );


    if (
      refs.length === 0
    ) {
      continue;
    }


    const snaps =
      await fs.getAll(
        ...refs
      );


    for (
      const snap
      of snaps
    ) {

      if (
        snap.exists
      ) {

        existingPaths.push(
          snap.ref.path
        );
      }
    }
  }


  return accountPlanUniqueStrings_(
    existingPaths
  ).sort();
}

async function accountExistingFirestorePaths_(
  paths = []
) {

  const fs =
    admin.firestore();


  const existingPaths = [];


  for (
    let i = 0;
    i < paths.length;
    i += 100
  ) {

    const chunk =
      paths.slice(
        i,
        i + 100
      );


    const refs =
      chunk.map(
        (path) =>
          fs.doc(path)
      );


    if (
      refs.length === 0
    ) {
      continue;
    }


    const snaps =
      await fs.getAll(
        ...refs
      );


    for (
      const snap
      of snaps
    ) {

      if (
        snap.exists
      ) {

        existingPaths.push(
          snap.ref.path
        );
      }
    }
  }


  return accountPlanUniqueStrings_(
    existingPaths
  ).sort();
}


function buildFrozenAccountStorageManifest_(
  uid,
  frozenPlan = {}
) {

  const cleanUid =
    String(uid || "").trim();


  if (!cleanUid) {

    const err =
      new Error(
        "Missing authenticated UID for Storage deletion."
      );

    err.statusCode = 401;

    throw err;
  }


  const storage =
    frozenPlan
      ?.operations
      ?.storage || {};


  const requireDeleteOperation =
    (operation, label) => {

      if (
        operation
          ?.action !==
        "delete_exact_objects"
      ) {

        const err =
          new Error(
            `Frozen Storage operation is invalid: ${label}`
          );

        err.statusCode = 409;

        throw err;
      }


      return accountPlanUniqueStrings_(
        operation?.paths
      ).sort();
    };


  const userUploads =
    requireDeleteOperation(
      storage?.userUploads,
      "userUploads"
    );


  const generatedInvitationHtml =
    requireDeleteOperation(
      storage?.generatedInvitationHtml,
      "generatedInvitationHtml"
    );


  const ticketReferencedImages =
    requireDeleteOperation(
      storage?.ticketReferencedImages,
      "ticketReferencedImages"
    );


  const allPaths =
    accountPlanUniqueStrings_([

      ...userUploads,

      ...generatedInvitationHtml,

      ...ticketReferencedImages,

    ]).sort();


  return {

    bucketName:
      String(
        storage?.bucketName || ""
      ).trim(),

    userUploads,

    generatedInvitationHtml,

    ticketReferencedImages,

    allPaths,

  };
}


function validateFrozenAccountStorageManifest_(
  uid,
  manifest = {}
) {

  const cleanUid =
    String(uid || "").trim();


  const expectedBucketName =
    String(
      bucket?.name || ""
    ).trim();


  const manifestBucketName =
    String(
      manifest?.bucketName || ""
    ).trim();


  if (
    manifestBucketName &&
    expectedBucketName &&
    manifestBucketName !==
    expectedBucketName
  ) {

    const err =
      new Error(
        "Frozen Storage bucket does not match the current Firebase project bucket."
      );

    err.statusCode = 409;

    throw err;
  }


  const validateBasicPath =
    (rawPath) => {

      const path =
        String(
          rawPath || ""
        ).trim();


      if (
        !path ||
        path.startsWith("/") ||
        path.endsWith("/") ||
        path.includes("..")
      ) {

        const err =
          new Error(
            `Unsafe account deletion Storage path: ${path}`
          );

        err.statusCode = 409;

        throw err;
      }


      return path;
    };


  const userPrefix =
    `private/customer-img-upld/${cleanUid}/`;


  for (
    const rawPath
    of manifest?.userUploads || []
  ) {

    const path =
      validateBasicPath(
        rawPath
      );


    if (
      !path.startsWith(
        userPrefix
      )
    ) {

      const err =
        new Error(
          `User-upload Storage path is outside the authenticated UID prefix: ${path}`
        );

      err.statusCode = 409;

      throw err;
    }
  }


  for (
    const rawPath
    of manifest
      ?.generatedInvitationHtml || []
  ) {

    const path =
      validateBasicPath(
        rawPath
      );


    if (
      !path.startsWith(
        "public/htmltmplts/"
      ) ||
      !path.includes(
        "/copyfolder/"
      )
    ) {

      const err =
        new Error(
          `Generated invitation Storage path is outside the allowed invitation-output location: ${path}`
        );

      err.statusCode = 409;

      throw err;
    }
  }


  for (
    const rawPath
    of manifest
      ?.ticketReferencedImages || []
  ) {

    const path =
      validateBasicPath(
        rawPath
      );


    const allowed =

      path.startsWith(
        userPrefix
      ) ||

      path.startsWith(
        "public/htmltmplts/"
      );


    if (!allowed) {

      const err =
        new Error(
          `Ticket-referenced Storage image path is outside the current safe deletion prefixes: ${path}`
        );

      err.statusCode = 409;

      throw err;
    }
  }


  return true;
}



async function accountExistingStoragePaths_(
  paths = []
) {

  const cleanPaths =
    accountPlanUniqueStrings_(
      paths
    ).sort();


  const existing = [];


  for (
    let i = 0;
    i < cleanPaths.length;
    i += 25
  ) {

    const chunk =
      cleanPaths.slice(
        i,
        i + 25
      );


    const results =
      await Promise.all(

        chunk.map(

          async (path) => {

            const [exists] =
              await bucket
                .file(path)
                .exists();


            return exists
              ? path
              : null;
          }

        )

      );


    for (
      const path
      of results
    ) {

      if (path) {
        existing.push(
          path
        );
      }
    }
  }


  return accountPlanUniqueStrings_(
    existing
  ).sort();
}



async function accountExistingRtdbPaths_(
  paths = []
) {

  const cleanPaths =
    accountPlanUniqueStrings_(
      paths
    ).sort();


  const existing = [];


  for (
    let i = 0;
    i < cleanPaths.length;
    i += 25
  ) {

    const chunk =
      cleanPaths.slice(
        i,
        i + 25
      );


    const results =
      await Promise.all(

        chunk.map(

          async (path) => {

            const snap =
              await rtdb
                .ref(path)
                .get();


            return snap.exists()
              ? path
              : null;
          }

        )

      );


    for (
      const path
      of results
    ) {

      if (path) {
        existing.push(
          path
        );
      }
    }
  }


  return accountPlanUniqueStrings_(
    existing
  ).sort();
}


async function verifyFrozenDeletionBeforeAuth_(
  uid,
  job = {}
) {

  const cleanUid =
    String(uid || "").trim();


  const frozenPlan =
    job?.executionPlan;


  if (
    !cleanUid ||
    !frozenPlan ||
    frozenPlan
      ?.eligibleForDeletion !== true
  ) {

    const err =
      new Error(
        "Frozen account deletion job is invalid."
      );

    err.statusCode = 409;

    throw err;
  }


  const storedPlanHash =
    String(
      job?.planHash || ""
    ).trim();


  const calculatedPlanHash =
    accountDeletionPlanHash_(
      frozenPlan
    );


  const planHashVerified =

    !!storedPlanHash &&

    storedPlanHash ===
    calculatedPlanHash;


  // ==========================================================
  // RTDB
  // ==========================================================

  const rtdbPaths =
    accountDeletionRtdbPathsFromPlan_(
      frozenPlan
    );


  validateAccountDeletionRtdbPaths_(
    rtdbPaths
  );


  const remainingRtdbPaths =
    await accountExistingRtdbPaths_(
      rtdbPaths
    );


  // ==========================================================
  // FIRESTORE
  // ==========================================================

  const firestorePaths =
    accountPlanUniqueStrings_(
      job
        ?.firestoreSubmissionDocPaths
    ).sort();


  validateAccountDeletionFirestorePaths_(
    firestorePaths
  );


  const expectedFirestoreCount =
    Number(
      frozenPlan
        ?.operations
        ?.firestore
        ?.ticketSubmissions
        ?.expectedDocumentCount || 0
    );


  const firestoreManifestVerified =

    firestorePaths.length ===
    expectedFirestoreCount;


  const calculatedFirestorePathHash =
    accountSha256_(
      JSON.stringify(
        firestorePaths
      )
    );


  const storedFirestorePathHash =
    String(
      job
        ?.firestoreSubmissionDocPathHash ||
      ""
    ).trim();


  const firestorePathHashVerified =

    !!storedFirestorePathHash &&

    calculatedFirestorePathHash ===
    storedFirestorePathHash;


  const remainingFirestorePaths =
    await accountExistingFirestorePaths_(
      firestorePaths
    );


  // ==========================================================
  // STORAGE
  // ==========================================================

  const storageManifest =
    job
      ?.storageDeletionManifest ||
    null;


  if (!storageManifest) {

    const err =
      new Error(
        "Frozen Storage deletion manifest is missing."
      );

    err.statusCode = 409;

    throw err;
  }


  validateFrozenAccountStorageManifest_(
    cleanUid,
    storageManifest
  );


  const calculatedStorageManifestHash =
    accountSha256_(

      JSON.stringify(

        accountCanonicalizeForHash_(
          storageManifest
        )

      )

    );


  const storedStorageManifestHash =
    String(
      job
        ?.storageDeletionManifestHash ||
      ""
    ).trim();


  const storageManifestHashVerified =

    !!storedStorageManifestHash &&

    calculatedStorageManifestHash ===
    storedStorageManifestHash;


  const storagePaths =
    accountPlanUniqueStrings_(
      storageManifest
        ?.allPaths
    ).sort();


  const remainingStoragePaths =
    await accountExistingStoragePaths_(
      storagePaths
    );


  // ==========================================================
  // RETENTION
  // ==========================================================

  const retentionVerification =
    await verifyFrozenAccountRetentionArchive_(
      cleanUid,
      frozenPlan
    );


  // ==========================================================
  // GOOGLE DRIVE
  // ==========================================================

  const driveVerification =
    await verifyFrozenAccountDriveDeleted_(
      frozenPlan
    );


  const driveClear =
    driveVerification
      ?.verified === true;


  // ==========================================================
  // RESULT
  // ==========================================================

  const verified =

    planHashVerified &&

    firestoreManifestVerified &&

    firestorePathHashVerified &&

    storageManifestHashVerified &&

    remainingRtdbPaths.length ===
    0 &&

    remainingFirestorePaths.length ===
    0 &&

    remainingStoragePaths.length ===
    0 &&

    retentionVerification
      ?.verified === true &&

    driveClear;


  return {

    verified,

    planHashVerified,

    firestoreManifestVerified,

    firestorePathHashVerified,

    storageManifestHashVerified,


    rtdb: {

      plannedCount:
        rtdbPaths.length,

      remainingCount:
        remainingRtdbPaths.length,

    },


    firestore: {

      plannedCount:
        firestorePaths.length,

      expectedCount:
        expectedFirestoreCount,

      remainingCount:
        remainingFirestorePaths.length,

    },


    storage: {

      plannedCount:
        storagePaths.length,

      remainingCount:
        remainingStoragePaths.length,

    },


    retention: {

      verified:
        retentionVerification
          ?.verified === true,

      expectedCount:
        retentionVerification
          ?.expectedCount || 0,

      matchedCount:
        retentionVerification
          ?.matchedCount || 0,

      missingCount:
        retentionVerification
          ?.missingCount || 0,

      conflictCount:
        retentionVerification
          ?.conflictCount || 0,

    },


    googleDrive: {

      plannedObjectCount:
        Number(
          driveVerification
            ?.plannedObjectCount || 0
        ),

      remainingObjectCount:
        Number(
          driveVerification
            ?.remainingObjectCount || 0
        ),

      lookupErrorCount:
        Number(
          driveVerification
            ?.lookupErrorCount || 0
        ),

      clear:
        driveClear,

    },

  };
}


// ============================================================================
// ADD — List every direct child, INCLUDING trashed children.
// Used only by the destructive Drive executor safety preflight.
// READ ONLY.
// ============================================================================
async function listAllAccountDriveFolderChildrenIncludingTrashed_(
  drive,
  folderId
) {
  const cleanFolderId =
    String(
      folderId || ""
    ).trim();


  if (!cleanFolderId) {
    return [];
  }


  // ADD — Resolve the Shared Drive that owns this exact ticket folder.
  //
  // includeItemsFromAllDrives alone is not sufficient for exhaustive
  // enumeration. files.list defaults to the user corpus unless the
  // Shared Drive corpus is selected explicitly.
  const folderResponse =
    await drive.files.get({
      fileId:
        cleanFolderId,

      fields:
        "id,driveId",

      supportsAllDrives:
        true,
    });


  const driveId =
    String(
      folderResponse
        ?.data
        ?.driveId || ""
    ).trim();


  // ADD — Account-deletion Drive folders must live in the MSI
  // Shared Drive. Fail closed rather than perform a partial search.
  if (!driveId) {
    const err =
      new Error(
        "Account-deletion ticket folder does not resolve to a Shared Drive."
      );

    err.statusCode = 409;

    throw err;
  }


  const children = [];
  let pageToken = null;


  do {
    const response =
      await drive.files.list({
        q:
          `'${cleanFolderId}' in parents`,

        // ADD — Search the complete owning Shared Drive, including
        // items that are not present in the Firebase identity's
        // default user corpus.
        corpora:
          "drive",

        driveId,

        spaces:
          "drive",

        fields:
          "nextPageToken,files(id,name,mimeType,parents,trashed,modifiedTime)",

        pageSize:
          1000,

        supportsAllDrives:
          true,

        includeItemsFromAllDrives:
          true,

        pageToken,
      });


    children.push(
      ...(
        Array.isArray(
          response?.data?.files
        )
          ? response.data.files
          : []
      )
    );


    pageToken =
      response?.data?.nextPageToken ||
      null;

  } while (pageToken);


  return children;
}

// ADD — Read-only GAS ticket-folder inventory.
//
// GAS runs as the Workspace Shared Drive Manager and can enumerate
// already-trashed Shared Drive children that are invisible to the
// Firebase Drive verification identity.
//
// This helper performs NO Drive writes.
// ADD — Bound each read-only Workspace inventory request. Large single GAS
// requests can finish execution but lose their JSON response at Google's
// response gateway. Twenty folders matches the existing Drive batch scale.
const ACCOUNT_DRIVE_INVENTORY_FOLDER_BATCH_SIZE_ = 20;


async function callAccountDeletionDriveGasInventory_({
  uidHash,
  ticketFolderIds,
}) {
  const accountDeletionRuntime =
    accountDeletionRuntimeConfig_();


  const folderIds =
    accountPlanUniqueStrings_(
      ticketFolderIds
    ).sort();


  if (folderIds.length === 0) {
    return {
      ok: true,
      destructive: false,
      environment:
        accountDeletionRuntime.environment,
      requestId: null,
      uidHash:
        String(uidHash || "").trim() || null,
      manifestHash: null,
      batchCount: 0,
      inventory: {
        folderCount: 0,
        childCount: 0,
        trashedChildCount: 0,
        folders: [],
      },
    };
  }


  const mergedFolders = [];
  let batchCount = 0;


  for (
    let offset = 0;
    offset < folderIds.length;
    offset += ACCOUNT_DRIVE_INVENTORY_FOLDER_BATCH_SIZE_
  ) {
    const batchFolderIds =
      folderIds.slice(
        offset,
        offset + ACCOUNT_DRIVE_INVENTORY_FOLDER_BATCH_SIZE_
      );


    const batchResponse =
      await callAccountDeletionDriveGasInventoryBatch_({
        uidHash,
        ticketFolderIds:
          batchFolderIds,
      });


    const batchFolders =
      Array.isArray(
        batchResponse
          ?.inventory
          ?.folders
      )
        ? batchResponse.inventory.folders
        : [];


    const returnedFolderIds =
      accountPlanUniqueStrings_(
        batchFolders.map(
          (row) => row?.folderId
        )
      ).sort();


    if (
      returnedFolderIds.length !==
        batchFolderIds.length ||
      returnedFolderIds.some(
        (folderId, index) =>
          folderId !== batchFolderIds[index]
      )
    ) {
      const err =
        new Error(
          `${accountDeletionRuntime.label} Drive read-only GAS inventory batch returned an incomplete folder set.`
        );

      err.statusCode = 502;

      throw err;
    }


    mergedFolders.push(
      ...batchFolders
    );

    batchCount += 1;
  }


  mergedFolders.sort(
    (a, b) =>
      String(a?.folderId || "")
        .localeCompare(
          String(b?.folderId || "")
        )
  );


  const childCount =
    mergedFolders.reduce(
      (sum, row) =>
        sum +
        (
          Array.isArray(row?.children)
            ? row.children.length
            : 0
        ),
      0
    );


  const trashedChildCount =
    mergedFolders.reduce(
      (sum, row) =>
        sum +
        (
          Array.isArray(row?.children)
            ? row.children.filter(
              (child) =>
                child?.trashed === true
            ).length
            : 0
        ),
      0
    );


  return {
    ok: true,
    destructive: false,
    environment:
      accountDeletionRuntime.environment,
    requestId: null,
    uidHash:
      String(uidHash || "").trim() || null,
    manifestHash: null,
    batchCount,
    inventory: {
      folderCount:
        mergedFolders.length,
      childCount,
      trashedChildCount,
      folders:
        mergedFolders,
    },
  };
}


// ADD — One bounded, independently authenticated GAS inventory request.
async function callAccountDeletionDriveGasInventoryBatch_({
  uidHash,
  ticketFolderIds,
}) {
  const accountDeletionRuntime =
    accountDeletionRuntimeConfig_();


  const endpoint =
    String(
      MSI_DRIVE_DELETE_GAS_URL.value() ||
      ""
    ).trim();


  if (
    !/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:\?.*)?$/i.test(
      endpoint
    )
  ) {
    const err =
      new Error(
        "MSI_DRIVE_DELETE_GAS_URL is missing or is not a deployed Apps Script /exec URL."
      );

    err.statusCode = 500;

    throw err;
  }


  const secret =
    String(
      MSI_DRIVE_DELETE_SECRET.value() ||
      ""
    );


  if (!secret) {
    const err =
      new Error(
        "MSI_DRIVE_DELETE_SECRET is not configured for read-only Drive inventory."
      );

    err.statusCode = 500;

    throw err;
  }


  const folderIds =
    accountPlanUniqueStrings_(
      ticketFolderIds
    ).sort();


  if (folderIds.length === 0) {
    return {
      ok: true,
      destructive: false,
      environment:
        accountDeletionRuntime.environment,
      inventory: {
        folderCount: 0,
        childCount: 0,
        trashedChildCount: 0,
        folders: [],
      },
    };
  }


  const requestShape = {
    ticketFolderIds:
      folderIds,
  };


  const manifestHash =
    accountSha256_(
      JSON.stringify(
        accountCanonicalizeForHash_(
          requestShape
        )
      )
    );


  const requestId =
    `acctdel-inv:${uidHash}:${manifestHash}`;


  let response;
  let responseText = "";
  let payload;
  let responseJsonParsed = false;


  const requestBody =
    JSON.stringify({
      action:
        "inventory_ticket_folders",

      environment:
        accountDeletionRuntime.environment,

      requestId,

      uidHash,

      manifestHash,

      ticketFolderIds:
        folderIds,

      secret,
    });


  // ADD — Apps Script can transiently return a gateway 404/5xx or an HTML
  // response even though the deployed /exec endpoint is healthy. The
  // inventory operation is read-only and idempotent, so retry it once.
  const retryableStatuses =
    new Set([
      404,
      408,
      429,
      500,
      502,
      503,
      504,
    ]);


  let lastRequestError = null;


  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const controller =
      new AbortController();


    const timer =
      setTimeout(
        () => controller.abort(),
        120_000
      );


    try {
      response =
        await fetch(
          endpoint,
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            redirect:
              "follow",

            signal:
              controller.signal,

            body:
              requestBody,
          }
        );


      responseText =
        await response.text();


      if (response.ok) {
        try {
          payload =
            JSON.parse(
              responseText
            );

          responseJsonParsed = true;

          break;
        } catch {
          lastRequestError =
            new Error(
              `${accountDeletionRuntime.label} Drive read-only GAS inventory returned non-JSON output.`
            );

          if (attempt === 2) {
            break;
          }
        }
      } else if (
        !retryableStatuses.has(
          response.status
        ) ||
        attempt === 2
      ) {
        break;
      } else {
        lastRequestError =
          new Error(
            `${accountDeletionRuntime.label} Drive read-only GAS inventory HTTP failure: ${response.status}`
          );
      }

    } catch (err) {
      lastRequestError = err;


      // ADD — A timeout already consumed most of the invocation budget.
      if (
        err?.name === "AbortError" ||
        attempt === 2
      ) {
        response = null;
        break;
      }
    } finally {
      clearTimeout(timer);
    }


    await new Promise(
      (resolve) => setTimeout(resolve, 1_000)
    );
  }


  if (!response) {
    const wrapped =
      new Error(
        `${accountDeletionRuntime.label} Drive read-only GAS inventory request failed: ${String(
          lastRequestError?.name === "AbortError"
            ? "request timed out"
            : lastRequestError?.message ||
              lastRequestError ||
              "unknown request failure"
        )}`
      );

    wrapped.statusCode = 502;

    throw wrapped;
  }


  if (!response.ok) {
    const err =
      new Error(
        `${accountDeletionRuntime.label} Drive read-only GAS inventory HTTP failure: ${response.status}`
      );

    err.statusCode = 502;

    throw err;
  }


  if (!responseJsonParsed) {
    const err =
      new Error(
        `${accountDeletionRuntime.label} Drive read-only GAS inventory returned non-JSON output.`
      );

    err.statusCode = 502;

    throw err;
  }


  if (
    !payload ||
    typeof payload !== "object"
  ) {
    const err =
      new Error(
        `${accountDeletionRuntime.label} Drive read-only GAS inventory returned an invalid response object.`
      );

    err.statusCode = 502;

    throw err;
  }


  if (payload.ok !== true) {
    const err =
      new Error(
        String(
          payload.error ||
          `${accountDeletionRuntime.label} Drive read-only GAS inventory failed.`
        )
      );

    err.statusCode = 502;

    throw err;
  }


  const inventory =
    payload.inventory;


  const responseContractValid =
    payload.destructive === false &&
    String(
      payload.environment || ""
    ) === accountDeletionRuntime.environment &&
    String(
      payload.requestId || ""
    ) === requestId &&
    String(
      payload.uidHash || ""
    ) === uidHash &&
    String(
      payload.manifestHash || ""
    ) === manifestHash &&
    inventory &&
    typeof inventory === "object" &&
    Array.isArray(
      inventory.folders
    );


  if (!responseContractValid) {
    const err =
      new Error(
        `${accountDeletionRuntime.label} Drive read-only GAS inventory response failed contract verification.`
      );

    err.statusCode = 502;

    throw err;
  }


  const returnedFolderIds =
    accountPlanUniqueStrings_(
      inventory.folders.map(
        (row) =>
          row?.folderId
      )
    ).sort();


  if (
    JSON.stringify(
      returnedFolderIds
    ) !==
    JSON.stringify(
      folderIds
    )
  ) {
    const err =
      new Error(
        `${accountDeletionRuntime.label} Drive read-only GAS inventory returned a different ticket-folder set.`
      );

    err.statusCode = 502;

    throw err;
  }


  return payload;
}


// ============================================================================
// ADD — PROD Google Apps Script Drive-deletion actuator client.
//
// Security properties:
// - Firebase derives every ID from the frozen plan.
// - GAS receives the same manifest hash and recomputes it independently.
// - The shared secret is bound only to executeAccountDeletionDrive.
// - GAS performs destructive Drive work; Firebase still verifies deletion
//   independently through the Google Drive API before state advancement.
// ============================================================================
function isIndeterminateAccountDeletionDriveGasError_(
  err
) {
  const status =
    Number(
      err?.statusCode ||
      err?.status ||
      0
    );


  const message =
    String(
      err?.message ||
      err ||
      ""
    );


  return (
    status === 502 &&
    /Drive deletion GAS (?:request failed|HTTP failure|returned non-JSON output)/i.test(
      message
    )
  );
}


async function callAccountDeletionDriveGas_({
  uidHash,
  manifestHash,
  manifest,
  preflightVerified = false,
  phase = "children",
  cursor = 0,
}) {
  const accountDeletionRuntime =
    accountDeletionRuntimeConfig_();


  const endpoint =
    String(
      MSI_DRIVE_DELETE_GAS_URL.value() ||
      ""
    ).trim();


  if (
    !/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:\?.*)?$/i.test(
      endpoint
    )
  ) {
    const err =
      new Error(
        "MSI_DRIVE_DELETE_GAS_URL is missing or is not a deployed Apps Script /exec URL."
      );

    err.statusCode = 500;
    throw err;
  }


  const secret =
    String(
      MSI_DRIVE_DELETE_SECRET.value() ||
      ""
    );


  if (!secret) {
    const err =
      new Error(
        "MSI_DRIVE_DELETE_SECRET is not configured for executeAccountDeletionDrive."
      );

    err.statusCode = 500;
    throw err;
  }


  const requestId =
    `acctdel:${uidHash}:${manifestHash}`;


  let response;
  let responseText = "";
  let payload;
  let responseJsonParsed = false;


  const requestBody =
    JSON.stringify({
      action:
        "delete_exact_manifest",
      environment:
        accountDeletionRuntime.environment,
      requestId,
      uidHash,
      manifestHash,
      preflightVerified:
        preflightVerified === true,
      phase:
        phase === "folders"
          ? "folders"
          : "children",
      cursor:
        Math.max(
          0,
          Math.floor(
            Number(cursor || 0)
          )
        ),
      pdfFileIds:
        manifest.pdfFileIds,

      shareMarkerIds:
        manifest.shareMarkerIds,

      // ADD — Exact frozen already-trashed direct children.
      trashedChildIds:
        manifest.trashedChildIds,

      ticketFolderIds:
        manifest.ticketFolderIds,

      secret,
    });


  // ADD — Apps Script can complete successfully while its response gateway
  // returns a transient 404/5xx. Retry the same idempotent batch once.
  const retryableStatuses =
    new Set([
      404,
      408,
      429,
      500,
      502,
      503,
      504,
    ]);


  let lastRequestError = null;


  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const controller =
      new AbortController();


    const timer =
      setTimeout(
        () => controller.abort(),
        130_000
      );


    try {
      response =
        await fetch(
          endpoint,
          {
            method: "POST",
            headers: {
              "Content-Type":
                "application/json",
            },
            redirect: "follow",
            signal:
              controller.signal,
            body:
              requestBody,
          }
        );


      responseText =
        await response.text();


      if (response.ok) {
        try {
          payload =
            JSON.parse(
              responseText
            );

          responseJsonParsed = true;

          break;
        } catch {
          // ADD — GAS may finish an idempotent persisted batch while its
          // response gateway returns HTTP 200 with transient HTML. Retry the
          // exact same request once; GAS treats already-missing IDs safely.
          lastRequestError =
            new Error(
              `${accountDeletionRuntime.label} Drive deletion GAS returned non-JSON output.`
            );

          if (attempt === 2) {
            break;
          }
        }
      } else if (
        !retryableStatuses.has(
          response.status
        ) ||
        attempt === 2
      ) {
        break;
      } else {
        lastRequestError =
          new Error(
            `${accountDeletionRuntime.label} Drive deletion GAS HTTP failure: ${response.status}`
          );
      }

    } catch (err) {
      lastRequestError = err;


      // ADD — A timeout already consumed most of this function invocation;
      // let the persisted cursor make the next browser call resume safely.
      if (
        err?.name === "AbortError" ||
        attempt === 2
      ) {
        response = null;
        break;
      }
    } finally {
      clearTimeout(timer);
    }


    await new Promise(
      (resolve) => setTimeout(resolve, 1_000)
    );
  }


  if (!response) {
    const wrapped =
      new Error(
        `${accountDeletionRuntime.label} Drive deletion GAS request failed: ${String(
          lastRequestError?.name === "AbortError"
            ? "request timed out"
            : lastRequestError?.message ||
              lastRequestError ||
              "unknown request failure"
        )}`
      );

    wrapped.statusCode = 502;
    throw wrapped;
  }


  if (!response.ok) {
    const err =
      new Error(
        `${accountDeletionRuntime.label} Drive deletion GAS HTTP failure: ${response.status}`
      );

    err.statusCode = 502;
    throw err;
  }


  if (!responseJsonParsed) {
    const err =
      new Error(
        `${accountDeletionRuntime.label} Drive deletion GAS returned non-JSON output.`
      );

    err.statusCode = 502;
    throw err;
  }


  if (
    !payload ||
    typeof payload !== "object"
  ) {
    const err =
      new Error(
        `${accountDeletionRuntime.label} Drive deletion GAS returned an invalid response object.`
      );

    err.statusCode = 502;
    throw err;
  }


  if (payload.ok === true) {
    const remainingObjectCount =
      Number(
        payload.remainingObjectCount ||
        0
      );


    const completionContractValid =
      payload.complete === false
        ? payload.retryable === true &&
          Number.isFinite(
            remainingObjectCount
          ) &&
          remainingObjectCount >= 0
        : remainingObjectCount === 0;


    const preflightOnly =
      payload.complete === false &&
      payload.preflightVerified === true &&
      String(payload.batchKind || "") ===
        "preflight" &&
      payload.destructive === false;


    const destructiveContractValid =
      payload.destructive === true ||
      preflightOnly;


    const phaseContractValid =
      payload.complete !== false ||
      [
        "children",
        "folders",
      ].includes(
        String(
          payload.nextPhase || ""
        )
      );


    const cursorContractValid =
      payload.complete !== false ||
      (
        Number.isFinite(
          Number(payload.nextCursor)
        ) &&
        Number(payload.nextCursor) >= 0
      );


    const responseContractValid =
      destructiveContractValid &&
      String(payload.environment || "") === accountDeletionRuntime.environment &&
      String(payload.requestId || "") === requestId &&
      String(payload.uidHash || "") === uidHash &&
      String(payload.manifestHash || "") === manifestHash &&
      Number(payload.plannedObjectCount || 0) ===
      manifest.allIds.length &&
      completionContractValid &&
      phaseContractValid &&
      cursorContractValid;


    if (!responseContractValid) {
      const err =
        new Error(
          `${accountDeletionRuntime.label} Drive deletion GAS success response failed contract verification.`
        );

      err.statusCode = 502;
      throw err;
    }
  }


  return payload;
}


// ============================================================================
// ADD — Frozen Google Drive deletion helpers.
//
// These helpers use ONLY the prepared/frozen deletion plan.
// They never rebuild the live account inventory after RTDB deletion begins.
// ============================================================================

function accountFrozenDriveManifestFromPlan_(
  frozenPlan = {}
) {
  const operation =
    frozenPlan
      ?.operations
      ?.googleDrive || {};


  const pdfFileIds =
    accountPlanUniqueStrings_(
      operation
        ?.pdfFiles
        ?.ids
    ).sort();


  const shareMarkerIds =
    accountPlanUniqueStrings_(
      operation
        ?.shareMarkers
        ?.ids
    ).sort();


  // ADD
  const trashedChildIds =
    accountPlanUniqueStrings_(
      operation
        ?.trashedChildren
        ?.ids
    ).sort();


  const ticketFolderIds =
    accountPlanUniqueStrings_(
      operation
        ?.ticketFolders
        ?.ids
    ).sort();


  const allIds =
    accountPlanUniqueStrings_([
      ...pdfFileIds,
      ...shareMarkerIds,
      ...trashedChildIds,
      ...ticketFolderIds,
    ]).sort();


  const rawCount =
    pdfFileIds.length +
    shareMarkerIds.length +
    trashedChildIds.length +
    ticketFolderIds.length;


  const expectedUniqueObjectCount =
    Number(
      operation
        ?.expectedUniqueObjectCount || 0
    );


  const planUniqueObjectCount =
    Number(
      frozenPlan
        ?.counts
        ?.googleDriveUniqueObjects || 0
    );


  const planShareMarkerCount =
    Number(
      frozenPlan
        ?.counts
        ?.googleDriveShareMarkers || 0
    );


  // ADD
  const planTrashedChildCount =
    Number(
      frozenPlan
        ?.counts
        ?.googleDriveTrashedChildren || 0
    );


  const expectedDeleteOrder = [
    "pdfFiles",
    "shareMarkers",
    "trashedChildren",
    "ticketFolders",
  ];


  const deleteOrder =
    Array.isArray(
      operation?.deleteOrder
    )
      ? operation.deleteOrder.map(
        (value) =>
          String(
            value || ""
          ).trim()
      )
      : [];


  const driveIdPattern =
    /^[A-Za-z0-9_-]{10,200}$/;


  const invalidIds =
    allIds.filter(
      (id) =>
        !driveIdPattern.test(id)
    );


  const valid =
    operation
      ?.executorImplemented === true &&
    operation
      ?.verified === true &&
    operation
      ?.safeForExactDeletion === true &&
    (
      allIds.length === 0
        ? operation?.action === "none"
        : operation?.action ===
        "delete_exact_drive_objects"
    ) &&
    operation
      ?.pdfFiles
      ?.action ===
    "delete_exact_files" &&
    operation
      ?.shareMarkers
      ?.action ===
    "delete_exact_verified_share_markers" &&
    operation
      ?.trashedChildren
      ?.action ===
    "delete_exact_trashed_children" &&
    operation
      ?.ticketFolders
      ?.action ===
    "delete_exact_folders_after_files" &&
    JSON.stringify(deleteOrder) ===
    JSON.stringify(expectedDeleteOrder) &&
    rawCount ===
    allIds.length &&
    expectedUniqueObjectCount ===
    allIds.length &&
    planUniqueObjectCount ===
    allIds.length &&
    planShareMarkerCount ===
    shareMarkerIds.length &&
    planTrashedChildCount ===
    trashedChildIds.length &&
    invalidIds.length === 0;


  if (!valid) {
    const err =
      new Error(
        "Frozen Google Drive deletion manifest is invalid or inconsistent."
      );

    err.statusCode = 409;
    throw err;
  }


  return {
    pdfFileIds,
    shareMarkerIds,

    // ADD
    trashedChildIds,

    ticketFolderIds,
    allIds,
    expectedUniqueObjectCount,
  };

}


function accountDriveDeletionManifestHash_(
  manifest = {}
) {
  return accountSha256_(
    JSON.stringify(
      accountCanonicalizeForHash_(
        manifest
      )
    )
  );
}


async function verifyFrozenAccountDriveBeforeDelete_(
  frozenPlan = {},
  {
    allowMissing = false,
  } = {}
) {
  const manifest =
    accountFrozenDriveManifestFromPlan_(
      frozenPlan
    );


  if (
    manifest.allIds.length === 0
  ) {
    return {
      safeForDeletion: true,
      allowMissing,
      plannedObjectCount: 0,
      missingObjectCount: 0,
      lookupErrorCount: 0,
      unexpectedChildCount: 0,
      parentScopeViolationCount: 0,
    };
  }


  const drive =
    await getDriveClientForPdf_();


  const folderIdSet =
    new Set(
      manifest.ticketFolderIds
    );


  const folderRows =
    await Promise.all(
      manifest.ticketFolderIds.map(
        (folderId) =>
          inspectAccountDriveArtifactId_(
            drive,
            folderId,
            "folder"
          )
      )
    );


  const existingFolderIdSet =
    new Set(
      folderRows
        .filter(
          (row) =>
            row.exists === true &&
            row.validType === true &&
            row.trashed !== true
        )
        .map(
          (row) =>
            String(
              row.id || ""
            ).trim()
        )
        .filter(Boolean)
    );


  const pdfRows =
    await Promise.all(
      manifest.pdfFileIds.map(
        (fileId) =>
          inspectAccountDriveArtifactId_(
            drive,
            fileId,
            "pdf"
          )
      )
    );


  const markerRows =
    await Promise.all(
      manifest.shareMarkerIds.map(
        (markerId) =>
          inspectAccountDriveTextMarker_(
            drive,
            markerId
          )
      )
    );


  // ADD — Independently re-read every exact frozen trashed child.
  //
  // This uses the Firebase Drive identity only for verification.
  // Firebase still does NOT perform the destructive Drive deletion.
  const trashedChildRows =
    await Promise.all(
      manifest.trashedChildIds.map(
        (objectId) =>
          inspectAccountDriveDeletionCapability_(
            drive,
            objectId,
            "trashed_child"
          )
      )
    );


  let missingObjectCount = 0;
  let lookupErrorCount = 0;
  let parentScopeViolationCount = 0;
  let invalidTypeOrMarkerCount = 0;


  for (
    const row
    of folderRows
  ) {
    if (
      row.exists === false
    ) {
      missingObjectCount += 1;
      continue;
    }

    if (
      row.exists !== true ||
      row.accessible === false
    ) {
      lookupErrorCount += 1;
      continue;
    }

    if (
      row.validType !== true
    ) {
      invalidTypeOrMarkerCount += 1;
      continue;
    }


    // ADD — On a retry, an exact frozen object may temporarily
    // still be visible as trashed while Drive finishes a prior
    // delete. It is safe to retry deletion of that exact ID.
    if (
      row.trashed === true &&
      allowMissing !== true
    ) {
      invalidTypeOrMarkerCount += 1;
    }
  }


  for (
    const row
    of pdfRows
  ) {
    if (
      row.exists === false
    ) {
      missingObjectCount += 1;
      continue;
    }

    if (
      row.exists !== true ||
      row.accessible === false
    ) {
      lookupErrorCount += 1;
      continue;
    }

    if (
      row.validType !== true
    ) {
      invalidTypeOrMarkerCount += 1;
      continue;
    }


    // ADD — Retry-safe handling for exact frozen IDs that are
    // temporarily reported as trashed after a prior delete call.
    if (
      row.trashed === true &&
      allowMissing !== true
    ) {
      invalidTypeOrMarkerCount += 1;
      continue;
    }


    const parents =
      accountPlanUniqueStrings_(
        Array.isArray(row.parents)
          ? row.parents
          : []
      );


    if (
      parents.length !== 1 ||
      !folderIdSet.has(
        parents[0]
      ) ||
      !existingFolderIdSet.has(
        parents[0]
      )
    ) {
      parentScopeViolationCount += 1;
    }
  }


  for (
    const row
    of markerRows
  ) {
    if (
      row?.exists === false
    ) {
      missingObjectCount += 1;
      continue;
    }


    if (
      row?.exists !== true ||
      row?.readable !== true
    ) {
      lookupErrorCount += 1;
      continue;
    }


    const metadata =
      row?.metadata || {};


    const name =
      String(
        metadata?.name || ""
      ).trim();


    const parents =
      accountPlanUniqueStrings_(
        Array.isArray(
          metadata?.parents
        )
          ? metadata.parents
          : []
      );


    const content =
      String(
        row?.content || ""
      ).trim();


    const markerValid =
      row?.readable === true &&
      row?.error == null &&
      /^__SHARED_TO_HOST__[A-Za-z0-9_.-]+$/.test(
        name
      ) &&
      String(
        metadata?.mimeType || ""
      ).trim() ===
      "text/plain" &&
      (
        metadata?.trashed !== true ||
        allowMissing === true
      ) &&
      Number(
        metadata?.size || 0
      ) > 0 &&
      Number(
        metadata?.size || 0
      ) <= 64 &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(
        content
      );


    if (!markerValid) {
      invalidTypeOrMarkerCount += 1;
      continue;
    }


    if (
      parents.length !== 1 ||
      !folderIdSet.has(
        parents[0]
      ) ||
      !existingFolderIdSet.has(
        parents[0]
      )
    ) {
      parentScopeViolationCount += 1;
    }
  }

  // ADD — Frozen trashed-child safety verification.
  //
  // Every object must:
  // - still be the exact frozen ID;
  // - still be trashed;
  // - not be a folder;
  // - have exactly one parent;
  // - remain directly parented by one frozen ticket folder.
  //
  // Missing IDs are accepted only during retry handling through
  // the existing allowMissing mechanism.
  for (
    const row
    of trashedChildRows
  ) {
    if (
      row?.exists === false
    ) {
      missingObjectCount += 1;
      continue;
    }


    if (
      row?.exists !== true ||
      row?.accessible === false
    ) {
      lookupErrorCount += 1;
      continue;
    }


    const mimeType =
      String(
        row?.mimeType || ""
      ).trim();


    if (
      row?.trashed !== true ||
      mimeType ===
      "application/vnd.google-apps.folder"
    ) {
      invalidTypeOrMarkerCount += 1;
      continue;
    }


    const parents =
      accountPlanUniqueStrings_(
        Array.isArray(
          row?.parents
        )
          ? row.parents
          : []
      );


    if (
      parents.length !== 1 ||
      !folderIdSet.has(
        parents[0]
      ) ||
      !existingFolderIdSet.has(
        parents[0]
      )
    ) {
      parentScopeViolationCount += 1;
    }
  }

  const allowedChildIdSet =
    new Set([
      ...manifest.pdfFileIds,
      ...manifest.shareMarkerIds,

      // ADD — Exact frozen already-trashed direct children.
      ...manifest.trashedChildIds,
    ]);


  let unexpectedChildCount = 0;


  for (
    const folderRow
    of folderRows
  ) {
    if (
      folderRow.exists !== true ||
      folderRow.validType !== true ||
      folderRow.trashed === true
    ) {
      continue;
    }


    const children =
      await listAllAccountDriveFolderChildrenIncludingTrashed_(
        drive,
        folderRow.id
      );


    unexpectedChildCount +=
      children.filter(
        (child) =>
          !allowedChildIdSet.has(
            String(
              child?.id || ""
            ).trim()
          )
      ).length;
  }


  const missingAllowed =
    allowMissing === true ||
    missingObjectCount === 0;


  const safeForDeletion =
    missingAllowed &&
    lookupErrorCount === 0 &&
    parentScopeViolationCount === 0 &&
    invalidTypeOrMarkerCount === 0 &&
    unexpectedChildCount === 0;


  return {
    safeForDeletion,
    allowMissing,
    plannedObjectCount:
      manifest.allIds.length,
    missingObjectCount,
    lookupErrorCount,
    parentScopeViolationCount,
    invalidTypeOrMarkerCount,
    unexpectedChildCount,
  };
}


async function inspectAccountDriveObjectExistence_(
  drive,
  objectId
) {
  const cleanId =
    String(
      objectId || ""
    ).trim();


  try {
    const response =
      await drive.files.get({
        fileId:
          cleanId,
        fields:
          "id,mimeType,trashed",
        supportsAllDrives:
          true,
      });


    const row =
      response?.data || {};


    return {
      id:
        cleanId,
      exists:
        true,
      trashed:
        row.trashed === true,
      mimeType:
        String(
          row.mimeType || ""
        ).trim() || null,
      status:
        200,
      error:
        null,
    };

  } catch (err) {
    const status =
      Number(
        err?.code ||
        err?.response?.status ||
        0
      );


    return {
      id:
        cleanId,
      exists:
        status === 404
          ? false
          : null,
      trashed:
        null,
      mimeType:
        null,
      status:
        status || null,
      error:
        status === 404
          ? null
          : String(
            err?.message ||
            err ||
            "Drive lookup failed."
          ).slice(
            0,
            1000
          ),
    };
  }
}



// ============================================================================
// ADD — Bounded Drive read-after-delete settling helpers.
//
// Google Drive can briefly return stale metadata/list results immediately
// after a successful delete call. These helpers NEVER weaken the deletion
// requirement: success still requires the exact frozen IDs to become missing
// (404) and every frozen ticket folder to enumerate zero direct children.
// ============================================================================
function accountDeletionSleep_(
  ms
) {
  return new Promise(
    (resolve) =>
      setTimeout(
        resolve,
        Math.max(
          0,
          Number(ms || 0)
        )
      )
  );
}


async function waitForAccountDriveObjectsMissing_(
  drive,
  objectIds,
  {
    timeoutMs = 60_000,
    intervalMs = 2_000,
  } = {}
) {
  const ids =
    accountPlanUniqueStrings_(
      objectIds
    ).sort();


  if (ids.length === 0) {
    return {
      settled: true,
      plannedObjectCount: 0,
      remainingObjectCount: 0,
      remainingTrashedObjectCount: 0,
      lookupErrorCount: 0,
      remainingObjectIds: [],
      lookupErrorIds: [],
      waitedMs: 0,
    };
  }


  const startedAt =
    Date.now();


  let lastRows = [];


  while (true) {
    lastRows =
      await Promise.all(
        ids.map(
          (objectId) =>
            inspectAccountDriveObjectExistence_(
              drive,
              objectId
            )
        )
      );


    const remainingRows =
      lastRows.filter(
        (row) =>
          row.exists === true
      );


    const lookupErrorRows =
      lastRows.filter(
        (row) =>
          row.exists === null
      );


    if (
      remainingRows.length === 0 &&
      lookupErrorRows.length === 0
    ) {
      return {
        settled: true,
        plannedObjectCount:
          ids.length,
        remainingObjectCount: 0,
        remainingTrashedObjectCount: 0,
        lookupErrorCount: 0,
        remainingObjectIds: [],
        lookupErrorIds: [],
        waitedMs:
          Date.now() -
          startedAt,
      };
    }


    const waitedMs =
      Date.now() -
      startedAt;


    if (
      waitedMs >=
      Number(timeoutMs || 0)
    ) {
      return {
        settled: false,
        plannedObjectCount:
          ids.length,
        remainingObjectCount:
          remainingRows.length,
        remainingTrashedObjectCount:
          remainingRows.filter(
            (row) =>
              row.trashed === true
          ).length,
        lookupErrorCount:
          lookupErrorRows.length,
        remainingObjectIds:
          remainingRows.map(
            (row) =>
              row.id
          ),
        lookupErrorIds:
          lookupErrorRows.map(
            (row) =>
              row.id
          ),
        waitedMs,
      };
    }


    await accountDeletionSleep_(
      intervalMs
    );
  }
}


async function waitForAccountDriveFoldersEmpty_(
  drive,
  folderIds,
  {
    timeoutMs = 60_000,
    intervalMs = 2_000,
  } = {}
) {
  const ids =
    accountPlanUniqueStrings_(
      folderIds
    ).sort();


  if (ids.length === 0) {
    return {
      settled: true,
      folderCount: 0,
      remainingChildCount: 0,
      remainingTrashedChildCount: 0,
      foldersWithChildren: [],
      waitedMs: 0,
    };
  }


  const startedAt =
    Date.now();


  let lastStates = [];


  while (true) {
    lastStates =
      await Promise.all(
        ids.map(
          async (folderId) => {
            const children =
              await listAllAccountDriveFolderChildrenIncludingTrashed_(
                drive,
                folderId
              );


            return {
              folderId,
              children,
            };
          }
        )
      );


    const foldersWithChildren =
      lastStates.filter(
        (row) =>
          row.children.length > 0
      );


    if (
      foldersWithChildren.length === 0
    ) {
      return {
        settled: true,
        folderCount:
          ids.length,
        remainingChildCount: 0,
        remainingTrashedChildCount: 0,
        foldersWithChildren: [],
        waitedMs:
          Date.now() -
          startedAt,
      };
    }


    const waitedMs =
      Date.now() -
      startedAt;


    if (
      waitedMs >=
      Number(timeoutMs || 0)
    ) {
      const remainingChildren =
        foldersWithChildren.flatMap(
          (row) =>
            row.children.map(
              (child) => ({
                folderId:
                  row.folderId,
                id:
                  String(
                    child?.id || ""
                  ).trim(),
                trashed:
                  child?.trashed === true,
              })
            )
        );


      return {
        settled: false,
        folderCount:
          ids.length,
        remainingChildCount:
          remainingChildren.length,
        remainingTrashedChildCount:
          remainingChildren.filter(
            (row) =>
              row.trashed === true
          ).length,
        foldersWithChildren:
          foldersWithChildren.map(
            (row) => ({
              folderId:
                row.folderId,
              remainingChildCount:
                row.children.length,
              remainingChildIds:
                row.children.map(
                  (child) =>
                    String(
                      child?.id || ""
                    ).trim()
                ).filter(Boolean),
            })
          ),
        waitedMs,
      };
    }


    await accountDeletionSleep_(
      intervalMs
    );
  }
}


// ============================================================================
// ADD — Read-only Drive deletion-capability diagnostic for frozen objects.
//
// This does NOT modify Drive. It tells us whether the Cloud Function's current
// Drive identity is actually allowed to permanently delete each frozen object.
// ============================================================================
async function inspectAccountDriveDeletionCapability_(
  drive,
  objectId,
  expectedKind
) {
  const cleanId =
    String(
      objectId || ""
    ).trim();


  try {
    const response =
      await drive.files.get({
        fileId:
          cleanId,
        fields:
          "id,name,mimeType,parents,trashed,ownedByMe,driveId," +
          "capabilities(canDelete,canTrash,canRemoveChildren,canDeleteChildren)",
        supportsAllDrives:
          true,
      });


    const row =
      response?.data || {};


    const capabilities =
      row?.capabilities || {};


    return {
      id:
        cleanId,
      expectedKind:
        String(expectedKind || "").trim() || null,
      exists:
        true,
      accessible:
        true,
      name:
        String(row?.name || "").trim() || null,
      mimeType:
        String(row?.mimeType || "").trim() || null,
      parents:
        Array.isArray(row?.parents)
          ? row.parents.map(
            (parentId) =>
              String(parentId || "").trim()
          ).filter(Boolean)
          : [],
      trashed:
        row?.trashed === true,
      ownedByMe:
        row?.ownedByMe === true,
      driveId:
        String(row?.driveId || "").trim() || null,
      capabilities: {
        canDelete:
          capabilities?.canDelete === true,
        canTrash:
          capabilities?.canTrash === true,
        canRemoveChildren:
          capabilities?.canRemoveChildren === true,
        canDeleteChildren:
          capabilities?.canDeleteChildren === true,
      },
      status:
        200,
      error:
        null,
    };

  } catch (err) {
    const status =
      Number(
        err?.code ||
        err?.response?.status ||
        0
      );


    return {
      id:
        cleanId,
      expectedKind:
        String(expectedKind || "").trim() || null,
      exists:
        status === 404
          ? false
          : null,
      accessible:
        false,
      name:
        null,
      mimeType:
        null,
      parents:
        [],
      trashed:
        null,
      ownedByMe:
        null,
      driveId:
        null,
      capabilities: {
        canDelete: false,
        canTrash: false,
        canRemoveChildren: false,
        canDeleteChildren: false,
      },
      status:
        status || null,
      error:
        status === 404
          ? null
          : String(
            err?.message ||
            err ||
            "Drive capability lookup failed."
          ).slice(0, 1000),
    };
  }
}


async function verifyFrozenAccountDriveDeleted_(
  frozenPlan = {}
) {
  const manifest =
    accountFrozenDriveManifestFromPlan_(
      frozenPlan
    );


  if (
    manifest.allIds.length === 0
  ) {
    return {
      verified: true,
      plannedObjectCount: 0,
      remainingObjectCount: 0,
      lookupErrorCount: 0,
      remainingObjectIds: [],
      lookupErrorIds: [],
    };
  }


  const drive =
    await getDriveClientForPdf_();


  const rows =
    await Promise.all(
      manifest.allIds.map(
        (objectId) =>
          inspectAccountDriveObjectExistence_(
            drive,
            objectId
          )
      )
    );


  const remainingObjectIds =
    rows
      .filter(
        (row) =>
          row.exists === true
      )
      .map(
        (row) =>
          row.id
      );


  const lookupErrorIds =
    rows
      .filter(
        (row) =>
          row.exists === null
      )
      .map(
        (row) =>
          row.id
      );


  const remainingTrashedObjectCount =
    rows.filter(
      (row) =>
        row.exists === true &&
        row.trashed === true
    ).length;


  return {
    verified:
      remainingObjectIds.length === 0 &&
      lookupErrorIds.length === 0,
    plannedObjectCount:
      manifest.allIds.length,
    remainingObjectCount:
      remainingObjectIds.length,
    remainingTrashedObjectCount,
    lookupErrorCount:
      lookupErrorIds.length,
    remainingObjectIds,
    lookupErrorIds,
  };
}


async function deleteAccountDriveObjectById_(
  drive,
  objectId
) {
  const cleanId =
    String(
      objectId || ""
    ).trim();


  try {
    await drive.files.delete({
      fileId:
        cleanId,
      supportsAllDrives:
        true,
    });


    return {
      id:
        cleanId,
      deleted:
        true,
      alreadyMissing:
        false,
    };

  } catch (err) {
    const status =
      Number(
        err?.code ||
        err?.response?.status ||
        0
      );


    if (
      status === 404
    ) {
      return {
        id:
          cleanId,
        deleted:
          false,
        alreadyMissing:
          true,
      };
    }


    throw err;
  }
}


function accountDeletionRtdbPathsFromPlan_(
  plan = {}
) {

  const operations =
    plan
      ?.operations
      ?.rtdb || {};


  const paths = [];


  const addPaths =
    (values) => {

      if (
        !Array.isArray(values)
      ) {
        return;
      }

      for (
        const value
        of values
      ) {

        const path =
          String(
            value || ""
          ).trim();

        if (path) {
          paths.push(
            path
          );
        }
      }
    };


  const addDeleteOperation =
    (operation) => {

      if (
        operation
          ?.action !==
        "delete_exact_paths"
      ) {
        return;
      }

      addPaths(
        operation?.paths
      );
    };


  // ==========================================================
  // MSI CORE
  // ==========================================================

  addPaths(
    operations.ticketRoots
  );

  addPaths(
    operations.rsvpResponses
  );

  addPaths(
    operations.rsvpOtp
  );

  addPaths(
    operations.rsvpEmailCodes
  );

  addPaths(
    operations.checkins
  );

  addPaths(
    operations.checkinLogs
  );

  addPaths(
    operations.pdfJobs
  );

  addPaths(
    operations.promoRequestsDelete
  );


  // IMPORTANT:
  //
  // promoRequestsAnonymize is intentionally NOT included.
  // Those records require an anonymization workflow,
  // not deletion.


  // ==========================================================
  // ACCESS
  // ==========================================================

  addDeleteOperation(
    operations.accessScopes
  );


  // ==========================================================
  // SAVE MY DATE
  // ==========================================================

  addDeleteOperation(
    operations
      ?.saveMyDate
      ?.orders
  );

  addDeleteOperation(
    operations
      ?.saveMyDate
      ?.uidIndexes
  );

  addDeleteOperation(
    operations
      ?.saveMyDate
      ?.responses
  );


  // ==========================================================
  // MSI QR CODE
  // ==========================================================

  addDeleteOperation(
    operations
      ?.msiQrCode
      ?.entitlements
  );

  addDeleteOperation(
    operations
      ?.msiQrCode
      ?.assignmentsOwned
  );

  addDeleteOperation(
    operations
      ?.msiQrCode
      ?.assignmentsAsDelegate
  );

  addDeleteOperation(
    operations
      ?.msiQrCode
      ?.relatedInvites
  );


  // ==========================================================
  // AMBASSADOR OPERATIONAL RECORDS
  //
  // agentSalesByUid is deliberately excluded because
  // financial ambassador records require retention handling.
  // ==========================================================

  addDeleteOperation(
    operations
      ?.ambassador
      ?.agentAccount
  );

  addDeleteOperation(
    operations
      ?.ambassador
      ?.payoutProfile
  );

  addDeleteOperation(
    operations
      ?.ambassador
      ?.promoCodes
  );


  // ==========================================================
  // MARKETING
  //
  // Deliberately excluded here.
  //
  // Marketing consent requires withdrawal + suppression/audit
  // handling before removal. Accounts containing consent are
  // currently blocked from deletion eligibility.
  // ==========================================================


  return accountPlanUniqueStrings_(
    paths
  ).sort();
}


/*
This prevents the executor from accepting an unexpected RTDB root even if something malformed somehow entered the frozen plan.
*/

function validateAccountDeletionRtdbPaths_(
  paths = []
) {

  const allowedRoots =
    new Set([

      "tickets",

      "rsvpResponses",

      "rsvpOtp",

      "rsvpEmailCodes",

      "checkins",

      "checkinLogs",

      "pdfJobs",

      "agentPromoRequests",

      "accessScopes",

      "saveMyDateOrders",

      "saveMyDateOrdersByUid",

      "saveMyDateResponses",

      "scannerEntitlements",

      "scannerAssignments",

      "scannerInvites",

      "agentAccounts",

      "agentPayoutProfiles",

      "promoCodes",

    ]);


  for (
    const rawPath
    of paths
  ) {

    const path =
      String(
        rawPath || ""
      ).trim();


    if (
      !path ||
      path.startsWith("/") ||
      path.endsWith("/") ||
      path.includes("..")
    ) {

      const err =
        new Error(
          `Unsafe account deletion RTDB path: ${path}`
        );

      err.statusCode = 409;

      throw err;
    }


    const root =
      path.split("/")[0];


    if (
      !allowedRoots.has(
        root
      )
    ) {

      const err =
        new Error(
          `RTDB deletion root is not allowlisted: ${root}`
        );

      err.statusCode = 409;

      throw err;
    }
  }


  return true;
}



async function requireRecentAccountAuth_(
  req,
  maxAgeSeconds = 900
) {

  const authorization =
    String(
      req.headers.authorization || ""
    ).trim();


  if (
    !authorization.startsWith(
      "Bearer "
    )
  ) {

    const err =
      new Error(
        "Missing Authorization Bearer token."
      );

    err.statusCode = 401;

    throw err;
  }


  const idToken =
    authorization
      .slice(7)
      .trim();


  if (!idToken) {

    const err =
      new Error(
        "Missing Firebase Auth token."
      );

    err.statusCode = 401;

    throw err;
  }


  const decoded =
    await admin
      .auth()
      .verifyIdToken(
        idToken
      );


  const uid =
    String(
      decoded?.uid ||
      decoded?.sub ||
      ""
    ).trim();


  if (!uid) {

    const err =
      new Error(
        "Firebase Auth token does not contain a UID."
      );

    err.statusCode = 401;

    throw err;
  }


  const authTime =
    Number(
      decoded?.auth_time || 0
    );


  const nowSeconds =
    Math.floor(
      Date.now() / 1000
    );


  const authAgeSeconds =
    authTime > 0
      ? Math.max(
        0,
        nowSeconds - authTime
      )
      : Number.POSITIVE_INFINITY;


  if (
    !Number.isFinite(
      authAgeSeconds
    ) ||
    authAgeSeconds >
    maxAgeSeconds
  ) {

    const err =
      new Error(
        "Recent authentication is required before account deletion."
      );

    err.statusCode = 401;
    err.code =
      "auth/recent-login-required";

    throw err;
  }


  return {

    uid,

    authTime,

    authAgeSeconds,

  };
}




async function prepareAccountDeletionJob_(
  uid,
  plan
) {

  const cleanUid =
    String(uid || "").trim();


  if (!cleanUid) {

    const err =
      new Error(
        "Missing authenticated UID."
      );

    err.statusCode = 401;

    throw err;
  }


  if (
    !plan ||
    plan.mode !==
    "deletion_plan_only" ||
    plan.destructive !== false ||
    plan.eligibleForDeletion !== true ||
    !Array.isArray(
      plan.blockers
    ) ||
    plan.blockers.length !== 0
  ) {

    const err =
      new Error(
        "Account deletion plan is not eligible for preparation."
      );

    err.statusCode = 409;

    throw err;
  }


  const uidHash =
    accountSha256_(
      cleanUid
    );


  const planHash =
    accountDeletionPlanHash_(
      plan
    );


  const fs =
    admin.firestore();


  const docRef =
    fs
      .collection(
        "accountDeletionJobs"
      )
      .doc(uidHash);

  const {
    docRef: lifecycleLockRef
  } =
    accountLifecycleLockRef_(
      cleanUid
    );


  const now =
    Date.now();


  const outcome =
    await fs.runTransaction(
      async (tx) => {



        // The deletion job may only be frozen while the account-level
        // deletion write lock is active. Reading the lock and job in the
        // same Firestore transaction prevents an unlock/job-create race.
        const lifecycleLockSnap =
          await tx.get(
            lifecycleLockRef
          );


        if (!lifecycleLockSnap.exists) {

          const err =
            new Error(
              "Account deletion write lock is required before preparing the deletion job."
            );

          err.statusCode = 409;
          err.code =
            "account/deletion-lock-required";

          throw err;
        }


        const lifecycleLock =
          lifecycleLockSnap.data() || {};


        if (
          String(
            lifecycleLock.sourceUidHash ||
            ""
          ).trim() !== uidHash ||
          String(
            lifecycleLock.sourceProjectId ||
            ""
          ).trim() !==
          firebaseProjectId ||
          lifecycleLock.writeLocked !== true ||
          String(
            lifecycleLock.state ||
            ""
          ).trim() !==
          ACCOUNT_LIFECYCLE_LOCK_STATE_DELETION_
        ) {

          const err =
            new Error(
              "Account deletion write lock verification failed."
            );

          err.statusCode = 409;
          err.code =
            "account/deletion-lock-invalid";

          throw err;
        }


        const snap =
          await tx.get(
            docRef
          );



        if (snap.exists) {

          const existing =
            snap.data() || {};


          const existingStatus =
            String(
              existing.status || ""
            ).trim();


          const existingPlanHash =
            String(
              existing.planHash || ""
            ).trim();


          if (
            existingStatus ===
            "prepared" &&
            existingPlanHash ===
            planHash
          ) {

            return {
              state:
                "existing",

              created:
                false,
            };
          }


          if (
            [
              "executing",
              "executing_rtdb",
              "rtdb_deleted",
              "executing_firestore",
              "firestore_deleted",
              "executing_storage",
              "storage_deleted",
              "executing_drive",
              "drive_deleted",
              "auth_deleting",
              "operational_deleted",
              "auth_pending",
              "completed",
            ].includes(
              existingStatus
            )
          ) {

            const err =
              new Error(
                "An account deletion job already exists in a later lifecycle state."
              );

            err.statusCode = 409;

            throw err;
          }


          const err =
            new Error(
              "A different prepared deletion plan already exists."
            );

          err.statusCode = 409;

          throw err;
        }


        tx.set(
          docRef,
          {

            schemaVersion: 1,

            policyVersion:
              ACCOUNT_LIFECYCLE_POLICY_VERSION_,

            sourceProjectId:
              firebaseProjectId,

            sourceUidHash:
              uidHash,

            planHash,

            status:
              "prepared",

            destructive:
              false,

            createdAt:
              now,

            updatedAt:
              now,

            executionStartedAt:
              null,

            operationalDeletedAt:
              null,

            authDeletedAt:
              null,

            completedAt:
              null,


            summary: {

              tickets:
                Number(
                  plan
                    ?.counts
                    ?.tickets || 0
                ),

              firestoreSubmissionAnchors:
                Number(
                  plan
                    ?.counts
                    ?.firestoreSubmissionAnchors ||
                  0
                ),

              storageUserUploads:
                Number(
                  plan
                    ?.counts
                    ?.storageUserUploads ||
                  0
                ),

              storageInvitationHtml:
                Number(
                  plan
                    ?.counts
                    ?.storageInvitationHtml ||
                  0
                ),

            },


            // Temporary execution manifest.
            //
            // This exists only so a partially completed
            // account deletion can be resumed safely.
            //
            // It will later be removed/minimized when
            // deletion completes.
            executionPlan:
              plan,

          }
        );


        return {
          state:
            "created",

          created:
            true,
        };
      }
    );


  return {

    ok: true,

    jobPrepared: true,

    destructive: false,

    writesPerformed:
      outcome.created
        ? 1
        : 0,

    jobId:
      uidHash,

    planHash,

    status:
      "prepared",

    existing:
      !outcome.created,

  };
}





async function buildAccountDeletionInventory_(uid) {
  const cleanUid =
    String(uid || "").trim();

  if (!cleanUid) {
    throw new Error("Missing authenticated UID.");
  }


  const userRecord =
    await admin.auth().getUser(cleanUid);

  const accountEmail =
    accountInventoryEmail_(
      userRecord?.email || ""
    );


  const [
    ticketsSnap,
    smdByUidSnap,

    scannerEntitlementsSnap,

    scannerAssignmentsOwnedSnap,
    scannerAssignmentsRootSnap,
    scannerInvitesSnap,

    accessScopesSnap,

    agentAccountSnap,
    agentPayoutProfileSnap,
    agentSalesSnap,
    promoCodesSnap,
    agentPromoRequestsSnap,

    marketingConsentSnap,
    legalHoldSnap,

  ] = await Promise.all([

    rtdb
      .ref("tickets")
      .orderByChild("ownerUid")
      .equalTo(cleanUid)
      .get(),

    rtdb
      .ref(`saveMyDateOrdersByUid/${cleanUid}`)
      .get(),

    rtdb
      .ref(`scannerEntitlements/${cleanUid}`)
      .get(),

    rtdb
      .ref(`scannerAssignments/${cleanUid}`)
      .get(),

    rtdb
      .ref("scannerAssignments")
      .get(),

    rtdb
      .ref("scannerInvites")
      .get(),

    rtdb
      .ref(`accessScopes/${cleanUid}`)
      .get(),

    rtdb
      .ref(`agentAccounts/${cleanUid}`)
      .get(),

    rtdb
      .ref(`agentPayoutProfiles/${cleanUid}`)
      .get(),

    rtdb
      .ref(`agentSalesByUid/${cleanUid}`)
      .get(),

    rtdb
      .ref("promoCodes")
      .get(),

    rtdb
      .ref("agentPromoRequests")
      .get(),

    rtdb
      .ref(`marketingConsents/${cleanUid}`)
      .get(),

    rtdb
      .ref(`legalHolds/${cleanUid}`)
      .get(),
  ]);


  const tickets =
    accountInventoryKeys_(ticketsSnap);

  const smdByUid =
    accountInventoryKeys_(smdByUidSnap);

  // saveMyDateOrdersByUid/{uid} is the authoritative
  // reverse index for orders owned by this account.
  const smdOrders = smdByUid;

  const scannerEntitlements =
    accountInventoryKeys_(scannerEntitlementsSnap);

  const scannerAssignmentsOwned =
    accountInventoryKeys_(scannerAssignmentsOwnedSnap);

  const accessScopes =
    accountInventoryKeys_(accessScopesSnap);

  const agentSales =
    accountInventoryKeys_(agentSalesSnap);


  // ADD ======================================================
  // SAVE MY DATE RETENTION CLASSIFICATION
  // =========================================================

  const smdOrderClassification = {
    total:
      Number(
        smdByUid?.count || 0
      ),

    loaded: 0,

    byPaymentStatus: {},

    deleteOnly: {
      count: 0,
      ids: [],
    },

    retainFinancial: {
      count: 0,
      ids: [],
    },

    reviewRequired: {
      count: 0,
      ids: [],
    },

    // ADD — Reverse-index rows whose source order no longer exists.
    orphanedIndexOnly: {
      count: 0,
      ids: [],
    },
  };


  const smdOrderIdsForClassification =
    Array.isArray(
      smdByUid?.ids
    )
      ? smdByUid.ids
      : [];


  const smdOrderRows =
    await Promise.all(
      smdOrderIdsForClassification
        .map(
          async (orderId) => {
            const snap =
              await rtdb
                .ref(
                  `saveMyDateOrders/${orderId}`
                )
                .get();

            return {
              orderId,

              exists:
                snap.exists(),

              order:
                snap.exists()
                  ? (
                    snap.val() ||
                    {}
                  )
                  : null,
            };
          }
        )
    );


  smdOrderClassification.loaded =
    smdOrderRows.length;


  for (
    const row
    of smdOrderRows
  ) {
    const orderId =
      String(
        row?.orderId || ""
      ).trim();


    if (
      !row?.exists ||
      !row?.order
    ) {
      smdOrderClassification
        .byPaymentStatus
        .missing_source =
        Number(
          smdOrderClassification
            .byPaymentStatus
            .missing_source ||
          0
        ) + 1;

      // ADD — The authoritative order no longer exists.
      // Only the UID reverse-index row remains.
      // This is safe to remove as index-only cleanup and must
      // not block account deletion as an unknown order.
      smdOrderClassification
        .orphanedIndexOnly
        .ids
        .push(orderId);

      continue;
    }

    const order =
      row.order || {};


    const storedOwnerUid =
      String(
        order.ownerUid || ""
      ).trim();


    // ADD — A corrupt/mismatched reverse index must never
    // cause another account's SMD order to be deleted.
    if (
      storedOwnerUid &&
      storedOwnerUid !== cleanUid
    ) {
      smdOrderClassification
        .byPaymentStatus
        .owner_mismatch =
        Number(
          smdOrderClassification
            .byPaymentStatus
            .owner_mismatch ||
          0
        ) + 1;

      smdOrderClassification
        .reviewRequired
        .ids
        .push(orderId);

      continue;
    }


    const result =
      classifyAccountSmdOrder_(
        order
      );


    const status =
      result.paymentStatus ||
      "draft";


    smdOrderClassification
      .byPaymentStatus[status] =
      Number(
        smdOrderClassification
          .byPaymentStatus[status] ||
        0
      ) + 1;


    if (
      result.classification ===
      "RETAIN_FINANCIAL"
    ) {
      smdOrderClassification
        .retainFinancial
        .ids
        .push(orderId);

    } else if (
      result.classification ===
      "DELETE"
    ) {
      smdOrderClassification
        .deleteOnly
        .ids
        .push(orderId);

    } else {
      smdOrderClassification
        .reviewRequired
        .ids
        .push(orderId);
    }
  }


  smdOrderClassification
    .deleteOnly
    .count =
    smdOrderClassification
      .deleteOnly
      .ids
      .length;


  smdOrderClassification
    .retainFinancial
    .count =
    smdOrderClassification
      .retainFinancial
      .ids
      .length;


  smdOrderClassification
    .reviewRequired
    .count =
    smdOrderClassification
      .reviewRequired
      .ids
      .length;

  // ADD — Count orphaned reverse-index-only SMD rows.
  smdOrderClassification
    .orphanedIndexOnly
    .count =
    smdOrderClassification
      .orphanedIndexOnly
      .ids
      .length;



  // ADD ======================================================
  // MSI QR RETENTION CLASSIFICATION
  // =========================================================

  const scannerEntitlementsRoot =
    scannerEntitlementsSnap.exists()
      ? (
        scannerEntitlementsSnap
          .val() ||
        {}
      )
      : {};


  const scannerEntitlementClassification = {
    total:
      Object.keys(
        scannerEntitlementsRoot
      ).length,

    byPaymentStatus: {},

    deleteOnly: {
      count: 0,
      ids: [],
    },

    retainFinancial: {
      count: 0,
      ids: [],
    },

    reviewRequired: {
      count: 0,
      ids: [],
    },
  };


  for (
    const [
      entitlementId,
      entitlementValue
    ]
    of Object.entries(
      scannerEntitlementsRoot
    )
  ) {
    const entitlement =
      entitlementValue || {};


    const storedOwnerUid =
      String(
        entitlement.ownerUid || ""
      ).trim();


    if (
      storedOwnerUid &&
      storedOwnerUid !== cleanUid
    ) {
      scannerEntitlementClassification
        .byPaymentStatus
        .owner_mismatch =
        Number(
          scannerEntitlementClassification
            .byPaymentStatus
            .owner_mismatch ||
          0
        ) + 1;

      scannerEntitlementClassification
        .reviewRequired
        .ids
        .push(
          entitlementId
        );

      continue;
    }


    const result =
      classifyAccountScannerEntitlement_(
        entitlement
      );


    const status =
      result.paymentStatus ||
      "pending";


    scannerEntitlementClassification
      .byPaymentStatus[status] =
      Number(
        scannerEntitlementClassification
          .byPaymentStatus[status] ||
        0
      ) + 1;


    if (
      result.classification ===
      "RETAIN_FINANCIAL"
    ) {
      scannerEntitlementClassification
        .retainFinancial
        .ids
        .push(
          entitlementId
        );

    } else if (
      result.classification ===
      "DELETE"
    ) {
      scannerEntitlementClassification
        .deleteOnly
        .ids
        .push(
          entitlementId
        );

    } else {
      scannerEntitlementClassification
        .reviewRequired
        .ids
        .push(
          entitlementId
        );
    }
  }


  scannerEntitlementClassification
    .deleteOnly
    .count =
    scannerEntitlementClassification
      .deleteOnly
      .ids
      .length;


  scannerEntitlementClassification
    .retainFinancial
    .count =
    scannerEntitlementClassification
      .retainFinancial
      .ids
      .length;


  scannerEntitlementClassification
    .reviewRequired
    .count =
    scannerEntitlementClassification
      .reviewRequired
      .ids
      .length;







  // ----------------------------------------------------------
  // MSI TICKET RETENTION CLASSIFICATION
  // ----------------------------------------------------------

  const ticketsRoot =
    ticketsSnap.exists()
      ? (ticketsSnap.val() || {})
      : {};


  const ticketClassification = {

    total:
      Object.keys(
        ticketsRoot
      ).length,

    byPaymentStatus: {},


    deleteOnly: {
      count: 0,
      ids: [],
    },


    retainFinancial: {
      count: 0,
      ids: [],
    },


    reviewRequired: {
      count: 0,
      ids: [],
    },


    commercialSnapshots: {
      present: 0,
      missing: 0,
    },
  };


  for (
    const [ticketId, ticketValue]
    of Object.entries(
      ticketsRoot
    )
  ) {
    const ticket =
      ticketValue || {};

    const result =
      classifyAccountTicket_(
        ticket
      );


    const status =
      result.paymentStatus ||
      "pending";


    ticketClassification
      .byPaymentStatus[status] =
      Number(
        ticketClassification
          .byPaymentStatus[status] ||
        0
      ) + 1;


    if (
      result
        .commercialSnapshotPresent
    ) {
      ticketClassification
        .commercialSnapshots
        .present += 1;
    } else {
      ticketClassification
        .commercialSnapshots
        .missing += 1;
    }


    if (
      result.classification ===
      "RETAIN_FINANCIAL"
    ) {
      ticketClassification
        .retainFinancial
        .ids
        .push(ticketId);

    } else if (
      result.classification ===
      "DELETE"
    ) {
      ticketClassification
        .deleteOnly
        .ids
        .push(ticketId);

    } else {
      ticketClassification
        .reviewRequired
        .ids
        .push(ticketId);
    }
  }


  ticketClassification
    .deleteOnly
    .count =
    ticketClassification
      .deleteOnly
      .ids
      .length;


  ticketClassification
    .retainFinancial
    .count =
    ticketClassification
      .retainFinancial
      .ids
      .length;


  ticketClassification
    .reviewRequired
    .count =
    ticketClassification
      .reviewRequired
      .ids
      .length;




  const scannerAssignmentsRoot =
    scannerAssignmentsRootSnap.exists()
      ? (scannerAssignmentsRootSnap.val() || {})
      : {};

  let delegateAssignmentsAsDelegate = 0;

  for (
    const ownerAssignments
    of Object.values(scannerAssignmentsRoot)
  ) {
    if (
      ownerAssignments &&
      typeof ownerAssignments === "object" &&
      Object.prototype.hasOwnProperty.call(
        ownerAssignments,
        cleanUid
      )
    ) {
      delegateAssignmentsAsDelegate += 1;
    }
  }


  const scannerInvitesRoot =
    scannerInvitesSnap.exists()
      ? (scannerInvitesSnap.val() || {})
      : {};

  const relatedScannerInviteIds = [];

  for (
    const [inviteId, rowValue]
    of Object.entries(scannerInvitesRoot)
  ) {
    const row = rowValue || {};

    const uidMatch =
      String(row.ownerUid || "") === cleanUid ||
      String(row.createdByUid || "") === cleanUid ||
      String(row.acceptedByUid || "") === cleanUid;

    const emailMatch =
      !!accountEmail &&
      [
        row.inviteeEmail,
        row.ownerEmail,
        row.createdByEmail,
      ].some(
        (value) =>
          accountInventoryEmail_(value) === accountEmail
      );

    if (uidMatch || emailMatch) {
      relatedScannerInviteIds.push(inviteId);
    }
  }


  const promoCodesRoot =
    promoCodesSnap.exists()
      ? (promoCodesSnap.val() || {})
      : {};

  const relatedPromoCodes =
    Object.entries(promoCodesRoot)
      .filter(
        ([, rowValue]) =>
          String(rowValue?.agentUid || "") === cleanUid
      )
      .map(([code]) => code);


  const agentPromoRequestsRoot =
    agentPromoRequestsSnap.exists()
      ? (agentPromoRequestsSnap.val() || {})
      : {};

  const relatedAgentPromoRequestRows =
    Object.entries(
      agentPromoRequestsRoot
    )
      .filter(
        ([, rowValue]) => {
          const row =
            rowValue || {};

          const uidMatch =
            String(
              row.agentUid || ""
            ) === cleanUid;

          const emailMatch =
            !!accountEmail &&
            accountInventoryEmail_(
              row.email || ""
            ) === accountEmail;

          return (
            uidMatch ||
            emailMatch
          );
        }
      );


  const relatedAgentPromoRequestIds =
    relatedAgentPromoRequestRows
      .map(
        ([requestId]) =>
          requestId
      );


  const promoRequestClassification = {

    total:
      relatedAgentPromoRequestRows
        .length,

    byStatus: {},


    deletePersonal: {
      count: 0,
      ids: [],
    },


    anonymize: {
      count: 0,
      ids: [],
    },


    reviewRequired: {
      count: 0,
      ids: [],
    },
  };


  for (
    const [
      requestId,
      rowValue
    ]
    of relatedAgentPromoRequestRows
  ) {
    const row =
      rowValue || {};

    const status =
      String(
        row.status || "unknown"
      )
        .trim()
        .toLowerCase() ||
      "unknown";


    promoRequestClassification
      .byStatus[status] =
      Number(
        promoRequestClassification
          .byStatus[status] ||
        0
      ) + 1;


    /*
      Submitted / reviewing / rejected applications:
      their full personal application data is not a
      financial transaction record.
    */
    if (
      [
        "submitted",
        "reviewing",
        "rejected",
      ].includes(status)
    ) {
      promoRequestClassification
        .deletePersonal
        .ids
        .push(requestId);

      continue;
    }
    /*
      Approved applications may have produced an agent,
      promo-code or payout relationship.
      The full application is not retained indefinitely,
      but a later stage may preserve minimal non-sensitive
      approval/audit metadata.
    */
    if (
      status === "approved"
    ) {
      promoRequestClassification
        .anonymize
        .ids
        .push(requestId);

      continue;
    }
    // Unknown states never auto-delete.
    promoRequestClassification
      .reviewRequired
      .ids
      .push(requestId);
  }


  promoRequestClassification
    .deletePersonal
    .count =
    promoRequestClassification
      .deletePersonal
      .ids
      .length;


  promoRequestClassification
    .anonymize
    .count =
    promoRequestClassification
      .anonymize
      .ids
      .length;


  promoRequestClassification
    .reviewRequired
    .count =
    promoRequestClassification
      .reviewRequired
      .ids
      .length;

  const dependentDataInventory =
    await buildAccountDependentDataInventory_(
      ticketsRoot
    );

  dependentDataInventory.storage =
    await buildAccountStorageInventory_(
      cleanUid,
      ticketsRoot
    );


  // ADD — Read-only SMD + MSI QR financial-retention preview.
  const retainedCrossProductFinancialPreview =
    buildCrossProductFinancialArchivePreview_(
      smdOrderRows,
      scannerEntitlementsRoot
    );

  // ADD — Independently verify SMD + MSI QR retained-financial records.
  const retainedCrossProductFinancialVerification =
    await verifyCrossProductRetentionArchive_(
      cleanUid,
      retainedCrossProductFinancialPreview
    );

  const retainedCommercialArchivePreview =
    buildRetainedCommercialArchivePreview_(
      ticketsRoot
    );

  const retainedCommercialArchiveVerification =
    await verifyAccountRetentionArchive_(
      cleanUid,
      retainedCommercialArchivePreview
    );

  const legalHold =
    legalHoldSnap.exists()
      ? (legalHoldSnap.val() || {})
      : null;

  const legalHoldActive =
    !!legalHold &&
    (
      legalHold.active === true ||
      String(legalHold.status || "")
        .trim()
        .toLowerCase() === "active"
    );


  return {
    ok: true,

    dryRun: true,
    destructive: false,
    writesPerformed: 0,

    policyVersion:
      ACCOUNT_LIFECYCLE_POLICY_VERSION_,

    projectId:
      firebaseProjectId,

    account: {
      authUserExists: true,

      emailPresent:
        !!accountEmail,

      disabled:
        userRecord?.disabled === true,
    },

    inventory: {
      msi: {
        ticketsOwned:
          tickets,
      },

      saveMyDate: {
        ordersOwned:
          smdOrders,

        ordersIndexedByUid:
          smdByUid,
      },

      msiQrCode: {
        entitlementsOwned:
          scannerEntitlements,

        delegateAssignmentsOwned:
          scannerAssignmentsOwned,

        delegateAssignmentsAsDelegate: {
          count:
            delegateAssignmentsAsDelegate,
        },

        relatedInvites: {
          count:
            relatedScannerInviteIds.length,

          ids:
            relatedScannerInviteIds.slice(
              0,
              ACCOUNT_INVENTORY_ID_LIMIT_
            ),

          truncated:
            relatedScannerInviteIds.length >
            ACCOUNT_INVENTORY_ID_LIMIT_,
        },
      },

      access: {
        scopes:
          accessScopes,
      },

      ambassador: {
        agentAccountExists:
          agentAccountSnap.exists(),

        payoutProfileExists:
          agentPayoutProfileSnap.exists(),

        sales:
          agentSales,

        promoCodes: {
          count:
            relatedPromoCodes.length,

          ids:
            relatedPromoCodes.slice(
              0,
              ACCOUNT_INVENTORY_ID_LIMIT_
            ),

          truncated:
            relatedPromoCodes.length >
            ACCOUNT_INVENTORY_ID_LIMIT_,
        },

        promoRequests: {
          count:
            relatedAgentPromoRequestIds.length,

          ids:
            relatedAgentPromoRequestIds.slice(
              0,
              ACCOUNT_INVENTORY_ID_LIMIT_
            ),

          truncated:
            relatedAgentPromoRequestIds.length >
            ACCOUNT_INVENTORY_ID_LIMIT_,
        },
      },

      marketing: {
        consentRecordExists:
          marketingConsentSnap.exists(),
      },

      retention: {
        legalHoldExists:
          legalHoldSnap.exists(),

        legalHoldActive,

        retainedCommercialArchivePreview,

        retainedCommercialArchiveVerification,

        // ADD — SMD + MSI QR preview only; persistence comes next.
        retainedCrossProductFinancialPreview,

        // ADD — Independent read-back verification for SMD + MSI QR.
        retainedCrossProductFinancialVerification,

      },

      classification: {

        tickets:
          ticketClassification,

        // ADD — SMD financial/deletion classification.
        saveMyDateOrders:
          smdOrderClassification,

        // ADD — MSI QR financial/deletion classification.
        scannerEntitlements:
          scannerEntitlementClassification,

        promoRequests:
          promoRequestClassification,
      },

      dependentData:
        dependentDataInventory,
    },

    coverage: {
      coreUidOwnedRtdbData: true,

      scannerCrossReferences: true,

      ambassadorCrossReferences: true,

      storageObjects: true,

      ticketChildData: true,

      checkinAuditHistory: true,

      retainedCommercialArchive:
        retainedCommercialArchiveVerification
          ?.verified === true,

      // ADD — SMD + MSI QR retained-financial coverage.
      retainedCrossProductFinancialArchive:
        retainedCrossProductFinancialVerification
          ?.verified === true,

      note:
        "Account lifecycle inventory covers core UID data, " +
        "ticket-child data, check-in audit references, Storage, " +
        "and verified retained financial records where applicable. " +
        "No account deletion is enabled.",

    },
  };

};


// ============================================================================
// ADD — READ-ONLY ACCOUNT GOOGLE DRIVE ARTIFACT VERIFICATION
//
// Verifies exact Drive IDs discovered by the account inventory.
//
// DOES NOT:
// - delete Drive files
// - trash Drive files
// - change permissions
// - modify RTDB
// - modify Firestore
// - modify Firebase Auth
// ============================================================================


// ============================================================================
// ADD — List every non-trashed direct child of one Drive folder.
// READ ONLY.
// ============================================================================
async function listAllAccountDriveFolderChildren_(
  drive,
  folderId
) {
  const cleanFolderId =
    String(
      folderId || ""
    ).trim();


  if (!cleanFolderId) {
    return [];
  }


  const children = [];
  let pageToken = null;


  do {
    const response =
      await drive.files.list({
        q:
          `'${cleanFolderId}' in parents ` +
          `and trashed = false`,

        fields:
          "nextPageToken,files(id,name,mimeType,parents,trashed,modifiedTime)",

        pageSize:
          1000,

        supportsAllDrives:
          true,

        includeItemsFromAllDrives:
          true,

        pageToken,
      });


    children.push(
      ...(
        Array.isArray(
          response?.data?.files
        )
          ? response.data.files
          : []
      )
    );


    pageToken =
      response?.data?.nextPageToken ||
      null;

  } while (pageToken);


  return children;
}

// ============================================================================
// ADD — Read one small MSI Drive text marker.
// READ ONLY.
// ============================================================================
async function inspectAccountDriveTextMarker_(
  drive,
  fileId
) {
  const cleanId =
    String(
      fileId || ""
    ).trim();


  if (!cleanId) {
    return {
      id: null,
      readable: false,
      content: null,
      error: "Missing marker file ID.",
    };
  }


  try {
    const metadataResponse =
      await drive.files.get({
        fileId:
          cleanId,

        fields:
          "id,name,mimeType,size,parents,trashed,createdTime,modifiedTime",

        supportsAllDrives:
          true,
      });


    const metadata =
      metadataResponse?.data || {};


    if (
      String(
        metadata.mimeType || ""
      ).trim() !==
      "text/plain"
    ) {
      return {
        id:
          cleanId,

        readable:
          false,

        metadata,

        content:
          null,

        error:
          "Drive marker is not text/plain.",
      };
    }


    const contentResponse =
      await drive.files.get(
        {
          fileId:
            cleanId,

          alt:
            "media",

          supportsAllDrives:
            true,
        },
        {
          responseType:
            "text",
        }
      );


    const content =
      String(
        contentResponse?.data || ""
      );


    return {
      id:
        cleanId,

      readable:
        true,

      exists:
        true,

      status:
        200,

      metadata,

      content:
        content.slice(
          0,
          1000
        ),

      error:
        null,
    };


  } catch (err) {
    const status =
      Number(
        err?.code ||
        err?.response?.status ||
        0
      );


    return {
      id:
        cleanId,

      readable:
        false,

      exists:
        status === 404
          ? false
          : null,

      status:
        status || null,

      content:
        null,

      error:
        status === 404
          ? null
          : String(
            err?.message ||
            err ||
            "Marker inspection failed."
          ).slice(
            0,
            1000
          ),
    };
  }
}



// ============================================================================
// ADD — Secure read-only endpoint for exact Drive artifact verification.
// ============================================================================
async function inspectAccountDriveArtifactId_(
  drive,
  objectId,
  expectedKind
) {
  const cleanId =
    String(
      objectId || ""
    ).trim();


  if (!cleanId) {
    return {
      id: null,
      expectedKind,
      accessible: false,
      exists: false,
      validType: false,
      trashed: null,
      error:
        "Missing Drive object ID.",
    };
  }


  try {
    const response =
      await drive.files.get({
        fileId:
          cleanId,

        fields:
          "id,name,mimeType,parents,trashed,webViewLink,modifiedTime",

        supportsAllDrives:
          true,
      });


    const row =
      response?.data || {};


    const mimeType =
      String(
        row.mimeType || ""
      ).trim();


    const validType =
      expectedKind === "pdf"
        ? mimeType ===
        "application/pdf"
        : expectedKind === "folder"
          ? mimeType ===
          "application/vnd.google-apps.folder"
          : false;


    return {
      id:
        String(
          row.id || cleanId
        ).trim(),

      expectedKind,

      accessible:
        true,

      exists:
        true,

      validType,

      name:
        String(
          row.name || ""
        ).trim() || null,

      mimeType:
        mimeType || null,

      parents:
        Array.isArray(
          row.parents
        )
          ? row.parents
          : [],

      trashed:
        row.trashed === true,

      webViewLink:
        String(
          row.webViewLink || ""
        ).trim() || null,

      modifiedTime:
        String(
          row.modifiedTime || ""
        ).trim() || null,

      error:
        null,
    };


  } catch (err) {
    const status =
      Number(
        err?.code ||
        err?.response?.status ||
        0
      );


    const message =
      String(
        err?.message ||
        err ||
        "Drive lookup failed."
      );


    return {
      id:
        cleanId,

      expectedKind,

      accessible:
        false,

      exists:
        status === 404
          ? false
          : null,

      validType:
        false,

      trashed:
        null,

      status:
        status || null,

      error:
        message.slice(
          0,
          1000
        ),
    };
  }
}


// ============================================================================
// ADD — Canonical read-only Drive verification used by BOTH:
// - inspectAccountDriveArtifacts
// - buildAccountDeletionPlan_
//
// This is the single source of truth for Drive deletion readiness.
// It performs NO writes and NO deletions.
// ============================================================================
async function verifyExactAccountDriveArtifactSet_(
  pdfJobs = {},
  options = {}
) {
  const pdfFileIds =
    accountPlanUniqueStrings_(
      pdfJobs?.uniqueDrivePdfFileIds
    ).sort();


  const ticketFolderIds =
    accountPlanUniqueStrings_(
      pdfJobs?.uniqueDriveTicketFolderIds
    ).sort();


  const referenceCount =
    Number(
      pdfJobs?.drivePdfFileReferences || 0
    ) +
    Number(
      pdfJobs?.driveTicketFolderReferences || 0
    );


  const declaredPdfCount =
    Number(
      pdfJobs?.uniqueDrivePdfFileCount || 0
    );


  const declaredFolderCount =
    Number(
      pdfJobs?.uniqueDriveTicketFolderCount || 0
    );


  const declaredInventoryUniqueObjectCount =
    Number(
      pdfJobs?.uniqueReferencedDriveObjectCount || 0
    );


  const inventoryUniqueObjectCount =
    pdfFileIds.length +
    ticketFolderIds.length;


  const inventoryConsistent =
    pdfJobs?.truncated !== true &&

    declaredPdfCount ===
    pdfFileIds.length &&

    declaredFolderCount ===
    ticketFolderIds.length &&

    declaredInventoryUniqueObjectCount ===
    inventoryUniqueObjectCount &&

    (
      referenceCount === 0 ||
      inventoryUniqueObjectCount > 0
    );


  const emptyBase = {
    destructive: false,
    writesPerformed: 0,

    referenceCount,

    inventoryUniqueObjectCount,

    exactDeletionObjectCount:
      0,

    pdfFileIds,

    verifiedShareMarkerIds:
      [],

    // ADD
    verifiedTrashedChildren:
      [],

    // ADD
    verifiedTrashedChildIds:
      [],

    ticketFolderIds,

    expectedPdfCount:
      pdfFileIds.length,

    expectedShareMarkerCount:
      0,

    // ADD
    expectedTrashedChildCount:
      0,

    expectedFolderCount:
      ticketFolderIds.length,

    existingPdfCount:
      0,

    existingFolderCount:
      0,

    pdfsInExpectedFolder:
      0,

    pdfParentScopeViolationCount:
      0,

    pdfParentScopeViolationIds:
      [],

    lookupErrorCount:
      0,

    actualFolderChildCount:
      0,

    unexpectedFolderChildCount:
      0,

    unexpectedSubfolderCount:
      0,

    missingExpectedFolderChildCount:
      0,

    unresolvedUnexpectedChildCount:
      0,

    unresolvedUnexpectedChildIds:
      [],

    folderContents:
      [],

    shareMarkerCandidates:
      [],

    shareMarkerInspections:
      [],

    pdfFiles:
      [],

    folders:
      [],

    inventoryConsistent,
  };


  if (!inventoryConsistent) {
    return {
      ...emptyBase,

      verified:
        false,

      safeForExactDeletion:
        false,

      error:
        "Google Drive deletion inventory is truncated or internally inconsistent.",
    };
  }


  // No Drive references means there is nothing to verify or delete.
  if (
    referenceCount === 0 &&
    inventoryUniqueObjectCount === 0
  ) {
    return {
      ...emptyBase,

      verified:
        true,

      safeForExactDeletion:
        true,

      error:
        null,
    };
  }


  const drive =
    await getDriveClientForPdf_();


  const pdfFiles =
    await Promise.all(
      pdfFileIds.map(
        (fileId) =>
          inspectAccountDriveArtifactId_(
            drive,
            fileId,
            "pdf"
          )
      )
    );


  const folders =
    await Promise.all(
      ticketFolderIds.map(
        (folderId) =>
          inspectAccountDriveArtifactId_(
            drive,
            folderId,
            "folder"
          )
      )
    );


  const folderIdSet =
    new Set(
      ticketFolderIds
    );


  const existingPdfCount =
    pdfFiles.filter(
      (row) =>
        row.exists === true &&
        row.validType === true &&
        row.trashed !== true
    ).length;


  const existingFolderCount =
    folders.filter(
      (row) =>
        row.exists === true &&
        row.validType === true &&
        row.trashed !== true
    ).length;


  const pdfsInExpectedFolder =
    pdfFiles.filter(
      (row) =>
        row.exists === true &&
        row.validType === true &&
        row.trashed !== true &&
        Array.isArray(
          row.parents
        ) &&
        row.parents.some(
          (parentId) =>
            folderIdSet.has(
              String(
                parentId || ""
              ).trim()
            )
        )
    ).length;


  // ADD — Exact-ID deletion must not remove a PDF that is also
  // parented outside the expected MSI ticket-folder set.
  const pdfParentScopeViolationIds =
    accountPlanUniqueStrings_(
      pdfFiles
        .filter(
          (row) => {
            if (
              row.exists !== true ||
              row.validType !== true ||
              row.trashed === true
            ) {
              return false;
            }

            const parents =
              accountPlanUniqueStrings_(
                Array.isArray(row.parents)
                  ? row.parents
                  : []
              );

            return !(
              parents.length === 1 &&
              folderIdSet.has(parents[0])
            );
          }
        )
        .map(
          (row) =>
            row?.id
        )
    ).sort();


  const lookupErrorCount =
    [
      ...pdfFiles,
      ...folders,
    ].filter(
      (row) =>
        row.exists === null ||
        (
          row.accessible === false &&
          row.exists !== false
        )
    ).length;


  const expectedPdfIdSet =
    new Set(
      pdfFileIds
    );


  const folderContents =
    [];


  for (
    const folderId
    of ticketFolderIds
  ) {
    // ADD — The Firebase identity cannot enumerate another identity's
    // already-trashed Shared Drive children with files.list.
    //
    // When authoritative discovery was supplied by the Workspace GAS
    // identity, every returned child has already been independently
    // re-read by Firebase using its exact Drive ID.
    const authoritativeMap =
      options
        ?.authoritativeFolderChildrenById ||
      {};


    const hasAuthoritativeFolder =
      Object.prototype.hasOwnProperty.call(
        authoritativeMap,
        folderId
      );


    if (
      options
        ?.requireAuthoritativeFolderInventory === true &&
      !hasAuthoritativeFolder
    ) {
      const err =
        new Error(
          `Authoritative Drive inventory is missing ticket folder ${folderId}.`
        );

      err.statusCode = 409;

      throw err;
    }


    const children =
      hasAuthoritativeFolder
        ? (
          Array.isArray(
            authoritativeMap[folderId]
          )
            ? authoritativeMap[folderId]
            : []
        )
        : await listAllAccountDriveFolderChildrenIncludingTrashed_(
          drive,
          folderId
        );


    const expectedChildIds =
      pdfFiles
        .filter(
          (row) =>
            row.exists === true &&
            row.validType === true &&
            row.trashed !== true &&
            Array.isArray(
              row.parents
            ) &&
            row.parents.includes(
              folderId
            )
        )
        .map(
          (row) =>
            String(
              row.id || ""
            ).trim()
        )
        .filter(Boolean);


    const actualChildIds =
      children
        .map(
          (row) =>
            String(
              row?.id || ""
            ).trim()
        )
        .filter(Boolean);


    const actualChildIdSet =
      new Set(
        actualChildIds
      );


    const unexpectedChildren =
      children
        .filter(
          (row) =>
            !expectedPdfIdSet.has(
              String(
                row?.id || ""
              ).trim()
            )
        )

        .map(
          (row) => ({
            id:
              String(
                row?.id || ""
              ).trim(),

            name:
              String(
                row?.name || ""
              ).trim() || null,

            mimeType:
              String(
                row?.mimeType || ""
              ).trim() || null,

            // ADD — Preserve exact parent scope and trash state so
            // account deletion can explicitly freeze safe trashed children.
            parents:
              accountPlanUniqueStrings_(
                Array.isArray(
                  row?.parents
                )
                  ? row.parents
                  : []
              ).sort(),

            trashed:
              row?.trashed === true,
          })
        );


    const unexpectedSubfolders =
      unexpectedChildren.filter(
        (row) =>
          row.mimeType ===
          "application/vnd.google-apps.folder"
      );


    const missingExpectedChildIds =
      expectedChildIds.filter(
        (fileId) =>
          !actualChildIdSet.has(
            fileId
          )
      );


    folderContents.push({
      folderId,

      expectedChildCount:
        expectedChildIds.length,

      actualChildCount:
        actualChildIds.length,

      expectedChildIds,

      actualChildIds,

      unexpectedChildCount:
        unexpectedChildren.length,

      unexpectedChildren,

      unexpectedSubfolderCount:
        unexpectedSubfolders.length,

      missingExpectedChildCount:
        missingExpectedChildIds.length,

      missingExpectedChildIds,
    });
  }


  const actualFolderChildCount =
    folderContents.reduce(
      (sum, row) =>
        sum +
        Number(
          row.actualChildCount || 0
        ),
      0
    );


  const unexpectedFolderChildCount =
    folderContents.reduce(
      (sum, row) =>
        sum +
        Number(
          row.unexpectedChildCount || 0
        ),
      0
    );


  const shareMarkerCandidates =
    folderContents
      .flatMap(
        (row) =>
          Array.isArray(
            row.unexpectedChildren
          )
            ? row.unexpectedChildren
            : []
      )
      .filter(
        (row) =>
          String(
            row?.mimeType || ""
          ).trim() ===
          "text/plain" &&
          /^__SHARED_TO_HOST__[A-Za-z0-9_.-]+$/.test(
            String(
              row?.name || ""
            ).trim()
          )
      );


  const shareMarkerInspections =
    await Promise.all(
      shareMarkerCandidates.map(
        (row) =>
          inspectAccountDriveTextMarker_(
            drive,
            row.id
          )
      )
    );


  const verifiedShareMarkers =
    shareMarkerInspections.filter(
      (row) => {
        const metadata =
          row?.metadata || {};


        const name =
          String(
            metadata?.name || ""
          ).trim();


        const mimeType =
          String(
            metadata?.mimeType || ""
          ).trim();


        const parents =
          Array.isArray(
            metadata?.parents
          )
            ? metadata.parents
              .map(
                (parentId) =>
                  String(
                    parentId || ""
                  ).trim()
              )
              .filter(Boolean)
            : [];


        const content =
          String(
            row?.content || ""
          ).trim();


        const size =
          Number(
            metadata?.size || 0
          );


        const nameValid =
          /^__SHARED_TO_HOST__[A-Za-z0-9_.-]+$/.test(
            name
          );


        const contentValid =
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(
            content
          );


        const parentValid =
          parents.length === 1 &&
          folderIdSet.has(
            parents[0]
          );


        return (
          row?.readable === true &&
          row?.error == null &&
          nameValid &&
          mimeType === "text/plain" &&
          metadata?.trashed !== true &&
          parentValid &&
          size > 0 &&
          size <= 64 &&
          contentValid
        );
      }
    );


  const verifiedShareMarkerIds =
    accountPlanUniqueStrings_(
      verifiedShareMarkers.map(
        (row) =>
          row?.id
      )
    ).sort();


  // ADD — Explicit deletion class for already-trashed direct children.
  //
  // Safety rules:
  // - object must already be trashed;
  // - object must be a direct child of exactly one expected ticket folder;
  // - trashed subfolders are NOT accepted here because deleting a folder
  //   could implicitly affect unknown descendants.
  const verifiedTrashedChildren =
    folderContents.flatMap(
      (folderRow) => {
        const folderId =
          String(
            folderRow?.folderId || ""
          ).trim();

        const unexpectedChildren =
          Array.isArray(
            folderRow?.unexpectedChildren
          )
            ? folderRow.unexpectedChildren
            : [];

        return unexpectedChildren
          .filter(
            (child) => {
              const parents =
                accountPlanUniqueStrings_(
                  Array.isArray(
                    child?.parents
                  )
                    ? child.parents
                    : []
                );

              const mimeType =
                String(
                  child?.mimeType || ""
                ).trim();

              return (
                child?.trashed === true &&
                mimeType !==
                "application/vnd.google-apps.folder" &&
                parents.length === 1 &&
                parents[0] === folderId
              );
            }
          )
          .map(
            (child) => ({
              ...child,

              parentFolderId:
                folderId,
            })
          );
      }
    );


  const verifiedTrashedChildIds =
    accountPlanUniqueStrings_(
      verifiedTrashedChildren.map(
        (row) =>
          row?.id
      )
    ).sort();


  const allUnexpectedChildIds =
    accountPlanUniqueStrings_(
      folderContents.flatMap(
        (row) =>
          Array.isArray(
            row?.unexpectedChildren
          )
            ? row.unexpectedChildren.map(
              (child) =>
                child?.id
            )
            : []
      )
    ).sort();


  const verifiedShareMarkerIdSet =
    new Set(
      verifiedShareMarkerIds
    );


  // ADD — Safe, explicitly validated trashed children are now a
  // first-class frozen deletion class, not unresolved folder contents.
  const verifiedTrashedChildIdSet =
    new Set(
      verifiedTrashedChildIds
    );


  const unresolvedUnexpectedChildIds =
    allUnexpectedChildIds.filter(
      (childId) =>
        !verifiedShareMarkerIdSet.has(
          childId
        ) &&
        !verifiedTrashedChildIdSet.has(
          childId
        )
    );


  const unresolvedUnexpectedChildCount =
    unresolvedUnexpectedChildIds.length;


  const unexpectedSubfolderCount =
    folderContents.reduce(
      (sum, row) =>
        sum +
        Number(
          row.unexpectedSubfolderCount || 0
        ),
      0
    );


  const missingExpectedFolderChildCount =
    folderContents.reduce(
      (sum, row) =>
        sum +
        Number(
          row.missingExpectedChildCount || 0
        ),
      0
    );


  const verified =
    lookupErrorCount === 0 &&

    existingPdfCount ===
    pdfFileIds.length &&

    existingFolderCount ===
    ticketFolderIds.length &&

    pdfsInExpectedFolder ===
    pdfFileIds.length;


  const safeForExactDeletion =
    verified === true &&
    pdfParentScopeViolationIds.length === 0 &&
    unexpectedSubfolderCount === 0 &&
    missingExpectedFolderChildCount === 0 &&
    unresolvedUnexpectedChildCount === 0;


  const exactDeletionObjectIds =
    accountPlanUniqueStrings_([
      ...pdfFileIds,
      ...verifiedShareMarkerIds,

      // ADD — Explicitly frozen, already-trashed direct children.
      ...verifiedTrashedChildIds,

      ...ticketFolderIds,
    ]).sort();


  const exactDeletionObjectCount =
    exactDeletionObjectIds.length;


  return {
    verified,

    safeForExactDeletion,

    destructive:
      false,

    writesPerformed:
      0,

    referenceCount,

    inventoryUniqueObjectCount,

    exactDeletionObjectCount,

    exactDeletionObjectIds,

    pdfFileIds,

    verifiedShareMarkerIds,

    // ADD — Explicit frozen deletion class.
    verifiedTrashedChildren,

    verifiedTrashedChildIds,

    ticketFolderIds,

    expectedPdfCount:
      pdfFileIds.length,

    expectedShareMarkerCount:
      verifiedShareMarkerIds.length,

    // ADD
    expectedTrashedChildCount:
      verifiedTrashedChildIds.length,

    expectedFolderCount:
      ticketFolderIds.length,

    existingPdfCount,

    existingFolderCount,

    pdfsInExpectedFolder,

    pdfParentScopeViolationCount:
      pdfParentScopeViolationIds.length,

    pdfParentScopeViolationIds,

    lookupErrorCount,

    actualFolderChildCount,

    unexpectedFolderChildCount,

    unexpectedSubfolderCount,

    missingExpectedFolderChildCount,

    unresolvedUnexpectedChildCount,

    unresolvedUnexpectedChildIds,

    folderContents,

    shareMarkerCandidates,

    shareMarkerInspections,

    pdfFiles,

    folders,

    inventoryConsistent:
      true,

    error:
      safeForExactDeletion
        ? null
        : "Google Drive artifacts are not safe for exact deletion.",
  };
}


// ============================================================================
// ADD — Secure read-only endpoint for exact Drive artifact verification.
// ============================================================================
exports.inspectAccountDriveArtifacts =
  onRequestV2(
    {
      region: REGION,
      cors: false,
      timeoutSeconds: 120,
      memory: "256MiB",

      // ADD — Required only so this read-only endpoint can authenticate
      // to the Workspace GAS inventory action.
      secrets: [MSI_DRIVE_DELETE_SECRET],


    },

    async (req, res) => {
      const {
        allowed,
        preflightHandled
      } = setCors(
        req,
        res
      );


      if (
        preflightHandled
      ) {
        return;
      }


      const origin =
        String(
          req.headers.origin ||
          ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {
        return res
          .status(403)
          .json({
            ok: false,
            error:
              "Origin not allowed.",
          });
      }


      if (
        req.method !== "POST"
      ) {
        return res
          .status(405)
          .json({
            ok: false,
            error:
              "Method not allowed.",
          });
      }


      try {
        await requireValidAppCheck_(
          req
        );


        const uid =
          await requireAuthUid(
            req
          );


        // Rebuild from server-side account inventory.
        // Do not accept Drive IDs from the browser.
        const inventoryResult =
          await buildAccountDeletionInventory_(
            uid
          );


        const pdfJobs =
          inventoryResult
            ?.inventory
            ?.dependentData
            ?.pdfJobs || {};


        const verification =
          await verifyExactAccountDriveArtifactSet_(
            pdfJobs
          );


        // ADD — Independent read-only Workspace inventory.
        //
        // This is diagnostic only at this checkpoint.
        // It does NOT yet alter the Firebase deletion plan.
        const uidHash =
          accountSha256_(
            uid
          );


               const gasFolderInventory =
          await callAccountDeletionDriveGasInventory_({
            uidHash,

            ticketFolderIds:
              verification
                ?.ticketFolderIds || [],
          });


        // ADD — GAS discovers trashed children; Firebase independently
        // performs exact-ID read verification on those discovered IDs.
        const gasTrashedChildren =
          (
            gasFolderInventory
              ?.inventory
              ?.folders || []
          )
            .flatMap(
              (folderRow) =>
                Array.isArray(
                  folderRow?.children
                )
                  ? folderRow.children.map(
                    (child) => ({
                      ...child,

                      inventoryFolderId:
                        String(
                          folderRow?.folderId || ""
                        ).trim(),
                    })
                  )
                  : []
            )
            .filter(
              (child) =>
                child?.trashed === true
            );


        const directVerificationDrive =
          await getDriveClientForPdf_();


        const gasTrashedFirebaseInspections =
          await Promise.all(
            gasTrashedChildren.map(
              async (child) => {
                const inspection =
                  await inspectAccountDriveArtifactId_(
                    directVerificationDrive,
                    child.id,
                    "trashedCandidate"
                  );

                return {
                  inventoryFolderId:
                    child.inventoryFolderId,

                  gas: {
                    id:
                      child.id,

                    name:
                      child.name || null,

                    mimeType:
                      child.mimeType || null,

                    parents:
                      Array.isArray(
                        child.parents
                      )
                        ? child.parents
                        : [],

                    trashed:
                      child.trashed === true,
                  },

                  firebase:
                    inspection,
                };
              }
            )
          );


        return res


          .status(200)
          .json({
            ok:
              true,

            verified:
              verification
                ?.verified === true,

            safeForExactDeletion:
              verification
                ?.safeForExactDeletion === true,

            destructive:
              false,

            writesPerformed:
              0,

            expected: {
              pdfFileCount:
                Number(
                  verification
                    ?.expectedPdfCount || 0
                ),

              shareMarkerCount:
                Number(
                  verification
                    ?.expectedShareMarkerCount || 0
                ),

              folderCount:
                Number(
                  verification
                    ?.expectedFolderCount || 0
                ),

              inventoryReferencedUniqueObjectCount:
                Number(
                  verification
                    ?.inventoryUniqueObjectCount || 0
                ),

              totalUniqueObjects:
                Number(
                  verification
                    ?.exactDeletionObjectCount || 0
                ),
            },

            observed: {
              existingPdfCount:
                Number(
                  verification
                    ?.existingPdfCount || 0
                ),

              existingFolderCount:
                Number(
                  verification
                    ?.existingFolderCount || 0
                ),

              pdfsInExpectedFolder:
                Number(
                  verification
                    ?.pdfsInExpectedFolder || 0
                ),

              pdfParentScopeViolationCount:
                Number(
                  verification
                    ?.pdfParentScopeViolationCount || 0
                ),

              lookupErrorCount:
                Number(
                  verification
                    ?.lookupErrorCount || 0
                ),

              actualFolderChildCount:
                Number(
                  verification
                    ?.actualFolderChildCount || 0
                ),

              unexpectedFolderChildCount:
                Number(
                  verification
                    ?.unexpectedFolderChildCount || 0
                ),

              unexpectedSubfolderCount:
                Number(
                  verification
                    ?.unexpectedSubfolderCount || 0
                ),

              missingExpectedFolderChildCount:
                Number(
                  verification
                    ?.missingExpectedFolderChildCount || 0
                ),
            },

            folderContents:
              verification
                ?.folderContents || [],

            shareMarkerCandidates:
              verification
                ?.shareMarkerCandidates || [],

            shareMarkerInspections:
              verification
                ?.shareMarkerInspections || [],

            verifiedShareMarkerIds:
              verification
                ?.verifiedShareMarkerIds || [],

            verifiedShareMarkerCount:
              Number(
                verification
                  ?.expectedShareMarkerCount || 0
              ),

            unresolvedUnexpectedChildIds:
              verification
                ?.unresolvedUnexpectedChildIds || [],

            unresolvedUnexpectedChildCount:
              Number(
                verification
                  ?.unresolvedUnexpectedChildCount || 0
              ),

            pdfFiles:
              verification
                ?.pdfFiles || [],

            folders:
              verification
                ?.folders || [],

            // ADD — Workspace Manager read-only enumeration.
            gasFolderInventory: {
              ok:
                gasFolderInventory
                  ?.ok === true,

              destructive:
                gasFolderInventory
                  ?.destructive === true,

              folderCount:
                Number(
                  gasFolderInventory
                    ?.inventory
                    ?.folderCount || 0
                ),

              childCount:
                Number(
                  gasFolderInventory
                    ?.inventory
                    ?.childCount || 0
                ),

              trashedChildCount:
                Number(
                  gasFolderInventory
                    ?.inventory
                    ?.trashedChildCount || 0
                ),

              folders:
                Array.isArray(
                  gasFolderInventory
                    ?.inventory
                    ?.folders
                )
                  ? gasFolderInventory
                    .inventory
                    .folders
                  : [],
            },
            // ADD — Exact-ID Firebase verification of every trashed
            // child discovered by the Workspace GAS identity.
            gasTrashedFirebaseInspections:
            gasTrashedFirebaseInspections,

            sourcePdfJobs: {
              count:
                Number(
                  pdfJobs?.count || 0
                ),

              ids:
                Array.isArray(
                  pdfJobs?.ids
                )
                  ? pdfJobs.ids
                  : [],
            },

            inventoryConsistent:
              verification
                ?.inventoryConsistent === true,

            error:
              verification
                ?.error || null,

            note:
              "Read-only Google Drive artifact verification. No Drive objects were modified.",
          });


      } catch (err) {
        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        const status =
          Number(
            err?.statusCode ||
            err?.status ||
            500
          );


        console.error(
          "[accountDeletion][driveInspect] failed",
          {
            status,
            error:
              message,
          }
        );


        return res
          .status(status)
          .json({
            ok: false,

            verified:
              false,

            safeForExactDeletion:
              false,

            destructive:
              false,

            writesPerformed:
              0,

            error:
              message,
          });
      }
    }
  );


// ============================================================================
// ADD — Read-only Google Drive verification for account-deletion planning.
//
// IMPORTANT:
// - receives only server-built inventory
// - performs no Drive writes
// - performs no RTDB / Firestore writes
// - fails closed if inventory is truncated or inconsistent
// ============================================================================
async function verifyAccountDriveArtifactsForPlan_(
  pdfJobs = {},
  uidHash = ""
) {
  const ticketFolderIds =
    accountPlanUniqueStrings_(
      pdfJobs
        ?.uniqueDriveTicketFolderIds
    ).sort();


  // No Drive ticket folders means GAS discovery is unnecessary.
  if (ticketFolderIds.length === 0) {
    return verifyExactAccountDriveArtifactSet_(
      pdfJobs
    );
  }


  const cleanUidHash =
    String(
      uidHash || ""
    ).trim();


  if (!cleanUidHash) {
    const err =
      new Error(
        "Account-deletion Drive planning requires a UID hash."
      );

    err.statusCode = 500;

    throw err;
  }


  // ADD — Workspace identity discovers the complete direct-child set,
  // including children already in Shared Drive trash.
  const gasInventoryResponse =
    await callAccountDeletionDriveGasInventory_({
      uidHash:
        cleanUidHash,

      ticketFolderIds,
    });


  const gasFolders =
    Array.isArray(
      gasInventoryResponse
        ?.inventory
        ?.folders
    )
      ? gasInventoryResponse
        .inventory
        .folders
      : [];


  const exactDrive =
    await getDriveClientForPdf_();


  const authoritativeFolderChildrenById =
    {};


  const seenChildIds =
    new Set();


  for (
    const folderRow
    of gasFolders
  ) {
    const folderId =
      String(
        folderRow?.folderId || ""
      ).trim();


    if (
      !folderId ||
      !ticketFolderIds.includes(
        folderId
      )
    ) {
      const err =
        new Error(
          "Workspace Drive inventory returned an unexpected ticket folder."
        );

      err.statusCode = 409;

      throw err;
    }


    const gasChildren =
      Array.isArray(
        folderRow?.children
      )
        ? folderRow.children
        : [];


    const verifiedChildren =
      [];


    for (
      const gasChild
      of gasChildren
    ) {
      const childId =
        String(
          gasChild?.id || ""
        ).trim();


      if (!childId) {
        const err =
          new Error(
            "Workspace Drive inventory returned a child without an ID."
          );

        err.statusCode = 409;

        throw err;
      }


      if (
        seenChildIds.has(
          childId
        )
      ) {
        const err =
          new Error(
            `Workspace Drive inventory returned duplicate child ID ${childId}.`
          );

        err.statusCode = 409;

        throw err;
      }


      seenChildIds.add(
        childId
      );


      // Firebase independently verifies every GAS-discovered object
      // by exact Drive ID before it may enter the deletion plan.
      const exact =
        await inspectAccountDriveArtifactId_(
          exactDrive,
          childId,
          "discoveredChild"
        );


      const exactParents =
        accountPlanUniqueStrings_(
          Array.isArray(
            exact?.parents
          )
            ? exact.parents
            : []
        );


      const gasParents =
        accountPlanUniqueStrings_(
          Array.isArray(
            gasChild?.parents
          )
            ? gasChild.parents
            : []
        );


      const exactMimeType =
        String(
          exact?.mimeType || ""
        ).trim();


      const gasMimeType =
        String(
          gasChild?.mimeType || ""
        ).trim();


      const metadataMatches =
        exact?.accessible === true &&
        exact?.exists === true &&
        String(
          exact?.id || ""
        ).trim() === childId &&
        exact?.trashed ===
          (gasChild?.trashed === true) &&
        exactMimeType ===
          gasMimeType &&
        exactParents.length === 1 &&
        exactParents[0] ===
          folderId &&
        gasParents.length === 1 &&
        gasParents[0] ===
          folderId;


      if (!metadataMatches) {
        const err =
          new Error(
            `Firebase exact-ID verification failed for GAS-discovered Drive child ${childId}.`
          );

        err.statusCode = 409;

        throw err;
      }


      verifiedChildren.push({
        id:
          childId,

        name:
          exact?.name || null,

        mimeType:
          exactMimeType || null,

        parents:
          exactParents,

        trashed:
          exact?.trashed === true,

        modifiedTime:
          exact?.modifiedTime || null,
      });
    }


    authoritativeFolderChildrenById[
      folderId
    ] =
      verifiedChildren;
  }


  for (
    const folderId
    of ticketFolderIds
  ) {
    if (
      !Object.prototype
        .hasOwnProperty.call(
          authoritativeFolderChildrenById,
          folderId
        )
    ) {
      const err =
        new Error(
          `Workspace Drive inventory omitted ticket folder ${folderId}.`
        );

      err.statusCode = 409;

      throw err;
    }
  }


  return verifyExactAccountDriveArtifactSet_(
    pdfJobs,
    {
      authoritativeFolderChildrenById,

      requireAuthoritativeFolderInventory:
        true,
    }
  );
}


exports.inspectAccountDeletion =
  onRequestV2(
    {
      region: REGION,
      cors: false,
      timeoutSeconds: 60,
      memory: "256MiB",
    },

    async (req, res) => {

      const {
        allowed,
        preflightHandled
      } = setCors(req, res);

      if (preflightHandled) {
        return;
      }


      const origin =
        String(req.headers.origin || "").trim();

      if (origin && !allowed) {
        return res
          .status(403)
          .json({
            ok: false,
            error: "Origin not allowed.",
          });
      }


      if (req.method !== "POST") {
        return res
          .status(405)
          .json({
            ok: false,
            error: "Method not allowed.",
          });
      }


      try {

        await requireValidAppCheck_(req);

        const uid =
          await requireAuthUid(req);

        const result =
          await buildAccountDeletionInventory_(uid);


        console.log(
          "[accountDeletion][inspect] dry run completed",
          {
            uid,

            projectId:
              firebaseProjectId,

            ticketCount:
              result
                ?.inventory
                ?.msi
                ?.ticketsOwned
                ?.count || 0,

            smdOrderCount:
              result
                ?.inventory
                ?.saveMyDate
                ?.ordersOwned
                ?.count || 0,

            scannerEntitlementCount:
              result
                ?.inventory
                ?.msiQrCode
                ?.entitlementsOwned
                ?.count || 0,

            legalHoldActive:
              result
                ?.inventory
                ?.retention
                ?.legalHoldActive === true,
          }
        );


        return res
          .status(200)
          .json(result);

      } catch (err) {

        const message =
          String(
            err?.message ||
            err ||
            "Internal error."
          );


        let status =
          Number(
            err?.statusCode ||
            err?.status ||
            0
          );


        if (!status) {
          status =
            /Authorization Bearer token|auth token/i.test(message)
              ? 401
              : 500;
        }


        console.error(
          "[accountDeletion][inspect] failed",
          {
            status,
            error: message,
          }
        );


        return res
          .status(status)
          .json({
            ok: false,
            dryRun: true,
            destructive: false,
            error: message,
          });
      }
    }
  );

// ============================================================================
// PHASE 2E — PERSIST RETAINED FINANCIAL ARCHIVE
//
// This endpoint writes ONLY the approved financial-retention archive.
//
// It does NOT:
// - delete RTDB data
// - delete Storage objects
// - delete Firestore ticket submissions
// - delete Firebase Auth
// - anonymize account data
// ============================================================================

exports.persistAccountRetentionArchive =

  onRequestV2(

    {

      region: REGION,

      cors: false,

      timeoutSeconds: 60,

      memory: "256MiB",

    },

    async (req, res) => {

      const {

        allowed,

        preflightHandled

      } = setCors(req, res);


      if (preflightHandled) {

        return;

      }


      const origin =

        String(
          req.headers.origin || ""
        ).trim();


      if (
        origin &&
        !allowed
      ) {

        return res

          .status(403)

          .json({

            ok: false,

            error:
              "Origin not allowed.",

          });

      }


      if (
        req.method !== "POST"
      ) {

        return res

          .status(405)

          .json({

            ok: false,

            error:
              "Method not allowed.",

          });

      }


      try {

        await requireValidAppCheck_(
          req
        );


        const uid =

          await requireAuthUid(
            req
          );


        // Rebuild the complete inventory server-side.
        // Never accept an archive payload from the browser.
        const result =

          await buildAccountDeletionInventory_(
            uid
          );


        const ticketClassification =

          result

            ?.inventory

            ?.classification

            ?.tickets ||

          {};


        const reviewRequiredCount =

          Number(

            ticketClassification

              ?.reviewRequired

              ?.count ||

            0

          );


        if (
          reviewRequiredCount > 0
        ) {

          return res

            .status(409)

            .json({

              ok: false,

              destructive: false,

              archivePersisted:
                false,

              error:
                "Account has ticket records requiring manual classification review.",

              reviewRequiredCount,

            });

        }


        const retainFinancialCount =

          Number(

            ticketClassification

              ?.retainFinancial

              ?.count ||

            0

          );


        const preview =

          result

            ?.inventory

            ?.retention

            ?.retainedCommercialArchivePreview ||

          null;


        if (
          !preview ||
          preview.mode !== "preview_only" ||
          preview.destructive !== false
        ) {

          return res

            .status(409)

            .json({

              ok: false,

              destructive: false,

              archivePersisted:
                false,

              error:
                "Valid retained-commercial archive preview is unavailable.",

            });

        }


        const previewCount =

          Number(
            preview.count || 0
          );


        if (
          previewCount !==
          retainFinancialCount
        ) {

          return res

            .status(409)

            .json({

              ok: false,

              destructive: false,

              archivePersisted:
                false,

              error:
                "Retention preview count does not match RETAIN_FINANCIAL classification.",

              retainFinancialCount,

              previewCount,

            });

        }


        // Require successful supporting inventories before
        // allowing the retention preparation step.
        const storageQueryError =

          result

            ?.inventory

            ?.dependentData

            ?.storage

            ?.queryError === true;


        const firestoreQueryError =

          result

            ?.inventory

            ?.dependentData

            ?.firestore

            ?.queryError === true;


        if (
          storageQueryError ||
          firestoreQueryError
        ) {

          return res

            .status(503)

            .json({

              ok: false,

              destructive: false,

              archivePersisted:
                false,

              error:
                "Account inventory contains unresolved query errors.",

              storageQueryError,

              firestoreQueryError,

            });

        }


        const archiveResult =

          await persistAccountRetentionArchive_(
            uid,
            preview
          );


        const legalHoldActive =

          result

            ?.inventory

            ?.retention

            ?.legalHoldActive === true;


        console.log(

          "[accountDeletion][retentionArchive] completed",

          {

            projectId:
              firebaseProjectId,

            expectedCount:
              archiveResult.expectedCount,

            createdCount:
              archiveResult.createdCount,

            existingCount:
              archiveResult.existingCount,

            writesPerformed:
              archiveResult.writesPerformed,

            legalHoldActive,

          }

        );


        return res

          .status(200)

          .json({

            ...archiveResult,

            legalHoldActive,

            // A legal hold does not prevent creating the
            // retention archive. It WILL prevent future deletion.
            deletionBlocked:
              legalHoldActive,

          });


      } catch (err) {

        const message =

          String(

            err?.message ||

            err ||

            "Internal error."

          );


        let status =

          Number(

            err?.statusCode ||

            err?.status ||

            0

          );


        if (!status) {

          status =

            /Authorization Bearer token|auth token/i.test(
              message
            )

              ? 401

              : 500;

        }


        console.error(

          "[accountDeletion][retentionArchive] failed",

          {

            status,

            error:
              message,

          }

        );


        return res

          .status(status)

          .json({

            ok: false,

            archivePersisted:
              false,

            destructive: false,

            error:
              message,

          });

      }

    }

  );


/* ================= END ACCOUNT LIFECYCLE INVENTORY / DRY RUN ================= */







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

function smdBuildOrderFromPayload_({
  payload,
  authUser,
  pricingContext
}) {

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

  const orderId =
    smdGenerateOrderId_();

  const catalog =
    pricingContext?.catalog ||
    MSI_PRICING_CATALOG_FALLBACK;

  const pricingSource =
    String(
      pricingContext?.source ||
      "fallback_direct"
    );

  const smdPackage =
    catalog
      ?.products
      ?.save_my_date
      ?.single_card || null;

  if (
    !smdPackage ||
    smdPackage.active === false
  ) {
    const err =
      new Error(
        "SaveMySiDate pricing package is unavailable."
      );

    err.statusCode = 503;
    throw err;
  }

  const finalAmount =
    money2_(
      Number(
        smdPackage.amount || 0
      )
    );

  if (
    !Number.isFinite(finalAmount) ||
    finalAmount <= 0
  ) {
    const err =
      new Error(
        "Invalid SaveMySiDate price."
      );

    err.statusCode = 500;
    throw err;
  }

  const currency =
    String(
      catalog.currency || "EUR"
    )
      .trim()
      .toUpperCase();

  const finalAmountMinor =
    moneyMinor_(finalAmount);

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
      pricingVersion:
        String(
          catalog.version ||
          "msi-pricing-2026-09-v1"
        ),

      pricingSource,

      product: "savemydate",

      pricingModel:
        String(
          smdPackage.pricingModel ||
          "one_time"
        ),

      packageKey:
        String(
          smdPackage.packageKey ||
          "save_my_date_single_page"
        ),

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


    let lifecycleUid = null;
    let writeLease = null;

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

      lifecycleUid =
        String(authUser.uid || "").trim();

      writeLease =
        await beginAccountWriteLease_(
          lifecycleUid,
          "smd_create_order"
        );

      //:::Load central price when order is created
      const pricingContext =
        await loadPricingCatalog_();

      const order =
        smdBuildOrderFromPayload_({
          payload,
          authUser,
          pricingContext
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
      const status =
        Number(
          err?.statusCode ||
          err?.status ||
          500
        );

      console.error(
        "[SMD] createSaveMyDateOrder failed:",
        {
          status,
          code: err?.code || null,
          error:
            err?.message ||
            String(err),
        }
      );

      return res.status(status).json({
        ok: false,
        error:
          err?.message ||
          "Internal error.",
        code:
          err?.code ||
          null
      });

    } finally {
      if (
        lifecycleUid &&
        writeLease?.leaseId
      ) {
        try {
          await endAccountWriteLease_(
            lifecycleUid,
            writeLease.leaseId
          );
        } catch (leaseErr) {
          console.error(
            "[SMD] createSaveMyDateOrder write lease cleanup failed:",
            {
              code:
                leaseErr?.code ||
                null,

              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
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

    let lifecycleUid = null;
    let writeLease = null;


    try {
      await requireValidAppCheck_(req);

      const authUser = await requireAuthUserForSmd_(req);
      const body = req.body || {};

      lifecycleUid =
        String(authUser.uid || "").trim();

      writeLease =
        await beginAccountWriteLease_(
          lifecycleUid,
          "smd_create_checkout_session"
        );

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
      const status =
        Number(
          err?.statusCode ||
          err?.status ||
          500
        );

      console.error(
        "[SMD] createSaveMyDateCheckoutSession failed:",
        {
          status,
          code:
            err?.code ||
            null,
          error:
            err?.message ||
            String(err),
        }
      );

      if (
        err?.code ===
        "account/deletion-in-progress" ||
        err?.code ===
        "account/lifecycle-write-blocked"
      ) {
        return res.status(409).json({
          ok: false,
          error:
            err?.message ||
            "Account changes are disabled.",
          code:
            err?.code ||
            null
        });
      }

      return res.status(status).json({
        ok: false,
        error:
          err?.message ||
          "Internal error.",
        code:
          err?.code ||
          null
      });

    } finally {
      if (
        lifecycleUid &&
        writeLease?.leaseId
      ) {
        try {
          await endAccountWriteLease_(
            lifecycleUid,
            writeLease.leaseId
          );
        } catch (leaseErr) {
          console.error(
            "[SMD] createSaveMyDateCheckoutSession write lease cleanup failed:",
            {
              code:
                leaseErr?.code ||
                null,

              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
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


    let lifecycleUid = null;
    let writeLease = null;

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

      const orderRef =
        admin.database().ref(
          `saveMyDateOrders/${orderId}`
        );

      const snap =
        await orderRef.get();

      if (!snap.exists()) {
        return res.status(404).json({
          ok: false,
          error:
            "Save My Date page not found."
        });
      }

      const preflightOrder =
        snap.val() || {};

      const preflightPublicPage =
        preflightOrder.publicPage || {};

      const preflightPaymentStatus =
        String(
          preflightOrder
            ?.payment
            ?.status ||
          ""
        ).toLowerCase();

      if (
        preflightPublicPage.enabled !== true ||
        String(
          preflightPublicPage.token || ""
        ) !== token ||
        preflightPaymentStatus !== "paid"
      ) {
        return res.status(403).json({
          ok: false,
          error:
            "This Save My Date page is not available."
        });
      }

      if (
        preflightOrder
          ?.responses
          ?.enabled !== true
      ) {
        return res.status(403).json({
          ok: false,
          error:
            "Responses are not enabled for this Save My Date page."
        });
      }

      lifecycleUid =
        String(
          preflightOrder.ownerUid || ""
        ).trim();

      if (!lifecycleUid) {
        return res.status(409).json({
          ok: false,
          error:
            "Save My Date account ownership is unavailable.",
          code:
            "account/owner-missing"
        });
      }

      writeLease =
        await beginAccountWriteLease_(
          lifecycleUid,
          "smd_submit_public_response"
        );

      // Re-read authoritative order after lifecycle protection
      // has been acquired. No account-owned mutation occurs
      // before this point.
      const protectedSnap =
        await orderRef.get();

      if (!protectedSnap.exists()) {
        return res.status(404).json({
          ok: false,
          error:
            "Save My Date page not found."
        });
      }

      const order =
        protectedSnap.val() || {};

      if (
        String(order.ownerUid || "").trim() !==
        lifecycleUid
      ) {
        return res.status(409).json({
          ok: false,
          error:
            "Save My Date account ownership changed.",
          code:
            "account/owner-mismatch"
        });
      }

      const publicPage =
        order.publicPage || {};

      const paymentStatus =
        String(
          order
            ?.payment
            ?.status ||
          ""
        ).toLowerCase();

      if (
        publicPage.enabled !== true ||
        String(
          publicPage.token || ""
        ) !== token ||
        paymentStatus !== "paid"
      ) {
        return res.status(403).json({
          ok: false,
          error:
            "This Save My Date page is not available."
        });
      }

      if (
        order
          ?.responses
          ?.enabled !== true
      ) {
        return res.status(403).json({
          ok: false,
          error:
            "Responses are not enabled for this Save My Date page."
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

      const ownerUid =
        lifecycleUid;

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
      const status =
        Number(
          err?.statusCode ||
          err?.status ||
          500
        );

      console.error(
        "[SMD] submitSaveMyDateResponse failed:",
        {
          status,
          code:
            err?.code ||
            null,
          error:
            err?.message ||
            String(err),
        }
      );

      if (
        err?.code ===
        "account/deletion-in-progress" ||
        err?.code ===
        "account/lifecycle-write-blocked"
      ) {
        return res.status(409).json({
          ok: false,
          error:
            err?.message ||
            "Account changes are disabled.",
          code:
            err?.code ||
            null
        });
      }

      return res.status(status).json({
        ok: false,
        error:
          err?.message ||
          "Internal error.",
        code:
          err?.code ||
          null
      });

    } finally {
      if (
        lifecycleUid &&
        writeLease?.leaseId
      ) {
        try {
          await endAccountWriteLease_(
            lifecycleUid,
            writeLease.leaseId
          );
        } catch (leaseErr) {
          console.error(
            "[SMD] submitSaveMyDateResponse write lease cleanup failed:",
            {
              code:
                leaseErr?.code ||
                null,
              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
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

    let lifecycleUid = null;
    let writeLease = null;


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

      const paymentStatus =
        smdGetOrderActivationStatus_(order);

      if (
        smdIsActivePaymentStatus_(
          paymentStatus
        )
      ) {
        lifecycleUid =
          String(
            authUser.uid || ""
          ).trim();

        writeLease =
          await beginAccountWriteLease_(
            lifecycleUid,
            "smd_host_summary_repair"
          );

        // Re-read under the lifecycle lease so that all
        // repair/email decisions use protected state.
        const protectedOrderSnap =
          await admin
            .database()
            .ref(
              `saveMyDateOrders/${orderId}`
            )
            .get();

        if (!protectedOrderSnap.exists()) {
          return res.status(404).json({
            ok: false,
            error:
              "Save My Date order not found."
          });
        }

        const protectedOrder =
          protectedOrderSnap.val() || {};

        if (
          String(
            protectedOrder.ownerUid || ""
          ) !== lifecycleUid
        ) {
          return res.status(403).json({
            ok: false,
            error:
              "You do not have access to this Save My Date order."
          });
        }

        const protectedPaymentStatus =
          smdGetOrderActivationStatus_(
            protectedOrder
          );

        if (
          smdIsActivePaymentStatus_(
            protectedPaymentStatus
          )
        ) {
          const ensured =
            await ensureSaveMyDatePublicPageForPaidOrder_(
              orderId
            );

          // For gifted orders, the host-ready email should
          // also be possible. The helper is idempotent.
          if (
            ensured?.ok &&
            ensured?.publicUrl
          ) {
            try {
              await sendSaveMyDateHostReadyEmail_(
                orderId,
                ensured.publicUrl
              );
            } catch (emailErr) {
              console.warn(
                "[SMD] host summary public email check failed:",
                {
                  orderId,
                  paymentStatus:
                    protectedPaymentStatus,
                  error:
                    emailErr?.message ||
                    String(emailErr)
                }
              );
            }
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
      const status =
        Number(
          err?.statusCode ||
          err?.status ||
          500
        );

      console.error(
        "[SMD] getSaveMyDateHostSummary failed:",
        {
          status,
          code:
            err?.code ||
            null,
          error:
            err?.message ||
            String(err),
        }
      );

      if (
        err?.code ===
        "account/deletion-in-progress" ||
        err?.code ===
        "account/lifecycle-write-blocked"
      ) {
        return res.status(409).json({
          ok: false,
          error:
            err?.message ||
            "Account changes are disabled.",
          code:
            err?.code ||
            null
        });
      }

      return res.status(status).json({
        ok: false,
        error:
          err?.message ||
          "Internal error.",
        code:
          err?.code ||
          null
      });

    } finally {
      if (
        lifecycleUid &&
        writeLease?.leaseId
      ) {
        try {
          await endAccountWriteLease_(
            lifecycleUid,
            writeLease.leaseId
          );
        } catch (leaseErr) {
          console.error(
            "[SMD] getSaveMyDateHostSummary write lease cleanup failed:",
            {
              code:
                leaseErr?.code ||
                null,
              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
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


    let lifecycleUid = null;
    let writeLease = null;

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
  {
    region: "europe-west1",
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
  {
    region: "europe-west1",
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

    const pricingContext =
      await loadPricingCatalog_();

    const ambassadorRules =
      pricingContext.catalog
        ?.promotions
        ?.ambassador || {};

    const customerDiscountMaxPercent =
      clampNumber_(
        ambassadorRules.customerDiscountMaxPercent,
        0,
        20
      );

    const agentPayoutMinPercent =
      clampNumber_(
        ambassadorRules.agentPayoutMinPercent,
        20,
        30
      );

    const agentPayoutMaxPercent =
      clampNumber_(
        ambassadorRules.agentPayoutMaxPercent,
        agentPayoutMinPercent,
        30
      );

    if (
      !(
        discountPercent > 0 &&
        discountPercent <= customerDiscountMaxPercent
      )
    ) {
      throw new HttpsError(
        "invalid-argument",
        `discountPercent must be > 0 and <= ${customerDiscountMaxPercent}.`
      );
    }

    if (
      !(
        commissionPercent >= agentPayoutMinPercent &&
        commissionPercent <= agentPayoutMaxPercent
      )
    ) {
      throw new HttpsError(
        "invalid-argument",
        `commissionPercent must be between ${agentPayoutMinPercent} and ${agentPayoutMaxPercent}.`
      );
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

    let uid = null;
    let writeLease = null;

    try {
      uid = await requireAuthUid(req);

      const ticketId = String(req.body?.ticketId || "").trim();

      if (!ticketId) {
        return res.status(400).json({ error: "Missing ticketId." });
      }

      // Account lifecycle gate.
      // Acquire before reading/mutating ticket payment state so deletion
      // and payment-review writes serialize on the same lifecycle record.
      writeLease = await beginAccountWriteLease_(
        uid,
        "msi_begin_ticket_payment_review"
      );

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

      const paymentStatus = String(
        ticket?.access?.paymentStatus || "pending"
      ).toLowerCase();

      if (
        paymentStatus === "paid" ||
        paymentStatus === "gifted"
      ) {
        return res.status(409).json({
          error: `Ticket is already ${paymentStatus}.`
        });
      }

      const commercial = ticket.commercial || {};
      const amountDue = Number(commercial.finalAmount || 0);
      const currency =
        String(commercial.currency || "EUR").trim() || "EUR";

      if (!amountDue || amountDue <= 0) {
        return res.status(409).json({
          error: "Ticket has no payable amount."
        });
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
      const status =
        Number(err?.statusCode || err?.status || 500);

      console.error("[beginTicketPaymentReview] failed:", {
        status,
        code: err?.code || null,
        error: err?.message || String(err),
      });

      if (
        err?.code === "account/deletion-in-progress" ||
        err?.code === "account/lifecycle-write-blocked"
      ) {
        return res.status(409).json({
          ok: false,
          error:
            err?.message ||
            "Account changes are disabled.",
          code: err?.code,
        });
      }

      return res.status(status).json({
        ok: false,
        error: err?.message || "Internal error.",
        code: err?.code || null,
      });

    } finally {
      if (uid && writeLease?.leaseId) {
        try {
          await endAccountWriteLease_(
            uid,
            writeLease.leaseId
          );
        } catch (leaseErr) {
          console.error(
            "[beginTicketPaymentReview] write lease cleanup failed:",
            {
              code: leaseErr?.code || null,
              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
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


  const pricingContext =
    await loadPricingCatalog_();

  console.log("[pricing] ticket catalog:", {
    source: pricingContext.source,
    version:
      pricingContext.catalog?.version ||
      null,
  });

  const computedCommercial =
    computeTicketCommercialSnapshot_(
      payload,
      resolvedAgentPromo,
      pricingContext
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
  version: "msi-pricing-2026-09-v1",
  currency: "EUR",

  products: {
    msi_invitation: {
      pricingModel: "one_time",
      planKey: "one_off",

      private_standard: {
        label: "Private Invitation",
        amount: 75,
        active: true,
      },

      wedding: {
        label: "Wedding Invitation",
        amount: 120,
        active: true,
      },

      corporate: {
        label: "Corporate Invitation",
        amount: 240,
        active: true,
      },

      pdf_qr: {
        label: "Personalized PDF/QR",
        amountPerUnit: 3,
        discountEligible: false,
        commissionEligible: false,
        active: true,
      },
    },

    msi_qrcode: {
      plans: {
        msiqr_starter: {
          label: "MSI QR Starter",
          amount: 29,
          scanAllowance: 200,
          hostSeatIncluded: true,
          includedDelegateSeats: 0,
          advancedReporting: false,
          entitlementTermDays: 365,
          active: true,
        },

        msiqr_standard: {
          label: "MSI QR Standard",
          amount: 59,
          scanAllowance: 500,
          hostSeatIncluded: true,
          includedDelegateSeats: 1,
          advancedReporting: false,
          entitlementTermDays: 365,
          active: true,
        },

        msiqr_pro: {
          label: "MSI QR Pro",
          amount: 119,
          scanAllowance: 1500,
          hostSeatIncluded: true,
          includedDelegateSeats: 3,
          advancedReporting: true,
          entitlementTermDays: 365,
          active: true,
        },
      },

      addons: {
        extraDelegateSeatAmount: 12,
        extra250ScansAmount: 12,
        extra1000ScansAmount: 35,
        advancedReportingAmount: 19,
      },
    },

    save_my_date: {
      single_card: {
        label: "SaveMySiDate",
        amount: 9.99,
        pricingModel: "one_time",
        packageKey: "save_my_date_single_page",
        active: true,
      },
    },
  },

  promotions: {
    ambassador: {
      customerDiscountMaxPercent: 20,

      agentPayoutMinPercent: 20,
      agentPayoutMaxPercent: 30,
      defaultAgentPayoutPercent: 20,

      payoutBase: "discounted_invitation_only",
    },
  },
};


function pricingIsPlainObject_(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function pricingDeepMerge_(base, override) {
  const out = pricingIsPlainObject_(base) ? { ...base } : {};

  if (!pricingIsPlainObject_(override)) {
    return out;
  }

  for (const [key, value] of Object.entries(override)) {
    if (pricingIsPlainObject_(value) && pricingIsPlainObject_(out[key])) {
      out[key] = pricingDeepMerge_(out[key], value);
    } else {
      out[key] = value;
    }
  }

  return out;
}

function validatePricingCatalog_(catalog = {}) {
  const errors = [];

  const currency = String(catalog.currency || "").trim().toUpperCase();

  if (currency !== "EUR") {
    errors.push("currency must remain EUR");
  }

  const invitation = catalog?.products?.msi_invitation || {};
  const scanner = catalog?.products?.msi_qrcode || {};
  const smd = catalog?.products?.save_my_date?.single_card || {};
  const ambassador = catalog?.promotions?.ambassador || {};

  const requirePositive = (value, path) => {
    const n = Number(value);

    if (!Number.isFinite(n) || n <= 0) {
      errors.push(`${path} must be > 0`);
    }
  };

  const requireNonNegative = (value, path) => {
    const n = Number(value);

    if (!Number.isFinite(n) || n < 0) {
      errors.push(`${path} must be >= 0`);
    }
  };

  requirePositive(
    invitation?.private_standard?.amount,
    "products.msi_invitation.private_standard.amount"
  );

  requirePositive(
    invitation?.wedding?.amount,
    "products.msi_invitation.wedding.amount"
  );

  requirePositive(
    invitation?.corporate?.amount,
    "products.msi_invitation.corporate.amount"
  );

  requirePositive(
    invitation?.pdf_qr?.amountPerUnit,
    "products.msi_invitation.pdf_qr.amountPerUnit"
  );

  if (invitation?.pdf_qr?.discountEligible !== false) {
    errors.push(
      "products.msi_invitation.pdf_qr.discountEligible must be false"
    );
  }

  if (invitation?.pdf_qr?.commissionEligible !== false) {
    errors.push(
      "products.msi_invitation.pdf_qr.commissionEligible must be false"
    );
  }

  for (const code of [
    "msiqr_starter",
    "msiqr_standard",
    "msiqr_pro"
  ]) {
    const plan = scanner?.plans?.[code] || {};

    requirePositive(
      plan.amount,
      `products.msi_qrcode.plans.${code}.amount`
    );

    requirePositive(
      plan.scanAllowance,
      `products.msi_qrcode.plans.${code}.scanAllowance`
    );

    requireNonNegative(
      plan.includedDelegateSeats,
      `products.msi_qrcode.plans.${code}.includedDelegateSeats`
    );

    requirePositive(
      plan.entitlementTermDays,
      `products.msi_qrcode.plans.${code}.entitlementTermDays`
    );
  }

  requireNonNegative(
    scanner?.addons?.extraDelegateSeatAmount,
    "products.msi_qrcode.addons.extraDelegateSeatAmount"
  );

  requireNonNegative(
    scanner?.addons?.extra250ScansAmount,
    "products.msi_qrcode.addons.extra250ScansAmount"
  );

  requireNonNegative(
    scanner?.addons?.extra1000ScansAmount,
    "products.msi_qrcode.addons.extra1000ScansAmount"
  );

  requireNonNegative(
    scanner?.addons?.advancedReportingAmount,
    "products.msi_qrcode.addons.advancedReportingAmount"
  );

  requirePositive(
    smd.amount,
    "products.save_my_date.single_card.amount"
  );

  const customerDiscountMaxPercent =
    Number(ambassador.customerDiscountMaxPercent);

  if (
    !Number.isFinite(customerDiscountMaxPercent) ||
    customerDiscountMaxPercent < 0 ||
    customerDiscountMaxPercent > 20
  ) {
    errors.push(
      "promotions.ambassador.customerDiscountMaxPercent must be between 0 and 20"
    );
  }

  const agentPayoutMinPercent =
    Number(ambassador.agentPayoutMinPercent);

  const agentPayoutMaxPercent =
    Number(ambassador.agentPayoutMaxPercent);

  const defaultAgentPayoutPercent =
    Number(ambassador.defaultAgentPayoutPercent);

  if (
    !Number.isFinite(agentPayoutMinPercent) ||
    agentPayoutMinPercent < 20 ||
    agentPayoutMinPercent > 30
  ) {
    errors.push(
      "promotions.ambassador.agentPayoutMinPercent must be between 20 and 30"
    );
  }

  if (
    !Number.isFinite(agentPayoutMaxPercent) ||
    agentPayoutMaxPercent < 20 ||
    agentPayoutMaxPercent > 30 ||
    agentPayoutMaxPercent < agentPayoutMinPercent
  ) {
    errors.push(
      "promotions.ambassador.agentPayoutMaxPercent must be between min and 30"
    );
  }

  if (
    !Number.isFinite(defaultAgentPayoutPercent) ||
    defaultAgentPayoutPercent < agentPayoutMinPercent ||
    defaultAgentPayoutPercent > agentPayoutMaxPercent
  ) {
    errors.push(
      "promotions.ambassador.defaultAgentPayoutPercent must be inside the configured payout range"
    );
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}

async function loadPricingCatalog_() {
  const fallback =
    JSON.parse(JSON.stringify(MSI_PRICING_CATALOG_FALLBACK));

  try {
    const snap =
      await rtdb.ref("config/pricingCatalog").get();

    if (!snap.exists()) {
      console.warn(
        "[pricing] RTDB config/pricingCatalog missing; using fallback."
      );

      return {
        catalog: fallback,
        source: "fallback_missing",
      };
    }

    const live = snap.val() || {};

    if (!String(live.version || "").trim()) {
      console.error(
        "[pricing] Live catalog rejected: missing version."
      );

      return {
        catalog: fallback,
        source: "fallback_invalid",
      };
    }

    const merged =
      pricingDeepMerge_(fallback, live);

    const validation =
      validatePricingCatalog_(merged);

    if (!validation.ok) {
      console.error(
        "[pricing] Live catalog rejected; using fallback.",
        {
          errors: validation.errors,
        }
      );

      return {
        catalog: fallback,
        source: "fallback_invalid",
      };
    }

    return {
      catalog: merged,
      source: "rtdb",
    };

  } catch (error) {
    console.error(
      "[pricing] RTDB catalog load failed; using fallback.",
      {
        error: error?.message || String(error),
      }
    );

    return {
      catalog: fallback,
      source: "fallback_error",
    };
  }
}

// ============================================================================
// PUBLIC PRICING CATALOG
// ----------------------------------------------------------------------------
// Public/display-only projection of the validated central pricing catalogue.
//
// IMPORTANT:
// - Browser display only.
// - Does NOT expose ambassador/payout rules.
// - Does NOT become payment authority.
// - Stripe/payment functions continue to calculate prices server-side.
// - No Auth/App Check here? This endpoint contains deliberately public information:
/*
€75,€120,€240,€3,€9.99,€29 / €59 / €119,QR add-on prices
It has no write access and exposes no customer or payment data.
That makes it suitable for things like your public Price List page without requiring a visitor to sign in.
The important security boundary remains:
Public endpoint
    = DISPLAY prices only
createTicketCheckoutSession
createScannerCheckoutSession
createSaveMyDateOrder
    = COMMERCIAL AUTHORITY
The latter still independently reads the validated catalogue server-side.
Your existing CORS allowlist already contains MSI, MSIQRCode and SaveMySiDate PROD domains, and all three DEV hosting environments, so we don't need another CORS patch for this endpoint.
*/
// ============================================================================
function buildPublicPricingCatalog_(pricingContext = {}) {
  const catalog =
    pricingContext?.catalog ||
    MSI_PRICING_CATALOG_FALLBACK;

  const invitation =
    catalog?.products?.msi_invitation || {};

  const scanner =
    catalog?.products?.msi_qrcode || {};

  const smd =
    catalog?.products?.save_my_date?.single_card || {};

  const scannerPlans = scanner?.plans || {};

  return {
    version: String(
      catalog?.version ||
      "msi-pricing-2026-09-v1"
    ),

    source: String(
      pricingContext?.source ||
      "fallback_direct"
    ),

    currency: String(
      catalog?.currency ||
      "EUR"
    )
      .trim()
      .toUpperCase(),

    products: {
      msi_invitation: {
        private_standard: {
          label: String(
            invitation?.private_standard?.label ||
            "Private Invitation"
          ),
          amount: Number(
            invitation?.private_standard?.amount || 0
          ),
          active:
            invitation?.private_standard?.active !== false,
        },

        wedding: {
          label: String(
            invitation?.wedding?.label ||
            "Wedding Invitation"
          ),
          amount: Number(
            invitation?.wedding?.amount || 0
          ),
          active:
            invitation?.wedding?.active !== false,
        },

        corporate: {
          label: String(
            invitation?.corporate?.label ||
            "Corporate Invitation"
          ),
          amount: Number(
            invitation?.corporate?.amount || 0
          ),
          active:
            invitation?.corporate?.active !== false,
        },

        pdf_qr: {
          label: String(
            invitation?.pdf_qr?.label ||
            "Personalized PDF/QR"
          ),
          amountPerUnit: Number(
            invitation?.pdf_qr?.amountPerUnit || 0
          ),
          active:
            invitation?.pdf_qr?.active !== false,
        },
      },

      msi_qrcode: {
        plans: {
          msiqr_starter: {
            label: String(
              scannerPlans?.msiqr_starter?.label ||
              "MSI QR Starter"
            ),
            amount: Number(
              scannerPlans?.msiqr_starter?.amount || 0
            ),
            scanAllowance: Number(
              scannerPlans?.msiqr_starter?.scanAllowance || 0
            ),
            hostSeatIncluded:
              scannerPlans?.msiqr_starter?.hostSeatIncluded === true,
            includedDelegateSeats: Number(
              scannerPlans?.msiqr_starter?.includedDelegateSeats || 0
            ),
            advancedReporting:
              scannerPlans?.msiqr_starter?.advancedReporting === true,
            entitlementTermDays: Number(
              scannerPlans?.msiqr_starter?.entitlementTermDays || 365
            ),
            active:
              scannerPlans?.msiqr_starter?.active !== false,
          },

          msiqr_standard: {
            label: String(
              scannerPlans?.msiqr_standard?.label ||
              "MSI QR Standard"
            ),
            amount: Number(
              scannerPlans?.msiqr_standard?.amount || 0
            ),
            scanAllowance: Number(
              scannerPlans?.msiqr_standard?.scanAllowance || 0
            ),
            hostSeatIncluded:
              scannerPlans?.msiqr_standard?.hostSeatIncluded === true,
            includedDelegateSeats: Number(
              scannerPlans?.msiqr_standard?.includedDelegateSeats || 0
            ),
            advancedReporting:
              scannerPlans?.msiqr_standard?.advancedReporting === true,
            entitlementTermDays: Number(
              scannerPlans?.msiqr_standard?.entitlementTermDays || 365
            ),
            active:
              scannerPlans?.msiqr_standard?.active !== false,
          },

          msiqr_pro: {
            label: String(
              scannerPlans?.msiqr_pro?.label ||
              "MSI QR Pro"
            ),
            amount: Number(
              scannerPlans?.msiqr_pro?.amount || 0
            ),
            scanAllowance: Number(
              scannerPlans?.msiqr_pro?.scanAllowance || 0
            ),
            hostSeatIncluded:
              scannerPlans?.msiqr_pro?.hostSeatIncluded === true,
            includedDelegateSeats: Number(
              scannerPlans?.msiqr_pro?.includedDelegateSeats || 0
            ),
            advancedReporting:
              scannerPlans?.msiqr_pro?.advancedReporting === true,
            entitlementTermDays: Number(
              scannerPlans?.msiqr_pro?.entitlementTermDays || 365
            ),
            active:
              scannerPlans?.msiqr_pro?.active !== false,
          },
        },

        addons: {
          extraDelegateSeatAmount: Number(
            scanner?.addons?.extraDelegateSeatAmount || 0
          ),

          extra250ScansAmount: Number(
            scanner?.addons?.extra250ScansAmount || 0
          ),

          extra1000ScansAmount: Number(
            scanner?.addons?.extra1000ScansAmount || 0
          ),

          advancedReportingAmount: Number(
            scanner?.addons?.advancedReportingAmount || 0
          ),
        },
      },

      save_my_date: {
        single_card: {
          label: String(
            smd?.label ||
            "SaveMySiDate"
          ),
          amount: Number(
            smd?.amount || 0
          ),
          active:
            smd?.active !== false,
        },
      },
    },
  };
}


exports.getPublicPricingCatalog = onRequestV2(
  {
    region: REGION,
    cors: false,
    timeoutSeconds: 30,
    memory: "256MiB",
  },
  async (req, res) => {
    const { allowed, preflightHandled } =
      setCors(req, res);

    if (preflightHandled) return;

    const origin =
      String(req.headers.origin || "").trim();

    if (origin && !allowed) {
      return res
        .status(403)
        .json({
          ok: false,
          error: "Origin not allowed.",
        });
    }

    if (req.method !== "GET") {
      return res
        .status(405)
        .json({
          ok: false,
          error: "Method not allowed.",
        });
    }

    try {
      const pricingContext =
        await loadPricingCatalog_();

      const publicCatalog =
        buildPublicPricingCatalog_(
          pricingContext
        );

      // Prices should reflect the current validated central catalogue
      // instead of a stale browser/proxy copy.
      res.set(
        "Cache-Control",
        "no-store, max-age=0"
      );

      return res
        .status(200)
        .json({
          ok: true,
          ...publicCatalog,
        });

    } catch (err) {
      console.error(
        "[getPublicPricingCatalog] failed:",
        {
          error:
            err?.message ||
            String(err),
        }
      );

      return res
        .status(500)
        .json({
          ok: false,
          error:
            "Pricing information is temporarily unavailable.",
        });
    }
  }
);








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



function resolveInvitationServiceAmount_({
  catalog,
  category,
  payload
}) {
  const invitation =
    catalog?.products?.msi_invitation || {};

  const invitationType = String(
    payload?.invitationType ||
    payload?.typeKey ||
    payload?.type ||
    payload?.form?.invitationType ||
    payload?.form?.typeKey ||
    ""
  ).trim().toLowerCase();

  const invitationPackageKey =
    category === "corporate"
      ? "corporate"
      : invitationType === "wedding"
        ? "wedding"
        : "private_standard";

  const selectedPackage =
    invitation?.[invitationPackageKey];

  if (
    !selectedPackage ||
    selectedPackage.active === false
  ) {
    const err = new Error(
      `Invitation pricing package is unavailable: ${invitationPackageKey}`
    );

    err.statusCode = 503;
    throw err;
  }

  const serviceAmount =
    Number(selectedPackage.amount);

  if (
    !Number.isFinite(serviceAmount) ||
    serviceAmount <= 0
  ) {
    const err = new Error(
      `Invalid invitation price for package: ${invitationPackageKey}`
    );

    err.statusCode = 500;
    throw err;
  }

  return {
    serviceAmount: money2_(serviceAmount),

    invitationPackageKey,

    invitationPackageLabel: String(
      selectedPackage.label ||
      invitationPackageKey
    ).trim(),

    // Kept only for backward-compatible commercial records.
    // Launch pricing is now disabled.
    launchOfferApplied: false,
    launchOfferAmount: 0,
  };
}


// Build ticket commercial snapshot.
//
// Frozen rules:
// Private €75
// Wedding €120
// Corporate €240
// PDF/QR €3 each
//
// Promo discount:
// invitation only, max 20%
//
// Agent payout:
// discounted invitation only, 20%-30%
//
// PDF/QR:
// no discount and no agent commission.
function computeTicketCommercialSnapshot_(
  payload = {},
  resolvedPromo = null,
  pricingContext = {}
) {
  const catalog =
    pricingContext?.catalog ||
    MSI_PRICING_CATALOG_FALLBACK;

  const pricingSource =
    String(
      pricingContext?.source ||
      "fallback_direct"
    );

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

  const currency =
    String(catalog.currency || "EUR")
      .trim()
      .toUpperCase();

  const invitationCatalog =
    catalog?.products?.msi_invitation || {};

  const {
    serviceAmount,
    invitationPackageKey,
    invitationPackageLabel,
    launchOfferApplied,
    launchOfferAmount,
  } = resolveInvitationServiceAmount_({
    catalog,
    category,
    payload,
  });

  const pdfQrConfig =
    invitationCatalog?.pdf_qr || {};

  const pdfQrUnitAmount =
    Number(pdfQrConfig.amountPerUnit || 0);

  const pdfQrQuantity =
    getPdfQrQuantityFromPayload_(payload);

  if (
    pdfQrQuantity > 0 &&
    pdfQrConfig.active === false
  ) {
    const err =
      new Error(
        "Personalized PDF/QR pricing package is unavailable."
      );

    err.statusCode = 503;
    throw err;
  }

  if (
    !Number.isFinite(pdfQrUnitAmount) ||
    pdfQrUnitAmount < 0
  ) {
    const err =
      new Error("Invalid PDF/QR unit price.");

    err.statusCode = 500;
    throw err;
  }

  const pdfQrAmount =
    money2_(
      pdfQrUnitAmount *
      pdfQrQuantity
    );

  // Backward-compatible naming.
  const ticketUnitAmount = pdfQrUnitAmount;
  const ticketQuantity = pdfQrQuantity;
  const ticketAmount = pdfQrAmount;

  const packageKey =
    pdfQrQuantity > 0
      ? "digital_with_pdf_qr"
      : "digital_only";

  const originalAmount =
    money2_(
      serviceAmount +
      pdfQrAmount
    );

  const promoCode =
    normalizePromoCode_(
      payload?.promo ||
      payload?.promoCode ||
      ""
    );

  const ambassadorRules =
    catalog?.promotions?.ambassador || {};

  // Customer discount can never exceed 20%.
  const customerDiscountMaxPercent =
    clampNumber_(
      ambassadorRules.customerDiscountMaxPercent,
      0,
      20
    );

  // Agent payout hard boundaries: 20%-30%.
  const agentPayoutMinPercent =
    clampNumber_(
      ambassadorRules.agentPayoutMinPercent,
      20,
      30
    );

  const agentPayoutMaxPercent =
    clampNumber_(
      ambassadorRules.agentPayoutMaxPercent,
      agentPayoutMinPercent,
      30
    );

  const defaultAgentPayoutPercent =
    clampNumber_(
      ambassadorRules.defaultAgentPayoutPercent,
      agentPayoutMinPercent,
      agentPayoutMaxPercent
    );

  let promoType = null;
  let agentUid = null;
  let agentId = null;

  let discountPercent = 0;
  let agentPayoutPercent = 0;

  if (promoCode && resolvedPromo) {
    promoType = "agent";

    agentUid =
      resolvedPromo.agentUid;

    agentId =
      resolvedPromo.agentId;

    discountPercent =
      clampNumber_(
        resolvedPromo.discountPercent,
        0,
        customerDiscountMaxPercent
      );

    const requestedPayoutPercent =
      Number(
        resolvedPromo.commissionPercent ||
        defaultAgentPayoutPercent
      );

    agentPayoutPercent =
      clampNumber_(
        requestedPayoutPercent,
        agentPayoutMinPercent,
        agentPayoutMaxPercent
      );
  }

  // Discount ONLY the invitation.
  const discountBaseAmount =
    serviceAmount;

  const discountAmount =
    money2_(
      (
        discountBaseAmount *
        discountPercent
      ) / 100
    );

  const discountedServiceAmount =
    money2_(
      serviceAmount -
      discountAmount
    );

  // PDF/QR added afterwards at full price.
  const finalAmount =
    money2_(
      discountedServiceAmount +
      pdfQrAmount
    );

  // Ambassador payout excludes PDF/QR.
  const agentPayoutBaseAmount =
    promoType === "agent"
      ? discountedServiceAmount
      : 0;

  const agentPayoutAmount =
    promoType === "agent"
      ? money2_(
        (
          agentPayoutBaseAmount *
          agentPayoutPercent
        ) / 100
      )
      : 0;

  return {
    pricingVersion:
      String(
        catalog.version ||
        "msi-pricing-2026-09-v1"
      ),

    pricingSource,

    pricingModel:
      invitationCatalog?.pricingModel ||
      "one_time",

    product: "invitation",
    category,
    planKey,

    // Existing overall package field.
    packageKey,

    // New base invitation package.
    invitationPackageKey,
    invitationPackageLabel,

    serviceAmount,
    digitalAmount: serviceAmount,

    // Legacy fields retained but disabled.
    launchOfferApplied,
    launchOfferAmount,

    // Discount applies to invitation only.
    discountBase: "invitation_only",
    discountBaseAmount,
    discountPercent,
    discountAmount,

    discountAmountMinor:
      moneyMinor_(discountAmount),

    discountedServiceAmount,

    discountedServiceAmountMinor:
      moneyMinor_(discountedServiceAmount),

    // PDF/QR is full-price.
    pdfQrUnitAmount,
    pdfQrQuantity,
    pdfQrAmount,

    pdfQrBillable:
      pdfQrQuantity > 0,

    pdfQrDiscountEligible: false,
    pdfQrCommissionEligible: false,

    // Existing Host Admin compatibility.
    ticketUnitAmount,
    ticketQuantity,
    ticketAmount,

    originalAmount,

    originalAmountMinor:
      moneyMinor_(originalAmount),

    finalAmount,

    finalAmountMinor:
      moneyMinor_(finalAmount),

    currency,

    promoCode:
      promoCode || null,

    promoType,
    agentUid,
    agentId,

    agentPayoutPercent,

    agentPayoutBase:
      "discounted_invitation_only",

    agentPayoutBaseAmount,

    agentPayoutAmount,

    agentPayoutAmountMinor:
      moneyMinor_(agentPayoutAmount),

    // Backward-compatible aliases.
    commissionPercent:
      agentPayoutPercent,

    commissionAmount:
      agentPayoutAmount,

    attributionStatus:
      promoType === "agent"
        ? "attached"
        : "none",

    saleStatus:
      "not_accrued",

    attachedAt:
      nowMs_(),

    pricingNotes:
      "Customer discount and agent payout apply to the invitation only; PDF/QR is full-price, non-discountable, and non-commissionable.",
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


  const promoCode =
    normalizePromoCode_(
      commercial.promoCode || ""
    );

  const originalAmount =
    Number(commercial.originalAmount || 0);

  const discountAmount =
    Number(commercial.discountAmount || 0);

  const finalAmount =
    Number(commercial.finalAmount || 0);

  const discountPercent =
    Number(commercial.discountPercent || 0);

  const commissionPercent =
    Number(
      commercial.agentPayoutPercent ??
      commercial.commissionPercent ??
      0
    );

  const currency =
    String(
      commercial.currency || "EUR"
    ).trim() || "EUR";


  // New pricing records contain the exact payout base.
  //
  // Older records do not. For those, preserve the historical
  // finalAmount-based behavior rather than silently changing
  // old commercial records.
  const hasStoredCommissionBase =
    Object.prototype.hasOwnProperty.call(
      commercial,
      "agentPayoutBaseAmount"
    );

  const commissionBase =
    String(
      commercial.agentPayoutBase ||
      (
        hasStoredCommissionBase
          ? "discounted_invitation_only"
          : "legacy_final_amount"
      )
    ).trim();

  const commissionBaseAmount =
    hasStoredCommissionBase
      ? Number(
        commercial.agentPayoutBaseAmount ||
        0
      )
      : finalAmount;

  const hasStoredCommissionAmount =
    Object.prototype.hasOwnProperty.call(
      commercial,
      "agentPayoutAmount"
    );

  const commissionAmount =
    hasStoredCommissionAmount
      ? Number(
        commercial.agentPayoutAmount ||
        0
      )
      : (
        commissionBaseAmount > 0
          ? Number(
            (
              (
                commissionBaseAmount *
                commissionPercent
              ) / 100
            ).toFixed(2)
          )
          : 0
      );



  const purchasedAt = Number(
    access.paidAt ||
    status.paidAt ||
    ticket.paidAt ||
    ticket.createdAt ||
    commercial.attachedAt ||
    nowMs_()
  );

  const saleRef = db.ref(`agentSalesByUid/${agentUid}/${ticketId}`);
  let existed = false;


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
    //:::::::::::::::::::::::::::::::::::: This deliberately preserves old sales while using the new calculation for new sales.  
    discountPercent,
    commissionPercent,

    commissionBase,
    commissionBaseAmount,

    originalAmount,
    discountAmount,
    finalAmount,

    pdfQrAmount:
      Number(
        commercial.pdfQrAmount || 0
      ),

    commissionAmount,
    //::::::::::::::::::::::::::::::::::::   
    currency,
    paymentStatus: "paid",
    status: "accrued",
    invitationType: resolvedInvitationType,
    buyerEmail: resolvedBuyerEmail,
    purchasedAt
  };

  await saleRef.transaction(current => {
    existed = current !== null;
    return current?.stripeReconciliation ? current : saleRow;
  });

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

    let uid = null;
    let writeLease = null;

    try {
      await requireValidAppCheck_(req);

      uid = await requireAuthUid(req);
      const ticketId = String(req.body?.ticketId || "").trim();

      if (!ticketId) {
        return res.status(400).json({ error: "Missing ticketId." });
      }

      // Account lifecycle gate.
      // Hold the lease across ticket validation, Stripe Checkout creation,
      // and the corresponding MSI payment-state write.
      writeLease = await beginAccountWriteLease_(
        uid,
        "msi_create_ticket_checkout_session"
      );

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
        code: err?.code || null,
        error: err?.message || String(err),
      });

      if (
        err?.code === "account/deletion-in-progress" ||
        err?.code === "account/lifecycle-write-blocked"
      ) {
        return res.status(409).json({
          ok: false,
          error:
            err?.message ||
            "Account changes are disabled.",
          code: err?.code,
        });
      }

      return res.status(status).json({
        ok: false,
        error: err?.message || "Internal error.",
        code: err?.code || null,
      });

    } finally {
      if (uid && writeLease?.leaseId) {
        try {
          await endAccountWriteLease_(
            uid,
            writeLease.leaseId
          );
        } catch (leaseErr) {
          console.error(
            "[createTicketCheckoutSession] write lease cleanup failed:",
            {
              code: leaseErr?.code || null,
              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
    }
  }
);


/* :::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
========================= MSI QR CHECKOUT HELPERS + ENDPOINT ========================= 
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::*/

function getScannerPricingCatalog_(
  pricingContext = {}
) {
  const unifiedCatalog =
    pricingContext?.catalog ||
    MSI_PRICING_CATALOG_FALLBACK;

  const scannerCatalog =
    unifiedCatalog
      ?.products
      ?.msi_qrcode || {};

  return {
    version:
      String(
        unifiedCatalog.version ||
        "msi-pricing-2026-09-v1"
      ),

    pricingSource:
      String(
        pricingContext?.source ||
        "fallback_direct"
      ),

    currency:
      String(
        unifiedCatalog.currency ||
        "EUR"
      )
        .trim()
        .toUpperCase(),

    plans:
      scannerCatalog.plans || {},

    addons:
      scannerCatalog.addons || {},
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

function computeScannerCommercialSnapshot_(
  payload = {},
  pricingContext = {}
) {
  const catalog =
    getScannerPricingCatalog_(
      pricingContext
    );

  const planCode = normalizeScannerPlanCode_(payload.planCode);
  const plan = catalog.plans?.[planCode];

  if (
    !plan ||
    plan.active === false
  ) {
    throw new Error(
      `Unknown or inactive MSI QR planCode: ${planCode}`
    );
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
    pricingVersion:
      String(
        catalog.version ||
        "msi-pricing-2026-09-v1"
      ),

    pricingSource:
      String(
        catalog.pricingSource ||
        "fallback_direct"
      ),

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

    let lifecycleUid = null;
    let writeLease = null;
    let checkoutLockRef = null;
    let checkoutLockToken = null;

    try {

      await requireValidAppCheck_(req);

      const uid =
        await requireAuthUid(req);

      lifecycleUid =
        String(uid || "").trim();

      writeLease =
        await beginAccountWriteLease_(
          lifecycleUid,
          "msiqr_create_checkout_session"
        );

      const authUser =
        await admin
          .auth()
          .getUser(uid)
          .catch(() => null);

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

      const lockRef = db.ref(`scannerCheckoutLocks/${uid}`);
      const lockToken = crypto.randomUUID();
      const lock = await lockRef.transaction(current => {
        if (current?.until > Date.now()) return;
        return { token: lockToken, until: Date.now() + 90_000 };
      });
      if (!lock.committed) {
        return res.status(409).json({
          code: "scanner_checkout_busy",
          error: "MSI QR is checking your checkout. Please try again shortly.",
        });
      }
      checkoutLockRef = lockRef;
      checkoutLockToken = lockToken;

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

      const stripeKey = STRIPE_SECRET_KEY.value();
      const paymentMode = computeStripeModeSafety_(stripeKey);
      const stripe = paymentMode === "manual_review" ? null : stripeFactory(stripeKey);
      if (stripe) {
        const existing = await resolveOwnerScannerCheckout_(db, stripe, uid, paymentMode);
        if (existing?.error) return res.status(409).json(existing);
        if (existing) {
          return res.status(200).json({ ok: true, mode: paymentMode, ...existing });
        }
        // A webhook may have activated the plan while the previous session was checked.
        if (await getOwnerActiveEntitlement_(db, uid)) {
          return res.status(409).json({
            code: "scanner_entitlement_already_active",
            error: "An active MSI QR entitlement already exists for this account.",
          });
        }
      }

      const pricingContext =
        await loadPricingCatalog_();

      const commercial =
        computeScannerCommercialSnapshot_(
          req.body || {},
          pricingContext
        );

      const entitlementId =
        buildScannerEntitlementId_();

      const entitlementRef = admin
        .database()
        .ref(`scannerEntitlements/${uid}/${entitlementId}`);

      const now = Date.now();
      // Stripe requires at least 30 minutes. Allow a minute for the create request.
      const checkoutExpiresAt = Math.floor(now / 1000) + 31 * 60;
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
        pricingSource: commercial.pricingSource,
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
          checkoutExpiresAt: stripe ? checkoutExpiresAt * 1000 : null,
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

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        expires_at: checkoutExpiresAt,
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
          pricingSource: commercial.pricingSource,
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
      }, { idempotencyKey: `msiqr-checkout-${entitlementId}` });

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
      const status =
        Number(
          err?.statusCode ||
          err?.status ||
          500
        );

      console.error(
        "[createScannerCheckoutSession] failed:",
        {
          status,
          code:
            err?.code ||
            null,
          error:
            err?.message ||
            String(err),
        }
      );

      if (
        err?.code ===
        "account/deletion-in-progress" ||
        err?.code ===
        "account/lifecycle-write-blocked"
      ) {
        return res.status(409).json({
          ok: false,
          error:
            err?.message ||
            "Account changes are disabled.",
          code:
            err?.code ||
            null
        });
      }

      return res.status(status).json({
        ok: false,
        error:
          err?.message ||
          "Internal error.",
        code:
          err?.code ||
          null
      });

    } finally {
      if (checkoutLockRef) {
        try {
          await checkoutLockRef.transaction(current =>
            current?.token === checkoutLockToken ? null : undefined
          );
        } catch (err) {
          console.error("[MSIQR] checkout lock release failed", err);
        }
      }

      if (
        lifecycleUid &&
        writeLease?.leaseId
      ) {
        try {
          await endAccountWriteLease_(
            lifecycleUid,
            writeLease.leaseId
          );
        } catch (leaseErr) {
          console.error(
            "[createScannerCheckoutSession] write lease cleanup failed:",
            {
              code:
                leaseErr?.code ||
                null,
              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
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


// ADD ========================================================================
// Public invitation projection
//
// Security purpose:
// - Guests must never read the complete tickets/{ticketId} record.
// - Validate ticketId + invitation token on the trusted backend.
// - Return only fields needed by invite.js / rsvp.js.
// - Do NOT expose ownerEmail, commercial, payment, PDF/admin state,
//   guestList, promo/accounting data, or other internal ticket fields.
// ============================================================================

function pickPublicObjectFields_(source, keys) {
  const src =
    source && typeof source === "object"
      ? source
      : {};

  const out = {};

  for (const key of keys) {
    if (
      Object.prototype.hasOwnProperty.call(
        src,
        key
      )
    ) {
      out[key] = src[key];
    }
  }

  return out;
}


function buildPublicInvitationTicket_(ticket) {
  const t =
    ticket && typeof ticket === "object"
      ? ticket
      : {};

  const form =
    t.form && typeof t.form === "object"
      ? t.form
      : {};

  const access =
    t.access && typeof t.access === "object"
      ? t.access
      : {};

  const assets =
    t.assets && typeof t.assets === "object"
      ? t.assets
      : {};

  const status =
    t.status && typeof t.status === "object"
      ? t.status
      : {};

  const latestNews =
    t.latestNews &&
      typeof t.latestNews === "object"
      ? t.latestNews
      : {};

  const meta =
    t.meta && typeof t.meta === "object"
      ? t.meta
      : {};


  // ADD — Only presentation fields required by invite.js / rsvp.js.
  const publicFormKeys = [
    "type",
    "typeKey",
    "category",
    "preferredLanguage",
    "language",

    // Wedding / two-name schemas.
    "Bride",
    "bride",
    "BrideNm",
    "brideName",
    "brideFullName",
    "brideNm",
    "brideFirstName",

    "Groom",
    "groom",
    "BridegrmNm",
    "groomName",
    "groomFullName",
    "groomNm",
    "groomFirstName",

    // Generic / birthday / corporate display names.
    "name",
    "name1",
    "name2",
    "fullName",
    "hostName",
    "companyName",
    "eventTitle",
    "title",
    "celebrantName",
    "birthdayName",
    "BdayNm",
    "guestOfHonor",
    "personName",
    "eventName",
    "titleName",
    "secondaryName",
    "partnerName",

    // Invitation note / story.
    "Story",
    "story",
    "weddingStry",
    "comment",
    "birthdayMessage",
    "bdaycmnt",
    "eventComment",
    "evntcmnt",

    // Corporate RSVP presentation.
    "hasLivestream",
    "companyLogoUrl",
    "corporateLogoUrl",
    "logoUrl"
  ];


  const publicEventKeys = [
    "Type",
    "type",
    "EventType",
    "eventType",
    "TypeCode",
    "evtType",
    "event",
    "labelType",

    "Date",
    "date",
    "eventDate",
    "evtDate",
    "dateTime",

    "Time",
    "time",
    "eventTime",
    "evtTime",

    "Country",
    "country",
    "eventCountry",
    "evtCountry",

    "City",
    "city",
    "eventCity",
    "evtCity",

    "Address",
    "address",
    "AddressLine",
    "eventAddress",
    "evtAddress",
    "location",

    "Comment",
    "comment",
    "Notes",
    "notes"
  ];


  const publicForm =
    pickPublicObjectFields_(
      form,
      publicFormKeys
    );


  // ADD — Explicitly rebuild events instead of copying arbitrary
  // event objects from the private form.
  publicForm.events =
    Array.isArray(form.events)
      ? form.events
        .slice(0, 20)
        .map((event) =>
          pickPublicObjectFields_(
            event,
            publicEventKeys
          )
        )
      : [];


  return {
    // Transitional support for the existing host "Modify invitation"
    // button. Do NOT expose ownerEmail.
    ownerUid:
      String(t.ownerUid || "").trim() ||
      null,

    category:
      t.category || form.category || "",

    invitationType:
      t.invitationType ||
      form.type ||
      "",

    typeKey:
      t.typeKey ||
      form.typeKey ||
      t.invitationType ||
      "",

    createdAt:
      t.createdAt || null,

    preferredLanguage:
      t.preferredLanguage ||
      form.preferredLanguage ||
      meta.preferredLanguage ||
      "",

    language:
      t.language ||
      form.language ||
      meta.language ||
      "",

    // Legacy top-level fallbacks still used by the viewer.
    invitationUrl:
      t.invitationUrl || null,

    uploadedImageUrl:
      t.uploadedImageUrl || null,

    userImageUrl:
      t.userImageUrl || null,

    imageMode:
      t.imageMode || null,

    image_mode:
      t.image_mode || null,


    form: publicForm,


    access: {
      isPublic:
        access.isPublic === true,

      isDeleted:
        access.isDeleted === true,

      paymentStatus:
        access.paymentStatus || "pending",

      createdAt:
        access.createdAt || null,

      expiresAt:
        access.expiresAt || null,

      category:
        access.category ||
        t.category ||
        form.category ||
        "",

      // The caller already possessed this token in the invitation URL.
      // Returning it preserves the existing RSVP-link construction.
      invitationToken:
        String(
          access.invitationToken || ""
        ).trim()
    },


    assets: {
      invitationUrl:
        assets.invitationUrl || null,

      uploadedImageUrl:
        assets.uploadedImageUrl || null,

      userImageUrl:
        assets.userImageUrl || null,

      imageMode:
        assets.imageMode || null,

      image_mode:
        assets.image_mode || null,

      rsvpPageUrl:
        assets.rsvpPageUrl || null,

      rsvpUrl:
        assets.rsvpUrl || null
    },


    status: {
      siteReady:
        status.siteReady === true,

      templateReady:
        status.templateReady === true
    },


    latestNews: {
      html:
        String(
          latestNews.html || ""
        ),

      text:
        String(
          latestNews.text || ""
        ),

      updatedAt:
        typeof latestNews.updatedAt === "number"
          ? latestNews.updatedAt
          : null
    },


    meta: {
      preferredLanguage:
        meta.preferredLanguage || "",

      language:
        meta.language || ""
    }
  };
}


// ADD — Read-only public invitation endpoint.
async function getPublicInvitationHandler_(
  req,
  res
) {
  if (handleCors_(req, res)) return;

  if (req.method !== "POST") {
    return res.status(405).json({
      ok: false,
      error: "Method Not Allowed"
    });
  }


  try {
    await requireValidAppCheck_(req);

    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body || "{}")
        : (req.body || {});

    const ticketId =
      String(
        body.ticketId || ""
      ).trim();

    const token =
      String(
        body.token || ""
      ).trim();


    // ADD — Prevent malformed RTDB paths.
    if (
      !ticketId ||
      ticketId.length > 120 ||
      !/^[A-Za-z0-9_-]+$/.test(ticketId)
    ) {
      return res.status(400).json({
        ok: false,
        error: "Invalid invitation link."
      });
    }


    if (
      !token ||
      token.length > 256
    ) {
      return res.status(400).json({
        ok: false,
        error: "Invalid invitation link."
      });
    }


    const snap =
      await admin
        .database()
        .ref(`tickets/${ticketId}`)
        .get();


    if (!snap.exists()) {
      return res.status(404).json({
        ok: false,
        error:
          "Invitation not found."
      });
    }


    const ticket =
      snap.val() || {};

    const access =
      ticket.access || {};

    const storedToken =
      String(
        access.invitationToken || ""
      ).trim();


    // ADD — This is now the trusted public-access gate.
    //
    // Do not distinguish between bad token, withdrawn invitation,
    // or non-public ticket in the public response.
    if (
      access.isPublic !== true ||
      access.isDeleted === true ||
      !storedToken ||
      token !== storedToken
    ) {
      return res.status(403).json({
        ok: false,
        error:
          "This invitation is not available."
      });
    }


    const publicTicket =
      buildPublicInvitationTicket_(
        ticket
      );


    return res.status(200).json({
      ok: true,
      ticket: publicTicket
    });

  } catch (err) {
    const status =
      Number(
        err?.statusCode ||
        err?.status ||
        500
      );

    console.error(
      "[getPublicInvitation] failed:",
      {
        status,
        error:
          err?.message ||
          String(err)
      }
    );


    return res.status(status).json({
      ok: false,
      error:
        err?.message ||
        "Internal error."
    });
  }
}


// ADD — Gen2 public invitation reader.
exports.getPublicInvitation =
  onRequestV2(
    {
      region: REGION,
      cors: false,
      timeoutSeconds: 60,
      memory: "256MiB"
    },
    getPublicInvitationHandler_
  );

// END ADD ====================================================================




// ---------- Shared handler (Gen1 + Gen2) ----------
async function updateTicketFromEditorHandler_(req, res) {
  const { preflightHandled } = setCors(req, res);
  if (preflightHandled) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

  let uid = null;
  let writeLease = null;

  try {
    await requireValidAppCheck_(req);

    uid = await requireAuthUid(req);

    const { ticketId, payload } = req.body || {};
    const clean = String(ticketId || "").trim();
    if (!clean || !payload || typeof payload !== "object") {
      return res.status(400).json({ error: "Missing ticketId or payload" });
    }

    // Account lifecycle gate: acquire before loading or mutating ticket data.
    writeLease = await beginAccountWriteLease_(
      uid,
      "msi_update_ticket_from_editor"
    );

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

    // Force owner consistency; never trust a client-supplied uid.
    const serverPayload = {
      ...payload,
      uid,
    };

    await createOrUpdateTicketRecordFromPayload(clean, serverPayload);

    return res.status(200).json({ ok: true, ticketId: clean });
  } catch (e) {
    const status = Number(e?.statusCode || e?.status || 401);

    // Lifecycle blocks must remain distinguishable from commercial edit locks.
    if (
      e?.code === "account/deletion-in-progress" ||
      e?.code === "account/lifecycle-write-blocked"
    ) {
      return res.status(409).json({
        ok: false,
        error: e?.message || "Account changes are disabled.",
        code: e?.code,
      });
    }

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
      code: e?.code || null,
    });
  } finally {
    if (uid && writeLease?.leaseId) {
      try {
        await endAccountWriteLease_(uid, writeLease.leaseId);
      } catch (leaseErr) {
        console.error("[updateTicketFromEditor] write lease cleanup failed:", {
          code: leaseErr?.code || null,
          error: leaseErr?.message || String(leaseErr),
        });
      }
    }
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

  // ADD — Lifecycle-protected ticket deletion.
  let uid = null;
  let writeLease = null;

  try {
    await requireValidAppCheck_(req);

    const authHeader = String(req.headers.authorization || "");

    const m = authHeader.match(/^Bearer\s+(.+)$/i);

    const idToken = m ? m[1] : "";
    if (!idToken) {
      return res.status(401).json({ error: "Missing Authorization Bearer token" });
    }

    const decoded = await admin.auth().verifyIdToken(idToken);
    uid = decoded?.uid || null;

    if (!uid) {
      return res.status(401).json({ error: "Invalid auth token" });
    }

    const ticketId = String(req.body?.ticketId || "").trim();
    if (!ticketId) {
      return res.status(400).json({ error: "Missing ticketId" });
    }

    // ADD — No ticket deletion/state mutation may begin after
    // account deletion has acquired the lifecycle write lock.
    writeLease = await beginAccountWriteLease_(
      uid,
      "msi_delete_ticket"
    );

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

  } finally {
    // ADD — Release lifecycle write lease on every exit path.
    if (uid && writeLease?.leaseId) {
      try {
        await endAccountWriteLease_(
          uid,
          writeLease.leaseId
        );
      } catch (leaseErr) {
        console.error(
          "[deleteTicket] write lease cleanup failed:",
          {
            code: leaseErr?.code || null,
            error:
              leaseErr?.message ||
              String(leaseErr),
          }
        );
      }
    }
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
    publicSafe ? `<li><strong>Your HomePage Snapshot:</strong> <a href="${publicSafe}">${escHtml(publicSafe)}</a></li>` : ``,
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

    let authUid = null;
    let writeLease = null;

    try {
      await requireValidAppCheck_(req);

      const { ticketId, guestNames } = req.body || {};
      if (!ticketId) return res.status(400).json({ error: "ticketId required" });

      // ✅ HostAdmin auth (Bearer)
      authUid = await requireAuthUid(req);

      // Account lifecycle gate.
      // Hold this lease through PDF job creation/resume and task enqueue.
      writeLease = await beginAccountWriteLease_(
        authUid,
        "msi_start_pdf_job"
      );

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

      // ADD — A terminal PDF job may be reopened only through the explicit
      // missing-only repair path. Ordinary Generate/Resume requests retain
      // the existing support-required block.
      const repairMissingRequested =
        req.body?.repairMissing === true;

      const canonicalSupportRequired =
        existingPublicStatus === "support_required" &&
        existingPdfState.canRetry === false;

      const legacyTerminalPdfError =
        existingPdfStatus === "error" &&
        ["error", "incomplete"].includes(existingJobStatus);

      if (
        (canonicalSupportRequired || legacyTerminalPdfError) &&
        !repairMissingRequested
      ) {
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

      if (
        repairMissingRequested &&
        !canonicalSupportRequired &&
        !legacyTerminalPdfError
      ) {
        return res.status(409).json({
          ok: false,
          error:
            "Missing-PDF repair is available only for a terminal support-required PDF job.",
          code: "pdf_repair_not_required",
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

      if (repairMissingRequested && !latestJobId) {
        return res.status(409).json({
          ok: false,
          error:
            "Missing-PDF repair cannot run because the original PDF job is unavailable.",
          code: "pdf_repair_job_missing",
        });
      }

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

          // ADD — Reconcile the original job against Drive and reopen only
          // the exact missing indexes. Existing verified PDFs remain done and
          // are skipped by the idempotent worker.
          if (repairMissingRequested) {
            const repair =
              await prepareMissingPdfRepair_({
                ticketId,
                jobId: latestJobId,
                jobRef: exRef,
                ticketPdfRef,
                ticket: tVal,
                job: ex,
                rendererId: exRendererId,
                requestedCount,
              });

            if (repair.alreadyComplete === true) {
              return res.json({
                ok: true,
                jobId: latestJobId,
                rendererId: exRendererId,
                reused: true,
                alreadyReady: true,
                driveVerifiedCount:
                  repair.driveVerifiedCount,
              });
            }

            await enqueueRunPdfChunk(
              latestJobId,
              repair.cursor,
              0,
              exRendererId
            );

            return res.json({
              ok: true,
              jobId: latestJobId,
              rendererId: exRendererId,
              reused: true,
              repaired: true,
              repairMissingOnly: true,
              cursor: repair.cursor,
              missingCount: repair.missingCount,
              missingIndexes: repair.missingIndexes,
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

        // ADD — A repair request must never replace a missing original job
        // with a broad new job. Stop and retain the support evidence.
        if (repairMissingRequested) {
          return res.status(409).json({
            ok: false,
            error:
              "Missing-PDF repair cannot run because the original PDF job record was not found.",
            code: "pdf_repair_job_missing",
          });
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

      if (
        e?.code === "account/deletion-in-progress" ||
        e?.code === "account/lifecycle-write-blocked"
      ) {
        return res.status(409).json({
          ok: false,
          error: msg,
          code: e?.code,
        });
      }

      if (status === 401 || status === 403) {
        return res.status(status).json({ error: msg });
      }

      // Important: requireAuthUid throws -> this returns 401-style responses.
      if (msg.includes("Missing Authorization")) {
        return res.status(401).json({ error: msg });
      }

      if (msg.includes("Invalid auth token")) {
        return res.status(401).json({ error: msg });
      }

      console.log("[startPdfJobV2] error:", e?.stack || msg);

      return res.status(
        status >= 400 && status <= 599
          ? status
          : 500
      ).json({
        ok: false,
        error: msg,
        code: e?.code || null,
      });

    } finally {
      if (authUid && writeLease?.leaseId) {
        try {
          await endAccountWriteLease_(
            authUid,
            writeLease.leaseId
          );
        } catch (leaseErr) {
          console.error(
            "[startPdfJobV2] write lease cleanup failed:",
            {
              code: leaseErr?.code || null,
              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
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
      // ADD — This support/reconciliation endpoint can update ticket and PDF
      // job state. Require the same browser security used by startPdfJobV2.
      await requireValidAppCheck_(req);
      const authUid = await requireAuthUid(req);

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

      // ADD — Only the ticket owner may reconcile its PDF state.
      const ticketRef = admin.database().ref(`tickets/${ticketId}`);
      const ticketSnap = await ticketRef.get();

      if (!ticketSnap.exists()) {
        return res.status(404).json({
          ok: false,
          error: "Ticket not found",
        });
      }

      const ticket = ticketSnap.val() || {};

      if (
        !ticket.ownerUid ||
        String(ticket.ownerUid) !== String(authUid)
      ) {
        return res.status(403).json({
          ok: false,
          error: "Not allowed",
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

      // ADD — Prevent a valid job belonging to another ticket from being
      // supplied together with this owner-authorized ticket.
      if (
        !job.ticketId ||
        String(job.ticketId) !== ticketId
      ) {
        return res.status(409).json({
          ok: false,
          error: "PDF job does not belong to this ticket",
        });
      }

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

      const errorMessage = String(e?.message || e);
      const statusCode =
        Number(e?.statusCode || 0) ||
        (/Authorization Bearer token|auth token/i.test(errorMessage)
          ? 401
          : 500);

      return res.status(statusCode).json({
        ok: false,
        error: errorMessage,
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

  const eventNote = "This is just a snapshot. For full invitation image and details, please scan the QR code";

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
    // ADD — Retain a successfully listed empty folder too. This distinguishes
    // a genuinely empty ticket folder from a Drive lookup that failed before
    // any folder could be inspected.
    if (
      !String(best.folderId || "").trim() ||
      current.actualCount > best.actualCount
    ) {
      best = current;
    }
  }

  return best;
}
//::::::::::::::::::::End:::::::::::::::::::::::::::::::

// ADD — Prepare one terminal PDF job for missing-only regeneration.
// Drive reconciliation determines the missing indexes. The original job and
// guest order are reused, and verified PDFs remain untouched.
async function prepareMissingPdfRepair_({
  ticketId,
  jobId,
  jobRef,
  ticketPdfRef,
  ticket,
  job,
  rendererId,
  requestedCount,
}) {
  const safeRequestedCount = Math.max(
    0,
    Math.floor(Number(requestedCount || 0))
  );

  if (safeRequestedCount <= 0) {
    const err = new Error(
      "Missing-PDF repair cannot run without the original requested count."
    );
    err.statusCode = 409;
    throw err;
  }

  const reconciliation = await reconcilePdfJobAgainstDrive_({
    ticketId,
    jobRef,
    tVal: ticket,
    requestedCount: safeRequestedCount,
  });

  // A stale support state can remain even though every expected file is now
  // visible in Drive. Reuse the normal finalizer to align RTDB safely.
  if (reconciliation.ok === true) {
    const ready = await finalizeTicketPdfState_(
      ticketPdfRef,
      jobRef,
      ticketId,
      jobId,
      rendererId,
      safeRequestedCount
    );

    if (ready !== true) {
      const err = new Error(
        "Drive reconciliation changed while finalizing the PDF repair. Please try again."
      );
      err.statusCode = 409;
      throw err;
    }

    return {
      alreadyComplete: true,
      driveVerifiedCount: reconciliation.actualCount,
      cursor: safeRequestedCount,
      missingCount: 0,
      missingIndexes: [],
    };
  }

  const missingRows = Array.isArray(reconciliation.missing)
    ? reconciliation.missing
    : [];

  // ADD — Do not interpret a failed/empty Drive inventory as proof that all
  // PDFs are missing. Automatic repair requires one identified ticket folder
  // that was positively listed, even when a one-PDF ticket is fully missing.
  if (
    !String(reconciliation.folderId || "").trim() ||
    Number(reconciliation.expectedCount || 0) !==
      safeRequestedCount ||
    Number(reconciliation.actualCount || 0) +
      missingRows.length !==
      safeRequestedCount
  ) {
    const err = new Error(
      "Missing-PDF repair stopped because Drive could not verify a complete ticket-folder inventory."
    );
    err.statusCode = 409;
    throw err;
  }

  const missingIndexes = Array.from(
    new Set(
      missingRows
        .map((row) => Math.floor(Number(row?.index)))
        .filter((index) =>
          Number.isInteger(index) &&
          index >= 0 &&
          index < safeRequestedCount
        )
    )
  ).sort((a, b) => a - b);

  if (
    missingIndexes.length === 0 ||
    missingIndexes.length !== missingRows.length
  ) {
    const err = new Error(
      "Missing-PDF repair stopped because the Drive missing-file inventory was incomplete."
    );
    err.statusCode = 409;
    throw err;
  }

  const now = Date.now();
  const cursor = missingIndexes[0];
  const immediateLimit = Number(job?.immediateLimit ?? 10);
  const mode = cursor >= immediateLimit ? "deferred" : "immediate";

  const jobUpdates = {
    cursor,
    status: "queued",
    mode,
    nextRunAt: 0,
    doneCount: Number(reconciliation.actualCount || 0),
    errorCount: 0,
    repairRequestedAt: now,
    repairMissingOnly: true,
    repairMissingIndexes: missingIndexes,
    repairAttempt:
      Math.max(0, Number(job?.repairAttempt || 0)) + 1,
    updatedAt: now,
  };

  for (const index of missingIndexes) {
    const previous =
      job?.results?.[String(index)] ||
      job?.results?.[index] ||
      {};

    const missingRow = missingRows.find(
      (row) => Number(row?.index) === index
    );

    jobUpdates[`results/${index}`] = {
      ...previous,
      guestName: String(
        previous?.guestName ||
        missingRow?.guestName ||
        ""
      ).trim(),
      status: "repair_pending",
      repairPreviousStatus:
        String(previous?.status || "") || null,
      repairPreviousError:
        String(previous?.error || "") || null,
      repairRequestedAt: now,
      pdfFileId: null,
      webViewLink: null,
      downloadLink: null,
      error: null,
      updatedAt: now,
    };
  }

  await jobRef.update(jobUpdates);

  await ticketPdfRef.update({
    status: "queued",
    jobStatus: "queued",
    latestJobId: jobId,
    rendererId,
    requestedCount: safeRequestedCount,
    doneCount: Number(reconciliation.actualCount || 0),
    errorCount: 0,
    driveVerifiedCount: Number(reconciliation.actualCount || 0),
    driveExpectedCount: Number(reconciliation.expectedCount || 0),
    driveReconciledAt: now,
    driveReconciled: true,
    artifactsConfirmed: false,
    missingPdfCount: missingIndexes.length,
    missingPdfExamples: missingRows.slice(0, 5),
    nextRunAt: 0,
    publicStatus: "repairing",
    canRetry: false,
    repairMissingOnly: true,
    repairMissingIndexes: missingIndexes,
    repairRequestedAt: now,
    lastError: null,
    updatedAt: now,
  });

  console.log("[PDF repair] missing-only job reopened", {
    ticketId,
    jobId,
    rendererId,
    cursor,
    missingCount: missingIndexes.length,
    missingIndexes,
  });

  return {
    alreadyComplete: false,
    driveVerifiedCount: Number(reconciliation.actualCount || 0),
    cursor,
    missingCount: missingIndexes.length,
    missingIndexes,
  };
}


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

      // ADD — Clear the public terminal/repair presentation only after Drive
      // and RTDB both verify every expected PDF.
      publicStatus: "ready",
      canRetry: false,
      publicError: null,
      supportCode: null,
      supportContact: null,
      supportRequestedAt: null,
      repairMissingOnly: null,
      repairMissingIndexes: null,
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

    let accountWriteUid = null;
    let accountWriteLease = null;
    let jobLockAcquired = false;

    try {
      // Resolve the account owner using a READ only.
      // No PDF/job mutation may occur before the lifecycle lease is acquired.
      const lifecycleTicketSnap =
        await admin.database().ref(`tickets/${ticketId}`).get();

      // A queued task may wake after account deletion has already removed
      // the ticket. Stop cleanly and do not mutate the orphaned PDF job.
      if (!lifecycleTicketSnap.exists()) {
        console.log(
          "[runPdfJobChunkV2] stopped: ticket missing",
          {
            jobId,
            ticketId,
          }
        );

        return res.status(200).json({
          ok: true,
          stopped: "ticket_missing",
          jobId,
          ticketId,
        });
      }

      const lifecycleTicket =
        lifecycleTicketSnap.val() || {};

      accountWriteUid =
        String(
          lifecycleTicket.ownerUid || ""
        ).trim();

      // Without an owner UID we cannot safely associate this background
      // mutation with an account lifecycle record.
      if (!accountWriteUid) {
        console.error(
          "[runPdfJobChunkV2] stopped: ticket owner missing",
          {
            jobId,
            ticketId,
          }
        );

        return res.status(200).json({
          ok: true,
          stopped: "owner_missing",
          jobId,
          ticketId,
        });
      }

      try {
        // Worker timeout is 540 seconds.
        // LEASE_MS is 10 minutes, giving the worker lifecycle coverage
        // for the full invocation plus shutdown margin.
        accountWriteLease =
          await beginAccountWriteLease_(
            accountWriteUid,
            "msi_pdf_worker",
            LEASE_MS
          );

      } catch (leaseErr) {

        if (
          leaseErr?.code === "account/deletion-in-progress" ||
          leaseErr?.code === "account/lifecycle-write-blocked"
        ) {
          // This is an expected stop condition for a queued Cloud Task.
          // Return HTTP 200 so Cloud Tasks does not keep retrying work
          // belonging to an account that is being deleted.
          console.log(
            "[runPdfJobChunkV2] stopped by account lifecycle",
            {
              jobId,
              ticketId,
              code: leaseErr?.code || null,
            }
          );

          return res.status(200).json({
            ok: true,
            stopped: "account_deletion",
            code: leaseErr?.code || null,
            jobId,
            ticketId,
          });
        }

        // A transient lifecycle-store failure is different from deletion.
        // Do not run the worker without protection; allow Cloud Tasks to retry.
        console.error(
          "[runPdfJobChunkV2] lifecycle lease unavailable",
          {
            jobId,
            ticketId,
            error:
              leaseErr?.message ||
              String(leaseErr),
          }
        );

        res.set("Retry-After", "30");

        return res.status(503).json({
          ok: false,
          retry: "account_lifecycle_unavailable",
          error:
            leaseErr?.message ||
            "Account lifecycle service unavailable.",
        });
      }

      // Existing per-PDF-job lock remains unchanged, but it is now acquired
      // only AFTER the account lifecycle lease.
      const lockOk =
        await jobRef
          .child("lock")
          .transaction((lock) => {
            const cur =
              lock ||
              {
                owner: "",
                expiresAt: 0
              };

            if (
              cur.expiresAt &&
              cur.expiresAt > now
            ) {
              return;
            }

            return {
              owner: `exec-${now}`,
              expiresAt:
                now + LEASE_MS,
            };
          });

      if (!lockOk.committed) {
        res.set("Retry-After", "5");

        return res.status(429).json({
          ok: false,
          retry: "locked",
        });
      }

      jobLockAcquired = true;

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
      // Release the existing PDF-job execution lock only if this
      // invocation actually acquired it.
      if (jobLockAcquired) {
        try {
          await jobRef
            .child("lock")
            .set({
              owner: "",
              expiresAt: 0
            });
        } catch { }
      }

      // Release the account lifecycle write lease.
      if (
        accountWriteUid &&
        accountWriteLease?.leaseId
      ) {
        try {
          await endAccountWriteLease_(
            accountWriteUid,
            accountWriteLease.leaseId
          );
        } catch (leaseErr) {
          console.error(
            "[runPdfJobChunkV2] account write lease cleanup failed:",
            {
              code:
                leaseErr?.code ||
                null,

              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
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

  let lifecycleUid = null;
  let writeLease = null;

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
    lifecycleUid = authUid;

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

    // Account lifecycle gate.
    // Hold the lease across ticket validation, Storage publication,
    // RTDB publication state, and publish-email state changes.
    writeLease = await beginAccountWriteLease_(
      lifecycleUid,
      "msi_merge_and_publish"
    );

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
      code: err?.code || null,
      error: err?.message || String(err),
    });

    if (
      err?.code === "account/deletion-in-progress" ||
      err?.code === "account/lifecycle-write-blocked"
    ) {
      return res.status(409).json({
        ok: false,
        error:
          err?.message ||
          "Account changes are disabled.",
        code: err?.code,
      });
    }

    return res.status(status).json({
      ok: false,
      error: err?.message || "Internal server error",
      code: err?.code || null,
    });

  } finally {
    if (lifecycleUid && writeLease?.leaseId) {
      try {
        await endAccountWriteLease_(
          lifecycleUid,
          writeLease.leaseId
        );
      } catch (leaseErr) {
        console.error(
          "[mergeAndPublishV2] write lease cleanup failed:",
          {
            code: leaseErr?.code || null,
            error:
              leaseErr?.message ||
              String(leaseErr),
          }
        );
      }
    }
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

/**XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX::::::::DELETED::::::::::XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX */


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

  let uid = null;
  let writeLease = null;

  try {
    await requireValidAppCheck_(req);

    uid = await requireAuthUid(req);

    const { idempotencyKey, payload } = req.body || {};
    if (!idempotencyKey || String(idempotencyKey).length < 16) {
      console.warn("[submitTicketIdempotent] Bad idempotencyKey:", idempotencyKey);
      return res.status(400).json({ error: "idempotencyKey too short" });
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return res.status(400).json({ error: "Missing or invalid payload" });
    }

    // Never trust client ownership. The authenticated UID is authoritative.
    const serverPayload = {
      ...payload,
      uid,
    };

    // Acquire before reading an idempotency anchor that may self-heal/mutate,
    // and hold until all account-owned writes have completed.
    writeLease = await beginAccountWriteLease_(
      uid,
      "msi_submit_ticket"
    );

    const db = admin.firestore();
    const docRef = db.collection("ticket_submissions").doc(String(idempotencyKey));
    console.log("[submitTicketIdempotent] lookup doc:", docRef.path);

    const snap = await docRef.get();

    // Fast path: already exists → return existing ticketId.
    // Any self-heal remains inside the account write lease.
    if (snap.exists) {
      const data = snap.data() || {};
      const tid = data.ticketId || data.duplicateOf || null;

      const anchorOwnerUid = String(
        data.ownerUid ||
        data?.payload?.uid ||
        ""
      ).trim();

      if (anchorOwnerUid && anchorOwnerUid !== uid) {
        return res.status(403).json({ error: "Not allowed" });
      }

      console.log("[submitTicketIdempotent] duplicate key → existing ticket:", tid);

      if (tid) {
        const existingTicket = await loadTicket(tid);

        if (existingTicket?.ownerUid && existingTicket.ownerUid !== uid) {
          return res.status(403).json({ error: "Not allowed" });
        }

        // Self-heal old/missing RTDB records synchronously while the lease is held.
        if (!existingTicket) {
          console.warn(
            "[submitTicketIdempotent] RTDB ticket missing for duplicate key; recreating:",
            tid
          );

          await createRtdbSkeletonTicket(tid, serverPayload);
          await createOrUpdateTicketRecordFromPayload(tid, serverPayload);

        } else if (!existingTicket.ownerUid) {

          await createOrUpdateTicketRecordFromPayload(tid, serverPayload);
        }
      }

      return res.status(200).json({
        created: false,
        ticketId: tid,
        duplicateOf: tid,
      });
    }

    // No submission yet for this key → create a new ticket id.
    const ticketId = `T-${Date.now()}`;
    console.log("[submitTicketIdempotent] creating new", { ticketId });

    // 1) Create Firestore submission record (idempotency anchor)
    //    with server-trusted ownership.
    await docRef.create({
      ticketId,
      ownerUid: uid,
      payload: serverPayload,
      createdAt: FieldValue.serverTimestamp(),
    });

    console.log("[submitTicketIdempotent] Firestore doc created for", ticketId);

    // 2) Immediately create a skeleton ticket in RTDB (best effort).
    try {
      await createRtdbSkeletonTicket(ticketId, serverPayload);
    } catch (err) {
      console.error(
        "[submitTicketIdempotent] createRtdbSkeletonTicket FAILED for",
        ticketId,
        err
      );

      // Continue: the authoritative record write below may still succeed.
    }

    // 3) Complete the account-owned RTDB write before releasing the lease.
    await createOrUpdateTicketRecordFromPayload(ticketId, serverPayload);

    // 4) Notification email is not an account mutation; it may remain asynchronous.
    notifyNewTicketCreated(ticketId, serverPayload).catch((err) => {
      console.error(
        "[submitTicketIdempotent] notifyNewTicketCreated FAILED for",
        ticketId,
        err
      );
    });

    // 5) Return after account-owned writes are complete.
    return res.status(200).json({
      created: true,
      ticketId,
    });

  } catch (err) {
    const status = Number(err?.statusCode || err?.status || 500);

    console.error("[submitTicketIdempotent] ERROR:", {
      status,
      code: err?.code || null,
      error: err?.message || String(err),
    });

    return res.status(status).json({
      ok: false,
      error: String(err?.message || err || "Unknown error"),
      code: err?.code || null,
    });

  } finally {
    if (uid && writeLease?.leaseId) {
      try {
        await endAccountWriteLease_(uid, writeLease.leaseId);
      } catch (leaseErr) {
        console.error("[submitTicketIdempotent] write lease cleanup failed:", {
          code: leaseErr?.code || null,
          error: leaseErr?.message || String(leaseErr),
        });
      }
    }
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



// ADD ========================================================================
// MSI PUBLIC RSVP SUBMIT / UPDATE
//
// The public RSVP page is intentionally unauthenticated, but:
// - App Check is required.
// - The invitation owner is resolved from the ticket.
// - The owner's lifecycle write lease is acquired before any RSVP mutation.
// - A first response creates a new RSVP.
// - Reusing the same email updates the existing RSVP.
// ============================================================================
async function submitRsvpResponseHandler_(req, res) {
  const { allowed, preflightHandled } =
    setCors(req, res);

  if (preflightHandled) return;

  if (!allowed) {
    return res
      .status(403)
      .json({
        ok: false,
        error: "Origin not allowed"
      });
  }

  if (req.method !== "POST") {
    return res
      .status(405)
      .json({
        ok: false,
        error: "Method Not Allowed"
      });
  }

  let lifecycleOwnerUid = null;
  let lifecycleOwnerEmail = "";
  let writeLease = null;

  try {
    await requireValidAppCheck_(req);

    const body =
      req.body || {};

    const ticketId =
      String(
        body.ticketId || ""
      ).trim();

    const rsvpData =
      body.rsvpData;

    if (
      !ticketId ||
      !rsvpData ||
      typeof rsvpData !== "object" ||
      Array.isArray(rsvpData)
    ) {
      return res
        .status(400)
        .json({
          ok: false,
          error:
            "Missing ticketId or RSVP data."
        });
    }

    const cleanEmail =
      String(
        rsvpData.email || ""
      )
        .trim()
        .toLowerCase()
        .slice(0, 320);

    const guestName =
      String(
        rsvpData.guestName || ""
      )
        .trim()
        .slice(0, 200);

    const attending =
      String(
        rsvpData.attending || ""
      )
        .trim()
        .toLowerCase();

    if (
      !guestName ||
      !cleanEmail ||
      !["yes", "no"].includes(attending)
    ) {
      return res
        .status(400)
        .json({
          ok: false,
          error:
            "Invalid RSVP data."
        });
    }

    const ticketRef =
      admin
        .database()
        .ref(
          `tickets/${ticketId}`
        );

    // Read-only preflight.
    const ticketSnap =
      await ticketRef.get();

    if (!ticketSnap.exists()) {
      return res
        .status(404)
        .json({
          ok: false,
          error:
            "Invitation not found."
        });
    }

    const preflightTicket =
      ticketSnap.val() || {};

    lifecycleOwnerUid =
      String(
        ticketOwnerUid_(
          preflightTicket
        ) || ""
      ).trim();

    lifecycleOwnerEmail =
      String(
        ticketOwnerEmail_(
          preflightTicket
        ) || ""
      )
        .trim()
        .toLowerCase();

    // ADD — Legacy fallback for older tickets that carry
    // owner email but not ownerUid.
    if (
      !lifecycleOwnerUid &&
      lifecycleOwnerEmail
    ) {
      try {
        const ownerUser =
          await admin
            .auth()
            .getUserByEmail(
              lifecycleOwnerEmail
            );

        lifecycleOwnerUid =
          String(
            ownerUser?.uid || ""
          ).trim();

      } catch (lookupErr) {
        if (
          lookupErr?.code !==
          "auth/user-not-found"
        ) {
          throw lookupErr;
        }
      }
    }

    if (!lifecycleOwnerUid) {
      return res
        .status(409)
        .json({
          ok: false,
          error:
            "Invitation owner information is unavailable.",
          code:
            "account/owner-missing"
        });
    }

    // ADD — Central lifecycle gate.
    //
    // No RSVP write occurs before this succeeds.
    writeLease =
      await beginAccountWriteLease_(
        lifecycleOwnerUid,
        "msi_submit_rsvp_response"
      );

    // Re-read the ticket while lifecycle protection is held.
    const protectedTicketSnap =
      await ticketRef.get();

    if (!protectedTicketSnap.exists()) {
      return res
        .status(404)
        .json({
          ok: false,
          error:
            "Invitation not found."
        });
    }

    const protectedTicket =
      protectedTicketSnap.val() || {};

    const protectedOwnerUid =
      String(
        ticketOwnerUid_(
          protectedTicket
        ) || ""
      ).trim();

    const protectedOwnerEmail =
      String(
        ticketOwnerEmail_(
          protectedTicket
        ) || ""
      )
        .trim()
        .toLowerCase();

    if (
      protectedOwnerUid &&
      protectedOwnerUid !==
      lifecycleOwnerUid
    ) {
      return res
        .status(409)
        .json({
          ok: false,
          error:
            "Invitation ownership changed.",
          code:
            "account/owner-mismatch"
        });
    }

    if (
      !protectedOwnerUid &&
      lifecycleOwnerEmail &&
      protectedOwnerEmail !==
      lifecycleOwnerEmail
    ) {
      return res
        .status(409)
        .json({
          ok: false,
          error:
            "Invitation ownership changed.",
          code:
            "account/owner-mismatch"
        });
    }

    const cleanNullableString_ =
      (value, maxLen) => {
        const s =
          String(
            value ?? ""
          )
            .trim()
            .slice(0, maxLen);

        return s || null;
      };

    const extraInvitesNumber =
      Number(
        rsvpData.extraInvites || 0
      );

    const extraInvites =
      Number.isFinite(
        extraInvitesNumber
      )
        ? Math.max(
          0,
          Math.min(
            extraInvitesNumber,
            5
          )
        )
        : 0;

    const attendingEventIndexes =
      Array.isArray(
        rsvpData
          .attendingEventIndexes
      )
        ? rsvpData
          .attendingEventIndexes
          .map((value) =>
            Number(value)
          )
          .filter((value) =>
            Number.isInteger(value) &&
            value >= 0
          )
          .slice(0, 50)
        : null;

    const attendingEventLabels =
      Array.isArray(
        rsvpData
          .attendingEventLabels
      )
        ? rsvpData
          .attendingEventLabels
          .map((value) =>
            String(value || "")
              .trim()
              .slice(0, 500)
          )
          .filter(Boolean)
          .slice(0, 50)
        : null;

    const now =
      Date.now();

    // ADD — Only store fields owned by the RSVP form.
    // Do not allow arbitrary client properties beneath an RSVP record.
    const cleanRsvpData = {
      guestName,
      email:
        cleanEmail,
      attending,

      message:
        cleanNullableString_(
          rsvpData.message,
          2000
        ),

      guestCountry:
        cleanNullableString_(
          rsvpData.guestCountry,
          120
        ),

      guestCity:
        cleanNullableString_(
          rsvpData.guestCity,
          120
        ),

      extraInvites,

      companyName:
        cleanNullableString_(
          rsvpData.companyName,
          200
        ),

      relationshipType:
        cleanNullableString_(
          rsvpData.relationshipType,
          120
        ),

      attendanceType:
        cleanNullableString_(
          rsvpData.attendanceType,
          80
        ),

      notifyAboutUpdates:
        typeof
          rsvpData
            .notifyAboutUpdates ===
          "boolean"
          ? rsvpData
            .notifyAboutUpdates
          : null,

      ticketId,

      invitationType:
        cleanNullableString_(
          rsvpData.invitationType ||
          protectedTicket
            ?.invitationType,
          120
        ),

      invitationNamesDisplay:
        cleanNullableString_(
          rsvpData
            .invitationNamesDisplay,
          300
        ),

      invitationPrimaryName:
        cleanNullableString_(
          rsvpData
            .invitationPrimaryName,
          200
        ),

      invitationSecondaryName:
        cleanNullableString_(
          rsvpData
            .invitationSecondaryName,
          200
        ),

      attendingEventIndexes,
      attendingEventLabels,

      submittedAt:
        now
    };

    const responsesRef =
      admin
        .database()
        .ref(
          `rsvpResponses/${ticketId}`
        );

    // Same behavior as the current frontend:
    // matching email = update existing RSVP.
    const existingSnap =
      await responsesRef
        .orderByChild("email")
        .equalTo(cleanEmail)
        .limitToFirst(1)
        .get();

    if (existingSnap.exists()) {
      const existingMap =
        existingSnap.val() || {};

      const existingKey =
        Object.keys(
          existingMap
        )[0];

      if (!existingKey) {
        throw new Error(
          "Existing RSVP key could not be resolved."
        );
      }

      await responsesRef
        .child(existingKey)
        .update({
          ...cleanRsvpData,

          updatedAtServer:
            admin
              .database
              .ServerValue
              .TIMESTAMP
        });

      return res
        .status(200)
        .json({
          ok: true,
          mode: "updated",
          rsvpKey:
            existingKey
        });
    }

    const newRsvpRef =
      responsesRef.push();

    const newRsvpKey =
      newRsvpRef.key;

    await newRsvpRef.set({
      ...cleanRsvpData,

      submittedAtServer:
        admin
          .database
          .ServerValue
          .TIMESTAMP
    });

    return res
      .status(200)
      .json({
        ok: true,
        mode: "created",
        rsvpKey:
          newRsvpKey
      });

  } catch (err) {
    const status =
      Number(
        err?.statusCode ||
        err?.status ||
        500
      );

    console.error(
      "[submitRsvpResponse] failed:",
      {
        status,
        code:
          err?.code ||
          null,
        error:
          err?.message ||
          String(err)
      }
    );

    if (
      err?.code ===
      "account/deletion-in-progress" ||
      err?.code ===
      "account/lifecycle-write-blocked"
    ) {
      return res
        .status(409)
        .json({
          ok: false,
          error:
            err?.message ||
            "Account changes are disabled.",
          code:
            err?.code ||
            null
        });
    }

    return res
      .status(status)
      .json({
        ok: false,
        error:
          err?.message ||
          "RSVP could not be saved.",
        code:
          err?.code ||
          null
      });

  } finally {
    if (
      lifecycleOwnerUid &&
      writeLease?.leaseId
    ) {
      try {
        await endAccountWriteLease_(
          lifecycleOwnerUid,
          writeLease.leaseId
        );

      } catch (leaseErr) {
        console.error(
          "[submitRsvpResponse] write lease cleanup failed:",
          {
            code:
              leaseErr?.code ||
              null,
            error:
              leaseErr?.message ||
              String(leaseErr)
          }
        );
      }
    }
  }
}


// ADD — One Gen2 public RSVP writer.
exports.submitRsvpResponse =
  onRequestV2(
    {
      region: REGION,
      cors: false,
      timeoutSeconds: 60,
      memory: "256MiB"
    },
    submitRsvpResponseHandler_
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

::: How this behaves with the current protected RSVP flow ::
The public RSVP page submits through submitRsvpResponse.
A new email creates a new rsvpResponses/{ticketId}/{rsvpId} child.
Using the same email again updates the existing RSVP child.
Therefore:
onCreate fires only for the first RSVP.
Updates do not fire this confirmation trigger.
Guests receive this confirmation email only on their first RSVP.
*/


async function onRsvpCreatedSendConfirmationCore_(
  ticketId,
  rsvpId,
  rsvp,
  source
) {
  // ADD — Protect the RSVP confirmation continuation against
  // account deletion starting after the RSVP write completed.
  let lifecycleOwnerUid = null;
  let writeLease = null;

  const guestEmail =
    String(
      rsvp?.email || ""
    ).trim();

  if (!guestEmail) {
    console.log(
      "[onRsvpCreatedSendConfirmation] No email on RSVP",
      ticketId,
      rsvpId
    );
    return;
  }

  try {
    // ADD — Resolve the invitation owner before any confirmation
    // status write or email side effect occurs.
    const ticketSnap =
      await admin
        .database()
        .ref(`tickets/${ticketId}`)
        .get();

    if (!ticketSnap.exists()) {
      console.log(
        "[onRsvpCreatedSendConfirmation] Ticket not found",
        ticketId,
        rsvpId
      );
      return;
    }

    const ticket =
      ticketSnap.val() || {};

    lifecycleOwnerUid =
      String(
        ticketOwnerUid_(ticket) || ""
      ).trim();

    const lifecycleOwnerEmail =
      String(
        ticketOwnerEmail_(ticket) || ""
      )
        .trim()
        .toLowerCase();

    // ADD — Legacy fallback for older tickets that contain
    // owner email but not ownerUid.
    if (
      !lifecycleOwnerUid &&
      lifecycleOwnerEmail
    ) {
      try {
        const ownerUser =
          await admin
            .auth()
            .getUserByEmail(
              lifecycleOwnerEmail
            );

        lifecycleOwnerUid =
          String(
            ownerUser?.uid || ""
          ).trim();

      } catch (lookupErr) {
        if (
          lookupErr?.code !==
          "auth/user-not-found"
        ) {
          throw lookupErr;
        }
      }
    }

    if (!lifecycleOwnerUid) {
      console.warn(
        "[onRsvpCreatedSendConfirmation] Owner unavailable; confirmation skipped",
        {
          ticketId,
          rsvpId
        }
      );

      return;
    }

    // ADD — No confirmation status write and no email can begin
    // after account deletion has acquired the lifecycle lock.
    writeLease =
      await beginAccountWriteLease_(
        lifecycleOwnerUid,
        "msi_rsvp_confirmation_email"
      );

    // ---- SEND-ONCE GUARD ----
    // Important: this now occurs AFTER lifecycle protection.
    const claim =
      await claimRsvpConfirmationSend_(
        ticketId,
        rsvpId,
        source
      );

    if (!claim.ok) {
      console.log(
        "[onRsvpCreatedSendConfirmation] Skip (already sent or locked)",
        ticketId,
        rsvpId
      );

      return;
    }

    const attemptId =
      claim.attemptId;

    try {
      const guestName =
        String(
          rsvp.guestName ||
          "Guest"
        ).trim();

      const form =
        ticket?.form || {};

      const events =
        Array.isArray(
          form.events
        )
          ? form.events
          : [];

      const bride =
        form.BrideNm ||
        form.Bride ||
        form.brideName ||
        form.bride ||
        "";

      const groom =
        form.BridegrmNm ||
        form.Bridegroom ||
        form.Groom ||
        form.groom ||
        "";

      const invitationType =
        ticket?.invitationType ||
        form["Invitation Type"] ||
        ticket?.category ||
        "Invitation";

      let titlePart =
        invitationType;

      if (
        bride &&
        groom
      ) {
        titlePart =
          `${bride} & ${groom} ${invitationType}`;

      } else if (
        bride ||
        groom
      ) {
        titlePart =
          `${bride || groom} ${invitationType}`;
      }

      const subject =
        `Your RSVP has been received ${titlePart}`;

      // Build event list with per-event attendance if available.
      const attendEvents =
        rsvp.attendEvents || {};

      let eventListHtml = "";

      if (events.length > 0) {
        eventListHtml +=
          "<p>Your response for the event(s):</p><ul>";

        events.forEach(
          (ev, idx) => {
            const idxKey =
              String(idx + 1);

            const attendingThis =
              attendEvents[idxKey] === true;

            const typeRaw =
              ev.type ||
              ev.Type ||
              "";

            const label =
              ev.typeFriendly ||
              toFriendlyEventType(
                typeRaw
              ) ||
              `Event ${idx + 1}`;

            const date =
              ev.Date ||
              ev.date ||
              "";

            const time =
              ev.Time ||
              ev.time ||
              "";

            const city =
              ev.City ||
              ev.city ||
              "";

            const country =
              ev.Country ||
              ev.country ||
              "";

            const whereBits =
              [
                date,
                time,
                city,
                country
              ].filter(Boolean);

            const whereStr =
              whereBits.length
                ? " – " +
                whereBits.join(" · ")
                : "";

            eventListHtml +=
              `<li>${attendingThis
                ? "✅"
                : "❌"
              } ${escapeHtml(label)
              }${escapeHtml(whereStr)
              }</li>`;
          }
        );

        eventListHtml +=
          "</ul>";
      }

      let attendingText;

      if (
        rsvp.attending ===
        "yes"
      ) {
        attendingText =
          "We are happy that you will attend this event.";

      } else if (
        rsvp.attending ===
        "no"
      ) {
        attendingText =
          "We are sorry that you cannot attend, but thank you for letting us know.";

      } else {
        attendingText =
          "Your response has been recorded.";
      }

      const guestMsgHtml =
        rsvp.message
          ? `<p><strong>Your message:</strong><br>${escapeHtml(
            rsvp.message
          )}</p>`
          : "";

      const notifyPart =
        typeof
          rsvp.notifyAboutUpdates ===
          "boolean"
          ? `<p>Updates about this event: <strong>${rsvp.notifyAboutUpdates
            ? "Yes"
            : "No"
          }</strong></p>`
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

      await sendSupportEmail({
        to:
          guestEmail,
        subject,
        html
      });

      await markRsvpConfirmationSent_(
        ticketId,
        rsvpId,
        attemptId
      );

      console.log(
        "[onRsvpCreatedSendConfirmation] Email sent to",
        guestEmail,
        "for",
        ticketId,
        rsvpId
      );

    } catch (err) {
      console.error(
        "[onRsvpCreatedSendConfirmation] FAILED",
        ticketId,
        rsvpId,
        err
      );

      await markRsvpConfirmationFailed_(
        ticketId,
        rsvpId,
        attemptId,
        err
      );

      // Optional: throw to encourage platform retry
      // remains intentionally disabled.
    }

  } catch (err) {
    // ADD — Lifecycle blocks are a clean stop for this background
    // continuation, not a platform failure requiring retries.
    if (
      err?.code ===
      "account/deletion-in-progress" ||
      err?.code ===
      "account/lifecycle-write-blocked"
    ) {
      console.log(
        "[onRsvpCreatedSendConfirmation] stopped by account lifecycle",
        {
          ticketId,
          rsvpId,
          code:
            err?.code ||
            null,
          operation:
            err?.operation ||
            "msi_rsvp_confirmation_email"
        }
      );

      return;
    }

    console.error(
      "[onRsvpCreatedSendConfirmation] continuation failed",
      {
        ticketId,
        rsvpId,
        code:
          err?.code ||
          null,
        error:
          err?.message ||
          String(err)
      }
    );

  } finally {
    // ADD — Release the owner's lifecycle lease on every exit path.
    if (
      lifecycleOwnerUid &&
      writeLease?.leaseId
    ) {
      try {
        await endAccountWriteLease_(
          lifecycleOwnerUid,
          writeLease.leaseId
        );

      } catch (leaseErr) {
        console.error(
          "[onRsvpCreatedSendConfirmation] write lease cleanup failed:",
          {
            ticketId,
            rsvpId,
            code:
              leaseErr?.code ||
              null,
            error:
              leaseErr?.message ||
              String(leaseErr)
          }
        );
      }
    }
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

    // ADD — Lifecycle-protected latest-news update.
    let uid = null;
    let writeLease = null;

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
      uid = decoded.uid;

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


      // ADD — Authorization is proven; now protect all account-owned
      // mutations and notification side effects for this update.
      writeLease = await beginAccountWriteLease_(
        uid,
        "msi_save_latest_news"
      );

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
        code: err?.code || null,
        error: err?.message || String(err),
      });

      return res.status(status).json({
        error: err?.message || "Unknown error",
        code: err?.code || null
      });

    } finally {
      // ADD — Release lifecycle write lease on every exit path.
      if (uid && writeLease?.leaseId) {
        try {
          await endAccountWriteLease_(
            uid,
            writeLease.leaseId
          );
        } catch (leaseErr) {
          console.error(
            "[saveLatestNewsAndNotify] write lease cleanup failed:",
            {
              code: leaseErr?.code || null,
              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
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

// ADD — Lifecycle-protected role management.
exports.setUserRole = onCall(
  {
    region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError(
        "unauthenticated",
        "You must be signed in."
      );
    }

    // ADD — Authorization must happen before lifecycle leases.
    if (!canManageRoles(request)) {
      throw new HttpsError(
        "permission-denied",
        "You are not allowed to manage roles."
      );
    }

    const data = request.data || {};

    const uid =
      String(data.uid || "").trim();

    const email =
      String(data.email || "")
        .trim()
        .toLowerCase();

    const role =
      String(data.role || "")
        .trim()
        .toLowerCase();

    const enabled =
      data.enabled !== false;

    if (
      !["scanner", "admin", "host"]
        .includes(role)
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Role must be scanner, admin, or host."
      );
    }

    const auth =
      admin.auth();

    const actorUid =
      String(
        request.auth.uid || ""
      ).trim();

    let userRecord;

    // ADD — Target lookup is READ ONLY and occurs before mutation.
    try {
      if (uid) {
        userRecord =
          await auth.getUser(uid);

      } else if (email) {
        userRecord =
          await auth.getUserByEmail(
            email
          );

      } else {
        throw new HttpsError(
          "invalid-argument",
          "Provide uid or email."
        );
      }

    } catch (err) {
      if (
        err instanceof HttpsError
      ) {
        throw err;
      }

      if (
        err?.code ===
        "auth/user-not-found"
      ) {
        throw new HttpsError(
          "not-found",
          `No Firebase Auth user found for ${uid || email}.`
        );
      }

      console.error(
        "setUserRole lookup failed:",
        err
      );

      throw new HttpsError(
        "internal",
        "User lookup failed."
      );
    }

    const targetUid =
      String(
        userRecord.uid || ""
      ).trim();

    // ADD — Track every successfully acquired lifecycle lease.
    const lifecycleLeases = [];

    const lifecycleLeaseUids =
      new Set();

    const acquireSetUserRoleLifecycleLease_ =
      async (
        leaseUid,
        operation
      ) => {
        const cleanUid =
          String(
            leaseUid || ""
          ).trim();

        if (
          !cleanUid ||
          lifecycleLeaseUids
            .has(cleanUid)
        ) {
          return;
        }

        const lease =
          await beginAccountWriteLease_(
            cleanUid,
            operation
          );

        lifecycleLeases.push({
          uid: cleanUid,
          leaseId: lease.leaseId,
        });

        lifecycleLeaseUids.add(
          cleanUid
        );
      };

    try {
      // ADD — Protect the authenticated role-management actor.
      await acquireSetUserRoleLifecycleLease_(
        actorUid,
        "msiqr_set_user_role_actor"
      );

      // ADD — Protect the account whose custom claims will change.
      // The Set prevents a duplicate lease if actor === target.
      await acquireSetUserRoleLifecycleLease_(
        targetUid,
        "msiqr_set_user_role_target"
      );

      // No account mutation is allowed before both leases succeed.
      const existingClaims =
        userRecord.customClaims || {};

      const nextClaims = {
        ...existingClaims
      };

      if (enabled) {
        nextClaims[role] = true;
      } else {
        delete nextClaims[role];
      }

      await auth
        .setCustomUserClaims(
          targetUid,
          nextClaims
        );

      logger.info(
        "Role updated",
        {
          byUid:
            request.auth.uid,

          byEmail:
            request.auth.token
              ?.email || null,

          targetUid,

          targetEmail:
            userRecord.email ||
            null,

          role,
          enabled
        }
      );

      return {
        ok: true,

        message:
          `Role ${role} ${enabled
            ? "granted"
            : "removed"
          } for ${userRecord.email ||
          targetUid
          }.`,

        uid: targetUid,

        email:
          userRecord.email ||
          null,

        claims:
          nextClaims
      };

    } catch (err) {
      if (
        err?.code ===
        "account/deletion-in-progress" ||
        err?.code ===
        "account/lifecycle-write-blocked"
      ) {
        // ADD — Preserve lifecycle conflict semantics for callable clients.
        throw new HttpsError(
          "aborted",
          err?.message ||
          "Account changes are disabled.",
          {
            code:
              err?.code ||
              "account/lifecycle-write-blocked",

            operation:
              err?.operation ||
              null,
          }
        );
      }

      throw err;

    } finally {
      // ADD — Release every lifecycle lease successfully acquired.
      for (
        let i =
          lifecycleLeases.length - 1;
        i >= 0;
        i -= 1
      ) {
        const row =
          lifecycleLeases[i];

        try {
          await endAccountWriteLease_(
            row.uid,
            row.leaseId
          );

        } catch (leaseErr) {
          logger.error(
            "setUserRole write lease cleanup failed",
            {
              uidHash:
                accountSha256_(
                  row.uid
                ),

              code:
                leaseErr?.code ||
                null,

              error:
                leaseErr?.message ||
                String(
                  leaseErr
                ),
            }
          );
        }
      }
    }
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
    const entitlementOwnerUid = ownerUid || callerUid;
    const activeEntitlement = await getOwnerActiveEntitlement_(
      db,
      entitlementOwnerUid
    );

    if (!activeEntitlement) {
      throw new HttpsError(
        "failed-precondition",
        "An active MSI QR scanner entitlement is required for check-in."
      );
    }

    return {
      isAdmin: false,
      ownerUid: entitlementOwnerUid,
      ownerEmail,
      viaDelegate: false,
      entitlementId: activeEntitlement.id
    };
  }

  if (ownerUid && callerUid) {
    const delegateAssignment = await getActiveDelegateAssignment_(db, ownerUid, callerUid);
    if (delegateAssignment) {
      const activeEntitlement = await getOwnerActiveEntitlementById_(
        db,
        ownerUid,
        delegateAssignment.entitlementId
      );

      if (!activeEntitlement) {
        throw new HttpsError(
          "failed-precondition",
          "The scanner entitlement for this delegate assignment is not active."
        );
      }

      return {
        isAdmin: false,
        ownerUid,
        ownerEmail,
        viaDelegate: true,
        entitlementId: activeEntitlement.id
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

// ADD — Resolve the exact active entitlement referenced by a delegate assignment.
async function getOwnerActiveEntitlementById_(db, ownerUid, entitlementId) {
  const cleanOwnerUid = String(ownerUid || "").trim();
  const cleanEntitlementId = String(entitlementId || "").trim();
  if (!cleanOwnerUid || !cleanEntitlementId) return null;

  const snap = await db
    .ref(`scannerEntitlements/${cleanOwnerUid}/${cleanEntitlementId}`)
    .once("value");

  if (!snap.exists()) return null;

  const entitlement = snap.val() || {};
  if (lower_(entitlement.status) !== "active") return null;
  if (!isActiveWindow_(entitlement.validFrom, entitlement.validTo)) return null;

  return {
    id: cleanEntitlementId,
    ...entitlement
  };
}


// Used to solve possible double payment clicks for MSI-QR

// Reuse an open Stripe session and allow a new one only after expiry.
async function resolveOwnerScannerCheckout_(db, stripe, ownerUid, paymentMode) {
  const ref = db.ref(`scannerEntitlements/${ownerUid}`);
  const rows = (await ref.get()).val() || {};
  const openSessions = [];

  for (const [entitlementId, row] of Object.entries(rows)) {
    if (row?.status !== "pending_payment" && row?.status !== "payment_error") continue;
    const payment = row.payment || {};
    const sessionId = payment.checkoutSessionId;
    const previousMode = payment.mode ||
      (sessionId?.startsWith("cs_test_") ? "stripe_test" :
        sessionId?.startsWith("cs_live_") ? "stripe_live" : null);
    if (["stripe_test", "stripe_live"].includes(previousMode) && previousMode !== paymentMode) continue;
    if (!sessionId) {
      if (Number(payment.checkoutExpiresAt) > Date.now()) {
        return {
          code: "scanner_checkout_creation_pending",
          error: "The previous checkout could not be confirmed. Please try again after it expires.",
        };
      }
      continue;
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.ownerUid !== ownerUid ||
        session.metadata?.entitlementId !== entitlementId ||
        session.metadata?.firebaseProjectId !== firebaseProjectId) {
      throw new Error("Existing scanner checkout does not match this account and project.");
    }
    if (session.status === "expired" && session.payment_status === "unpaid") {
      await ref.child(entitlementId).update({
        status: "checkout_expired",
        paymentStatus: "expired",
        "payment/status": "expired",
        updatedAt: Date.now(),
      });
      continue;
    }
    if (session.status !== "open" || session.payment_status !== "unpaid" || !session.url) {
      return {
        code: "scanner_checkout_needs_review",
        error: "A previous checkout is awaiting payment confirmation or review. Refresh your plan status or contact support.",
      };
    }
    openSessions.push({ entitlementId, session });
  }

  if (openSessions.length > 1) {
    return {
      code: "scanner_multiple_open_checkouts",
      error: "More than one previous checkout is open. Please contact support before paying.",
    };
  }
  const existing = openSessions[0];
  if (!existing) return null;
  return {
    resumed: true,
    entitlementId: existing.entitlementId,
    checkoutSessionId: existing.session.id,
    url: existing.session.url,
    message: "Resuming your existing MSI QR checkout. Review the plan and amount in Stripe before paying.",
  };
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
    landingUrl: getScannerLandingUrlForProject_(),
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
    landingUrl: getScannerLandingUrlForProject_(),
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

// Reconcile one digital-only invitation against its settled Stripe activity.
exports.reconcileAgentStripeSale = onCall(
  { region: REGION, enforceAppCheck: true, secrets: [STRIPE_SECRET_KEY] },
  async request => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
    if (!canManageRoles(request)) {
      throw new HttpsError("permission-denied", "Administrator access required.");
    }

    const ticketId = request.data?.ticketId;
    if (typeof ticketId !== "string" || !/^T-[0-9]+$/.test(ticketId)) {
      throw new HttpsError("invalid-argument", "A valid ticket ID is required.");
    }
    const fail = message => new HttpsError("failed-precondition", message);
    const db = admin.database();
    const ticket = (await db.ref(`tickets/${ticketId}`).get()).val();
    const payment = ticket?.payment || {};
    const commercial = ticket?.commercial || {};
    const agentUid = commercial.agentUid;
    if (ticket?.access?.paymentStatus !== "paid" ||
        payment.provider !== "stripe" || !/^pi_[A-Za-z0-9]+$/.test(payment.paymentRef || "") ||
        commercial.packageKey !== "digital_only" || Number(commercial.pdfQrAmount) !== 0 ||
        commercial.promoType !== "agent" || typeof agentUid !== "string" ||
        !agentUid || /[.#$\[\]/]/.test(agentUid)) {
      throw fail("Expected a paid, digital-only Stripe ticket attributed to an agent.");
    }

    const saleRef = db.ref(`agentSalesByUid/${agentUid}/${ticketId}`);
    const sale = (await saleRef.get()).val();
    const originalMinor = payment.amountPaidMinor;
    const rate = sale?.commissionPercent;
    if (sale?.ticketId !== ticketId || sale?.agentUid !== agentUid ||
        !Number.isSafeInteger(originalMinor) || originalMinor <= 0 ||
        String(sale.currency).toUpperCase() !== "EUR" ||
        toMinorUnits_(sale.finalAmount) !== originalMinor ||
        toMinorUnits_(sale.commissionBaseAmount) !== originalMinor ||
        !Number.isFinite(rate) || rate <= 0 || rate > 100) {
      throw fail("The original EUR sale and commission base must match the Stripe payment.");
    }

    const key = STRIPE_SECRET_KEY.value();
    computeStripeModeSafety_(key);
    const stripe = stripeFactory(key);
    const intent = await stripe.paymentIntents.retrieve(payment.paymentRef, {
      expand: ["latest_charge.balance_transaction"],
    });
    const charge = intent.latest_charge;
    const balance = charge?.balance_transaction;
    if (intent.status !== "succeeded" || charge?.currency !== "eur" ||
        charge.amount_captured !== originalMinor || balance?.currency !== "eur" ||
        balance.amount !== originalMinor || !Number.isSafeInteger(balance.fee) || balance.fee < 0) {
      throw fail("Stripe charge and processing fee must reconcile in EUR.");
    }

    const refundIds = [];
    let refundedMinor = 0;
    for await (const refund of stripe.refunds.list({ charge: charge.id, limit: 100 })) {
      if (refund.status === "failed" || refund.status === "canceled") continue;
      if (refund.status !== "succeeded" || refund.currency !== "eur" ||
          !Number.isSafeInteger(refund.amount) || refund.amount <= 0) {
        throw fail("Resolve pending refunds and verify the refund currency in Stripe.");
      }
      refundIds.push(refund.id);
      refundedMinor += refund.amount;
    }
    if (refundedMinor > originalMinor || refundedMinor !== charge.amount_refunded) {
      throw fail("Stripe refund totals changed during reconciliation. Retry after reviewing the payment.");
    }

    // Check payout eligibility against Stripe and the operator's current review.
    const payoutBlockers = [];
    let eligibleAt = null;
    const checkPayout = request.data?.checkPayout === true;
    if (checkPayout) {
      const purchasedAt = sale.purchasedAt;
      const now = Date.now();
      if (!Number.isSafeInteger(purchasedAt) || purchasedAt <= 0 || purchasedAt > now) {
        payoutBlockers.push("invalid_purchase_time");
      } else {
        eligibleAt = purchasedAt + 10 * 24 * 60 * 60 * 1000;
        if (now < eligibleAt) payoutBlockers.push("ten_day_hold");
      }
      if (request.data?.noOpenRefundRequest !== true) {
        payoutBlockers.push("refund_request_review_required");
      }
      for await (const dispute of stripe.disputes.list({ charge: charge.id, limit: 100 })) {
        if (!["won", "warning_closed", "prevented"].includes(dispute.status)) {
          const reason = dispute.status === "lost" ? "lost_dispute" : "unresolved_dispute";
          if (!payoutBlockers.includes(reason)) payoutBlockers.push(reason);
        }
      }
    }

    const feeMinor = balance.fee;
    const commissionBaseMinor = Math.max(0, originalMinor - refundedMinor - feeMinor);
    const commissionAmount = Math.round(commissionBaseMinor * rate / 100) / 100;
    const reconciliation = {
      paymentIntentId: intent.id,
      chargeId: charge.id,
      balanceTransactionId: balance.id,
      ...(refundIds.length ? { refundIds } : {}),
      refundedMinor,
      feeMinor,
      commissionBaseMinor,
      reconciledAt: Date.now(),
      reconciledBy: request.auth.uid,
    };

    const result = await saleRef.transaction(current => {
      if (current === null) return null;
      if (current.ticketId !== ticketId || current.agentUid !== agentUid ||
          current.finalAmount !== sale.finalAmount || current.currency !== sale.currency ||
          current.commissionBaseAmount !== sale.commissionBaseAmount ||
          current.commissionPercent !== rate ||
          (checkPayout && current.purchasedAt !== sale.purchasedAt)) return;
      const previous = current.stripeReconciliation;
      if (previous && (previous.paymentIntentId !== intent.id ||
          previous.refundedMinor > refundedMinor)) return;
      if (previous?.refundedMinor === refundedMinor && previous.feeMinor === feeMinor) return current;
      return {
        ...current,
        originalCommissionAmount: current.originalCommissionAmount ?? current.commissionAmount,
        commissionAmount,
        stripeReconciliation: reconciliation,
      };
    });
    if (!result.committed || !result.snapshot.exists()) {
      throw fail("The sale is missing or changed during reconciliation. Refresh and review it.");
    }
    const response = { ticketId, currency: "EUR", refundedMinor, feeMinor, commissionBaseMinor, commissionAmount };
    if (!checkPayout) return response;

    if (commissionAmount <= 0) payoutBlockers.push("no_commission_due");
    return {
      ...response,
      payoutEligibility: { eligible: payoutBlockers.length === 0, eligibleAt, blockers: payoutBlockers },
    };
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
  {
    region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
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
  {
    region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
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

    // ADD — Keep resolved ticket ownership for lifecycle protection.
    const scanAccess =
      await assertTicketScanAccess_(
        request,
        db,
        ticket
      );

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

    const scannedGuestName =
      getScannedGuestName_(data);

    const effectiveGuestName =
      scannedGuestName || guestName;

    const checkKey =
      buildCheckinKey_(
        token,
        effectiveGuestName
      );

    const checkRef =
      db.ref(
        `checkins/${ticketId}/${checkKey}`
      );

    const existingSnap =
      await checkRef.once("value");

    const existingCheckin =
      existingSnap.exists()
        ? (existingSnap.val() || {})
        : null;

    if (existingCheckin?.checkedIn) {
      return {
        ok: true,
        status: "already_checked_in",
        message: "Ticket already checked in.",
        ticketId,
        guestName: effectiveGuestName,
        eventLabel,
        paymentStatus:
          paymentStatus || "paid",
        alreadyCheckedIn: true,
        checkedInAt:
          existingCheckin.checkedInAt ||
          null,
        expiresAt
      };
    }


    // ADD — Resolve the account identities whose data can change.
    const actorUid =
      String(
        request.auth.uid || ""
      ).trim();

    let lifecycleOwnerUid =
      String(
        scanAccess?.ownerUid ||
        ticketOwnerUid_(ticket) ||
        ""
      ).trim();


    // ADD — Legacy fallback when the ticket contains only owner email.
    if (!lifecycleOwnerUid) {
      const lifecycleOwnerEmail =
        lower_(
          scanAccess?.ownerEmail ||
          ticketOwnerEmail_(ticket) ||
          ""
        );

      if (lifecycleOwnerEmail) {
        try {
          const ownerUser =
            await admin
              .auth()
              .getUserByEmail(
                lifecycleOwnerEmail
              );

          lifecycleOwnerUid =
            String(
              ownerUser?.uid || ""
            ).trim();

        } catch (lookupErr) {
          if (
            lookupErr?.code !==
            "auth/user-not-found"
          ) {
            logger.error(
              "confirmQrCheckin owner lifecycle lookup failed",
              {
                ticketId,
                error:
                  lookupErr?.message ||
                  String(lookupErr)
              }
            );

            throw new HttpsError(
              "internal",
              "Could not resolve invitation owner."
            );
          }
        }
      }
    }


    // ADD — Track lifecycle leases acquired by this check-in.
    const lifecycleLeases = [];
    const lifecycleLeaseUids =
      new Set();

    const acquireQrCheckinLifecycleLease_ =
      async (
        uid,
        operation
      ) => {
        const cleanUid =
          String(uid || "").trim();

        if (
          !cleanUid ||
          lifecycleLeaseUids.has(cleanUid)
        ) {
          return;
        }

        // ADD — Preserve the attempted lifecycle operation on all blocked lease errors.
        let lease;

        try {
          lease =
            await beginAccountWriteLease_(
              cleanUid,
              operation
            );
        } catch (err) {
          if (!err.operation) {
            err.operation =
              String(
                operation ||
                "msiqr_confirm_qr_checkin"
              );
          }

          throw err;
        }

        lifecycleLeases.push({
          uid: cleanUid,
          leaseId: lease.leaseId,
        });

        lifecycleLeaseUids.add(
          cleanUid
        );
      };


    try {
      // ADD — A deleting scanner/operator must not start new account changes.
      await acquireQrCheckinLifecycleLease_(
        actorUid,
        "msiqr_confirm_qr_checkin_actor"
      );

      // ADD — Protect the owner of the ticket whose check-in data changes.
      // Set prevents a duplicate lease when actorUid === lifecycleOwnerUid.
      await acquireQrCheckinLifecycleLease_(
        lifecycleOwnerUid,
        "msiqr_confirm_qr_checkin_owner"
      );


      // No account-owned mutation occurs before both applicable leases succeed.
      const now =
        Date.now();

      const actorEmail =
        request.auth.token?.email ||
        null;

      const logRef =
        db.ref(
          `checkinLogs/${ticketId}`
        ).push();

      const checkinPayload = {
        checkedIn: true,
        checkedInAt: now,
        checkedInByUid: actorUid || null,
        checkedInByEmail: actorEmail,
        guestName: effectiveGuestName,
        scannedGuestName:
          scannedGuestName || null,
        eventLabel,
        paymentStatus:
          paymentStatus || "paid",
        tokenHash:
          tokenHash_(token),
        checkKey,
        lastScanAt: now,
        scanCount:
          (existingCheckin?.scanCount || 0) +
          1
      };


      await checkRef.set(
        checkinPayload
      );

      await logRef.set({
        action: "checkin_confirmed",
        ticketId,
        tokenHash:
          tokenHash_(token),
        checkKey,
        guestName:
          effectiveGuestName,
        scannedGuestName:
          scannedGuestName || null,
        eventLabel,
        paymentStatus:
          paymentStatus || "paid",
        checkedInAt: now,
        byUid:
          actorUid || null,
        byEmail:
          actorEmail
      });


      return {
        ok: true,
        status: "checked_in",
        message:
          "Ticket successfully checked in.",
        ticketId,
        guestName:
          effectiveGuestName,
        eventLabel,
        paymentStatus:
          paymentStatus || "paid",
        alreadyCheckedIn: false,
        checkedInAt: now
      };

    } catch (err) {
      if (
        err?.code ===
        "account/deletion-in-progress" ||
        err?.code ===
        "account/lifecycle-write-blocked"
      ) {
        // ADD — Preserve lifecycle conflict semantics for callable clients.
        throw new HttpsError(
          "aborted",
          err?.message ||
          "Account changes are disabled.",
          {
            code:
              err?.code ||
              "account/lifecycle-write-blocked",

            operation:
              err?.operation ||
              null,
          }
        );
      }

      throw err;

    } finally {
      // ADD — Release successfully acquired leases in reverse order.
      for (
        let i =
          lifecycleLeases.length - 1;
        i >= 0;
        i -= 1
      ) {
        const row =
          lifecycleLeases[i];

        try {
          await endAccountWriteLease_(
            row.uid,
            row.leaseId
          );

        } catch (leaseErr) {
          logger.error(
            "confirmQrCheckin write lease cleanup failed",
            {
              uidHash:
                accountSha256_(
                  row.uid
                ),

              code:
                leaseErr?.code ||
                null,

              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
    }

  }
);

exports.lookupTicketForStaff = onCall(
  {
    region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
  },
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
  {
    region: "europe-west1",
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

    // ADD — Authorize before creating any lifecycle lease records.
    await assertCanManageDelegates_(request, db, ownerUid);

    // ADD — Hold lifecycle leases for every existing account identity
    // that this scanner-invite mutation belongs to.
    const lifecycleLeases = [];
    const lifecycleLeaseUids = new Set();

    const acquireScannerInviteLifecycleLease_ =
      async (uid, operation) => {
        const cleanUid = String(uid || "").trim();

        if (
          !cleanUid ||
          lifecycleLeaseUids.has(cleanUid)
        ) {
          return;
        }

        const lease =
          await beginAccountWriteLease_(
            cleanUid,
            operation
          );

        lifecycleLeases.push({
          uid: cleanUid,
          leaseId: lease.leaseId,
        });

        lifecycleLeaseUids.add(cleanUid);
      };

    try {
      // ADD — Protect the authenticated actor.
      await acquireScannerInviteLifecycleLease_(
        callerUid,
        "msiqr_create_scanner_invite_actor"
      );

      // ADD — Protect the scanner entitlement owner.
      // The Set avoids a duplicate lease when callerUid === ownerUid.
      await acquireScannerInviteLifecycleLease_(
        ownerUid,
        "msiqr_create_scanner_invite_owner"
      );

      // ADD — If the invitee already has a Firebase Auth account,
      // protect that target account before any scanner invite write.
      let inviteeUser = null;

      try {
        inviteeUser =
          await admin
            .auth()
            .getUserByEmail(
              inviteeEmail
            );
      } catch (lookupErr) {
        if (
          lookupErr?.code !==
          "auth/user-not-found"
        ) {
          throw lookupErr;
        }
      }

      if (inviteeUser?.uid) {
        await acquireScannerInviteLifecycleLease_(
          inviteeUser.uid,
          "msiqr_create_scanner_invite_target"
        );
      }

      const entitlement = await assertHostOwnsSeats_(db, ownerUid);
      const maxDelegateSeats = Number(entitlement.maxDelegateSeats || 0);

      if (maxDelegateSeats <= 0) {
        throw new HttpsError(
          "failed-precondition",
          "No delegate seats are available for this scanner package."
        );
      }

      const usedDelegateSeats = await countActiveDelegates_(
        db,
        ownerUid,
        entitlement.id
      );

      if (usedDelegateSeats >= maxDelegateSeats) {
        throw new HttpsError(
          "failed-precondition",
          "All delegate seats are already in use."
        );
      }

      const ownerEmail = lower_(
        firstNonEmpty_(
          entitlement.ownerEmail,
          callerEmail
        )
      );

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
        Number(
          entitlement.validTo ||
          now + 7 * 24 * 60 * 60 * 1000
        ),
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
          preferredLanguage:
            payload.preferredLanguage || "en"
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
        logger.error(
          "createScannerInvite email send failed",
          {
            inviteId,
            ownerUid,
            inviteeEmail,
            err:
              err?.message ||
              String(err)
          }
        );

        await inviteRef.update({
          emailErrorAt: nowMs_(),
          emailErrorMessage:
            err?.message ||
            String(err),
          acceptUrl: emailDelivery.acceptUrl,
          landingUrl:
            emailDelivery.landingUrl ||
            null
        });

        emailDelivery.error =
          err?.message ||
          String(err);
      }

      return {
        ok: true,
        status:
          emailDelivery.sent
            ? "invite_created"
            : "invite_created_email_failed",
        message:
          emailDelivery.sent
            ? "Delegate invite created and email sent."
            : "Delegate invite created, but email delivery failed.",
        inviteId,
        ownerUid,
        inviteeEmail,
        validTo: payload.validTo,
        expiresAt,
        acceptUrl: emailDelivery.acceptUrl,
        landingUrl:
          emailDelivery.landingUrl ||
          null,
        emailSent: emailDelivery.sent,
        emailErrorMessage:
          emailDelivery.error ||
          null
      };

    } catch (err) {
      if (
        err?.code ===
        "account/deletion-in-progress" ||
        err?.code ===
        "account/lifecycle-write-blocked"
      ) {
        // ADD — Callable functions require a Firebase HttpsError.
        // "aborted" maps the lifecycle conflict to HTTP 409.
        throw new HttpsError(
          "aborted",
          err?.message ||
          "Account changes are disabled.",
          {
            code:
              err?.code ||
              "account/lifecycle-write-blocked",
            operation:
              err?.operation ||
              null,
          }
        );
      }

      throw err;

    } finally {
      // ADD — Release every lifecycle lease that was successfully acquired.
      for (
        let i = lifecycleLeases.length - 1;
        i >= 0;
        i -= 1
      ) {
        const row =
          lifecycleLeases[i];

        try {
          await endAccountWriteLease_(
            row.uid,
            row.leaseId
          );
        } catch (leaseErr) {
          logger.error(
            "createScannerInvite write lease cleanup failed",
            {
              uidHash:
                accountSha256_(
                  row.uid
                ),
              code:
                leaseErr?.code ||
                null,
              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
    }
  }
);



exports.acceptScannerInvite = onCall(
  {
    region: "europe-west1",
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

    // ADD — Hold lifecycle leases for the signed-in delegate and invite owner.
    const lifecycleLeases = [];
    const lifecycleLeaseUids = new Set();

    const acquireScannerAcceptLifecycleLease_ =
      async (uid, operation) => {
        const cleanUid = String(uid || "").trim();

        if (
          !cleanUid ||
          lifecycleLeaseUids.has(cleanUid)
        ) {
          return;
        }

        const lease =
          await beginAccountWriteLease_(
            cleanUid,
            operation
          );

        lifecycleLeases.push({
          uid: cleanUid,
          leaseId: lease.leaseId,
        });

        lifecycleLeaseUids.add(cleanUid);
      };

    try {
      // ADD — The authenticated delegate is always an account-write target here.
      await acquireScannerAcceptLifecycleLease_(
        delegateUid,
        "msiqr_accept_scanner_invite_delegate"
      );

      const inviteRef = db.ref(`scannerInvites/${inviteId}`);
      const inviteSnap = await inviteRef.once("value");

      if (!inviteSnap.exists()) {
        throw new HttpsError("not-found", "Scanner invite not found.");
      }

      const invite = inviteSnap.val() || {};
      const now = nowMs_();

      if (lower_(invite.status) !== "pending") {
        throw new HttpsError(
          "failed-precondition",
          "This invite is no longer pending."
        );
      }

      if (
        Number(invite.expiresAt || 0) &&
        now > Number(invite.expiresAt)
      ) {
        throw new HttpsError(
          "failed-precondition",
          "This invite has expired."
        );
      }

      if (
        lower_(invite.inviteeEmail || "") !==
        delegateEmail
      ) {
        throw new HttpsError(
          "permission-denied",
          "This invite was not issued for your signed-in email."
        );
      }

      const ownerUid =
        String(invite.ownerUid || "").trim();

      if (!ownerUid) {
        throw new HttpsError(
          "failed-precondition",
          "Invite is missing owner information."
        );
      }

      // ADD — The owner's scanner assignment/scope state is also changed.
      // Only acquire this after proving the invitation belongs to this caller.
      await acquireScannerAcceptLifecycleLease_(
        ownerUid,
        "msiqr_accept_scanner_invite_owner"
      );

      const entitlement =
        await assertHostOwnsSeats_(
          db,
          ownerUid
        );

      const maxDelegateSeats =
        Number(
          entitlement.maxDelegateSeats || 0
        );

      const usedDelegateSeats =
        await countActiveDelegates_(
          db,
          ownerUid,
          entitlement.id
        );

      const existingAssignment =
        await getActiveDelegateAssignment_(
          db,
          ownerUid,
          delegateUid
        );

      if (
        !existingAssignment &&
        usedDelegateSeats >= maxDelegateSeats
      ) {
        throw new HttpsError(
          "failed-precondition",
          "No delegate seats are currently available."
        );
      }

      const assignment = {
        status: "active",
        delegateEmail,
        assignedAt: now,
        assignedByUid:
          String(
            invite.createdByUid ||
            ownerUid
          ),
        assignedByEmail:
          lower_(
            invite.createdByEmail ||
            invite.ownerEmail ||
            ""
          ),
        entitlementId:
          String(
            invite.entitlementId ||
            entitlement.id ||
            ""
          ),
        validFrom:
          invite.validFrom ||
          entitlement.validFrom ||
          now,
        validTo:
          invite.validTo ||
          entitlement.validTo ||
          null,
        sourceInviteId: inviteId
      };

      const updates = {};

      updates[
        `scannerAssignments/${ownerUid}/${delegateUid}`
      ] = assignment;

      updates[
        `scannerInvites/${inviteId}/status`
      ] = "accepted";

      updates[
        `scannerInvites/${inviteId}/acceptedAt`
      ] = now;

      updates[
        `scannerInvites/${inviteId}/acceptedByUid`
      ] = delegateUid;

      await db.ref().update(updates);

      const scannerScopeMap =
        await rebuildScannerOwnerAndDelegates_(
          ownerUid
        );

      // ADD — Acceptance changes only this owner and this delegate.
      // Do not rewrite scanner scopes for unrelated delegates.
      const scannerScopeSubset = {};

      for (
        const uid of
        new Set([
          ownerUid,
          delegateUid
        ])
      ) {
        scannerScopeSubset[uid] =
          scannerScopeMap[uid] ||
          {};
      }

      await applyScopeMapPreservingOtherKinds_(
        scannerScopeSubset,
        "scanner"
      );

      // Ensure accepted delegates can access scanner.html
      const userRecord =
        await admin
          .auth()
          .getUser(
            delegateUid
          );

      const existingClaims =
        userRecord.customClaims ||
        {};

      await admin
        .auth()
        .setCustomUserClaims(
          delegateUid,
          {
            ...existingClaims,
            scanner: true
          }
        );

      return {
        ok: true,
        status: "invite_accepted",
        message:
          "Delegate access activated.",
        ownerUid,
        delegateUid,
        delegateEmail,
        validTo:
          assignment.validTo
      };

    } catch (err) {
      if (
        err?.code ===
        "account/deletion-in-progress" ||
        err?.code ===
        "account/lifecycle-write-blocked"
      ) {
        // ADD — Preserve lifecycle conflict semantics for callable clients.
        throw new HttpsError(
          "aborted",
          err?.message ||
          "Account changes are disabled.",
          {
            code:
              err?.code ||
              "account/lifecycle-write-blocked",
            operation:
              err?.operation ||
              null,
          }
        );
      }

      throw err;

    } finally {
      // ADD — Release every lifecycle lease that was successfully acquired.
      for (
        let i =
          lifecycleLeases.length - 1;
        i >= 0;
        i -= 1
      ) {
        const row =
          lifecycleLeases[i];

        try {
          await endAccountWriteLease_(
            row.uid,
            row.leaseId
          );
        } catch (leaseErr) {
          logger.error(
            "acceptScannerInvite write lease cleanup failed",
            {
              uidHash:
                accountSha256_(
                  row.uid
                ),
              code:
                leaseErr?.code ||
                null,
              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
    }
  }
);


exports.revokeScannerDelegate = onCall(
  {
    region: "europe-west1",
    enforceAppCheck: true, // Reject requests with missing or invalid App Check tokens.
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "You must be signed in.");
    }

    const db = admin.database();
    const data = request.data || {};

    const callerUid = String(request.auth.uid || "").trim();
    const ownerUid = String(data.ownerUid || callerUid).trim();
    const delegateUid = String(data.delegateUid || "").trim();

    if (!delegateUid) {
      throw new HttpsError("invalid-argument", "delegateUid is required.");
    }

    // ADD — Authorize before creating any lifecycle lease records.
    await assertCanManageDelegates_(request, db, ownerUid);

    // ADD — Hold lifecycle leases for the actor, owner, and revoked delegate.
    const lifecycleLeases = [];
    const lifecycleLeaseUids = new Set();

    const acquireScannerRevokeLifecycleLease_ =
      async (uid, operation) => {
        const cleanUid = String(uid || "").trim();

        if (
          !cleanUid ||
          lifecycleLeaseUids.has(cleanUid)
        ) {
          return;
        }

        const lease =
          await beginAccountWriteLease_(
            cleanUid,
            operation
          );

        lifecycleLeases.push({
          uid: cleanUid,
          leaseId: lease.leaseId,
        });

        lifecycleLeaseUids.add(cleanUid);
      };

    try {
      // ADD — Protect the authenticated actor.
      await acquireScannerRevokeLifecycleLease_(
        callerUid,
        "msiqr_revoke_scanner_delegate_actor"
      );

      // ADD — Protect the scanner entitlement owner.
      // The Set avoids a duplicate lease when callerUid === ownerUid.
      await acquireScannerRevokeLifecycleLease_(
        ownerUid,
        "msiqr_revoke_scanner_delegate_owner"
      );

      // ADD — Protect the delegate whose assignment, scope, and claim may change.
      await acquireScannerRevokeLifecycleLease_(
        delegateUid,
        "msiqr_revoke_scanner_delegate_target"
      );

      const assignRef = db.ref(
        `scannerAssignments/${ownerUid}/${delegateUid}`
      );

      const assignSnap =
        await assignRef.once("value");

      if (!assignSnap.exists()) {
        throw new HttpsError(
          "not-found",
          "Delegate assignment not found."
        );
      }

      const existing = assignSnap.val() || {};
      const now = nowMs_();

      await assignRef.update({
        status: "revoked",
        revokedAt: now,
        revokedByUid: callerUid,
        revokedByEmail:
          lower_(request.auth.token?.email || "")
      });

      const scannerScopeMap =
        await rebuildScannerOwnerAndDelegates_(
          ownerUid
        );

      // ADD — Revocation changes only this owner and this delegate.
      // Do not rewrite scanner scopes for unrelated delegates.
      const scannerScopeSubset = {};

      for (
        const uid of
        new Set([
          ownerUid,
          delegateUid
        ])
      ) {
        scannerScopeSubset[uid] =
          scannerScopeMap[uid] || {};
      }

      await applyScopeMapPreservingOtherKinds_(
        scannerScopeSubset,
        "scanner"
      );

      /*With the explicit clear:
       old scanner scope is removed from accessScopes/{delegateUid}
       other scope kinds stay intact  */

      // IMPORTANT:
      // the revoked delegate may no longer appear in scannerScopeMap because only active
      // scopes are returned. So explicitly clear scanner scopes for that UID.
      if (!scannerScopeMap[delegateUid]) {
        await clearScopesOfKindForUid_(
          delegateUid,
          "scanner"
        );
      }

      try {
        const remainingActiveAssignments =
          await countActiveAssignmentsForDelegate_(
            db,
            delegateUid
          );

        const userRecord =
          await admin
            .auth()
            .getUser(
              delegateUid
            );

        const existingClaims =
          userRecord.customClaims || {};

        if (
          remainingActiveAssignments === 0 &&
          !existingClaims.admin &&
          !existingClaims.host
        ) {
          const nextClaims = {
            ...existingClaims
          };

          delete nextClaims.scanner;

          await admin
            .auth()
            .setCustomUserClaims(
              delegateUid,
              nextClaims
            );
        }
      } catch (err) {
        logger.error(
          "revokeScannerDelegate claim cleanup failed",
          {
            ownerUid,
            delegateUid,
            err:
              err?.message ||
              String(err)
          }
        );
      }

      return {
        ok: true,
        status: "delegate_revoked",
        message: "Delegate access revoked.",
        ownerUid,
        delegateUid,
        delegateEmail:
          existing.delegateEmail || null
      };

    } catch (err) {
      if (
        err?.code ===
        "account/deletion-in-progress" ||
        err?.code ===
        "account/lifecycle-write-blocked"
      ) {
        // ADD — Preserve lifecycle conflict semantics for callable clients.
        throw new HttpsError(
          "aborted",
          err?.message ||
          "Account changes are disabled.",
          {
            code:
              err?.code ||
              "account/lifecycle-write-blocked",
            operation:
              err?.operation ||
              null,
          }
        );
      }

      throw err;

    } finally {
      // ADD — Release every lifecycle lease that was successfully acquired.
      for (
        let i =
          lifecycleLeases.length - 1;
        i >= 0;
        i -= 1
      ) {
        const row =
          lifecycleLeases[i];

        try {
          await endAccountWriteLease_(
            row.uid,
            row.leaseId
          );
        } catch (leaseErr) {
          logger.error(
            "revokeScannerDelegate write lease cleanup failed",
            {
              uidHash:
                accountSha256_(
                  row.uid
                ),
              code:
                leaseErr?.code ||
                null,
              error:
                leaseErr?.message ||
                String(leaseErr),
            }
          );
        }
      }
    }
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
  {
    region: "europe-west1",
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
  if (firebaseProjectId === "myspecialinvitation-dev") {
    return "https://msiqrcode-dev.web.app";
  }

  return String(
    process.env.MSI_QR_BASE_URL ||
    "https://www.msiqrcode.com"
  ).replace(/\/+$/, "");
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
  {
    region: "europe-west1",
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


///:::::::::::::::::::::::::::::::::::::Retention Block::::::::::::::::::::::::::::::::::::::::::::::
///:::::::::::::::::::::::::::::::::::::Retention Block::::::::::::::::::::::::::::::::::::::::::::::
///:::::::::::::::::::::::::::::::::::::Retention Block::::::::::::::::::::::::::::::::::::::::::::::

// MSI retention release 1 — administrative reporting and manual PDF workflow.
const retentionModule = require('./retention');
const { onSchedule: onRetentionSchedule } = require('firebase-functions/v2/scheduler');


const retentionService = retentionModule.createService({
  db: admin.database(),
  auth: admin.auth(),
  sendEmail: options => sendSupportEmailWithTimeout(options, 15000),
});


exports.reviewRetentionDaily = onRetentionSchedule({
  region: REGION,
  schedule: 'every day 03:00',
  timeZone: 'Europe/Rome',
  timeoutSeconds: 540,
  memory: '512MiB',
  maxInstances: 1,
}, () => {
  console.info(
    '[retention] database URL',
    admin.database().ref('/').toString()
  );

  return retentionService.run();
});

exports.manageRetentionReview = onCall({
  region: REGION,
  enforceAppCheck: true,
  timeoutSeconds: 540,
  memory: '512MiB',
}, async request => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to administer retention.');
  if (!canManageRoles(request)) throw new HttpsError('permission-denied', 'Administrator access required.');
  const data = request.data || {};
  switch (data.action) {
    case 'run':
      return retentionService.run();
    case 'config':
      return retentionService.config();
    case 'list': {
      const cursor = data.cursor;
      if (cursor && !/^[a-f0-9]{64}$/.test(cursor)) throw new HttpsError('invalid-argument', 'Invalid cursor.');
      let query = admin.database().ref('retention/items').orderByKey();
      if (cursor) query = query.startAfter(cursor);
      const snap = await query.limitToFirst(26).get();
      const items = [];
      snap.forEach(child => { items.push({ key: child.key, ...child.val() }); });
      const more = items.length > 25;
      return { items: items.slice(0, 25), nextCursor: more ? items[24].key : null };
    }
    case 'refresh': {
      try {
        const result = await retentionService.assess(data.root, data.id, data.owner, await retentionService.config());
        return result ? { key: result.key, item: result.item } : { missing: true };
      } catch (error) {
        throw new HttpsError('failed-precondition', 'Could not assess record. Check identifiers and retention configuration.');
      }
    }
    case 'completeManualPdf':
      try { return await retentionService.complete(data, request.auth.uid); }
      catch (error) { throw new HttpsError('failed-precondition', error.message); }
    default:
      throw new HttpsError('invalid-argument', 'Unknown retention action.');
  }
});



// Verified retention activity from form writes, independent of background status updates.
const { onValueWritten: onRetentionFormWritten } = require('firebase-functions/v2/database');
const { trackFormActivity } = require('./retention-accounts');

async function recordRetentionFormActivity(event, collection) {
  if (!event.data.after.exists()) return;
  if (JSON.stringify(event.data.before.val()) === JSON.stringify(event.data.after.val())) return;
  const id = event.params.recordId;
  const row = (await admin.database().ref(`${collection}/${id}`).get()).val();
  if (!row || !row.ownerUid) return;
  await trackFormActivity({ db: admin.database(), collection, id, ownerUid: row.ownerUid,
    eventAt: Date.parse(event.time) });
}

exports.trackInvitationRetentionActivity = onRetentionFormWritten({
  region: REGION, instance: '*-default-rtdb', ref: '/tickets/{recordId}/form', retry: true,
}, event => recordRetentionFormActivity(event, 'tickets'));

exports.trackSmdRetentionActivity = onRetentionFormWritten({
  region: REGION, instance: '*-default-rtdb', ref: '/saveMyDateOrders/{recordId}/form', retry: true,
}, event => recordRetentionFormActivity(event, 'saveMyDateOrders'));


// Administrator-only retention email preview and self-delivery test.
const { createEmailTest } = require('./retention-email-test');
exports.testRetentionEmail = onCall({
  region: REGION,
  enforceAppCheck: true,
  timeoutSeconds: 60,
  memory: '256MiB',
}, createEmailTest({
  db: admin.database(),
  auth: admin.auth(),
  sendEmail: options => sendSupportEmailWithTimeout(options, 15000),
  canManageRoles,
  HttpsError,
}));

