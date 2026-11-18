// /invite/msi-recipient-overlay.js
(function () {
  const p = new URLSearchParams(window.location.search);

  // Only act in PDF mode and only when opened directly (not inside the invite iframe)
  const isPdf = (p.get("pdf") || "").trim() === "1";
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  if (!isPdf || inIframe) return;

  const guestName = (p.get("guestName") || "").trim();
  const hostName  = (p.get("hostName") || "").trim();
  const eventType = (p.get("eventType") || "").trim();
  const ticket    = (p.get("ticket") || "").trim();
  const token     = (p.get("token") || "").trim();

  // Optional: passed by backend to avoid storage.googleapis.com origin confusion
  const appOrigin = (p.get("appOrigin") || "https://myspecialinvitation.com").trim();

 // Recipient lines
const elGuestName = document.getElementById("msiGuestName");       // <-- visible line
const elGuests    = document.getElementById("msiSpecialGuests");   // <-- optional extra line
const elTo        = document.getElementById("msiToLine");

if (elGuestName) {
  elGuestName.textContent = guestName || "General Invitation";
}
if (elGuests) {
  elGuests.textContent = guestName ? `Special Guest(s): ${guestName}` : `Special Guest(s):`;
}
if (elTo) {
  const toRight = [hostName, eventType].filter(Boolean).join(" • ");
  elTo.textContent = toRight ? `To: ${toRight}` : `To:`;
}

  // QR payload (Option B: URL payload for later app parsing)
  // opens online invite, includes ticketId, token, invitee name
  const qrTarget = new URL(appOrigin.replace(/\/+$/, "") + "/invite/prvt-invite.html");
  if (ticket) qrTarget.searchParams.set("ticket", ticket);
  if (token)  qrTarget.searchParams.set("token", token);
  if (guestName) qrTarget.searchParams.set("guest", guestName);

  const qrImg = document.getElementById("msiQrImg");
  const qrTxt = document.getElementById("msiQrTarget");

  if (qrImg) {
    qrImg.src =
      "https://quickchart.io/qr?text=" +
      encodeURIComponent(qrTarget.toString()) +
      "&size=220&format=png&margin=1";
  }

  if (qrTxt) qrTxt.textContent = qrTarget.toString();

  const elGuestSpan = document.getElementById("msiGuestName");
if (elGuestSpan) elGuestSpan.textContent = guestName || "General Invitation";

// Signal to Puppeteer that overlay ran and attempted to set QR src.
window.__MSI_OVERLAY_READY__ = true;

const img = document.getElementById("msiQrImg");
window.__MSI_QR_SRC__ = img ? (img.getAttribute("src") || "") : "";

})();
