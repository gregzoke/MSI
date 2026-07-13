// public-smd/modules/smd-preview.js

import { getSelectedTemplate } from "./smd-template-picker.js";

import {
  smdT,
  getSmdLang
} from "./smd-i18n.js";

//const FIXED_LABEL = "Formal Invitation to follow.";

let renderSeq = 0;

function byId(id) {
  return document.getElementById(id);
}



function smdEscapeCssUrl_(value) {
  return String(value || "")
    .trim()
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "");
}

function getSmdTemplateBackgroundUrl_(template) {
  return String(
    template?.backgroundPath ||
    template?.thumbnailPath ||
    ""
  ).trim();
}


function getSmdTemplateBrandOverlayUrl_(template) {
  return String(
    template?.brandOverlayPath ||
    template?.overlayPath ||
    ""
  ).trim();
}

function injectSmdAutoBackground_(html, backgroundUrl, brandOverlayUrl = "") {
  if (!html) {
    return "";
  }

  return String(html || "")
    .replaceAll("{{backgroundImageUrl}}", backgroundUrl || "")
    .replaceAll("{{backgroundPath}}", backgroundUrl || "")
    .replaceAll("{{brandOverlayUrl}}", brandOverlayUrl || "")
    .replaceAll("{{brandOverlayPath}}", brandOverlayUrl || "");
}





function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getInputValue(id, fallback = "") {
  return byId(id)?.value?.trim() || fallback;
}

