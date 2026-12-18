// /admin/hostadmin.js
//
// Host Admin MVP
// - Auth-only (must be logged in)
// - Lists host tickets (query by ownerUid; fallback scan for small datasets)
// - Shows ticket details, preview, and key actions:
//    - Modify invitation (people.html?ticket=...&mode=edit&section=...)
//    - Open invitation viewer
//    - Open RSVP
//    - Open payment form (configurable URL)
//    - Save "Latest News" to RTDB
//    - Request PDF generation (writes request flags to RTDB)
//    - Withdraw/Delete invitation (soft delete: access.isDeleted=true)
//
// Notes:
// - This page uses the same Firebase init module you already use in invite.js
//   import { db, auth } from "/modules/firebase-init.js";  (see invite.js) :contentReference[oaicite:3]{index=3}

import { db, auth, appCheck } from "/modules/firebase-init.js";
import {
  ref,
  get,
  update,
  query,
  orderByChild,
  equalTo,
  onValue,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import { onAuthStateChanged, getIdToken } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getToken as getAppCheckToken } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";

console.log("[BUILD] hostadmin.js PDF package E 2026-12-05");


/* ------------------------------ Config ---------------------------------- */

// Payment form URL (adjust to your real payment page later)
const PAYMENT_URL_BASE = "/payment/payment.html";

// Viewer + RSVP pages (current project structure)
const PRIVATE_VIEWER_URL = "/invite/prvt-invite.html";
const CORPORATE_VIEWER_URL = "/invite/corp-invite.html"; // switch on only when deployed
const PRIVATE_RSVP_URL = "/rsvp/prvt-rsvp.html";
const CORPORATE_RSVP_URL = "/rsvp/corp-rsvp.html";

// Keep false until corp-invite.html is actually deployed and working
const HAS_DEDICATED_CORPORATE_VIEWER = false;

// How many tickets to show if we must fall back to scanning /tickets
const FALLBACK_SCAN_LIMIT = 200;

/* ------------------------------ Gen2 PDF (V2) ---------------------------- */
///Gen2 endpoints + PDF listener state (near “Config”)

// Pick Cloud Functions base by host (DEV vs PROD)
const host = window.location.hostname || "";
const isLocalhost = host === "localhost" || host === "127.0.0.1";

const FUNCTIONS_BASE =
  isLocalhost || host.includes("myspecialinvitation-dev")
    ? "https://europe-west1-myspecialinvitation-dev.cloudfunctions.net"
    : "https://europe-west1-myspecialinvitation-1c8dd.cloudfunctions.net";

// ✅ Stable URL, per project:
const REGION = "europe-west1";
const PROJECT =
  location.hostname.includes("myspecialinvitation-dev") ? "myspecialinvitation-dev" : "myspecialinvitation-1c8dd";

const START_PDF_V2_URL = `${FUNCTIONS_BASE}/startPdfJobV2`;
const HOST_PDF_STATUS_URL = `${FUNCTIONS_BASE}/getPdfHostStatusV2`;
const HOST_PDF_STATUS_POLL_MS = 30_000;
const HOST_PDF_STATUS_VALID_MS = 45_000;
let hostPdfStatus = null;
let hostPdfStatusEpoch = 0;
let hostPdfStatusTimer = null;
let hostPdfStatusRequest = null;
let hostPdfActionBusy = false;


// Optional if you want status endpoint later:
// const PDF_STATUS_V2_URL = "https://getpdfjobstatusv2-amhrwqn3ka-ew.a.run.app";

let pdfUnsub = null; // RTDB listener unsubscribe
let pdfWatcherGeneration = 0;
let lastPdfSupportNoticeKey = ""; // prevents repeated administration notices


/**
 * Optional: if you later add an index node like:
 *   userTickets/{uid}/{ticketId}: { createdAt, invitationType, names, ... }
 * you can implement list retrieval using that node instead.
 * For MVP, we query tickets by ownerUid (or fallback scan).
 */

/* ------------------------------ DOM ------------------------------------- */

const el = {
  authWall: document.getElementById("authWall"),
  btnAuthReload: document.getElementById("btnAuthReload"),

  pageTitle: document.getElementById("pageTitle"),
  pageSubtitle: document.getElementById("pageSubtitle"),

  ticketSearch: document.getElementById("ticketSearch"),
  ticketList: document.getElementById("ticketList"),
  ticketListHint: document.getElementById("ticketListHint"),

  ticketOverview: document.getElementById("ticketOverview"),
  chipPayment: document.getElementById("chipPayment"),
  chipLifecycle: document.getElementById("chipLifecycle"),
  chipPdf: document.getElementById("chipPdf"),

  lnkDriveFolder: document.getElementById("lnkDriveFolder"),
  pdfDriveAccess: document.getElementById("pdfDriveAccess"),

  previewFrame: document.getElementById("previewFrame"),

  btnOpenViewer: document.getElementById("btnOpenViewer"),
  btnModify: document.getElementById("btnModify"),
  btnPdf: document.getElementById("btnPdf"),
  btnPayment: document.getElementById("btnPayment"),
  btnNews: document.getElementById("btnNews"),
  btnRsvp: document.getElementById("btnRsvp"),
  btnWithdraw: document.getElementById("btnWithdraw"),

  newsPanel: document.getElementById("newsPanel"),
  newsText: document.getElementById("newsText"),
  btnSaveNews: document.getElementById("btnSaveNews"),
  btnCloseNews: document.getElementById("btnCloseNews"),
  btnStats: document.getElementById("btnStats"),
  latestNewsMeta: document.getElementById("latestNewsMeta"),

  toast: document.getElementById("toast"),
  toastTitle: document.getElementById("toastTitle"),
  toastMsg: document.getElementById("toastMsg"),

  inviteesBox: document.getElementById("inviteesBox"),
  inviteesList: document.getElementById("inviteesList"),
  inviteesHint: document.getElementById("inviteesHint"),

  rsvpBox: document.getElementById("rsvpBox"),
  rsvpList: document.getElementById("rsvpList"),
  rsvpHint: document.getElementById("rsvpHint"),

  statsBox: document.getElementById("statsBox"),
  statsChart: document.getElementById("statsChart"),
  statsHint: document.getElementById("statsHint"),
};

/* ------------------------------ State ----------------------------------- */

let currentUser = null;
let allTicketsCache = []; // full list
let activeTicketId = null;
let activeTicket = null;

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

/* ------------------------------ i18n helpers ----------------------------- */

let lastRsvpEntriesCache = [];
let lastStatsEntriesCache = [];

function hasI18n_() {
  return typeof window !== "undefined" &&
    window.i18next &&
    typeof window.i18next.t === "function";
}

function i18nReady_() {
  const i18n = typeof window !== "undefined" ? window.i18next : null;
  if (!i18n || typeof i18n.t !== "function") return false;

  // Avoid i18next warnings by never calling i18next.t() before init completed.
  if (i18n.isInitialized !== true) return false;

  // In your setup the default namespace is usually "translation".
  // This guard prevents the intermittent "namespace was not yet loaded" warning.
  if (typeof i18n.hasLoadedNamespace === "function") {
    try {
      return i18n.hasLoadedNamespace("translation");
    } catch {
      return false;
    }
  }

  return true;
}

function interpolateFallback_(fallback, vars = {}) {
  return String(fallback ?? "").replace(/{{\s*(\w+)\s*}}/g, (_, k) => {
    return vars[k] == null ? "" : String(vars[k]);
  });
}

function t(key, fallback, vars = {}) {
  try {
    if (i18nReady_()) {
      return window.i18next.t(key, { defaultValue: fallback, ...vars });
    }
  } catch (e) {
    console.warn("[HOSTADMIN] i18n fallback used:", key, e?.message || e);
  }
  return interpolateFallback_(fallback || key, vars);
}

function htmlT(key, fallback, vars = {}) {
  return escapeHtml(t(key, fallback, vars));
}

function tYesNo(v) {
  return v ? t("hostadmin.yes", "yes") : t("hostadmin.no", "no");
}

function tStatus(scope, rawValue) {
  const raw = String(rawValue || "").trim();
  if (!raw) return "—";
  const key = `hostadmin.status.${scope}.${raw.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
  return t(key, raw);
}

function tEntriesLoaded(prefixKey, fallbackSingular, fallbackPlural, count) {
  const key = count === 1 ? `${prefixKey}_one` : `${prefixKey}_other`;
  const fallback = count === 1 ? fallbackSingular : fallbackPlural;
  return t(key, fallback, { count });
}

function applyHostAdminDirection_() {
  const lang = String(window.i18next?.language || document.documentElement.lang || "en")
    .split("-")[0]
    .toLowerCase();
  document.documentElement.lang = lang || "en";
  document.documentElement.dir = ["ar", "he", "fa", "ur"].includes(lang) ? "rtl" : "ltr";
}

function refreshHostAdminI18n_() {
  applyHostAdminDirection_();

  if (currentUser) {
    renderConnectedEmail_(currentUser);
    if (el.pageSubtitle && !activeTicketId) {
      el.pageSubtitle.textContent = t(
        "hostadmin.signed_in_dynamic",
        "Signed in: {{identity}}",
        { identity: safeStr(currentUser.email || currentUser.uid) }
      );
    }
  }

  if (allTicketsCache) renderTicketList(allTicketsCache);

  if (activeTicketId && activeTicket) {
    renderOverview(activeTicketId, activeTicket);
    renderInvitees(activeTicket);
    renderLatestNewsMeta(activeTicket);
    applyPaymentButtonState(activeTicket);
    applyPdfButtonState(activeTicket);
  }

  if (lastRsvpEntriesCache && lastRsvpEntriesCache.length && el.rsvpBox?.style.display !== "none") {
    renderRsvpEntries(lastRsvpEntriesCache);
  }

  if (lastStatsEntriesCache && lastStatsEntriesCache.length && el.statsBox?.style.display !== "none") {
    renderRsvpStats(lastStatsEntriesCache);
  }

  refreshSaveNewsAvailability();
}

function bindHostAdminI18nRefresh_() {
  if (window.__msiHostAdminI18nBound) return;
  window.__msiHostAdminI18nBound = true;

  const bind = () => {
    if (!hasI18n_() || window.__msiHostAdminI18nEventsBound) return;
    window.__msiHostAdminI18nEventsBound = true;
    window.i18next.on("initialized", refreshHostAdminI18n_);
    window.i18next.on("loaded", refreshHostAdminI18n_);
    window.i18next.on("languageChanged", refreshHostAdminI18n_);
    refreshHostAdminI18n_();
  };

  bind();

  // i18n-init-umd.js is loaded before this module, but HTTP backend loading is async.
  // Retry only the event binding; t() itself remains safe until the namespace is ready.
  [0, 100, 300, 700, 1500].forEach((delay) => setTimeout(bind, delay));
}

/* ------------------------------ Helpers --------------------------------- */

function log(...args) {
  // Keep internal diagnostics in DevTools only.
  console.log("[HOSTADMIN]", ...args);
}

function wirePdfButton_(ticket) {
  // Important:
  // This helper must only refresh the translated PDF button state.
  // The real click handler is scoped inside activateTicket(), where
  // startOrResumePdfsForActiveTicket_() is defined. Rebinding onclick here
  // breaks after language changes because this top-level scope cannot see
  // that scoped function.
  applyPdfButtonState(ticket);
}

function renderConnectedEmail_(user) {
  const el = document.getElementById("connectedUserBar");
  if (!el) return;

  if (!user) {
    el.textContent = "";
    return;
  }

  const email = user.email || t("hostadmin.no_email", "(no email)");
  el.textContent = t("hostadmin.signed_in_as_email", "Signed in as: {{email}}", { email });
}

function toast(title, message, ms = 2600) {
  if (!el.toast) return;
  el.toastTitle.textContent = title || "";
  el.toastMsg.textContent = message || "";
  el.toast.style.display = "block";
  clearTimeout(window.__msi_toastTimer);
  window.__msi_toastTimer = setTimeout(() => {
    el.toast.style.display = "none";
  }, ms);
}

//Render “Last updated” for Latest News
function renderLatestNewsMeta(ticket) {
  if (!el.latestNewsMeta) return;

  const updatedAt = ticket?.latestNews?.updatedAt || null;
  if (!updatedAt) {
    el.latestNewsMeta.textContent = "";
    return;
  }

  el.latestNewsMeta.textContent = t("hostadmin.latest_news_last_updated", "Last updated: {{date}}", { date: fmtDateTime(updatedAt) });
}

//Add helper: enable/disable one button safely
function setBtnEnabled(buttonEl, enabled) {
  if (!buttonEl) return;
  buttonEl.disabled = !enabled;
}


function ensurePdfReasonNote_() {
  if (!el.btnPdf) return null;

  let note = document.getElementById("pdfBlockedReason");
  if (note) return note;

  note = document.createElement("div");
  note.id = "pdfBlockedReason";
  note.className = "small";
  note.style.marginTop = "6px";
  note.style.minHeight = "1.2em";
  note.style.color = "#b91c1c";

  el.btnPdf.insertAdjacentElement("afterend", note);
  return note;
}

function renderPdfReasonNote_(state) {
  const note = ensurePdfReasonNote_();
  if (!note) return;

  const status = String(state?.pdfStatus || "").toLowerCase();

  const isInProgress = [
    "requested",
    "generating",
    "running",
    "quota_wait",
    "deferred",
    "queued",
  ].includes(status);

  const shouldDisplay =
    state?.showStatusNote === true ||
    state?.supportRequired === true ||
    (
      state?.enabled === false &&
      state?.pdfReallyReady !== true &&
      !isInProgress &&
      Boolean(state?.title)
    );

  if (!shouldDisplay) {
    note.textContent = "";
    note.style.display = "none";
    return;
  }

  note.style.display = "block";
  const message=state?.publicError || state?.title || "";
  if (note.textContent!==message) note.textContent=message;

  note.className = "small";
  note.style.marginTop = "8px";
  note.style.minHeight = "0";
  note.style.maxWidth = "100%";
  note.style.boxSizing = "border-box";
  note.style.whiteSpace = "normal";
  note.style.overflowWrap = "anywhere";
  note.style.wordBreak = "break-word";
  note.style.lineHeight = "1.45";
  note.style.fontWeight = state?.supportRequired ? "600" : "400";
  note.style.color = state?.supportRequired ? "#b91c1c" : "#475569";
}



let newsSaveBusy = false;
let lastSavedNewsText = "";

function normalizeNewsText(v) {
  return String(v || "").replace(/\r\n/g, "\n").trim();
}

function setSaveNewsButtonState(mode = "idle") {
  if (!el.btnSaveNews) return;

  const states = {
    idle: { disabled: false, text: t("hostadmin.save_news", "Save News") },
    saving: { disabled: true, text: t("hostadmin.saving", "Saving...") },
    saved: { disabled: true, text: t("hostadmin.saved", "Saved") },
    disabled: { disabled: true, text: t("hostadmin.save_news", "Save News") },
  };

  const s = states[mode] || states.idle;
  el.btnSaveNews.disabled = s.disabled;
  el.btnSaveNews.textContent = s.text;
}

function refreshSaveNewsAvailability() {
  if (!el.btnSaveNews || !el.newsText) return;
  if (!currentUser || !activeTicketId || getDeleted(activeTicket)) {
    setSaveNewsButtonState("disabled");
    return;
  }

  const currentText = normalizeNewsText(el.newsText.value);
  const changed = currentText !== lastSavedNewsText;

  if (newsSaveBusy) {
    setSaveNewsButtonState("saving");
    return;
  }

  if (!currentText) {
    setSaveNewsButtonState("disabled");
    return;
  }

  setSaveNewsButtonState(changed ? "idle" : "saved");
}

async function callStartPdfJobV2_(ticketId, opts = {}) {
  if (!currentUser) throw new Error(t("hostadmin.error.not_signed_in", "Not signed in"));

  const idToken = await currentUser.getIdToken();
  const appCheckToken = await getAppCheckTokenSafe_();

  if (!appCheckToken) {
    throw new Error("Secure validation is not ready. Please refresh and try again.");
  }

  const resp = await fetch(START_PDF_V2_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${idToken}`,
      "X-Firebase-AppCheck": appCheckToken,
    },
    body: JSON.stringify({ ticketId, ...opts }),
  });

  const j = await resp.json().catch(() => ({}));

  if (!resp.ok) {
    const err = new Error(
      j?.publicError ||
      j?.error ||
      `startPdfJobV2 failed (${resp.status})`
    );

    err.status = resp.status;
    err.code = String(j?.code || "");
    err.supportCode = String(j?.supportCode || "");
    err.publicError = String(j?.publicError || j?.error || "");

    throw err;
  }

  return j;
}

