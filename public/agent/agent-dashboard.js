import { initPageLocale, t, language, displayStatus } from "/modules/portal-page-locale.js?v=20261105-i18n-1";

import { db } from "/modules/firebase-init.js";
import { ref, get } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
//import { getAgentAccessContext, formatDate, formatMoney } from "/agent/agent-access.js";
import { getAgentAccessContext, formatDate, formatMoney } from "/agent/agent-access.js?v=20261105-i18n-1";  // version change to surpass cache

console.log("[AGENT-DASHBOARD] VERSION = 2026-04-24-b");

const els = {
  accessMessage: document.getElementById("accessMessage"),
  dashboardShell: document.getElementById("dashboardShell"),
  agentName: document.getElementById("agentName"),
  agentEmail: document.getElementById("agentEmail"),
  agentId: document.getElementById("agentId"),
  agentStatus: document.getElementById("agentStatus"),
  validFrom: document.getElementById("validFrom"),
  validTo: document.getElementById("validTo"),
  codesList: document.getElementById("codesList"),
  totalPurchases: document.getElementById("totalPurchases"),
  totalDiscountGranted: document.getElementById("totalDiscountGranted"),
  totalRevenueGenerated: document.getElementById("totalRevenueGenerated"),
  totalCommissionEarned: document.getElementById("totalCommissionEarned"),
  recentSalesBody: document.getElementById("recentSalesBody")
};

function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function showMessage(text, type = "error") {
  els.accessMessage.textContent = text;
  els.accessMessage.className = `message ${type}`;
  els.accessMessage.classList.remove("hidden");
}

function clearMessage() {
  els.accessMessage.textContent = "";
  els.accessMessage.className = "message hidden";
}

// Render the dashboard profile header using account data first,
// then fall back to derived agent scope metadata when needed.
function renderProfile(ctx) {
  const fullName =
    [ctx.profile?.firstname, ctx.profile?.lastname].filter(Boolean).join(" ").trim() ||
    ctx.account?.displayName ||
    ctx.user?.displayName ||
    t("unnamed");

  els.agentName.textContent = fullName;
  els.agentEmail.textContent = ctx.profile?.email || ctx.user?.email || "-";
  const derivedAgentScope =
  (ctx.scopes || []).find((s) => String(s.kind || "").toLowerCase() === "agent") || null;

els.agentId.textContent =
  ctx.account?.agentId ||
  derivedAgentScope?.meta?.agentId ||
  derivedAgentScope?.targetId ||
  "-";

  const normalizedStatus = String(ctx.status || "inactive").toLowerCase();
  els.agentStatus.innerHTML = `<span class="badge ${escapeHtml(normalizedStatus)}">${escapeHtml(displayStatus(normalizedStatus))}</span>`;

  els.validFrom.textContent = formatDate(ctx.validFrom, language);
  els.validTo.textContent = formatDate(ctx.validTo, language);
}

// Load assigned promo codes from agentAccounts first,
// then fall back to promoCodes ownership if assignedCodes is missing.
async function loadAssignedCodes(ctx) {
  const assignedCodesObj = ctx.account?.assignedCodes || {};
  let codeKeys = Object.keys(assignedCodesObj);

  const derivedAgentScope =
    (ctx.scopes || []).find((s) => String(s.kind || "").toLowerCase() === "agent") || null;

  const effectiveAgentId =
    ctx.account?.agentId ||
    derivedAgentScope?.meta?.agentId ||
    derivedAgentScope?.targetId ||
    null;

  // Fallback: infer codes from promoCodes owned by this agent
  if (!codeKeys.length) {
    const promoSnap = await get(ref(db, "promoCodes"));
    const promoObj = promoSnap.exists() ? promoSnap.val() : {};

    codeKeys = Object.entries(promoObj)
      .filter(([code, row]) => {
        const rowAgentUid = String(row?.agentUid || "").trim();
        const rowAgentId = String(row?.agentId || "").trim();

        return (
          rowAgentUid === ctx.user.uid ||
          (effectiveAgentId && rowAgentId === effectiveAgentId)
        );
      })
      .map(([code]) => code);
  }

  if (!codeKeys.length) {
    els.codesList.innerHTML = `<div>${escapeHtml(t("no_codes"))}</div>`;
    return;
  }

  const results = await Promise.all(
    codeKeys.map(async (code) => {
      const snap = await get(ref(db, `promoCodes/${code}`));
      return { code, data: snap.exists() ? snap.val() : null };
    })
  );

  els.codesList.innerHTML = results
    .map(({ code, data }) => {
      const percentOff = data?.discountPercent ?? data?.percentOff ?? 0;
      const status = data?.status || "unknown";
      const validTo = data?.validTo ? formatDate(data.validTo, language) : "-";

      return `
        <div>
          <strong>${escapeHtml(code)}</strong><br>
          <span class="muted">${escapeHtml(t("discount"))}</span> ${escapeHtml(percentOff)}%<br>
          <span class="muted">${escapeHtml(t("status"))}</span> ${escapeHtml(displayStatus(status))}<br>
          <span class="muted">${escapeHtml(t("to"))}</span> ${escapeHtml(validTo)}
        </div>
      `;
    })
    .join("");
}

