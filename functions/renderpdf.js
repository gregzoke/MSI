// functions/renderpdf.js
console.log("[BUILD] renderpdf.js renderPdfFromUrl 2026-01-25 v5-deterministic");

const chromium = require("@sparticuz/chromium");
const puppeteer = require("puppeteer-core");

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function launchBrowser() {
  return puppeteer.launch({
    args: chromium.args,
    defaultViewport: chromium.defaultViewport,
    executablePath: await chromium.executablePath(),
    headless: chromium.headless,
  });
}

// renderpdf.js (or wherever you keep Puppeteer renderer)

async function renderPdfFromUrl_v5(url) {
  console.log("[BUILD] renderpdf.js renderPdfFromUrl_v5 2026-01-25 v5-overlay+qr-fallback");

  const browser = await launchBrowser();
  let page;

  try {
    page = await browser.newPage();
    page.setDefaultTimeout(90000);

    // ---- Instrumentation (safe) ----
    const urlStr = String(url || "");
    console.log(
      "[PDF v5] goto_arg_has_token:",
      urlStr.includes("token="),
      "goto_arg_redacted:",
      urlStr.replace(/token=[^&]+/i, "token=REDACTED")
    );

    page.on("console", (msg) => console.log("[PAGE console]", msg.text()));
    page.on("pageerror", (err) => console.log("[PAGE error]", err.message));
    page.on("requestfailed", (req) => {
      const f = req.failure();
      console.log("[REQ failed]", req.url(), f?.errorText || "");
    });
    page.on("response", (res) => {
      const u = res.url();
      if (u.includes("msi-recipient-overlay.js") || u.includes("quickchart.io/qr") || u.includes("api.qrserver.com")) {
        console.log("[RES]", res.status(), u);
      }
    });

    // ---- Navigate once ----
    const resp = await page.goto(urlStr, { waitUntil: "domcontentloaded", timeout: 90000 });

    // CSP header visibility (if any)
    const headers = resp ? resp.headers() : {};
    console.log("[PDF v5] CSP:", headers["content-security-policy"] || "(none)");

    // ---- Force PDF mode layout visibility (template-safe) ----
    await page.evaluate(() => {
      try {
        const p = new URLSearchParams(location.search);
        const pdfFlag = (p.get("pdf") || "").trim().toLowerCase();
        if (pdfFlag === "1" || pdfFlag === "true") document.body.classList.add("msi-pdf");

        const sec2 = document.getElementById("section2");
        if (sec2) sec2.style.display = "block";
        const rb = document.getElementById("msiRecipientBlock");
        if (rb) rb.style.display = "block";
      } catch {}
    });

    // ---- Wait for page complete (avoid networkidle0 hanging) ----
    await page.waitForFunction(() => document.readyState === "complete", { timeout: 20000 });

    // ---- Ensure overlay script is present (do nothing if already present) ----
    await page.evaluate(() => {
      const already = Array.from(document.scripts || []).some(s =>
        (s.src || "").includes("/invite/msi-recipient-overlay.js")
      );
      if (!already) {
        const s = document.createElement("script");
        s.src = "https://www.myspecialinvitation.com/invite/msi-recipient-overlay.js";
        s.defer = true;
        document.body.appendChild(s);
      }
    });

    // ---- Deterministic "overlay executed" wait (NO dependency on QR image loading) ----
    await page.waitForFunction(() => {
      const g = document.getElementById("msiSpecialGuests");
      const q = document.getElementById("msiQrTarget");
      const gt = (g ? (g.textContent || "").trim() : "");
      const qt = (q ? (q.textContent || "").trim() : "");
      return gt.length > 0 || qt.length > 0;
    }, { timeout: 12000 });

    // ---- Best-effort QR readiness + fallback (never fail the PDF just because QR is slow) ----
    let qrReady = false;

    // 1) quick attempt: QR image loaded
    try {
      await page.waitForFunction(() => {
        const img = document.getElementById("msiQrImg");
        return !!img && img.complete && img.naturalWidth > 0;
      }, { timeout: 5000 });
      qrReady = true;
    } catch {
      // 2) fallback: if QR target exists, set QR image to alternate provider
      await page.evaluate(() => {
        const img = document.getElementById("msiQrImg");
        const txt = document.getElementById("msiQrTarget");
        const target = txt ? (txt.textContent || "").trim() : "";
        if (img && target) {
          img.setAttribute(
            "src",
            "https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=" + encodeURIComponent(target)
          );
        }
      });

      // best-effort load after fallback
      try {
        await page.waitForFunction(() => {
          const img = document.getElementById("msiQrImg");
          return !!img && img.complete && img.naturalWidth > 0;
        }, { timeout: 7000 });
        qrReady = true;
      } catch {
        // still non-fatal
      }
    }

    console.log("[PDF v5] qrReady:", qrReady);
    console.log("[PDF v5] page.url():", page.url());

    // ---- Debug snapshot values (safe) ----
    const debugState = await page.evaluate(() => {
      const sec2 = document.getElementById("section2");
      const rec  = document.getElementById("msiRecipientBlock");
      const qr   = document.getElementById("msiQrImg");
      const guests = document.getElementById("msiSpecialGuests");
      const qrTxt  = document.getElementById("msiQrTarget");

      return {
        href: location.href,
        search: location.search,
        readyState: document.readyState,
        section2_exists: !!sec2,
        section2_display: sec2 ? getComputedStyle(sec2).display : null,
        recipient_exists: !!rec,
        recipient_display: rec ? getComputedStyle(rec).display : null,
        guests_text: guests ? (guests.textContent || "").trim() : null,
        qr_src: qr ? qr.getAttribute("src") : null,
        qr_target: qrTxt ? (qrTxt.textContent || "").trim() : null,
        qr_complete: qr ? qr.complete : null,
        qr_nw: qr ? qr.naturalWidth : null,
      };
    });
    console.log("[PDF v5] state:", debugState);

    // ---- Render PDF ----
    let pdfRaw;
    try {
      pdfRaw = await page.pdf({
        format: "A4",
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: "10mm", right: "10mm", bottom: "10mm", left: "10mm" },
      });
    } catch (e) {
      console.log("[PDF v5] page.pdf threw:", e?.message || String(e));
      throw e;
    }

    // Normalize return type deterministically
    let pdfBuffer;
    if (Buffer.isBuffer(pdfRaw)) {
      pdfBuffer = pdfRaw;
    } else if (pdfRaw instanceof Uint8Array) {
      pdfBuffer = Buffer.from(pdfRaw);
    } else if (pdfRaw instanceof ArrayBuffer) {
      pdfBuffer = Buffer.from(pdfRaw);
    } else if (ArrayBuffer.isView(pdfRaw)) {
      pdfBuffer = Buffer.from(pdfRaw.buffer, pdfRaw.byteOffset, pdfRaw.byteLength);
    } else {
      console.log("[PDF v5] page.pdf returned unexpected type:", typeof pdfRaw, pdfRaw?.constructor?.name);
      throw new Error("renderPdfFromUrl_v5 did not return bytes (unexpected page.pdf return type)");
    }

    if (!pdfBuffer || pdfBuffer.length < 1000) {
      console.log("[PDF v5] PDF buffer too small:", pdfBuffer ? pdfBuffer.length : null);
      throw new Error("renderPdfFromUrl_v5 returned empty/too-small PDF bytes");
    }

    return pdfBuffer;
  } finally {
    try { if (page) await page.close(); } catch {}
    try { await browser.close(); } catch {}
  }
}

module.exports = { renderPdfFromUrl_v5 };
