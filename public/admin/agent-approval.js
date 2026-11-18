// Review one agent promo request from the admin page.
// Loads request details from RTDB, then calls reviewAgentPromoRequest callable
// for approve, reject, or reviewing actions.

console.log("[AGENT-APPROVAL] VERSION = 2026-05-10-a");

import { auth, db } from "/modules/firebase-init.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { ref, get } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-functions.js";

const functions = getFunctions(undefined, "europe-west1");
const reviewAgentPromoRequest = httpsCallable(functions, "reviewAgentPromoRequest");
const getAgentPromoRequest = httpsCallable(functions, "getAgentPromoRequest");

const els = {
  requestId: document.getElementById("requestId"),
  loadBtn: document.getElementById("loadBtn"),
  approvalShell: document.getElementById("approvalShell"),
  topMessage: document.getElementById("topMessage"),
  actionMessage: document.getElementById("actionMessage"),

  req_requestId: document.getElementById("req_requestId"),
  req_status: document.getElementById("req_status"),
  req_fullName: document.getElementById("req_fullName"),
  req_email: document.getElementById("req_email"),
  req_phone: document.getElementById("req_phone"),
  req_country: document.getElementById("req_country"),
  req_companyName: document.getElementById("req_companyName"),
  req_audience: document.getElementById("req_audience"),
  req_payoutAffiliate: document.getElementById("req_payoutAffiliate"),
  req_payoutCurrency: document.getElementById("req_payoutCurrency"),
  req_requestedAt: document.getElementById("req_requestedAt"),
  req_note: document.getElementById("req_note"),

  uid: document.getElementById("uid"),
  agentId: document.getElementById("agentId"),
  promoCode: document.getElementById("promoCode"),
  discountPercent: document.getElementById("discountPercent"),
  commissionPercent: document.getElementById("commissionPercent"),
  maxUses: document.getElementById("maxUses"),
  validFrom: document.getElementById("validFrom"),
  validTo: document.getElementById("validTo"),
  payoutAffiliate: document.getElementById("payoutAffiliate"),
  payoutCurrency: document.getElementById("payoutCurrency"),
  reviewNote: document.getElementById("reviewNote"),

  approveBtn: document.getElementById("approveBtn"),
  reviewingBtn: document.getElementById("reviewingBtn"),
  rejectBtn: document.getElementById("rejectBtn")
};

let currentUser = null;
let currentRequestId = "";
let currentRequestRow = null;

function setMessage(el, text, type = "") {
  el.textContent = text;
  el.className = `message ${type}`.trim();
}

function formatDate(ms) {
  const n = Number(ms || 0);
  if (!n) return "-";
  try {
    return new Date(n).toLocaleString();
  } catch {
    return "-";
  }
}

function fillSummary(requestId, row) {
  els.req_requestId.textContent = requestId || "-";
  els.req_status.textContent = row?.status || "-";
  els.req_fullName.textContent = row?.fullName || "-";
  els.req_email.textContent = row?.email || "-";
  els.req_phone.textContent = row?.phone || "-";
  els.req_country.textContent = row?.country || "-";
  els.req_companyName.textContent = row?.companyName || "-";
  els.req_audience.textContent = row?.audience || "-";
  els.req_payoutAffiliate.textContent = row?.payoutAffiliate || "-";
  els.req_payoutCurrency.textContent = row?.payoutCurrency || "-";
  els.req_requestedAt.textContent = formatDate(row?.requestedAt);
  els.req_note.textContent = row?.note || "-";
}

function primeApprovalInputs(row) {
  els.payoutAffiliate.value = row?.payoutAffiliate || "";
  els.payoutCurrency.value = row?.payoutCurrency || "EUR";
  if (!els.reviewNote.value.trim()) {
    els.reviewNote.value = "Approved by MSI admin.";
  }
}