// Load accrued agent sales from agentSalesByUid/{uid}, compute dashboard totals,
// and render the recent sales table.
async function loadSales(ctx) {
  // MVP-friendly path:
  // agentSalesByUid/{uid}/{saleId}
  const snap = await get(ref(db, `agentSalesByUid/${ctx.user.uid}`));

  console.log("[AGENT-DASHBOARD] sales path:", `agentSalesByUid/${ctx.user.uid}`);
  console.log("[AGENT-DASHBOARD] sales exists:", snap.exists());
  console.log("[AGENT-DASHBOARD] sales raw:", snap.val());

  const salesObj = snap.exists() ? snap.val() : {};
  const sales = Object.entries(salesObj).map(([saleId, item]) => ({
    saleId,
    ...item
  }));

  sales.sort((a, b) => Number(b.purchasedAt || 0) - Number(a.purchasedAt || 0));

  const currency = sales[0]?.currency || "CHF";

  const totalPurchases = sales.length;
  const totalDiscountGranted = sales.reduce(
    (sum, item) => sum + Number(item.discountAmount || 0),
    0
  );
  const totalRevenueGenerated = sales.reduce(
    (sum, item) => sum + Number(item.finalAmount || 0),
    0
  );
  const totalCommissionEarned = sales.reduce(
    (sum, item) => sum + Number(item.commissionAmount || 0),
    0
  );

  els.totalPurchases.textContent = String(totalPurchases);
  els.totalDiscountGranted.textContent = formatMoney(totalDiscountGranted, currency);
  els.totalRevenueGenerated.textContent = formatMoney(totalRevenueGenerated, currency);
  els.totalCommissionEarned.textContent = formatMoney(totalCommissionEarned, currency);

  if (!sales.length) {
    els.recentSalesBody.innerHTML = `
      <tr>
        <td colspan="8" class="muted">${escapeHtml(t("no_sales"))}</td>
      </tr>
    `;
    return;
  }

  els.recentSalesBody.innerHTML = sales
    .slice(0, 20)
    .map((item) => {
      const purchasedAt = item.purchasedAt
        ? new Date(Number(item.purchasedAt)).toLocaleString(language)
        : "-";

      return `
        <tr>
          <td>${escapeHtml(purchasedAt)}</td>
          <td>${escapeHtml(item.ticketId || "-")}</td>
          <td>${escapeHtml(item.buyerEmail || "-")}</td>
          <td>${escapeHtml(item.invitationType || "-")}</td>
          <td>${escapeHtml(item.promoCode || "-")}</td>
          <td>${escapeHtml(formatMoney(item.finalAmount || 0, item.currency || currency))}</td>
          <td>${escapeHtml(formatMoney(item.commissionAmount || 0, item.currency || currency))}</td>
          <td>${escapeHtml(displayStatus(item.paymentStatus || item.status || "-"))}</td>
        </tr>
      `;
    })
    .join("");
}

// Load agent access context, render the profile, then load promo codes and accrued sales.
// Load agent access context, render the profile, then load promo codes and accrued sales.
async function initDashboard() {
  await initPageLocale();
  console.log("[AGENT-DASHBOARD] initDashboard start");

  try {
    const ctx = await getAgentAccessContext();
    console.log("[AGENT-DASHBOARD] ctx:", ctx);

    renderProfile(ctx);
    console.log("[AGENT-DASHBOARD] profile rendered");

    if (ctx.blocked) {
      showMessage(
        t("blocked"),
        "error"
      );
      return;
    }

    clearMessage();
    els.dashboardShell.classList.remove("hidden");

    try {
      await loadAssignedCodes(ctx);
      console.log("[AGENT-DASHBOARD] assigned codes loaded");
    } catch (error) {
      console.error("[AGENT-DASHBOARD] loadAssignedCodes failed:", error);
      els.codesList.innerHTML = `<div class="muted">${escapeHtml(t("codes_error"))}</div>`;
    }

    try {
      await loadSales(ctx);
      console.log("[AGENT-DASHBOARD] sales loaded");
    } catch (error) {
      console.error("[AGENT-DASHBOARD] loadSales failed:", error);
      els.recentSalesBody.innerHTML = `
        <tr>
          <td colspan="8" class="muted">${escapeHtml(t("sales_error"))}</td>
        </tr>
      `;
    }
  } catch (error) {
    console.error("[AGENT-DASHBOARD] initDashboard failed:", error);
    showMessage(t(error?.portalCopyKey || "dashboard_error"), "error");
  }
}

// Start the dashboard whether the script loads before or after DOMContentLoaded.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initDashboard, { once: true });
} else {
  initDashboard();
}