// B.4: status is an owner-only, read-only snapshot. Never read pdfJobs from the browser.
function hasCurrentPdfJob_(ticket) {
  const p=ticket?.pdf||{};
  return !!p.latestJobId || !!p.zeroArtifactRestartClaim || p.artifactsConfirmed===true || Number(p.doneCount||0)>0 ||
    !!p.drive?.ticketFolderId || !!p.drive?.ticketFolderLink || !!p.latestPdfLink || !!p.latestWebViewLink ||
    ["ready","support_required"].includes(p.publicStatus) || ["requested","generating","running","queued","deferred","quota_wait","error","ready"].includes(String(p.status||"")) ||
    ["queued","running","deferred","quota_wait","error","incomplete","done"].includes(String(p.jobStatus||""));
}
function freshHostPdfStatus_(ticket) {
  const r=hostPdfStatus;
  if (!r || r.ticketId!==activeTicketId || r.uid!==currentUser?.uid || r.jobId!==String(ticket?.pdf?.latestJobId||"") || r.mirrorUpdatedAt!==Number(ticket?.pdf?.updatedAt||0) || Date.now()-r.receivedAt>HOST_PDF_STATUS_VALID_MS) return null;
  return r;
}
function resetHostPdfStatus_() {
  hostPdfStatusEpoch++;
  clearTimeout(hostPdfStatusTimer); hostPdfStatusTimer=null;
  hostPdfStatusRequest?.abort(); hostPdfStatusRequest=null;
  hostPdfStatus=null;
}
function scheduleHostPdfStatus_(delay=HOST_PDF_STATUS_POLL_MS) {
  clearTimeout(hostPdfStatusTimer); hostPdfStatusTimer=null;
  if (!currentUser || !activeTicketId || !activeTicket || activeTicket.ownerUid!==currentUser.uid || !hasCurrentPdfJob_(activeTicket) || pickVerifiedDriveFolderLink_(activeTicket) || getDeleted(activeTicket) || isExpired(activeTicket) || !["paid","gifted"].includes(getPaymentStatus(activeTicket))) return;
  hostPdfStatusTimer=setTimeout(()=>{ void refreshHostPdfStatus_(); },delay);
}
// Package E: recover a missed listener update with a bounded owner-ticket read.
// This is read-only and can never authorize a Resume action. Only a newer mirror
// (or a fully verified ready mirror of the same job/version) may replace the local PDF state.
async function catchUpHostPdfMirror_(tid, uid, same, signal) {
  let timer;
  try {
    const fresh=await Promise.race([
      loadTicketById(tid),
      new Promise(resolve=>{ timer=setTimeout(()=>resolve(null),3000); })
    ]);
    if (!same() || signal.aborted || !fresh || fresh.ownerUid!==uid ||
        getDeleted(fresh) || isExpired(fresh) || !["paid","gifted"].includes(getPaymentStatus(fresh)) ||
        getGuestCount(fresh)!==getGuestCount(activeTicket) || getPdfQrQuantity(fresh)!==getPdfQrQuantity(activeTicket)) return false;
    const before=activeTicket.pdf||{}, after=fresh.pdf||{};
    const oldAt=Number(before.updatedAt||0), newAt=Number(after.updatedAt||0);
    if (!after.latestJobId || !Number.isSafeInteger(newAt) || newAt<=0 || !Number.isSafeInteger(oldAt) || newAt<oldAt) return false;
    if (newAt===oldAt && (after.latestJobId!==before.latestJobId || !pickVerifiedDriveFolderLink_(fresh) || pickVerifiedDriveFolderLink_(activeTicket))) return false;
    // The full read is used to establish owner/payment/quantity scope; retain all
    // unrelated local ticket/UI state and apply only its verified/newer PDF mirror.
    activeTicket.pdf=after;
    resetHostPdfStatus_();
    applyPdfButtonState(activeTicket);
    renderChips(activeTicket);
    renderVerifiedDriveAccess_(activeTicket);
    scheduleHostPdfStatus_(0);
    return true;
  } catch (_) {
    // A failed/offline mirror read is not proof of completion; continue with status API.
    return false;
  } finally { clearTimeout(timer); }
}
async function refreshHostPdfStatus_() {
  if (hostPdfStatusRequest || hostPdfActionBusy || !currentUser || !activeTicketId || !activeTicket || activeTicket.ownerUid!==currentUser.uid || getDeleted(activeTicket) || isExpired(activeTicket) || !["paid","gifted"].includes(getPaymentStatus(activeTicket)) || !hasCurrentPdfJob_(activeTicket) || pickVerifiedDriveFolderLink_(activeTicket)) { scheduleHostPdfStatus_(); return; }
  const epoch=hostPdfStatusEpoch, uid=currentUser.uid, tid=activeTicketId, jid=String(activeTicket.pdf?.latestJobId||""), mirrorUpdatedAt=Number(activeTicket.pdf?.updatedAt||0);
  const selected=activeTicket;
  const controller=new AbortController(); hostPdfStatusRequest=controller;
  let timeout;
  const timeoutPromise=new Promise((_,reject)=>{timeout=setTimeout(()=>{controller.abort();reject(new Error("Status timeout"));},20_000);});
  const same=()=>epoch===hostPdfStatusEpoch && currentUser?.uid===uid && activeTicketId===tid && activeTicket===selected && activeTicket.ownerUid===uid && !getDeleted(activeTicket) && !isExpired(activeTicket) && ["paid","gifted"].includes(getPaymentStatus(activeTicket)) && String(activeTicket?.pdf?.latestJobId||"")===jid && Number(activeTicket?.pdf?.updatedAt||0)===mirrorUpdatedAt;
  try {
    const work=async()=>{
      if (await catchUpHostPdfMirror_(tid,uid,same,controller.signal)) return null;
      if (!same() || controller.signal.aborted) return null;
      const idToken=await currentUser.getIdToken(), appCheckToken=await getAppCheckTokenSafe_();
      if (!same() || !appCheckToken || controller.signal.aborted) throw new Error("Status unavailable");
      const response=await fetch(HOST_PDF_STATUS_URL,{method:"POST",cache:"no-store",signal:controller.signal,
        headers:{"Content-Type":"application/json","Authorization":`Bearer ${idToken}`,"X-Firebase-AppCheck":appCheckToken},body:JSON.stringify({ticketId:tid})});
      return {response,r:await response.json()};
    };
    const result=await Promise.race([work(),timeoutPromise]);
    if (!result || !same() || controller.signal.aborted) return;
    const {response,r}=result;
    if (!response.ok || r?.ok!==true || r.ticketId!==tid || String(r.jobId||"")!==jid ||
        !["busy","scheduled","quota_wait","deferred","resume","cooldown","delayed","review","terminal","verifying"].includes(r.state) ||
        (r.canResume===true && (r.state!=="resume" || !/^[0-9a-f]{32}$/.test(r.operationId||"")))) {
      const allowedCodes=["authentication_required","invalid_ticket","ticket_not_found","ticket_unavailable","pdf_host_state_changed","pdf_status_unavailable","method_not_allowed"];
      console.warn("[HOSTADMIN] PDF status unavailable", {httpStatus:response.status||0,code:allowedCodes.includes(r?.code)?r.code:"unexpected_response"});
      throw new Error("Status unavailable");
    }
    hostPdfStatus={...r,jobId:jid,uid,mirrorUpdatedAt,receivedAt:Date.now()};
  } catch(e) {
    if (same()) hostPdfStatus={ticketId:tid,jobId:jid,uid,mirrorUpdatedAt,state:"unavailable",canResume:false,receivedAt:Date.now()};
  } finally {
    clearTimeout(timeout);
    if (hostPdfStatusRequest===controller) hostPdfStatusRequest=null;
    if (epoch===hostPdfStatusEpoch && currentUser?.uid===uid && activeTicketId===tid && activeTicket) { applyPdfButtonState(activeTicket); renderChips(activeTicket); renderVerifiedDriveAccess_(activeTicket); scheduleHostPdfStatus_(); }
  }
}
function detachPdfWatcher_() {
  pdfWatcherGeneration++;
  resetHostPdfStatus_();
  if (pdfUnsub) { pdfUnsub(); pdfUnsub = null; }
}

