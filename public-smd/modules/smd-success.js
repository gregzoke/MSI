import { requireSaveMyDateAuth } from "./smd-auth.js";
import { getSaveMyDateHostSummary } from "./smd-api.js";

function byId(id) {
  return document.getElementById(id);
}

function setText(id, value) {
  const el = byId(id);
  if (el) {
    el.textContent = value || "-";
  }
}

function setSummary(summary) {
  setText("smdSummaryYes", String(summary?.yes || 0));
  setText("smdSummaryNo", String(summary?.no || 0));
  setText("smdSummaryMaybe", String(summary?.maybe || 0));
  setText("smdSummaryTotal", String(summary?.total || 0));
}

function escapeHtml_(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatSmdAnswer_(answer) {
  const clean = String(answer || "").trim().toLowerCase();

  if (clean === "yes") return "Yes";
  if (clean === "no") return "No";
  if (clean === "maybe") return "Maybe";

  return clean ? clean.toUpperCase() : "-";
}

function renderLatestResponses(responses) {
  const wrap = byId("smdLatestResponses");
  if (!wrap) return;

  const list = Array.isArray(responses) ? responses : [];

  if (!list.length) {
    wrap.innerHTML = `<p class="smd-muted">No responses yet.</p>`;
    return;
  }

  const rows = list.map((r) => {
    const name = escapeHtml_(r?.name || "Guest");
    const email = escapeHtml_(r?.email || "");
    const answer = escapeHtml_(formatSmdAnswer_(r?.answer || ""));
    const note = escapeHtml_(r?.note || "");
    const createdAt = Number(r?.createdAt || 0);

    const dateText = createdAt
      ? escapeHtml_(new Date(createdAt).toLocaleString())
      : "";

    return `
      <tr>
        <td>${name}</td>
        <td>${email || "-"}</td>
        <td>${answer}</td>
        <td>${note || "-"}</td>
        <td>${dateText || "-"}</td>
      </tr>
    `;
  }).join("");

  wrap.innerHTML = `
    <div class="smd-table-wrap">
      <table class="smd-response-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Response</th>
            <th>Note</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function bindCopyButton() {
  const btn = byId("smdCopyShareLinkBtn");
  const input = byId("smdPublicShareUrl");

  if (!btn || !input) return;

  btn.addEventListener("click", async () => {
    const url = input.value || "";

    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);
      btn.textContent = "Copied";
      setTimeout(() => {
        btn.textContent = "Copy share link";
      }, 1800);
    } catch {
      input.select();
      document.execCommand("copy");
      btn.textContent = "Copied";
      setTimeout(() => {
        btn.textContent = "Copy share link";
      }, 1800);
    }
  });
}

async function initSuccessPage() {

  console.log("[SMD Success] smd-success.js loaded and initSuccessPage started");
  const params = new URLSearchParams(window.location.search);
  const orderId =
    params.get("order") ||
    sessionStorage.getItem("smdLastOrderId") ||
    "";
  console.log("[SMD Success] resolved orderId:", orderId);
  setText("smdSuccessOrderId", orderId || "-");

  if (!orderId) {
    setText("smdPaymentStatus", "Missing order ID.");
    return;
  }

  const user = await requireSaveMyDateAuth({ redirect: true });
  if (!user) return;

  try {
    setText("smdPaymentStatus", "Loading order...");

    const result = await getSaveMyDateHostSummary(orderId);
    console.log("[SMD Success] host summary result:", result);
    
    setText("smdPaymentStatus", result?.payment?.status || "unknown");

    const publicUrl = result?.publicPage?.url || "";
    const shareSection = byId("smdShareSection");
    const shareInput = byId("smdPublicShareUrl");

    if (publicUrl && shareSection && shareInput) {
      shareInput.value = publicUrl;
      shareSection.hidden = false;
    }

    const summarySection = byId("smdResponseSummarySection");
    if (summarySection) {
      summarySection.hidden = false;
    }

    setSummary(result?.responses?.summary || {});
    renderLatestResponses(result?.responses?.latest || []);
  } catch (err) {
    console.error("[SMD Success] load failed:", err);
    setText("smdPaymentStatus", err?.message || "Could not load order.");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  bindCopyButton();
  initSuccessPage();
});