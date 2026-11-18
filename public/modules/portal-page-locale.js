const fallback = {
  "payment": "MSI Payment",
  "loading": "Loading…",
  "refresh": "Refresh Status",
  "proceed": "Proceed to Payment",
  "resume": "Resume Payment",
  "completed": "Payment completed",
  "review": "Payment under review",
  "details": "Payment details for {{ticket}}",
  "invitation": "Invitation",
  "names": "Names",
  "access_status": "Access payment status",
  "review_status": "Payment review status",
  "package": "Package",
  "digital": "Digital invitation",
  "pdf_tickets": "PDF/QR tickets",
  "original": "Original amount",
  "discount": "Discount",
  "final": "Final amount",
  "currency": "Currency",
  "sale_status": "Agent sale status",
  "paid_note": "Payment confirmed. Any eligible agent commission should already have accrued.",
  "review_note": "MSI is reviewing this payment. The ticket stays pending until confirmation.",
  "resume_note": "Complete checkout to confirm payment.",
  "mismatch": "The paid amount differs from the expected amount. MSI must review the payment.",
  "pending_note": "Payment is pending. You can proceed to payment from this page.",
  "owner": "You are not the owner of this ticket.",
  "signin": "Please sign in first.",
  "secure": "Secure validation is not ready. Refresh and try again.",
  "checkout": "Preparing secure checkout…",
  "pay_error": "Unable to start payment.",
  "open_admin": "Open this page from Host Admin.",
  "load_payment": "Failed to load payment details.",
  "request": "MSI Agent Promo Request",
  "request_intro": "Request an MSI agent promo code. MSI reviews requests manually and will contact you if approved.",
  "full_name": "Full Name",
  "phone": "Phone / WhatsApp",
  "company": "Company / Organization",
  "focus": "Promotion Focus",
  "choose": "Select one",
  "both": "Both",
  "payout": "Preferred Payout Affiliate",
  "payout_note": "Current MSI reference payout currency: EUR.",
  "why": "Why do you want to become an MSI agent?",
  "terms": "terms and conditions",
  "submit": "Submit Request",
  "required": "Please complete all required fields.",
  "accept": "Please accept the request terms.",
  "submitting": "Submitting request…",
  "submitted": "Your request was received. MSI will review it and contact you if approved.",
  "request_error": "Could not submit request.",
  "dashboard": "Agent Dashboard",
  "dashboard_intro": "Your assigned codes, activity, and current status.",
  "ordering": "Go to Invitation Ordering",
  "profile": "Agent Profile",
  "agent_id": "Agent ID",
  "status": "Status",
  "from": "Valid From",
  "to": "Valid To",
  "codes": "Assigned Promo Codes",
  "no_codes": "No codes assigned yet.",
  "purchases": "Total Purchases",
  "discount_total": "Total Discount Granted",
  "revenue": "Total Revenue Generated",
  "commission_total": "Total Commission Earned",
  "recent": "Recent Purchases",
  "buyer": "Buyer",
  "commission": "Commission",
  "no_sales": "No purchase data yet.",
  "unnamed": "Unnamed Agent",
  "blocked": "This agent account is blocked or expired. Dashboard data is available after reactivation.",
  "agent_only": "This page is available only for agent or admin users.",
  "dashboard_error": "Unable to load the Agent Dashboard.",
  "codes_error": "Could not load assigned codes.",
  "sales_error": "Could not load purchase data.",
  "consent": "I confirm that the information provided is accurate, I have read and accept the {{terms}}, I understand that MSI reviews agent applications manually, that promo code issuance is not guaranteed, and that payouts or commissions apply only to eligible paid sales under MSI rules. *",
  "active": "Active",
  "inactive": "Inactive",
  "blocked_status": "Blocked",
  "revoked": "Revoked",
  "digital_only": "Digital only",
  "back": "Back to Host Admin",
  "email": "Email",
  "country": "Country",
  "private": "Private Invitations",
  "corporate": "Corporate Invitations",
  "name": "Name",
  "date": "Date",
  "ticket": "Ticket",
  "type": "Type",
  "promo": "Promo Code",
  "gift_note": "This ticket is gifted and does not require payment.",
  "missing": "Missing ticket id.",
  "not_found": "Ticket not found.",
  "paid": "Paid",
  "gifted": "Gifted",
  "pending": "pending",
  "expired": "Expired",
  "refunded": "Refunded",
  "cancelled": "Cancelled",
  "not_started": "Not started",
  "unknown": "Unknown"
};
const supported = new Set(["en","it","fr","es","de","ja","ru","sw","zh","ar","he"]);
let locale = {};
export let language = "en";

export function t(key, values = {}) {
  const message = locale["portalPages." + key] || fallback[key] || key;
  return message.replace(/\{\{(\w+)\}\}/g, (token, name) => values[name] ?? token);
}

export function displayStatus(value) {
  const key = String(value ?? "").trim().toLowerCase();
  const labels = {active:"active",inactive:"inactive",blocked:"blocked_status",revoked:"revoked",
    expired:"expired",unknown:"unknown",paid:"paid",gifted:"gifted",pending:"pending",
    refunded:"refunded",cancelled:"cancelled",review:"review",not_started:"not_started",
    checkout_created:"resume",amount_mismatch:"mismatch",digital_only:"digital_only"};
  return Object.hasOwn(labels,key) ? t(labels[key]) : value;
}

export async function initPageLocale() {
  const query = new URLSearchParams(location.search);
  let saved;
  try { saved = localStorage.getItem("i18nextLng"); } catch {}
  for (const candidate of [query.get("lng"), query.get("lang"), saved, ...(navigator.languages || [navigator.language])]) {
    const code = String(candidate || "").toLowerCase().split(/[-_]/)[0];
    if (supported.has(code)) { language = code; break; }
  }
  if (language !== "en") {
    try {
      const response = await fetch(`/locales/${language}.json?v=20261105-i18n-1`);
      if (!response.ok) throw new Error(`Locale request failed (${response.status})`);
      locale = await response.json();
    } catch (error) {
      console.warn("[portal-locale]", error);
      language = "en";
    }
  }
  document.documentElement.lang = language;
  document.documentElement.dir = ["ar","he"].includes(language) ? "rtl" : "ltr";
  for (const element of document.querySelectorAll("[data-portal-copy]")) {
    element.textContent = t(element.dataset.portalCopy) + (element.dataset.portalSuffix || "");
  }
  const consent = document.querySelector("[data-portal-consent]");
  const terms = consent?.querySelector("a");
  if (terms) {
    const [before, after] = t("consent").split("{{terms}}");
    terms.textContent = t("terms");
    consent.replaceChildren(before, terms, after);
  }
}