function attachPdfWatcher_(ticketId) {
  detachPdfWatcher_();

  const pdfRef = ref(db, `tickets/${ticketId}/pdf`);
  const generation=pdfWatcherGeneration, uid=currentUser?.uid;
  const stillSelected=()=>generation===pdfWatcherGeneration && !!uid && currentUser?.uid===uid && activeTicketId===ticketId && activeTicket?.ownerUid===uid;

  pdfUnsub = onValue(pdfRef, (snap) => {
    if (!stillSelected()) return;
    const pdf = snap.val() || {};
    const localAt=Number(activeTicket.pdf?.updatedAt||0), incomingAt=Number(pdf.updatedAt||0);
    // Ignore a stale positive-version listener snapshot after an owner-read catch-up.
    if (incomingAt>0 && localAt>incomingAt) return;

    // Keep activeTicket synced so existing render logic works if you call renderChips()
    if (activeTicket && activeTicketId === ticketId) {
      const before=activeTicket.pdf||{};
      // Invalidate a status snapshot when the mirror changes. Avoid frequent
      // requests for repeated identical listener snapshots.
      const changed=["latestJobId","status","jobStatus","publicStatus","updatedAt","nextRunAt","doneCount","errorCount","requestedCount","missingPdfCount","artifactsConfirmed","driveReconciled","readyAt","lastClientStartAt","folderIdUsed","canRetry"].some(k=>before[k]!==pdf[k]) ||
        ["shareVerified","ticketFolderId","ticketFolderLink"].some(k=>before.drive?.[k]!==pdf.drive?.[k]) ||
        Boolean(before.zeroArtifactRestartClaim)!==Boolean(pdf.zeroArtifactRestartClaim);
      if (changed) resetHostPdfStatus_();
      activeTicket.pdf = pdf;
      applyPdfButtonState(activeTicket);
      if (changed || (!hostPdfStatus && !hostPdfStatusRequest && !hostPdfStatusTimer)) scheduleHostPdfStatus_(500);

      if (isPdfSupportRequired_(activeTicket) && pdf.supportNotification?.state==="sent") {
        const noticeKey =
          `${ticketId}:${getPdfSupportCode_(activeTicket) || pdf.latestJobId || pdf.updatedAt || "support_required"}`;

        if (lastPdfSupportNoticeKey !== noticeKey) {
          lastPdfSupportNoticeKey = noticeKey;

          toast(
            t("hostadmin.toast.administration_notified", "Administration notified"),
            getPdfPublicSupportMessage_(activeTicket),
            9000
          );
        }
      }
    }

    // Ignore stale updates from a previously selected ticket.
    if (!activeTicket || activeTicketId !== ticketId) return;

    renderChips(activeTicket);
    renderVerifiedDriveAccess_(activeTicket);
  }, () => {
    if (!stillSelected()) return;
    resetHostPdfStatus_();
    if (activeTicket) { applyPdfButtonState(activeTicket); renderChips(activeTicket); renderVerifiedDriveAccess_(activeTicket); scheduleHostPdfStatus_(); }
  });
  scheduleHostPdfStatus_(0);
}



//Render invitees list from ticket.form.guestList
function renderInvitees(ticket) {
  if (!el.inviteesBox || !el.inviteesList || !el.inviteesHint) return;

  const raw = ticket?.form?.guestList;
  const guestList = Array.isArray(raw)
    ? raw.map(x => String(x || "").trim()).filter(Boolean)
    : [];

  if (guestList.length === 0) {
    el.inviteesBox.style.display = "none";
    el.inviteesList.innerHTML = "";
    el.inviteesHint.textContent = "";
    return;
  }

  el.inviteesBox.style.display = "";
  el.inviteesList.innerHTML = guestList.map(n => `<li>${escapeHtml(n)}</li>`).join("");
  el.inviteesHint.textContent = t("hostadmin.total_count", "Total: {{count}}", { count: guestList.length });
}



//:::::::::::::::::::::::::::::::::::::::::::::::::::::::


function fmtDateTime(ms) {
  if (!ms || !Number.isFinite(ms)) return "—";
  try {
    return new Date(ms).toLocaleString(undefined, {
      year: "numeric", month: "short", day: "2-digit",
      hour: "2-digit", minute: "2-digit"
    });
  } catch {
    return new Date(ms).toString();
  }
}

function getUrlParams() {
  const p = new URLSearchParams(location.search);
  return {
    ticket: (p.get("ticket") || "").trim() || null,
    token: (p.get("token") || "").trim() || null,
  };
}

function setAuthWall(show) {
  if (!el.authWall) return;
  el.authWall.style.display = show ? "block" : "none";
  el.authWall.setAttribute("aria-hidden", show ? "false" : "true");
}

function setButtonsEnabled(enabled) {
  const ids = [
    "btnOpenViewer", "btnModify", "btnPdf", "btnPayment",
    "btnNews", "btnRsvp", "btnWithdraw"
  ];
  for (const id of ids) {
    const b = el[id];
    if (b) b.disabled = !enabled;
  }
}

function normalizeInvitationType(ticket) {
  const t = safeStr(ticket?.invitationType || ticket?.form?.type || "").trim();
  if (!t) return "wedding";
  return t.toLowerCase();
}

function getCategoryKey(ticket) {
  const raw = String(
    ticket?.category ||
    ticket?.access?.category ||
    ticket?.form?.category ||
    "private"
  ).toLowerCase().trim();

  return raw === "corporate" ? "corporate" : "private";
}

function resolveViewerBasePath(ticket) {
  const categoryKey = getCategoryKey(ticket);

  if (categoryKey === "corporate" && HAS_DEDICATED_CORPORATE_VIEWER) {
    return CORPORATE_VIEWER_URL;
  }

  return PRIVATE_VIEWER_URL;
}

function resolveRsvpBasePath(ticket) {
  const categoryKey = getCategoryKey(ticket);
  return categoryKey === "corporate" ? CORPORATE_RSVP_URL : PRIVATE_RSVP_URL;
}

function computeNames(ticket) {
  const form = ticket?.form || {};

  const bride = safeStr(form.bride || form.Bride || form.BrideNm || "").trim();
  const groom = safeStr(form.groom || form.Groom || form.BridegrmNm || "").trim();
  if (bride && groom) return `${bride} & ${groom}`;

  const one = safeStr(
    form.name1 ||
    form.birthdayName ||
    form.name ||
    form.Name ||
    form.primaryName ||
    form.invitationPrimaryName ||
    form.hostName ||
    form.companyName ||
    form.eventTitle ||
    ""
  ).trim();

  const two = safeStr(
    form.name2 ||
    form.secondaryName ||
    form.invitationSecondaryName ||
    ""
  ).trim();

  if (one && two) return `${one} & ${two}`;
  return one || bride || groom || "—";
}

function getPaymentStatus(ticket) {
  const s = safeStr(ticket?.access?.paymentStatus || "pending").toLowerCase();
  return s || "pending";
}



function getCommercialLockStatus(ticket) {
  const accessStatus = String(ticket?.access?.paymentStatus || "").trim().toLowerCase();
  const paymentStatus = String(ticket?.payment?.status || "").trim().toLowerCase();

  // access.paymentStatus is primary, payment.status is fallback.
  return accessStatus || paymentStatus || "pending";
}

function isModificationLockedByPayment(ticket) {
  const s = getCommercialLockStatus(ticket);

  // Paid/gifted/refunded/cancelled tickets must not be edited by host.
  return ["paid", "gifted", "refunded", "cancelled"].includes(s);
}

function getTicketCommercial(ticket) {
  return ticket?.commercial && typeof ticket.commercial === "object"
    ? ticket.commercial
    : {};
}

function getAmountDue(ticket) {
  const commercial = getTicketCommercial(ticket);

  const amount =
    Number(commercial.finalAmount || 0) ||
    Number(ticket?.payment?.amountDue || 0) ||
    0;

  return Number.isFinite(amount) ? amount : 0;
}


function getGuestCount(ticket) {
  const list = Array.isArray(ticket?.form?.guestList)
    ? ticket.form.guestList
    : [];

  return list.map(x => String(x || "").trim()).filter(Boolean).length;
}

