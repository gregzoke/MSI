import { initPageLocale, t, language, displayStatus } from "/modules/portal-page-locale.js?v=20261105-i18n-1";
import { db, auth, appCheck } from "/modules/firebase-init.js";
import { getToken as getAppCheckToken } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";
import {
  ref,
  get,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import {
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

const el = {
  subtitle: document.getElementById("subtitle"),
  paymentDetails: document.getElementById("paymentDetails"),
  btnBackHost: document.getElementById("btnBackHost"),
  btnRefresh: document.getElementById("btnRefresh"),
  btnProceedPayment: document.getElementById("btnProceedPayment"),
  message: document.getElementById("message"),
};

let currentUser = null;
let activeTicketId = null;
let activeTicket = null;


const host = window.location.hostname || "";
const isLocalhost = host === "localhost" || host === "127.0.0.1";

const FUNCTIONS_BASE =
  isLocalhost || host.includes("myspecialinvitation-dev")
    ? "https://europe-west1-myspecialinvitation-dev.cloudfunctions.net"
    : "https://europe-west1-myspecialinvitation-1c8dd.cloudfunctions.net";

const CREATE_CHECKOUT_SESSION_URL =
  `${FUNCTIONS_BASE}/createTicketCheckoutSession`;


async function getAppCheckTokenSafe_() {
  try {
    if (!appCheck) return "";

    const result = await getAppCheckToken(appCheck, false);
    return result?.token || "";
  } catch (err) {
    console.warn("[payment] App Check token unavailable:", err);
    return "";
  }
}



function getUrlTicketId() {
  const p = new URLSearchParams(location.search);
  return String(p.get("ticket") || "").trim();
}

function safeStr(v) {
  return v == null ? "" : String(v);
}

function money(amount, currency = "EUR") {
  const n = Number(amount || 0);

  try {
    return new Intl.NumberFormat(language, {
      style: "currency",
      currency,
    }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

function row(label, value) {
  return `
    <div class="row">
      <div class="k">${escapeHtml(label)}</div>
      <div class="v">${escapeHtml(value)}</div>
    </div>
  `;
}

function escapeHtml(s) {
  return safeStr(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function computeNames(ticket) {
  const form = ticket?.form || {};

  const bride = safeStr(form.bride || form.Bride || form.BrideNm || "").trim();
  const groom = safeStr(form.groom || form.Groom || form.BridegrmNm || "").trim();

  if (bride && groom) return `${bride} & ${groom}`;

  return safeStr(
    form.name1 ||
    form.birthdayName ||
    form.name ||
    form.Name ||
    form.primaryName ||
    form.hostName ||
    form.companyName ||
    form.eventTitle ||
    ticket?.ownerEmail ||
    "—"
  ).trim();
}

async function loadTicket(ticketId) {
  const snap = await get(ref(db, `tickets/${ticketId}`));
  return snap.exists() ? snap.val() : null;
}

function renderTicket(ticketId, ticket) {
  const commercial = ticket?.commercial || {};
  const payment = ticket?.payment || {};
  const access = ticket?.access || {};

  const currency = safeStr(commercial.currency || payment.currency || "EUR") || "EUR";

  el.subtitle.textContent = t("details", {ticket: ticketId});

  const serviceAmount = Number(commercial.serviceAmount || commercial.digitalAmount || 0);
  const pdfQrUnitAmount = Number(commercial.pdfQrUnitAmount || commercial.ticketUnitAmount || 0);
  const pdfQrQuantity = Number(commercial.pdfQrQuantity || commercial.ticketQuantity || 0);
  const pdfQrAmount = Number(commercial.pdfQrAmount || commercial.ticketAmount || 0);

  el.paymentDetails.innerHTML = [
    row(t("ticket"), ticketId),
    row(t("invitation"), ticket?.invitationType || ticket?.form?.type || "—"),
    row(t("names"), computeNames(ticket)),
    row(t("access_status"), displayStatus(access.paymentStatus || "pending")),
    row(t("review_status"), displayStatus(payment.status || "not_started")),
    row(t("package"), displayStatus(commercial.packageKey || "digital_only")),
    row(t("digital"), money(serviceAmount, currency)),
    row(t("pdf_tickets"), `${pdfQrQuantity} × ${money(pdfQrUnitAmount, currency)} = ${money(pdfQrAmount, currency)}`),
    row(t("original"), money(commercial.originalAmount || 0, currency)),
    row(t("discount"), money(commercial.discountAmount || 0, currency)),
    row(t("final"), money(commercial.finalAmount || payment.amountDue || 0, currency)),
    row(t("currency"), currency),
    row(t("promo"), commercial.promoCode || "—"),
    row(t("sale_status"), displayStatus(commercial.saleStatus || "—")),
  ].join("");

   if (el.btnProceedPayment) {
  const accessStatus = String(ticket?.access?.paymentStatus || "pending").toLowerCase();
  const paymentStatus = String(ticket?.payment?.status || "").toLowerCase();
  const finalAmount = Number(ticket?.commercial?.finalAmount || ticket?.payment?.amountDue || 0);

  const alreadyPaid = accessStatus === "paid" || accessStatus === "gifted";
  const unavailable = alreadyPaid || !finalAmount || finalAmount <= 0;

  el.btnProceedPayment.disabled = unavailable;

  if (alreadyPaid) {
  el.btnProceedPayment.textContent = t("completed");
  } else if (paymentStatus === "review") {
    el.btnProceedPayment.textContent = t("review");
    el.btnProceedPayment.disabled = true;
  } else if (paymentStatus === "checkout_created") {
    el.btnProceedPayment.textContent = t("resume");
  } else {
    el.btnProceedPayment.textContent = t("proceed");
  }
}



  const accessStatus = String(access.paymentStatus || "pending").toLowerCase();
  const paymentStatus = String(payment.status || "not_started").toLowerCase();

  if (accessStatus === "paid") {
    el.message.textContent =
      t("paid_note");
  } else if (accessStatus === "gifted") {
    el.message.textContent =
      t("gift_note");
  } else if (paymentStatus === "review") {
    el.message.textContent =
      t("review_note");
  } else if (paymentStatus === "checkout_created") {
    el.message.textContent =
      t("resume_note");
  } else if (paymentStatus === "amount_mismatch") {
    el.message.textContent =
      t("mismatch");
  } else {
    el.message.textContent =
      t("pending_note");
  }
    }

async function refresh() {
  if (!activeTicketId) {
    el.message.textContent = t("missing");
    return;
  }

  el.message.textContent = t("loading");

  const ticket = await loadTicket(activeTicketId);

  if (!ticket) {
    el.message.textContent = t("not_found");
    return;
  }

  if (ticket.ownerUid !== currentUser?.uid) {
    el.message.textContent = t("owner");
    el.paymentDetails.innerHTML = "";
    return;
  }

  activeTicket = ticket;
  renderTicket(activeTicketId, ticket);
}


async function createCheckoutSession(ticketId) {
  if (!currentUser) throw new Error(t("signin"));

  const idToken = await currentUser.getIdToken();
  const appCheckToken = await getAppCheckTokenSafe_();

  if (!appCheckToken) {
    throw new Error(t("secure"));
  }

  const resp = await fetch(CREATE_CHECKOUT_SESSION_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${idToken}`,
      "X-Firebase-AppCheck": appCheckToken,
    },
    body: JSON.stringify({ ticketId }),
  });

  const out = await resp.json().catch(() => ({}));

  if (!resp.ok) {
    throw new Error(out?.error || `createTicketCheckoutSession failed (${resp.status})`);
  }

  if (!out?.url) {
    throw new Error(t("pay_error"));
  }

  return out;
}







function bindUi() {
  el.btnBackHost?.addEventListener("click", () => {
    const ticket = activeTicketId ? `?ticket=${encodeURIComponent(activeTicketId)}` : "";
    window.location.assign(`/admin/hostadmin.html${ticket}`);
  });

  el.btnRefresh?.addEventListener("click", refresh);

el.btnProceedPayment?.addEventListener("click", async () => {
  if (!activeTicketId) {
    el.message.textContent = t("missing");
    return;
  }

  try {
    el.btnProceedPayment.disabled = true;
    el.btnProceedPayment.textContent = t("checkout");
    el.message.textContent = t("checkout");

    const out = await createCheckoutSession(activeTicketId);

    window.location.assign(out.url);
  } catch (err) {
    console.error("[payment] Checkout failed:", err);
    el.message.textContent = err?.message === t("secure") ? t("secure") : t("pay_error");
    el.btnProceedPayment.disabled = false;
    el.btnProceedPayment.textContent = t("proceed");
  }
});


}

async function main() {
  await initPageLocale();
  bindUi();

  activeTicketId = getUrlTicketId();

  if (!activeTicketId) {
    el.subtitle.textContent = t("missing");
    el.message.textContent = t("open_admin");
    return;
  }

  onAuthStateChanged(auth, async (user) => {
    currentUser = user;

    if (!user) {
      const returnTo = `${location.pathname}${location.search}`;
      window.location.assign(`/login.html?return=${encodeURIComponent(returnTo)}`);
      return;
    }

    try {
      await refresh();
    } catch (err) {
      console.error("[payment] Ticket load failed:", err);
      el.message.textContent = t("load_payment");
    }
  });
}

document.addEventListener("DOMContentLoaded", main);