function formatDisplayDate(rawDate) {
  if (!rawDate) return smdT("dateFallback", "Date");

  try {
    const d = new Date(`${rawDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return rawDate;

    const lang = getSmdLang();
    const locale = lang === "en" ? "en-GB" : lang;

    return d.toLocaleDateString(locale, {
      day: "2-digit",
      month: "long",
      year: "numeric"
    });
  } catch {
    return rawDate;
  }
}

function getPreviewData() {
  const selectedTemplate = getSelectedTemplate();

  const hostName = getInputValue("smdHostName", smdT("hostNameFallback", "Host Name"));
  const eventReason = getInputValue("smdEventReason", smdT("eventReasonFallback", "Event / Reason"));
  const date = getInputValue("smdDate", "");
  const city = getInputValue("smdCity", smdT("city", "City"));
  const country = getInputValue("smdCountry", smdT("country", "Country"));

  const backgroundImageUrl = getSmdTemplateBackgroundUrl_(selectedTemplate);
  const brandOverlayUrl = getSmdTemplateBrandOverlayUrl_(selectedTemplate);

  return {
    hostName,
    eventReason,
    eventName: eventReason,
    date,
    eventDate: formatDisplayDate(date),
    city,
    country,
    cityCountry: [city, country].filter(Boolean).join(", "),
    fixedLabel: smdT("formalInvitationToFollow", "Formal Invitation to follow."),

    backgroundImageUrl,
    backgroundPath: backgroundImageUrl,
    brandOverlayUrl,
    brandOverlayPath: brandOverlayUrl
  };
}

function fallbackTemplateHtml(templateLabel = smdT("saveMyDate", "Save My Date")) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(templateLabel)}</title>
  <style>
    * {
      box-sizing: border-box;
    }

    html,
    body {
      margin: 0;
      min-height: 100%;
      font-family: Arial, sans-serif;
      background: #eef6ff;
      color: #172033;
    }

    body {
      display: grid;
      place-items: center;
      padding: 28px;
    }

    .smd-template-page {
      width: min(720px, 100%);
      min-height: 920px;
      display: grid;
      place-items: center;
      padding: 50px 36px;
      border-radius: 28px;
      background:
        radial-gradient(circle at top left, rgba(186, 230, 253, 0.95), transparent 34%),
        linear-gradient(135deg, #ffffff, #dbeafe);
      border: 1px solid rgba(148, 163, 184, 0.45);
      box-shadow: 0 24px 80px rgba(15, 23, 42, 0.12);
      text-align: center;
    }

    .eyebrow {
      text-transform: uppercase;
      letter-spacing: 0.18em;
      font-size: 13px;
      color: #2563eb;
      font-weight: 700;
      margin-bottom: 26px;
    }

    h1 {
      font-size: clamp(42px, 8vw, 78px);
      line-height: 1;
      margin: 0 0 28px;
      color: #0f172a;
    }

    .event-reason {
      font-size: clamp(20px, 3vw, 30px);
      font-weight: 700;
      margin: 0 0 22px;
      color: #1e40af;
    }

    .date {
      font-size: clamp(24px, 4vw, 38px);
      font-weight: 700;
      margin: 0 0 18px;
      color: #1e3a8a;
    }

    .location {
      font-size: clamp(20px, 3vw, 30px);
      margin: 0 0 42px;
      color: #334155;
    }

    .follow {
      display: inline-block;
      padding: 14px 22px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.82);
      color: #1e3a8a;
      font-weight: 700;
      font-size: 18px;
      border: 1px solid rgba(37, 99, 235, 0.18);
    }
  </style>
</head>
<body>
  <main class="smd-template-page">
    <section>
      <div class="eyebrow">${escapeHtml(smdT("saveMyDate", "Save My Date"))}</div>
      <h1>{{hostName}}</h1>
      <p class="event-reason">{{eventReason}}</p>
      <p class="date">{{eventDate}}</p>
      <p class="location">{{cityCountry}}</p>
      <p class="follow">{{fixedLabel}}</p>
    </section>
  </main>
</body>
</html>`;
}

async function fetchTemplateHtml(template) {
  const htmlPath = String(template?.htmlPath || "").trim();

  if (!htmlPath) {
    return fallbackTemplateHtml(template?.label || "Save My Date");
  }

  try {
    const res = await fetch(htmlPath, { cache: "no-store" });

    if (!res.ok) {
      console.warn("[SMD] Template HTML not found, using fallback:", htmlPath, res.status);
      return fallbackTemplateHtml(template?.label || "Save My Date");
    }

    return await res.text();
  } catch (err) {
    console.warn("[SMD] Template HTML fetch failed, using fallback:", err);
    return fallbackTemplateHtml(template?.label || "Save My Date");
  }
}

function replacePlaceholders(html, data) {
  const safe = {
    hostName: escapeHtml(data.hostName),
    eventReason: escapeHtml(data.eventReason),
    eventName: escapeHtml(data.eventName || data.eventReason),
    date: escapeHtml(data.date),
    eventDate: escapeHtml(data.eventDate),
    city: escapeHtml(data.city),
    country: escapeHtml(data.country),
    cityCountry: escapeHtml(data.cityCountry),
    fixedLabel: escapeHtml(data.fixedLabel),
    backgroundImageUrl: escapeHtml(data.backgroundImageUrl),
    backgroundPath: escapeHtml(data.backgroundPath || data.backgroundImageUrl),
    brandOverlayUrl: escapeHtml(data.brandOverlayUrl),
    brandOverlayPath: escapeHtml(data.brandOverlayPath || data.brandOverlayUrl)
  };

  return String(html || "")
    .replaceAll("{{hostName}}", safe.hostName)
    .replaceAll("{{eventReason}}", safe.eventReason)
    .replaceAll("{{eventName}}", safe.eventName)
    .replaceAll("{{date}}", safe.date)
    .replaceAll("{{eventDate}}", safe.eventDate)
    .replaceAll("{{city}}", safe.city)
    .replaceAll("{{country}}", safe.country)
    .replaceAll("{{cityCountry}}", safe.cityCountry)
    .replaceAll("{{fixedLabel}}", safe.fixedLabel)
    .replaceAll("{{backgroundImageUrl}}", safe.backgroundImageUrl)
    .replaceAll("{{backgroundPath}}", safe.backgroundPath)
    .replaceAll("{{brandOverlayUrl}}", safe.brandOverlayUrl)
    .replaceAll("{{brandOverlayPath}}", safe.brandOverlayPath);
}

export async function renderSaveMyDatePreview() {
  const iframe = byId("smdPreviewFrame");
  const status = byId("smdPreviewStatus");

  if (!iframe) return;

  const seq = ++renderSeq;
  const selectedTemplate = getSelectedTemplate();
  const data = getPreviewData();

  console.log("[SMD Preview] selected template background check:", {
  templateId: selectedTemplate?.templateId || "",
  backgroundImageUrl: data.backgroundImageUrl,
  brandOverlayUrl: data.brandOverlayUrl,
  selectedTemplate
});



 if (status) {
  status.textContent = selectedTemplate
    ? smdT("previewingTemplate", "Previewing {template}")
        .replace("{template}", selectedTemplate.label || "")
    : smdT(
        "selectTemplateFallbackPreview",
        "Select a template to preview. A fallback preview is shown for now."
      );
}

  const templateHtml = await fetchTemplateHtml(selectedTemplate);

  if (seq !== renderSeq) return;

  iframe.srcdoc = injectSmdAutoBackground_(
    replacePlaceholders(templateHtml, data),
    data.backgroundImageUrl,
    data.brandOverlayUrl
  );
}

export function bindSaveMyDatePreview() {
  const ids = [
    "smdHostName",
    "smdEventReason",
    "smdDate",
    "smdCity",
    "smdCountry"
  ];

  ids.forEach((id) => {
    byId(id)?.addEventListener("input", renderSaveMyDatePreview);
    byId(id)?.addEventListener("change", renderSaveMyDatePreview);
  });

  window.addEventListener("smd:template-selected", renderSaveMyDatePreview);
  window.addEventListener("smd:template-cleared", renderSaveMyDatePreview);
  document.addEventListener("smd:languagechange", renderSaveMyDatePreview);

  renderSaveMyDatePreview();
}