function buildApprovalPayload(action) {
  return {
    action,
    requestId: currentRequestId,
    uid: els.uid.value.trim(),
    agentId: els.agentId.value.trim(),
    promoCode: els.promoCode.value.trim(),
    discountPercent: Number(els.discountPercent.value || 0),
    commissionPercent: Number(els.commissionPercent.value || 0),
    maxUses: Number(els.maxUses.value || 100),
    validFrom: Number(els.validFrom.value || 0),
    validTo: Number(els.validTo.value || 0),
    payoutAffiliate: els.payoutAffiliate.value.trim(),
    payoutCurrency: els.payoutCurrency.value.trim().toUpperCase(),
    reviewNote: els.reviewNote.value.trim()
  };
}

async function ensureSignedIn() {
  return new Promise((resolve, reject) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      if (!user) {
        reject(new Error("You must sign in first."));
        return;
      }
      currentUser = user;
      resolve(user);
    });
  });
}

// Load one request through the backend callable so admin review is not blocked by RTDB rules.
async function loadRequest() {
  setMessage(els.topMessage, "");
  setMessage(els.actionMessage, "");

  const requestId = els.requestId.value.trim();
  if (!requestId) {
    setMessage(els.topMessage, "Request ID is required.", "error");
    return;
  }

  try {
    await ensureSignedIn();

    const res = await getAgentPromoRequest({ requestId });
    const row = res?.data?.request || null;

    if (!row) {
      setMessage(els.topMessage, "Request not found.", "error");
      els.approvalShell.classList.add("hidden");
      return;
    }

    currentRequestId = requestId;
    currentRequestRow = row;

    fillSummary(requestId, currentRequestRow);
    primeApprovalInputs(currentRequestRow);
    els.approvalShell.classList.remove("hidden");

    setMessage(els.topMessage, "Request loaded.", "success");
    console.log("[AGENT-APPROVAL] loaded request:", requestId, currentRequestRow);
  } catch (err) {
    console.error("[AGENT-APPROVAL] loadRequest failed:", err);
    setMessage(
      els.topMessage,
      err?.message || err?.details || "Could not load request.",
      "error"
    );
  }
}

function requireLoadedRequest() {
  if (!currentRequestId || !currentRequestRow) {
    throw new Error("Load a request first.");
  }
}

// Call the backend approval/review callable with one action.
async function submitReview(action) {
  setMessage(els.actionMessage, "");

  try {
    await ensureSignedIn();
    requireLoadedRequest();

    let payload;

    if (action === "approve") {
      payload = buildApprovalPayload("approve");
      if (!payload.uid) throw new Error("Applicant UID is required.");
      if (!payload.agentId) throw new Error("Agent ID is required.");
      if (!payload.promoCode) throw new Error("Promo Code is required.");
      if (!(payload.discountPercent > 0)) throw new Error("Discount Percent must be greater than 0.");
      if (!(payload.commissionPercent > 0)) throw new Error("Commission Percent must be greater than 0.");
      if (!payload.validFrom || !payload.validTo || payload.validTo <= payload.validFrom) {
        throw new Error("Valid From and Valid To must define a valid range.");
      }
      if (!payload.payoutAffiliate) throw new Error("Preferred Payout Affiliate is required.");
    } else if (action === "reviewing") {
      payload = {
        action: "reviewing",
        requestId: currentRequestId,
        reviewNote: els.reviewNote.value.trim() || "Marked for review."
      };
    } else {
      payload = {
        action: "reject",
        requestId: currentRequestId,
        reviewNote: els.reviewNote.value.trim() || "Rejected by MSI admin."
      };
    }

    const res = await reviewAgentPromoRequest(payload);
    console.log("[AGENT-APPROVAL] reviewAgentPromoRequest:", res.data);

    setMessage(
      els.actionMessage,
      action === "approve"
        ? "Request approved successfully."
        : action === "reviewing"
          ? "Request marked reviewing."
          : "Request rejected successfully.",
      "success"
    );

    await loadRequest();
  } catch (err) {
    console.error("[AGENT-APPROVAL] submitReview failed:", err);
    setMessage(
      els.actionMessage,
      err?.message || err?.details || "Could not complete admin action.",
      "error"
    );
  }
}

els.loadBtn.addEventListener("click", loadRequest);
els.approveBtn.addEventListener("click", () => submitReview("approve"));
els.reviewingBtn.addEventListener("click", () => submitReview("reviewing"));
els.rejectBtn.addEventListener("click", () => submitReview("reject"));