function getPdfQrQuantity(ticket) {
  const commercial = ticket?.commercial || {};

  const n =
    Number(commercial.pdfQrQuantity || 0) ||
    Number(ticket?.pdfQrQuantity || 0) ||
    Number(ticket?.billableTicketQuantity || 0) ||
    0;

  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function hasPurchasedPdfQr(ticket) {
  return getPdfQrQuantity(ticket) > 0;
}


function isZeroArtifactRestartCandidate_(ticket) {
  const pdf = ticket?.pdf || {};

  const status = String(pdf.status || "").toLowerCase();
  const jobStatus = String(pdf.jobStatus || "").toLowerCase();

  const requested = Number(pdf.requestedCount || 0);
  const completed = Number(pdf.doneCount || 0);
  const errors = Number(pdf.errorCount || 0);
  const verified = Number(pdf.driveVerifiedCount || 0);

  return (
    status === "error" &&
    ["error", "incomplete"].includes(jobStatus) &&
    requested > 0 &&
    completed === 0 &&
    errors === requested &&
    verified === 0 &&
    pdf.artifactsConfirmed !== true &&
    !pdf.zeroArtifactRestartClaim &&
    !!String(pdf.latestJobId || "").trim() &&
    !String(pdf.drive?.ticketFolderId || "").trim() &&
    !String(pdf.drive?.ticketFolderLink || "").trim() &&
    !String(pdf.folderIdUsed || "").trim() &&
    !String(pdf.folderLinkUsed || "").trim() &&
    !(Array.isArray(pdf.candidateFolderIds) &&
      pdf.candidateFolderIds.length > 0)
  );
}

function isPdfSupportRequired_(ticketOrPdf) {
  const pdf =
    ticketOrPdf && ticketOrPdf.pdf && typeof ticketOrPdf.pdf === "object"
      ? ticketOrPdf.pdf
      : (ticketOrPdf || {});

  const publicStatus = String(pdf?.publicStatus || "").trim().toLowerCase();
  const pdfStatus = String(pdf?.status || "").trim().toLowerCase();
  const jobStatus = String(pdf?.jobStatus || "").trim().toLowerCase();

  return (
    (publicStatus === "support_required" && pdf?.canRetry === false) ||
    (pdfStatus === "error" && ["error", "incomplete"].includes(jobStatus))
  );
}

function getPdfSupportCode_(ticketOrPdf) {
  const pdf =
    ticketOrPdf && ticketOrPdf.pdf && typeof ticketOrPdf.pdf === "object"
      ? ticketOrPdf.pdf
      : (ticketOrPdf || {});

  return String(pdf?.supportCode || "").trim();
}

function getPdfPublicSupportMessage_(ticketOrPdf) {
  const pdf =
    ticketOrPdf && ticketOrPdf.pdf && typeof ticketOrPdf.pdf === "object"
      ? ticketOrPdf.pdf
      : (ticketOrPdf || {});

  const supportCode = getPdfSupportCode_(pdf);

  const zeroArtifactCandidate =
    ticketOrPdf?.pdf
      ? isZeroArtifactRestartCandidate_(ticketOrPdf)
      : false;

  const folderCandidate = !pdf.zeroArtifactRestartClaim && !!String(pdf.drive?.ticketFolderId || pdf.folderIdUsed || "").trim();
  const message = zeroArtifactCandidate
    ? t(
      "hostadmin.pdf.zero_restart_available_message",
      "The previous PDF job failed without confirmed files. " +
      "You may request a restart. The server must first " +
      "verify that no ticket folder or PDF artifacts exist."
    )
    : folderCandidate ? t(
      "hostadmin.pdf.missing_repair_available_message",
      "PDF generation could not be completed. If a verified ticket folder exists, use Retry missing PDFs. Otherwise, administration review may be required."
    ) : pdf.supportNotification?.state==="sent"
      ? t("hostadmin.pdf.e_support_notified","PDF generation could not be completed. Our administration team has been notified. Please do not start another job or make another payment. If you need assistance, contact support@myspecialinvitation.com with your reference.")
      : t("hostadmin.pdf.b4_review_title","PDF generation needs assistance. Please do not start a new job or make another payment. Contact support@myspecialinvitation.com with your invitation reference.");

  const reference = supportCode
    ? t(
      "hostadmin.pdf.support_reference",
      "Reference: {{supportCode}}.",
      { supportCode }
    )
    : "";

  return [message, reference].filter(Boolean).join(" ");
}



function getPaymentCurrency(ticket) {
  const commercial = getTicketCommercial(ticket);
  return String(
    commercial.currency ||
    ticket?.payment?.currency ||
    "EUR"
  ).trim() || "EUR";
}

function formatPaymentAmount(ticket) {
  const amount = getAmountDue(ticket);
  const currency = getPaymentCurrency(ticket);

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

function computePaymentUiState(ticket) {
  const payment = getPaymentStatus(ticket);
  const deleted = getDeleted(ticket);
  const expired = isExpired(ticket);
  const amount = getAmountDue(ticket);
  const currency = getPaymentCurrency(ticket);

  if (deleted) {
    return {
      enabled: false,
      label: t("hostadmin.payment.unavailable", "Payment unavailable"),
      title: t("hostadmin.payment.withdrawn_title", "This invitation has been withdrawn."),
      payment,
      amount,
      currency,
    };
  }

  if (payment === "paid") {
    return {
      enabled: false,
      label: t("hostadmin.payment.paid", "Paid"),
      title: t("hostadmin.payment.already_confirmed", "Payment has already been confirmed."),
      payment,
      amount,
      currency,
    };
  }

  if (payment === "gifted") {
    return {
      enabled: false,
      label: t("hostadmin.payment.gifted", "Gifted"),
      title: t("hostadmin.payment.gifted_title", "This ticket is gifted and does not require payment."),
      payment,
      amount,
      currency,
    };
  }

  if (payment === "cancelled") {
    return {
      enabled: false,
      label: t("hostadmin.payment.cancelled", "Cancelled"),
      title: t("hostadmin.payment.cancelled_title", "This payment/ticket has been cancelled."),
      payment,
      amount,
      currency,
    };
  }

  if (payment === "refunded") {
    return {
      enabled: false,
      label: t("hostadmin.payment.refunded", "Refunded"),
      title: t("hostadmin.payment.refunded_title", "This payment has been refunded."),
      payment,
      amount,
      currency,
    };
  }

  if (expired) {
    return {
      enabled: false,
      label: t("hostadmin.payment.expired", "Expired"),
      title: t("hostadmin.payment.expired_title", "This ticket has expired. Payment is unavailable."),
      payment,
      amount,
      currency,
    };
  }

  if (!amount || amount <= 0) {
    return {
      enabled: false,
      label: t("hostadmin.payment.price_missing", "Price missing"),
      title: t("hostadmin.payment.price_missing_title", "No payable amount was found on this ticket."),
      payment,
      amount,
      currency,
    };
  }

  return {
    enabled: true,
    // label: t("hostadmin.payment.pay_amount", "Pay {{amount}}", { amount: formatPaymentAmount(ticket) }),
    label: t("hostadmin.payment.pay_amount", "Go to payment", { amount: formatPaymentAmount(ticket) }),
    title: t("hostadmin.payment.open_form_title", "Open payment form."),
    payment,
    amount,
    currency,
  };
}

function applyPaymentButtonState(ticket) {
  if (!el.btnPayment) return;

  const state = computePaymentUiState(ticket);

  el.btnPayment.disabled = !state.enabled;
  el.btnPayment.textContent = state.label;
  el.btnPayment.title = state.title || "";
}



function getDeleted(ticket) {
  return ticket?.access?.isDeleted === true;
}

function isExpired(ticket) {
  const exp = ticket?.access?.expiresAt;
  if (typeof exp !== "number") return false;
  return Date.now() > exp;
}

function getInvitationUrl(ticket) {
  const a = ticket?.assets || {};
  return a.invitationUrl || ticket?.invitationUrl || null;
}

function getInvitationToken(ticket) {
  return ticket?.access?.invitationToken || null;
}

function pickVerifiedDriveFolderLink_(ticket) {
  const pdf = ticket?.pdf || {};
  if (getDeleted(ticket) || isExpired(ticket)) return null;

  if (
    String(pdf.status || "").toLowerCase() !== "ready" ||
    String(pdf.jobStatus || "").toLowerCase() !== "done" ||
    pdf.artifactsConfirmed !== true ||
    pdf.driveReconciled !== true ||
    pdf.drive?.shareVerified !== true ||
    !String(pdf.latestJobId || "").trim() ||
    Number(pdf.requestedCount || 0) <= 0 ||
    Number(pdf.doneCount || 0) !== Number(pdf.requestedCount || 0) ||
    Number(pdf.errorCount || 0) !== 0 ||
    Number(pdf.missingPdfCount || 0) !== 0
  ) return null;

  // A newer job must invalidate access to the old ready folder.
  const readyAt = Number(pdf.readyAt || 0);
  const lastStart = Number(pdf.lastClientStartAt || 0);
  if (lastStart > 0 && (readyAt <= 0 || readyAt < lastStart)) return null;

  const folderId = String(pdf.drive?.ticketFolderId || "").trim();
  const reconciledId = String(pdf.folderIdUsed || "").trim();
  if (!folderId || (reconciledId && reconciledId !== folderId)) return null;

  try {
    const url = new URL(String(pdf.drive?.ticketFolderLink || ""));
    if (url.protocol !== "https:" || url.hostname !== "drive.google.com") return null;
    if (url.pathname !== `/drive/folders/${encodeURIComponent(folderId)}`) return null;
    return url.href;
  } catch {
    return null;
  }
}

function renderVerifiedDriveAccess_(ticket) {
  const href = pickVerifiedDriveFolderLink_(ticket);
  if (el.pdfDriveAccess) el.pdfDriveAccess.style.display = href ? "" : "none";
  if (!el.lnkDriveFolder) return;

  // Clear the old URL whenever switching tickets or PDF state changes.
  if (!href) {
    el.lnkDriveFolder.removeAttribute("href");
    return;
  }
  el.lnkDriveFolder.href = href;
  el.lnkDriveFolder.textContent = t("hostadmin.pdf_drive.open", "Open PDF folder in Google Drive");

  const visitorNotice=document.getElementById("pdfDriveVisitorNotice");
  if (visitorNotice) visitorNotice.textContent=t("hostadmin.pdf_drive.if_requested", "If you do not have a Google Account") + ": " + t("hostadmin.pdf_drive.follow", "Find the separate Google Drive sharing email sent to your purchase address. Use the original email if access was granted earlier.");
  const help = [
    ["pdfDriveHelpTitle", "hostadmin.pdf_drive.help_title", "Secure access to your PDFs"],
    ["pdfDriveHelpIntro", "hostadmin.pdf_drive.intro", "Your PDF folder is restricted to your purchase email, with view and download access only. Download your PDFs and share the files with your guests, not the Drive link."],
    ["pdfDriveHelpEmail", "hostadmin.pdf_drive.email", "If you have a Google Account, sign in with your purchase email and open the PDF folder link."],
    ["pdfDriveHelpIf", "hostadmin.pdf_drive.if_requested", "If you do not have a Google Account"],
    ["pdfDriveHelpFollow", "hostadmin.pdf_drive.follow", "Find the separate Google Drive sharing email sent to your purchase address. Use the original email if access was granted earlier."],
    ["pdfDriveHelpWrong", "hostadmin.pdf_drive.wrong_account", "Open that email and follow Google’s verification instructions using the same address."],
    ["pdfDriveHelpAnother", "hostadmin.pdf_drive.another_way", "Enter the code Google emails you, then open the PDF folder in the same verified browser session."],
    ["pdfDriveHelpNoGmail", "hostadmin.pdf_drive.no_gmail", "You do not need to create a Google Account or a Gmail address."],
    ["pdfDriveHelpIncognito", "hostadmin.pdf_drive.incognito", "If you cannot find the Google sharing invitation, check your Spam, Junk, Social, Promotions and other email folders."],
    ["pdfDriveHelpSupport", "hostadmin.pdf_drive.support", "If you have difficulty accessing your documents, contact support@myspecialinvitation.com in English and quote your invitation reference."],
    ["pdfDriveHelpSecurity", "hostadmin.pdf_drive.security", "Keep the original sharing email to verify again when needed. Google visitor sessions last seven days."],
  ];
  for (const [id, key, fallback] of help) {
    const node = document.getElementById(id);
    if (node) node.textContent = t(key, fallback);
  }
}

function renderChips(ticket) {
  const payment = getPaymentStatus(ticket);
  const deleted = getDeleted(ticket);
  const expired = isExpired(ticket);

  // Payment chip
  if (el.chipPayment) {
    el.chipPayment.className = "chip";
    el.chipPayment.textContent = t("hostadmin.chip.payment", "Payment: {{status}}", { status: tStatus("payment", payment || "—") });
    if (["paid","gifted"].includes(payment)) el.chipPayment.classList.add("ok");
    else el.chipPayment.classList.add("warn");
  }

  // Lifecycle chip

  let lifecycleLabel = "active";
  if (deleted) lifecycleLabel = "deleted";
  else if (expired) lifecycleLabel = "expired";
  else {
    const raw = safeStr(ticket?.status?.lifecycle || ticket?.status?.overall || "").trim();
    if (raw) lifecycleLabel = raw;
  }

  if (el.chipLifecycle) {
    el.chipLifecycle.className = "chip";
    el.chipLifecycle.textContent = t("hostadmin.chip.lifecycle", "Lifecycle: {{status}}", { status: tStatus("lifecycle", lifecycleLabel) });

    if (deleted) el.chipLifecycle.classList.add("danger");
    else if (expired) el.chipLifecycle.classList.add("warn");
    else el.chipLifecycle.classList.add("ok");
  }


  // PDF chip and action use the same verified status, never a conflicting mirror label.
  if (el.chipPdf) {
    const state=computePdfUiState(ticket);
    el.chipPdf.className="chip";
    const label=state.pdfReallyReady ? tStatus("pdf","ready") :
      state.hostStatusLabel || (state.supportRequired?t("hostadmin.status.pdf.administration_review","administration review"):tStatus("pdf",state.pdfStatus));
    el.chipPdf.textContent=t("hostadmin.chip.pdf","PDF: {{status}}",{status:label});
    if (state.pdfReallyReady) el.chipPdf.classList.add("ok");
    else if (state.supportRequired || state.hostStatusState==="review") el.chipPdf.classList.add("danger");
    else if (hasCurrentPdfJob_(ticket)) el.chipPdf.classList.add("warn");
  }

}

function renderOverview(ticketId, ticket) {
  const invitationType = safeStr(ticket?.invitationType || ticket?.form?.type || "—");
  const names = computeNames(ticket);
  const payment = getPaymentStatus(ticket);
  const isPublic = ticket?.access?.isPublic === true;
  const isDel = getDeleted(ticket);
  const expiresAt = ticket?.access?.expiresAt;

  // Header title/subtitle
  el.pageTitle.textContent = t("hostadmin.page_title_dynamic", "Host Admin – {{names}}", { names });
  el.pageSubtitle.textContent = t("hostadmin.page_subtitle_ticket", "{{ticketId}} • {{invitationType}}", { ticketId, invitationType });

  // Overview KV
  const kv = [
    [t("hostadmin.k_ticket", "Ticket"), ticketId],
    [t("hostadmin.k_invitation", "Invitation"), invitationType],
    [t("hostadmin.k_names", "Names"), names],
    [t("hostadmin.k_payment", "Payment"), tStatus("payment", payment)],
    [t("hostadmin.k_guest_names", "Guest names"), getGuestCount(ticket)],
    [t("hostadmin.k_pdf_qr_tickets", "PDF/QR tickets"), getPdfQrQuantity(ticket)],
    [t("hostadmin.k_public", "Public"), tYesNo(isPublic)],
    [t("hostadmin.k_deleted", "Deleted"), tYesNo(isDel)],
    [t("hostadmin.k_expires", "Expires"), fmtDateTime(expiresAt)],
  ];

  el.ticketOverview.innerHTML = kv.map(([k, v]) => (
    `<div class="k">${escapeHtml(k)}</div><div class="v">${escapeHtml(safeStr(v) || "—")}</div>`
  )).join("");

  // Preview frame
  const invUrl = getInvitationUrl(ticket);
  if (invUrl) {
    el.previewFrame.src = invUrl;
  } else {
    el.previewFrame.removeAttribute("src");
  }

  // The same verified-only folder access policy applies on initial render.
  renderVerifiedDriveAccess_(ticket);

  renderChips(ticket);

  // Enable the general action set first, then apply PDF-specific policy.
  const isDeleted = getDeleted(ticket);
  setButtonsEnabled(true);
  applyPdfButtonState(ticket);

  if (isDeleted) {
    // still allow "Open viewer", but prevent modify/pdf/news/payment/rsvp if you prefer
    // For MVP: disable sensitive actions when deleted
    if (el.btnModify) el.btnModify.disabled = true;
    if (el.btnPdf) el.btnPdf.disabled = true;
    if (el.btnNews) el.btnNews.disabled = true;
    if (el.btnPayment) el.btnPayment.disabled = true;
    if (el.btnRsvp) el.btnRsvp.disabled = true;
  }
}

function escapeHtml(s) {
  return safeStr(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/* --------------------------- Ticket loading ------------------------------ */

async function loadTicketById(ticketId) {
  const snap = await get(ref(db, `tickets/${ticketId}`));
  if (!snap.exists()) return null;
  return snap.val() || {};
}

async function listTicketsForUser(uid) {
  // Preferred: query by ownerUid (requires RTDB rules/indexOn in production for performance)
  // Your ticket schema includes ownerUid at tickets/{ticketId}/ownerUid :contentReference[oaicite:5]{index=5}
  try {
    const q = query(ref(db, "tickets"), orderByChild("ownerUid"), equalTo(uid));
    const snap = await get(q);
    if (!snap.exists()) return [];

    const out = [];
    snap.forEach((child) => {
      out.push({ ticketId: child.key, ticket: child.val() || {} });
    });

    // newest first
    out.sort((a, b) => {
      const ca = a.ticket?.createdAt || a.ticket?.access?.createdAt || 0;
      const cb = b.ticket?.createdAt || b.ticket?.access?.createdAt || 0;
      return cb - ca;
    });

    return out;
  } catch (err) {
    log("Query by ownerUid failed; falling back to scan.", err?.message || err);
    return await fallbackScanTickets(uid);
  }
}

async function fallbackScanTickets(uid) {
  // MVP fallback: scan all tickets and filter by ownerUid.
  // OK for small datasets; for large production, add an owner index node or proper RTDB indexes.
  const snap = await get(ref(db, "tickets"));
  if (!snap.exists()) return [];

  const items = [];
  snap.forEach((child) => {
    const t = child.val() || {};
    if (t?.ownerUid === uid) {
      items.push({ ticketId: child.key, ticket: t });
    }
  });

  items.sort((a, b) => {
    const ca = a.ticket?.createdAt || a.ticket?.access?.createdAt || 0;
    const cb = b.ticket?.createdAt || b.ticket?.access?.createdAt || 0;
    return cb - ca;
  });

  return items.slice(0, FALLBACK_SCAN_LIMIT);
}

/* ----------------------------- Rendering -------------------------------- */

function renderTicketList(items) {

  if (!items || items.length === 0) {
    el.ticketList.innerHTML = "";
    el.ticketListHint.textContent = t("hostadmin.no_invitations_found", "No invitations found for this account (or RTDB rules prevent listing).");
    return;
  }

  el.ticketListHint.textContent = t("hostadmin.showing_invitations", "Showing {{count}} invitation(s).", { count: items.length });

  const active = activeTicketId;

  el.ticketList.innerHTML = items.map(({ ticketId, ticket }) => {
    const names = computeNames(ticket);
    const type = safeStr(ticket?.invitationType || ticket?.form?.type || "—");
    const payment = getPaymentStatus(ticket);
    const del = getDeleted(ticket);
    const exp = isExpired(ticket);

    const createdAt = ticket?.createdAt || ticket?.access?.createdAt || null;

    const chips = [
      payment === "paid" ? `<span class="chip ok">${htmlT("hostadmin.status.payment.paid", "paid")}</span>` : `<span class="chip warn">${escapeHtml(tStatus("payment", payment))}</span>`,
      del ? `<span class="chip danger">${htmlT("hostadmin.status.lifecycle.deleted", "deleted")}</span>` : ``,
      exp ? `<span class="chip warn">${htmlT("hostadmin.status.lifecycle.expired", "expired")}</span>` : ``,
    ].filter(Boolean).join(" ");

    const cls = ["ticketItem", ticketId === active ? "active" : ""].join(" ").trim();

    return `
      <li class="${cls}" data-ticket-id="${escapeHtml(ticketId)}">
        <div class="ticketTop">
          <div class="ticketId">${escapeHtml(ticketId)}</div>
          <div>${chips}</div>
        </div>
        <div class="ticketMeta">
          <span>${escapeHtml(type)}</span>
          <span>•</span>
          <span>${escapeHtml(names)}</span>
          ${createdAt ? `<span>•</span><span>${escapeHtml(fmtDateTime(createdAt))}</span>` : ``}
        </div>
      </li>
    `;
  }).join("");

}

function applySearchFilter(text) {
  const q = safeStr(text).toLowerCase().trim();
  if (!q) {
    renderTicketList(allTicketsCache);
    return;
  }
  const filtered = allTicketsCache.filter(({ ticketId, ticket }) => {
    const names = computeNames(ticket).toLowerCase();
    const type = safeStr(ticket?.invitationType || ticket?.form?.type || "").toLowerCase();
    return ticketId.toLowerCase().includes(q) || names.includes(q) || type.includes(q);
  });
  renderTicketList(filtered);
}

/* ------------------------------ Actions --------------------------------- */

function buildModifyUrl(ticketId, ticket) {
  const tid = String(ticketId || activeTicketId || "").trim();

  if (!tid) {
    console.error("[HOSTADMIN] buildModifyUrl missing ticketId", {
      ticketId,
      activeTicketId,
      ticket
    });
    return "/admin/hostadmin.html";
  }

  const section = normalizeInvitationType(ticket || activeTicket || {});
  const returnHere = `${location.pathname}${location.search}`;

  const url =
    `/people.html` +
    `?ticket=${encodeURIComponent(tid)}` +
    `&mode=edit` +
    `&section=${encodeURIComponent(section || "wedding")}` +
    `&return=${encodeURIComponent(returnHere)}`;

  console.log("[HOSTADMIN] Modify URL:", url);

  return url;
}

function buildViewerUrl(ticketId, ticket) {
  const assets = ticket?.assets || {};
  if (assets?.invitePageUrl) return assets.invitePageUrl;

  const token = getInvitationToken(ticket);
  const viewerBase = resolveViewerBasePath(ticket);

  return token
    ? `${viewerBase}?ticket=${encodeURIComponent(ticketId)}&token=${encodeURIComponent(token)}`
    : `${viewerBase}?ticket=${encodeURIComponent(ticketId)}`;
}

/*  ::::::::::::::::::computePdfUiState::::::::::::::::::
  This assumes ticket.access.expiresAt is the timestamp you use. 
  If you instead store something like access.expired = true, 
  replace the isExpired logic accordingly.
I also fixed a small UI bug: you were only adding ok/warn classes 
and never removing the previous one; now it resets cleanly.
*/
function hostPdfStatusPresentation_(r) {
  const automatic=r?.automaticRecoveryEnabled===true;
  const map={
    busy:["generating","Generating…","generating_title","PDF generation is in progress."],
    scheduled:["b4_scheduled","Scheduled for continuation","b4_scheduled_title","Your PDF generation is scheduled to continue automatically. No action is required. You may close this page."],
    deferred:["b4_scheduled","Scheduled for continuation","b4_scheduled_title","Your PDF generation is scheduled to continue automatically. No action is required. You may close this page."],
    quota_wait:["b4_quota","Waiting for processing capacity","b4_quota_title","Your PDF generation will continue when processing capacity becomes available. You may close this page."],
    resume:["resume","Resume PDF Generation","b4_resume_title","PDF generation was temporarily interrupted. Your completed PDFs are protected. Select Resume PDF Generation to continue the existing job at no additional cost, subject to a safety check."],
    cooldown:[automatic?"b4_recovery_pending":"b4_delayed",automatic?"Automatic recovery pending":"Continuation delayed","b4_wait_title","The next processing step has not been confirmed. We will check again while this page is open. Please do not start another job."],
    delayed:["b4_delayed","Continuation delayed","b4_wait_title","The next processing step has not been confirmed. We will check again while this page is open. Please do not start another job."],
    review:["b4_review","Administration review required","b4_review_title","PDF generation needs assistance. Please do not start a new job or make another payment. Contact support@myspecialinvitation.com with your invitation reference."],
    verifying:["verifying","PDF Verifying…","verifying_title","PDF generation is being verified. The folder will be available when verification is complete."],
    unavailable:["b4_unavailable","PDF status unavailable","b4_unavailable_title","The current PDF status could not be checked. We will check again automatically while this page is open. Please do not start another job."],
    checking:["b4_checking","Checking PDF status…","b4_checking_title","Checking the current PDF job before offering any continuation action."]
  };
  const state=r?.state||"checking", v=map[state]||map.review;
  const label=t(`hostadmin.pdf.${v[0]}`,v[1]);
  let title=t(`hostadmin.pdf.${v[2]}`,v[3]);
  const chipLabel=state==="resume"&&automatic?t("hostadmin.pdf.b4_recovery_pending","Automatic recovery pending"):label;
  if (state==="resume"&&automatic) title+=` ${t("hostadmin.pdf.b4_auto_hint","Automatic scheduling recovery is enabled. You can also request continuation now.")}`;
  if (["scheduled","deferred","quota_wait"].includes(state) && Number(r?.nextRunAt||0)>Date.now())
    title+=` ${t("hostadmin.pdf.paused_until","Next scheduled attempt: {{date}}.",{date:fmtDateTime(r.nextRunAt)})}`;
  return {state,label,chipLabel,title,enabled:state==="resume"&&r?.canResume===true};
}

function computePdfUiState(ticket) {
  const deleted = getDeleted(ticket);
  const expired = isExpired(ticket);

  const guestCount = getGuestCount(ticket);
  const pdfQrQuantity = getPdfQrQuantity(ticket);

  const payment = String(ticket?.access?.paymentStatus || "pending").toLowerCase().trim();
  const isPaid = payment === "paid" || payment === "gifted";



  const pdfStatus = String(ticket?.pdf?.status || "not_started").toLowerCase();
  const jobStatus = String(ticket?.pdf?.jobStatus || "").toLowerCase();
  const supportRequired = isPdfSupportRequired_(ticket);
  const supportCode = getPdfSupportCode_(ticket);
  const publicError = supportRequired ? getPdfPublicSupportMessage_(ticket) : "";
  const nextRunAt = Number(ticket?.pdf?.nextRunAt || 0);
  const requestedCount = Number(ticket?.pdf?.requestedCount || 0);
  const doneCount = Number(ticket?.pdf?.doneCount || 0);
  const errorCount = Number(ticket?.pdf?.errorCount || 0);
  const pdfReallyReady = Boolean(pickVerifiedDriveFolderLink_(ticket));
  const authoritative=freshHostPdfStatus_(ticket);
  let hostStatusState="", hostStatusLabel="", showStatusNote=false, action="generate";

  const readyAt = Number(ticket?.pdf?.readyAt || 0);
  const lastClientStartAt = Number(ticket?.pdf?.lastClientStartAt || 0);

  const freshReady =
    pdfReallyReady &&
    readyAt > 0 &&
    lastClientStartAt > 0 &&
    readyAt >= lastClientStartAt;

  let enabled = true;
  let label = t("hostadmin.pdf.generate", "Generate PDFs");
  let title = "";

  if (deleted) {
    enabled = false;
    label = t("hostadmin.pdf.withdrawn", "Withdrawn");
    title = t("hostadmin.pdf.ticket_withdrawn", "Ticket is withdrawn.");
  } else if (expired) {
    enabled = false;
    label = t("hostadmin.pdf.expired", "Expired");
    title = t("hostadmin.pdf.expired_title", "This ticket has expired. PDFs cannot be generated.");
  } else if (pdfQrQuantity <= 0) {
    enabled = false;
    label = t("hostadmin.pdf.not_purchased", "PDF/QR not purchased");
    title = t("hostadmin.pdf.not_purchased_title", "This ticket is Digital only. Personalized PDF/QR tickets were not purchased.");
  } else if (guestCount === 0) {
    enabled = false;
    label = t("hostadmin.pdf.no_invitees", "No invitees");
    title = t("hostadmin.pdf.no_invitees_title", "Add invitee names before generating personalized PDFs.");
  } else if (guestCount !== pdfQrQuantity) {
    enabled = false;
    label = t("hostadmin.pdf.quantity_mismatch", "Quantity mismatch");
    title = t(
      "hostadmin.pdf.quantity_mismatch_title",
      "PDF/QR tickets purchased: {{pdfQrQuantity}}. Guest names entered: {{guestCount}}. For now, these numbers must match before PDFs can be generated.",
      { pdfQrQuantity, guestCount }
    );
  } else if (!isPaid) {
    enabled = false;
    title = t("hostadmin.pdf.payment_required_title", "Payment required before final PDFs.");
  } else if (pdfReallyReady) {
    enabled=false; action="none";
    label=t("hostadmin.pdf.ready","PDF Ready");
    title=freshReady?t("hostadmin.pdf.ready_for_ticket","PDFs are ready for this ticket."):t("hostadmin.pdf.already_generated","PDFs were already generated for this ticket.");
  } else if (hasCurrentPdfJob_(ticket)) {
    action="none";
    const r=authoritative;
    if (supportRequired && r?.state==="terminal") {
      const p=ticket.pdf||{};
      const zero=isZeroArtifactRestartCandidate_(ticket);
      // A folder reference is only a candidate, not a verified Drive inventory.
      // The explicit repair request still performs its full server-side checks.
      const folder=!!String(p.drive?.ticketFolderId||p.folderIdUsed||"").trim();
      if (zero) {
        enabled=true; action="restart";
        label=t("hostadmin.pdf.restart_zero","Restart failed PDF generation");
        title=t("hostadmin.pdf.restart_zero_title","The previous job failed without confirmed PDFs. The server will verify that no ticket folder exists before permitting a new job.");
      } else if (!p.zeroArtifactRestartClaim && folder) {
        enabled=true; action="repair";
        label=t("hostadmin.pdf.retry_missing","Retry missing PDFs");
        title=t("hostadmin.pdf.retry_missing_title","Check the existing Drive folder and regenerate only confirmed missing PDFs.");
      } else {
        const v=hostPdfStatusPresentation_({state:"review"}); enabled=false;label=v.label;title=v.title;
      }
      hostStatusState="review";hostStatusLabel=t("hostadmin.pdf.b4_review","Administration review required");showStatusNote=true;
    } else {
      const v=hostPdfStatusPresentation_(r);
      enabled=v.enabled;label=v.label;title=v.title;hostStatusState=v.state;hostStatusLabel=v.chipLabel;showStatusNote=true;
      if (enabled) action="resume";
    }
  }
  if (showStatusNote && supportRequired && action==="none" && hostStatusState==="review" && ticket?.pdf?.supportNotification?.state==="sent") title=t("hostadmin.pdf.e_support_notified","PDF generation could not be completed. Our administration team has been notified. Please do not start another job or make another payment. If you need assistance, contact support@myspecialinvitation.com with your reference.");
  if (showStatusNote && supportRequired && supportCode) title+=` ${t("hostadmin.pdf.support_reference","Reference: {{supportCode}}.",{supportCode})}`;
  if (hostPdfActionBusy || !currentUser || !ticket || ticket!==activeTicket || ticket.ownerUid!==currentUser.uid) { enabled=false; }

  return {
    enabled,
    label,
    title,
    pdfStatus,
    jobStatus,
    guestCount,
    payment,
    nextRunAt,
    isPaid,
    expired,
    deleted,
    requestedCount,
    doneCount,
    errorCount,
    pdfReallyReady,
    freshReady,
    pdfQrQuantity,
    supportRequired,
    supportCode,
    publicError: showStatusNote ? "" : publicError,
    showStatusNote, hostStatusState, hostStatusLabel, action,
    expectedJobId:String(ticket?.pdf?.latestJobId||""),
    expectedOperationId:action==="resume"?authoritative?.operationId:undefined,
  };
}


function applyPdfButtonState(ticket) {
  if (!el.btnPdf) return;
  const s = computePdfUiState(ticket);
  el.btnPdf.disabled = !s.enabled;
  el.btnPdf.textContent = s.label;
  el.btnPdf.title = s.title || "";

  // keep note visible for notable PDF states
  const shouldShowInfo =
    !s.enabled ||
    ["requested", "generating", "running", "quota_wait", "deferred", "ready"].includes(String(s.pdfStatus || "").toLowerCase());

  renderPdfReasonNote_(shouldShowInfo || s.showStatusNote ? s : { ...s, title: "", pdfStatus: "" });
}
//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::




function buildRsvpUrl(ticketId, ticket) {
  const token = getInvitationToken(ticket);
  const assets = ticket?.assets || {};

  if (assets?.rsvpPageUrl) return assets.rsvpPageUrl;
  if (assets?.rsvpUrl) return assets.rsvpUrl;

  const rsvpBase = resolveRsvpBasePath(ticket);

  return token
    ? `${rsvpBase}?ticket=${encodeURIComponent(ticketId)}&token=${encodeURIComponent(token)}`
    : `${rsvpBase}?ticket=${encodeURIComponent(ticketId)}`;
}


async function saveLatestNews(ticketId, uid, text) {
  const trimmed = safeStr(text).trim();
  if (!trimmed) throw new Error(t("hostadmin.news_empty", "Latest News cannot be empty."));
  if (!currentUser) throw new Error(t("hostadmin.error.not_signed_in", "Not signed in."));

  const idToken = await currentUser.getIdToken();
  const appCheckToken = await getAppCheckTokenSafe_();

  if (!appCheckToken) {
    throw new Error("Secure validation is not ready. Please refresh and try again.");
  }

  const resp = await fetch(`${FUNCTIONS_BASE}/saveLatestNewsAndNotify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${idToken}`,
      "X-Firebase-AppCheck": appCheckToken
    },
    body: JSON.stringify({
      ticketId,
      text: trimmed
    })
  });

  const j = await resp.json().catch(() => ({}));

  if (!resp.ok) {
    throw new Error(j?.error || `saveLatestNewsAndNotify failed (${resp.status})`);
  }

  return j;
}

/*
The amount in the URL is only a UI convenience. 
The payment page/backend must always reload the ticket and trust:

tickets/{ticketId}/commercial.finalAmount
tickets/{ticketId}/commercial.currency
not URL values.
*/

/*
This returns a full URL like (to avoid pop-up blocker):
https://www.myspecialinvitation.com/payment/payment.html?ticket=...
not a relative payment.html?.... 
*/

function buildPaymentUrl(ticketId, ticket) {
  const u = new URL("/payment/payment.html", window.location.origin);

  u.searchParams.set("ticket", ticketId);
  u.searchParams.set("amount", String(getAmountDue(ticket)));
  u.searchParams.set("currency", getPaymentCurrency(ticket));

  return u.toString();
}



/*
What this does:
mark ticket deleted
mark it non-public
rebuild host scope
update accessScopes/{uid}
send delete notification once
*/
async function withdrawTicket(ticketId, uid) {
  if (!currentUser) throw new Error(t("hostadmin.error.not_signed_in", "Not signed in."));

  const idToken = await currentUser.getIdToken();
  const appCheckToken = await getAppCheckTokenSafe_();

  if (!appCheckToken) {
    throw new Error("Secure validation is not ready. Please refresh and try again.");
  }

  const resp = await fetch(`${FUNCTIONS_BASE}/deleteTicket`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${idToken}`,
      "X-Firebase-AppCheck": appCheckToken
    },
    body: JSON.stringify({ ticketId })
  });

  const j = await resp.json().catch(() => ({}));

  if (!resp.ok) {
    throw new Error(j?.error || `deleteTicket failed (${resp.status})`);
  }

  return j;
}


async function loadRsvpEntries(ticketId) {
  const snap = await get(ref(db, `rsvpResponses/${ticketId}`));
  if (!snap.exists()) return [];

  return Object.entries(snap.val() || {}).map(([id, row]) => ({
    id,
    ...(row || {})
  }));
}


function computeRsvpStats(entries) {
  const attendingCounts = {};
  let updatesYes = 0;
  let updatesNo = 0;

  for (const row of entries || []) {
    const attending = String(row.attending || "unknown").trim().toLowerCase() || "unknown";
    attendingCounts[attending] = (attendingCounts[attending] || 0) + 1;

    if (row.notifyAboutUpdates === true) updatesYes += 1;
    else updatesNo += 1;
  }

  return {
    total: entries.length,
    attendingCounts,
    updatesYes,
    updatesNo,
  };
}






function renderRsvpEntries(entries) {
  lastRsvpEntriesCache = Array.isArray(entries) ? entries : [];
  if (!el.rsvpBox || !el.rsvpList || !el.rsvpHint) return;

  if (!entries.length) {
    el.rsvpBox.style.display = "";
    el.rsvpList.innerHTML = `<li>${htmlT("hostadmin.rsvp.none_found", "No RSVP entries found for this ticket.")}</li>`;
    el.rsvpHint.textContent = t("hostadmin.total_count", "Total: {{count}}", { count: 0 });
    return;
  }

  const rows = entries.map((row) => {
    const guest = escapeHtml(row.guestName || "—");
    const email = escapeHtml(row.email || "—");
    const attending = escapeHtml(row.attending || "—");
    const updates = row.notifyAboutUpdates === true ? t("hostadmin.yes_cap", "Yes") : t("hostadmin.no_cap", "No");
    const country = escapeHtml(row.guestCountry || "—");
    const city = escapeHtml(row.guestCity || "—");
    const message = escapeHtml(row.message || "—");

    return `
      <li style="margin-bottom:10px;">
        <strong>${guest}</strong><br>
        ${htmlT("hostadmin.rsvp.email", "Email")}: ${email}<br>
        ${htmlT("hostadmin.rsvp.attending", "Attending")}: ${escapeHtml(tStatus("attending", row.attending || "—"))}<br>
        ${htmlT("hostadmin.rsvp.extra_invites", "Extra invitations")}: ${escapeHtml(String(row.extraInvites ?? 0))}<br>
        ${htmlT("hostadmin.rsvp.updates", "Updates")}: ${escapeHtml(updates)}<br>
        ${htmlT("hostadmin.rsvp.country_city", "Country / City")}: ${country} / ${city}<br>
        ${htmlT("hostadmin.rsvp.message", "Message")}: ${message}
      </li>
    `;
  });

  el.rsvpBox.style.display = "";
  el.rsvpList.innerHTML = rows.join("");
  el.rsvpHint.textContent = t("hostadmin.total_count", "Total: {{count}}", { count: entries.length });
}


function renderRsvpStats(entries) {
  lastStatsEntriesCache = Array.isArray(entries) ? entries : [];
  if (!el.statsBox || !el.statsChart || !el.statsHint) return;

  const stats = computeRsvpStats(entries);
  const total = Math.max(stats.total, 1);

  const attendingRows = Object.entries(stats.attendingCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => {
      const pct = Math.round((count / total) * 100);
      return `
        <div style="margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
            <span>${escapeHtml(tStatus("attending", label))}</span>
            <span>${count} (${pct}%)</span>
          </div>
          <div style="height:10px; background:#e5e7eb; border-radius:999px; overflow:hidden;">
            <div style="height:100%; width:${pct}%; background:#2563eb;"></div>
          </div>
        </div>
      `;
    })
    .join("");

  const updatesRows = [
    { label: t("hostadmin.stats.updates_yes", "updates yes"), count: stats.updatesYes },
    { label: t("hostadmin.stats.updates_no", "updates no"), count: stats.updatesNo },
  ]
    .map(({ label, count }) => {
      const pct = Math.round((count / total) * 100);
      return `
        <div style="margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
            <span>${escapeHtml(label)}</span>
            <span>${count} (${pct}%)</span>
          </div>
          <div style="height:10px; background:#e5e7eb; border-radius:999px; overflow:hidden;">
            <div style="height:100%; width:${pct}%; background:#10b981;"></div>
          </div>
        </div>
      `;
    })
    .join("");

  el.statsBox.style.display = "";
  el.statsChart.innerHTML = `
    <div style="margin-bottom:14px;">
      <div style="font-weight:600; margin-bottom:8px;">${htmlT("hostadmin.stats.attendance", "Attendance")}</div>
      ${attendingRows || `<p>${htmlT("hostadmin.stats.no_status_data", "No RSVP status data yet.")}</p>`}
    </div>

    <div>
      <div style="font-weight:600; margin-bottom:8px;">${htmlT("hostadmin.stats.update_notifications", "Update notifications")}</div>
      ${updatesRows}
    </div>
  `;

  el.statsHint.textContent = t("hostadmin.stats.total_entries", "Total RSVP entries: {{count}}", { count: stats.total });
}



function safeStr(v) {
  if (v == null) return "";
  return String(v);
}

/* ---------------------------- Activation -------------------------------- */

async function activateTicket(ticketId) {
  let ticket = null; // ✅ ensures 'ticket' is defined for the whole function
  const selectingUid=currentUser?.uid;

  if (!ticketId) return;
  detachPdfWatcher_(); //This ensures you don’t have multiple listeners running.
  // Never show the previously selected ticket's Drive URL while loading another.
  renderVerifiedDriveAccess_(null);
  activeTicketId = ticketId;
  activeTicket = null;


  toast(t("hostadmin.toast.ticket_selected", "Ticket selected"), ticketId, 1200);

  // Update URL (keeps token if already present)
  const p = new URLSearchParams(location.search);
  p.set("ticket", ticketId);
  history.replaceState({}, "", `${location.pathname}?${p.toString()}`);

  // Load freshest copy
  setButtonsEnabled(false);
  try {

    if (el.rsvpBox) el.rsvpBox.style.display = "";
    if (el.rsvpList) el.rsvpList.innerHTML = `<li>${htmlT("hostadmin.rsvp.select_view_entries", "Select 'View RSVP Entries' to load responses for this ticket.")}</li>`;
    if (el.rsvpHint) el.rsvpHint.textContent = "";

    if (el.statsBox) el.statsBox.style.display = "none";
    if (el.statsChart) el.statsChart.innerHTML = "";
    if (el.statsHint) el.statsHint.textContent = "";


    //let ticket = null;
    ticket = await loadTicketById(ticketId);
    if (!selectingUid || currentUser?.uid!==selectingUid || activeTicketId!==ticketId) return;
    if (!ticket || ticket.ownerUid!==selectingUid) {
      toast(t("hostadmin.toast.not_found", "Not found"), t("hostadmin.ticket_not_exist", "Ticket does not exist."), 2400);
      return;
    }
    activeTicket = ticket;

    // refresh cached copy so the left list shows the latest names too
    const idx = allTicketsCache.findIndex(x => x.ticketId === ticketId);
    if (idx >= 0) allTicketsCache[idx] = { ticketId, ticket: activeTicket };

    if (el.rsvpBox) el.rsvpBox.style.display = "";
    if (el.rsvpList) el.rsvpList.innerHTML = `<li>${htmlT("hostadmin.rsvp.select_view_entries", "Select 'View RSVP Entries' to load responses for this ticket.")}</li>`;
    if (el.rsvpHint) el.rsvpHint.textContent = "";

    wirePdfButton_(activeTicket);

    //:::::::::::::::::::::::Disable the PDF button when guestList is empty
    /*  const guestCount = Array.isArray(ticket?.form?.guestList)
       ? ticket.form.guestList.map(x => String(x || "").trim()).filter(Boolean).length
      : 0;
 
     if (el.btnPdf) {
       // keep your existing paid-guard inside onclick too, but this prevents useless clicks
       el.btnPdf.disabled = guestCount === 0 || getDeleted(ticket);
       if (guestCount === 0) {
         el.btnPdf.title = "Add invitees (guest list) to generate PDFs.";
       } else {
         el.btnPdf.title = "";
       }
     }
       */
    ///::::::::::::::::::::::::::::::::::::::::::::::::

    renderOverview(ticketId, activeTicket);
    attachPdfWatcher_(ticketId);
    renderTicketList(allTicketsCache);
    renderInvitees(ticket);

    // Prefill latest news
    const ln =
      (ticket?.latestNews && typeof ticket.latestNews === "object" ? ticket.latestNews.text : null) ||
      safeStr(ticket?.latestNews || "").trim();

    if (el.newsText) el.newsText.value = ln || "";
    renderLatestNewsMeta(ticket);

    lastSavedNewsText = normalizeNewsText(ln || "");
    refreshSaveNewsAvailability();


    // Wire top buttons
    if (el.btnModify) {
      const editLocked = ticket?.access?.editLocked === true;
      const pdfStatus = safeStr(ticket?.pdf?.status || "").toLowerCase();
      const pdfFinalOrInProgress = ["requested", "generating", "ready"].includes(pdfStatus);

      const expiresAt = Number(ticket?.access?.expiresAt || 0);
      const isExpired = expiresAt > 0 && Date.now() > expiresAt;

      const paymentLocked = isModificationLockedByPayment(ticket);
      const paymentLockStatus = getCommercialLockStatus(ticket);

      // Disable modify if deleted OR locked OR pdf in progress/ready OR expired OR paid/gifted/refunded/cancelled
      const canModify =
        !getDeleted(ticket) &&
        !editLocked &&
        !pdfFinalOrInProgress &&
        !isExpired &&
        !paymentLocked;

      el.btnModify.disabled = !canModify;

      if (paymentLocked) {
        el.btnModify.title =
          t("hostadmin.modify.locked_by_payment_status", "This invitation is {{status}}. Modification is disabled after payment.", { status: tStatus("payment", paymentLockStatus) });
      } else if (isExpired) {
        el.btnModify.title = t("hostadmin.modify.expired", "This invitation is expired and cannot be modified.");
      } else if (editLocked) {
        el.btnModify.title = t("hostadmin.modify.locked", "This invitation is locked and cannot be modified.");
      } else if (pdfFinalOrInProgress) {
        el.btnModify.title = t("hostadmin.modify.pdf_started", "PDF generation has started or completed, so modification is disabled.");
      } else if (getDeleted(ticket)) {
        el.btnModify.title = t("hostadmin.modify.withdrawn", "This invitation has been withdrawn and cannot be modified.");
      } else {
        el.btnModify.title = "";
      }

      el.btnModify.onclick = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();

        if (!canModify) {
          toast(
            t("hostadmin.toast.modification_locked", "Modification locked"),
            el.btnModify.title || t("hostadmin.modify.cannot_modify", "This invitation cannot be modified."),
            5200
          );
          return;
        }

        window.location.assign(buildModifyUrl(ticketId, activeTicket));
      };
    }



    async function startOrResumePdfsForActiveTicket_() {
      // 1) Basic guards first
      const currentUi = computePdfUiState(activeTicket);
      if (hostPdfActionBusy || !currentUi.enabled || activeTicketId!==ticketId || !currentUser) return;
      const actionUid=currentUser.uid, actionTicketId=activeTicketId;
      const sameTicket=()=>currentUser?.uid===actionUid && activeTicketId===actionTicketId && !!activeTicket;
      const restartZeroArtifacts=currentUi.action==="restart";
      const repairMissing=currentUi.action==="repair";
      const resume=currentUi.action==="resume";

      const guestCount = Array.isArray(activeTicket?.form?.guestList)
        ? activeTicket.form.guestList.map(x => String(x || "").trim()).filter(Boolean).length
        : 0;

      const pdfQrQuantity = getPdfQrQuantity(activeTicket);

      if (pdfQrQuantity <= 0) {
        toast(
          t("hostadmin.toast.pdf_qr_not_purchased", "PDF/QR not purchased"),
          t("hostadmin.pdf.not_purchased_title", "This ticket is Digital only. Personalized PDF/QR tickets were not purchased."),
          5200
        );
        applyPdfButtonState(activeTicket);
        return;
      }


      if (guestCount === 0) {
        toast(t("hostadmin.toast.no_invitees", "No invitees"), t("hostadmin.pdf.add_invitees_guest_list", "Add invitees to the guest list before generating PDFs."), 4200);
        return;
      }

      if (!currentUser || !activeTicketId) return;

      if (guestCount !== pdfQrQuantity) {
        toast(
          t("hostadmin.pdf.quantity_mismatch", "Quantity mismatch"),
          t("hostadmin.pdf.quantity_mismatch_title", "PDF/QR tickets purchased: {{pdfQrQuantity}}. Guest names entered: {{guestCount}}. For now, these numbers must match before PDFs can be generated.", { pdfQrQuantity, guestCount }),
          6200
        );
        applyPdfButtonState(activeTicket);
        return;
      }

      const payment = String(activeTicket?.access?.paymentStatus || "pending").toLowerCase().trim();
      if (!["paid", "gifted"].includes(payment)) {
        toast(
          t("hostadmin.toast.payment_required", "Payment required"),
          t("hostadmin.pdf.final_after_payment_preview", "Final PDFs are available after payment (or gifted). Use Preview until then."),
          4200
        );
        return;
      }

      if (isExpired(activeTicket)) {
        toast(t("hostadmin.toast.expired", "Expired"), t("hostadmin.pdf.expired_title", "This ticket has expired. PDFs cannot be generated."), 4200);
        return;
      }

      // 2) Confirm
      // 2) Confirm
      const ok = restartZeroArtifacts
        ? window.confirm(
          t(
            "hostadmin.pdf.confirm_restart_zero",
            "The previous PDF job failed without producing confirmed PDFs.\n\n" +
            "The system will verify the Google Drive output location " +
            "before creating a replacement job.\n\n" +
            "The original failed job will be preserved.\n\n" +
            "Continue with the recovery request?"
          )
        )
        : repairMissing
          ? window.confirm(
            t(
              "hostadmin.pdf.confirm_retry_missing",
              "The system will check the ticket folder and regenerate " +
              "only PDFs that are still missing. Existing PDFs will " +
              "remain unchanged.\n\nDo you want to continue?"
            )
          )
          : resume ? window.confirm(t("hostadmin.pdf.b4_resume_title","PDF generation was temporarily interrupted. Your completed PDFs are protected. Select Resume PDF Generation to continue the existing job at no additional cost, subject to a safety check."))
          : window.confirm(
            t(
              "hostadmin.pdf.confirm_start",
              "- This will start/resume PDF generation.\n" +
              "- After starting PDF generation, the invitation becomes locked for edits.\n\n" +
              "- An email will be sent to you as soon as the PDF is ready.\n" +
              "- Please also check your spam folder for the mail.\n" +
              "- Do you want to proceed?"
            )
          );

      if (!ok || !sameTicket()) return;
      const latestUi=computePdfUiState(activeTicket);
      if (!latestUi.enabled || latestUi.action!==currentUi.action || latestUi.expectedJobId!==currentUi.expectedJobId || latestUi.expectedOperationId!==currentUi.expectedOperationId) return;
      hostPdfActionBusy=true;
      resetHostPdfStatus_();
      // 3) Call backend once. The server owns edit locking and attempt timestamps.
      try {
        setBtnEnabled(el.btnPdf, false);
        toast(t("hostadmin.toast.pdf", "PDF"), t("hostadmin.pdf.starting", "Starting/resuming PDF job…"), 2200);

        const startOptions={expectedPdfJobId:currentUi.expectedJobId,
          ...(restartZeroArtifacts?{restartZeroArtifacts:true}:repairMissing?{repairMissing:true}:resume?{resumeExpectedOperationId:currentUi.expectedOperationId}:{})};
        const out=await callStartPdfJobV2_(actionTicketId,startOptions);
        if (!sameTicket()) return;
        // A 200 response may mean a durable intention without a confirmed task.
        if (out?.alreadyReady!==true && out?.schedulingConfirmed!==true) {
          toast(t("hostadmin.toast.pdf","PDF"),t("hostadmin.pdf.b4_wait_title","The next processing step has not been confirmed. We will check again while this page is open. Please do not start another job."),5200);
          return;
        }
        if (out?.alreadyReady===true) {
          toast(t("hostadmin.toast.pdf","PDF"),t("hostadmin.pdf.ready_for_ticket","PDFs are ready for this ticket."),4200);
          return;
        }

        if (restartZeroArtifacts) {
          toast(
            t("hostadmin.toast.pdf", "PDF"),
            t(
              "hostadmin.pdf.zero_restart_started",
              "A replacement PDF job has been created ({{jobId}}). " +
              "The original failed job remains preserved.",
              { jobId: out?.jobId || "—" }
            ),
            5200
          );
        } else if (repairMissing) {
          if (out?.alreadyReady === true) {
            toast(
              t("hostadmin.toast.pdf", "PDF"),
              t(
                "hostadmin.pdf.missing_repair_already_complete",
                "All expected PDFs were found in Drive. The ticket status has been corrected."
              ),
              5200
            );
          } else {
            toast(
              t("hostadmin.toast.pdf", "PDF"),
              t(
                "hostadmin.pdf.missing_repair_started",
                "Missing-PDF repair started for {{count}} file(s). Existing PDFs will remain unchanged.",
                { count: Number(out?.missingCount || 0) }
              ),
              5200
            );
          }
        } else {
          toast(t("hostadmin.toast.pdf", "PDF"), t("hostadmin.pdf.job_started", "PDF job started ({{jobId}}). You can leave this page; it will continue.", { jobId: out.jobId }), 4200);
        }
      } catch (e) {
        if (!sameTicket()) return;
        const msg = String(e?.message || e);

        log("[PDF V2] failed:", {
          message: msg,
          code: e?.code || "",
          supportCode: e?.supportCode || "",
          status: e?.status || 0,
        });

        if (e?.code === "pdf_support_required" || e?.code === "pdf_host_state_changed") {
          toast(t("hostadmin.toast.pdf","PDF"),t("hostadmin.pdf.b4_review_title","PDF generation needs assistance. Please do not start a new job or make another payment. Contact support@myspecialinvitation.com with your invitation reference."),9000);
          return;
        }

        if (msg.includes("Payment required")) {
          toast(t("hostadmin.toast.payment_required", "Payment required"), t("hostadmin.pdf.final_after_payment", "Final PDFs are available after payment (or gifted)."), 4200);
          return;
        }

        if (msg.includes("Ticket expired")) {
          toast(t("hostadmin.toast.expired", "Expired"), t("hostadmin.pdf.expired_title", "This ticket has expired. PDFs cannot be generated."), 4200);
          return;
        }

        toast(
          t("hostadmin.toast.pdf_failed", "PDF could not be started"),
          t(
            "hostadmin.pdf.generic_start_failure",
            "PDF generation could not be started. Please try again later. If the problem continues, the administration team will review it."
          ),
          6200
        );
      } finally {
        // Always release the local busy guard. Never write into a newly selected ticket.
        hostPdfActionBusy=false;
        if (activeTicket && currentUser) {
          resetHostPdfStatus_();
          applyPdfButtonState(activeTicket);renderChips(activeTicket);scheduleHostPdfStatus_(0);
        }
      }
    }



    if (el.btnOpenViewer) {
      el.btnOpenViewer.onclick = () => window.open(buildViewerUrl(ticketId, ticket), "_blank", "noopener");
      el.btnOpenViewer.disabled = false;
    }


    el.btnPdf.onclick = async () => {
      if (activeTicketId!==ticketId || currentUser?.uid!==selectingUid || hostPdfActionBusy) return;
      const ui = computePdfUiState(activeTicket);

      if (!ui.enabled) {
        const msg = ui.title || t("hostadmin.pdf.not_available_for_ticket", "PDF generation is not available for this ticket.");

        if (ui.supportRequired) {
          toast(
            t("hostadmin.pdf.b4_review", "Administration review required"),
            ui.publicError || msg,
            9000
          );
        } else if (ui.deleted) toast(t("hostadmin.toast.withdrawn", "Withdrawn"), msg, 4200);
        else if (ui.expired) toast(t("hostadmin.toast.expired", "Expired"), msg, 4200);
        else if (ui.guestCount === 0) toast(t("hostadmin.toast.no_invitees", "No invitees"), msg, 4200);
        else if (!ui.isPaid) toast(t("hostadmin.toast.payment_required", "Payment required"), msg, 4200);
        else toast(t("hostadmin.toast.not_available", "Not available"), msg, 4200);

        return;
      }

      // Enabled → run the real logic
      await startOrResumePdfsForActiveTicket_();
    };


    //::::::::::::::::::::::::::::::::End::::::::::::::::::::::::::::::::::::::::::::::::::::



    //::::::::::::::::::::::::::payment button wiring::::::::::::::::::::::::::::::::
    if (el.btnPayment) {
      applyPaymentButtonState(activeTicket);

      el.btnPayment.onclick = () => {
        const state = computePaymentUiState(activeTicket);

        if (!state.enabled) {
          toast(t("hostadmin.payment.unavailable", "Payment unavailable"), state.title || t("hostadmin.payment.not_available_for_ticket", "Payment is not available for this ticket."), 4200);
          return;
        }

        // Host Admin only opens the payment page.
        // payment.html will call createTicketCheckoutSession.
        window.location.assign(buildPaymentUrl(ticketId, activeTicket));
      };
    }
    ///:::::::::::::::::::::::::::::::::::End::::::::::::::::::::::::::::::::::::::::




    if (el.btnRsvp) {
      el.btnRsvp.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();

        try {
          const entries = await loadRsvpEntries(ticketId);
          lastRsvpEntriesCache = entries;
          renderRsvpEntries(entries);
          toast(
            t("hostadmin.toast.rsvp", "RSVP"),
            tEntriesLoaded("hostadmin.rsvp.loaded_entries", "Loaded {{count}} RSVP entry.", "Loaded {{count}} RSVP entries.", entries.length),
            2200
          );
        } catch (err) {
          toast(t("hostadmin.rsvp.load_failed", "RSVP load failed"), err?.message || t("hostadmin.unknown_error", "Unknown error"), 3200);
        }
      };
      el.btnRsvp.disabled = false;
    }

    if (el.btnNews) {
      el.btnNews.onclick = () => {
        el.newsPanel.style.display = "";
        el.newsText.focus();
      };
      el.btnNews.disabled = false;
    }

    if (el.btnWithdraw) {
      el.btnWithdraw.onclick = async () => {
        if (!currentUser) return;

        const ok = window.confirm(t("hostadmin.withdraw.confirm", "Withdraw this invitation?\n\nThis will mark the ticket as deleted (access.isDeleted=true) and make it non-public.\nGuests will no longer be able to access it."));
        if (!ok) return;

        try {
          await withdrawTicket(ticketId, currentUser.uid);
          toast(t("hostadmin.toast.withdrawn", "Withdrawn"), t("hostadmin.withdraw.success", "Invitation has been withdrawn."), 2800);

          if (el.rsvpBox) el.rsvpBox.style.display = "none";
          if (el.rsvpList) el.rsvpList.innerHTML = "";
          if (el.rsvpHint) el.rsvpHint.textContent = "";

          const refreshed = await loadTicketById(ticketId);
          if (refreshed) {
            activeTicket = refreshed;
            renderOverview(ticketId, refreshed);
          }
        } catch (e) {
          toast(t("hostadmin.withdraw.failed", "Withdraw failed"), e?.message || t("hostadmin.unknown_error", "Unknown error"), 3200);
        }
      };
      el.btnWithdraw.disabled = false;

      if (el.btnStats) {
        el.btnStats.onclick = async (e) => {
          e.preventDefault();
          e.stopPropagation();

          const typeKey = normalizeInvitationType(ticket);
          const categoryKey = String(
            ticket?.category ||
            ticket?.access?.category ||
            ticket?.form?.category ||
            "private"
          ).toLowerCase().trim();

          if (categoryKey === "corporate") {
            const url = `/admin/corp-analytics.html?ticket=${encodeURIComponent(ticketId)}`;
            window.open(url, "_blank", "noopener");
            return;
          }

          try {
            const entries = await loadRsvpEntries(ticketId);
            lastStatsEntriesCache = entries;
            renderRsvpStats(entries);
            toast(t("hostadmin.toast.statistics", "Statistics"), tEntriesLoaded("hostadmin.stats.loaded_entries", "Loaded statistics for {{count}} RSVP entry.", "Loaded statistics for {{count}} RSVP entries.", entries.length), 2200);
          } catch (err) {
            toast(t("hostadmin.stats.failed", "Statistics failed"), err?.message || t("hostadmin.unknown_error", "Unknown error"), 3200);
          }
        };
        el.btnStats.disabled = false;
      }




    }

    // If deleted, disable sensitive actions
    if (getDeleted(ticket)) {
      if (el.btnModify) el.btnModify.disabled = true;
      if (el.btnPdf) el.btnPdf.disabled = true;
      if (el.btnNews) el.btnNews.disabled = true;
      if (el.btnPayment) el.btnPayment.disabled = true;
      if (el.btnRsvp) el.btnRsvp.disabled = true;
    }

  } finally {
    // keep enabled if ticket loaded
    // (renderOverview will enable)
  }
}

/* ------------------------------ Boot ------------------------------------ */



async function bootForUser(user) {
  if (currentUser?.uid!==user?.uid) {
    detachPdfWatcher_();activeTicket=null;activeTicketId=null;allTicketsCache=[];
    renderVerifiedDriveAccess_(null);setButtonsEnabled(false);
  }
  currentUser = user;
  setAuthWall(!user);

  if (!user) {
    detachPdfWatcher_();
    renderVerifiedDriveAccess_(null);
    el.pageTitle.textContent = t("hostadmin.page_title_short", "Host Admin");
    el.pageSubtitle.textContent = t("hostadmin.please_sign_in", "Please sign in…");
    setButtonsEnabled(false);
    return;
  }

  el.pageSubtitle.textContent = t("hostadmin.signed_in_dynamic", "Signed in: {{identity}}", { identity: safeStr(user.email || user.uid) });

  // List tickets
  toast(t("hostadmin.toast.loading", "Loading"), t("hostadmin.fetching_invitations", "Fetching your invitations…"), 1400);
  const items = await listTicketsForUser(user.uid);
  allTicketsCache = items;
  renderTicketList(items);


  // Auto-select from URL if provided
  const { ticket } = getUrlParams();
  if (ticket) {
    await activateTicket(ticket);
    return;
  }

  // Otherwise select first ticket if exists
  if (items.length > 0) {
    await activateTicket(items[0].ticketId);
  } else {
    // No tickets - keep buttons disabled
    setButtonsEnabled(false);
    el.previewFrame.removeAttribute("src");

    if (el.rsvpBox) el.rsvpBox.style.display = "none";
    if (el.rsvpList) el.rsvpList.innerHTML = "";
    if (el.rsvpHint) el.rsvpHint.textContent = "";
  }
}

function bindUi() {
  if (el.btnAuthReload) {
    el.btnAuthReload.addEventListener("click", () => window.location.reload());
  }

  if (el.ticketSearch) {
    el.ticketSearch.addEventListener("input", (e) => {
      applySearchFilter(e.target.value);
    });
  }

  // Ticket list: delegated click (bind once)
  if (el.ticketList && !el.ticketList.dataset.boundClick) {
    el.ticketList.dataset.boundClick = "1";
    el.ticketList.addEventListener("click", async (e) => {
      const li = e.target?.closest?.(".ticketItem");
      if (!li) return;
      const id = li.getAttribute("data-ticket-id");
      if (!id) return;
      await activateTicket(id);
    });
  }

  if (el.newsText && !el.newsText.dataset.boundInput) {
    el.newsText.dataset.boundInput = "1";
    el.newsText.addEventListener("input", () => {
      refreshSaveNewsAvailability();
    });
  }

  if (el.btnSaveNews && !el.btnSaveNews.dataset.boundClick) {
    el.btnSaveNews.dataset.boundClick = "1";

    el.btnSaveNews.addEventListener("click", async () => {
      if (!currentUser || !activeTicketId || newsSaveBusy) return;

      const currentText = normalizeNewsText(el.newsText?.value || "");
      if (!currentText) {
        toast(t("hostadmin.toast.missing_text", "Missing text"), t("hostadmin.news_empty", "Latest News cannot be empty."), 2600);
        refreshSaveNewsAvailability();
        return;
      }

      if (currentText === lastSavedNewsText) {
        toast(t("hostadmin.toast.no_changes", "No changes"), t("hostadmin.news_already_saved", "Latest News is already saved."), 2200);
        refreshSaveNewsAvailability();
        return;
      }

      newsSaveBusy = true;
      setSaveNewsButtonState("saving");

      try {
        const result = await saveLatestNews(activeTicketId, currentUser.uid, currentText);

        const refreshedTicket = await loadTicketById(activeTicketId);

        if (refreshedTicket) {
          activeTicket = refreshedTicket;
          renderOverview(activeTicketId, refreshedTicket);
          renderInvitees(refreshedTicket);
          renderLatestNewsMeta(refreshedTicket);
        }

        lastSavedNewsText = currentText;
        setSaveNewsButtonState("saved");

        toast(t("hostadmin.toast.saved", "Saved"), t("hostadmin.news_updated_alerts_sent", "Latest News updated. Alerts sent: {{count}}", { count: result?.notified || 0 }), 2800);
        log("Latest News saved and notifications sent.", result);
      } catch (e) {
        log("Save News failed:", e?.message || e);
        toast(t("hostadmin.news_save_failed", "Save failed"), e?.message || t("hostadmin.unknown_error", "Unknown error"), 3200);
        setSaveNewsButtonState("idle");
      } finally {
        newsSaveBusy = false;
        refreshSaveNewsAvailability();
      }
    });
  }


  if (el.btnCloseNews) {
    el.btnCloseNews.addEventListener("click", () => {
      el.newsPanel.style.display = "none";
    });
  }
}

function main() {
  bindHostAdminI18nRefresh_();
  bindUi();
  document.addEventListener("visibilitychange",()=>{
    if (!document.hidden && activeTicket && currentUser) { resetHostPdfStatus_();applyPdfButtonState(activeTicket);renderChips(activeTicket);scheduleHostPdfStatus_(0); }
  });

  onAuthStateChanged(auth, async (user) => {
    renderConnectedEmail_(user);

    // Not signed in → stop/redirect
    if (!user) {
      currentUser=null;activeTicketId=null;activeTicket=null;
      detachPdfWatcher_();renderVerifiedDriveAccess_(null);setButtonsEnabled(false);
      location.replace("/login.html");
      return;
    }
    // Signed in → boot
    try {
      await bootForUser(user);
    } catch (e) {
      log("Boot error:", e?.message || e);
      toast(t("hostadmin.toast.error", "Error"), e?.message || t("hostadmin.init_failed", "Failed to initialize Host Admin."), 3600);
    }
  });
}
document.addEventListener("DOMContentLoaded", main);
