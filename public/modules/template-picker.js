import { getPickerParams, normalizeBaseId, buildReturnUrl } from "/modules/picker-core.js";

const JSON_URL = "/databases/tmplts-core-img-link.json";

// ADD — UI-only dormant card shown after the selectable templates.
// Set imageUrl to a hosted image path later if you prefer an image instead of
// the built-in plus symbol. This is never treated as a template selection.
const COMING_SOON_CARD_ = Object.freeze({
  enabled: true,
  imageUrl: ""
});

const PICKER_SUPPORTED_LANGUAGES_ = new Set([
  "en", "fr", "it", "es", "de", "ar", "he", "ja", "ru", "sw", "zh"
]);

const PICKER_RTL_LANGUAGES_ = new Set(["ar", "he"]);

let pickerLocale_ = {};

function normalizePickerLanguage_(value) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .split("-")[0];

  return PICKER_SUPPORTED_LANGUAGES_.has(normalized)
    ? normalized
    : "en";
}

function getPickerLanguage_() {
  try {
    const selected =
      localStorage.getItem("msiSelectedLanguage") ||
      localStorage.getItem("i18nextLng");

    if (selected) return normalizePickerLanguage_(selected);
  } catch {}

  return normalizePickerLanguage_(
    document.documentElement.lang ||
    navigator.language ||
    "en"
  );
}

function interpolatePickerText_(value, variables = {}) {
  return String(value || "").replace(
    /\{\{\s*([^{}\s]+)\s*\}\}/g,
    (_, key) => (
      Object.prototype.hasOwnProperty.call(variables, key)
        ? String(variables[key] ?? "")
        : ""
    )
  );
}

function pickerT_(key, fallback, variables = {}) {
  const translated = pickerLocale_?.[key];
  const value =
    translated != null && String(translated).trim()
      ? translated
      : fallback;

  return interpolatePickerText_(value, variables);
}

async function loadPickerLocale_(language) {
  try {
    const res = await fetch(
      `/locales/${encodeURIComponent(language)}.json`,
      { cache: "no-store" }
    );

    if (!res.ok) {
      throw new Error(`Locale request failed: ${res.status}`);
    }

    const data = await res.json();
    pickerLocale_ =
      data && typeof data === "object"
        ? data
        : {};
  } catch (err) {
    pickerLocale_ = {};
    console.warn(
      "[template-picker] locale fallback to English:",
      err
    );
  }
}

function applyPickerLanguage_(language) {
  document.documentElement.lang = language;
  document.documentElement.dir =
    PICKER_RTL_LANGUAGES_.has(language)
      ? "rtl"
      : "ltr";

  document.title = pickerT_(
    "template_picker.page_title",
    "Select Template"
  );

  const heading = document.getElementById("pickerHeading");
  if (heading) {
    heading.textContent = pickerT_(
      "template_picker.heading",
      "Select a thumbnail below to preview the layout."
    );
  }

  const translationNote = document.getElementById("pickerTranslationNote");
  if (translationNote) {
    translationNote.textContent = pickerT_(
      "template_picker.translation_note",
      "Important: Sample English text will translate into your chosen language."
    );
  }

  const banner = document.getElementById("pickerBanner");
  if (banner) {
    banner.alt = pickerT_(
      "template_picker.banner_alt",
      "MSI banner"
    );
  }

  const previewImg = document.getElementById("previewImg");
  if (previewImg) {
    previewImg.alt = pickerT_(
      "template_picker.preview_alt",
      "Preview"
    );
  }

  const confirmBtn = document.getElementById("confirmBtn");
  if (confirmBtn) {
    confirmBtn.textContent = pickerT_(
      "template_picker.confirm",
      "Confirm selection"
    );
  }

  const cancelBtn = document.getElementById("cancelBtn");
  if (cancelBtn) {
    cancelBtn.textContent = pickerT_(
      "template_picker.cancel",
      "Cancel"
    );
  }
}


async function loadTemplateMap_() {
  const res = await fetch(JSON_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load template map: ${res.status}`);
  return await res.json();
}

function resolveTemplateBranch_(data, { category, type, group }) {
  const modern = data?.[category]?.[type]?.[group];
  if (modern) return modern;

  const legacy = data?.[type]?.[group];
  if (legacy) return legacy;

  if (group === "mis") {
    return data?.[category]?.[type]?.msi || data?.[type]?.msi || {};
  }
  if (group === "msi") {
    return data?.[category]?.[type]?.mis || data?.[type]?.mis || {};
  }

  return {};
}

function sortTemplateEntries_(entries) {
  entries.sort((a, b) => {
    const an = a[0].match(/(\d+)$/)?.[1];
    const bn = b[0].match(/(\d+)$/)?.[1];
    if (an && bn) return Number(an) - Number(bn);
    return a[0].localeCompare(b[0]);
  });
  return entries;
}

function renderGallery_(gallery, entries) {
  gallery.innerHTML = "";

  for (const [templateId, url] of entries) {
    const card = document.createElement("div");
    card.className = "template";
    card.dataset.templateId = templateId;
    card.dataset.url = url;

    const img = document.createElement("img");
    img.className = "gallery-item";
    img.alt = templateId;
    img.loading = "lazy";
    img.src = url;

    const label = document.createElement("div");
    label.className = "tmpl-label";
    label.textContent = templateId;

    const wrapper = document.createElement("div");
    wrapper.className = "radio-wrapper";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "templateSelect";
    radio.value = templateId;

    wrapper.appendChild(radio);
    wrapper.appendChild(
      document.createTextNode(
        ` ${pickerT_("template_picker.select", "Select")}`
      )
    );

    card.appendChild(img);
    card.appendChild(label);
    card.appendChild(wrapper);
    gallery.appendChild(card);
  }

  // ADD — Append one non-interactive information card after all real cards.
  appendComingSoonCard_(gallery);
}

// ADD — File: template-picker.js — Function: appendComingSoonCard_.
// This element deliberately has no .template class, radio input, template ID,
// URL or click handler, so it cannot enter the working selection flow.
function appendComingSoonCard_(gallery) {
  if (!COMING_SOON_CARD_.enabled) return;

  const card = document.createElement("div");
  card.className = "template-coming-soon";
  card.setAttribute("aria-disabled", "true");

  const visual = COMING_SOON_CARD_.imageUrl
    ? document.createElement("img")
    : document.createElement("div");

  if (COMING_SOON_CARD_.imageUrl) {
    visual.src = COMING_SOON_CARD_.imageUrl;
    visual.alt = "";
    visual.loading = "lazy";
    visual.className = "coming-soon-image";
  } else {
    visual.className = "coming-soon-visual";
    visual.textContent = "+";
    visual.setAttribute("aria-hidden", "true");
  }

  const title = document.createElement("strong");
  title.className = "coming-soon-title";
  title.textContent = pickerT_(
    "template_picker.coming_soon_title",
    "New templates coming soon"
  );

  const note = document.createElement("p");
  note.className = "coming-soon-note";
  note.textContent = pickerT_(
    "template_picker.coming_soon_note",
    "More invitation designs will be added here."
  );

  card.appendChild(visual);
  card.appendChild(title);
  card.appendChild(note);
  gallery.appendChild(card);
}

function wireSelection_(gallery, previewImg, confirmBtn) {
  let selectedTemplateId = "";

  gallery.addEventListener("click", (e) => {
    const card = e.target.closest(".template");
    if (!card) return;

    gallery.querySelectorAll(".template.selected").forEach(x => x.classList.remove("selected"));
    card.classList.add("selected");

    const radio = card.querySelector('input[type="radio"][name="templateSelect"]');
    if (radio) radio.checked = true;

    selectedTemplateId = card.dataset.templateId || "";
    if (previewImg) previewImg.src = card.dataset.url || "";

    confirmBtn.disabled = !selectedTemplateId;
    confirmBtn.classList.toggle("btn-active", !!selectedTemplateId);
  });

  return () => selectedTemplateId;
}

document.addEventListener("DOMContentLoaded", async () => {
  const pickerLanguage = getPickerLanguage_();

  document.documentElement.lang = pickerLanguage;
  document.documentElement.dir =
    PICKER_RTL_LANGUAGES_.has(pickerLanguage)
      ? "rtl"
      : "ltr";

  await loadPickerLocale_(pickerLanguage);
  applyPickerLanguage_(pickerLanguage);

  const params = getPickerParams();

  const gallery = document.getElementById("gallery");
  const previewImg = document.getElementById("previewImg");
  const confirmBtn = document.getElementById("confirmBtn");
  const cancelBtn = document.getElementById("cancelBtn");

  try {
    const data = await loadTemplateMap_();
    const branch = resolveTemplateBranch_(data, params);
    const entries = sortTemplateEntries_(Object.entries(branch || {}));

    if (!entries.length) {
      gallery.innerHTML = `<div class="text-muted">${pickerT_(
        "template_picker.no_templates",
        "No templates found."
      )}</div>`;
      return;
    }

    renderGallery_(gallery, entries);

    if (previewImg) previewImg.src = entries[0][1];

    const getSelectedTemplateId = wireSelection_(gallery, previewImg, confirmBtn);

    confirmBtn.addEventListener("click", (e) => {
      e.preventDefault();

      const selectedId = normalizeBaseId(getSelectedTemplateId());
      if (!selectedId) {
        alert(
          pickerT_(
            "template_picker.select_first",
            "Please select a template first."
          )
        );
        return;
      }

      try {
        sessionStorage.setItem("selectedTemplateId", selectedId);
        sessionStorage.setItem("selectedTemplateHtml", `${selectedId}.html`);
        sessionStorage.setItem("templateSelected", "true");
        sessionStorage.setItem("msi_image_mode", params.mode);

        if (params.target) {
          sessionStorage.setItem("templateTargetFieldId", params.target);
        }
      } catch {}

      location.assign(
        buildReturnUrl({
          section: params.section,
          tid: selectedId,
          mode: params.mode,
        })
      );
    });

    cancelBtn?.addEventListener("click", () => {
      history.back();
    });

  } catch (err) {
    console.error("[template-picker] failed:", err);
    gallery.innerHTML = `<div class="text-danger">${pickerT_(
      "template_picker.load_failed",
      "Failed to load templates."
    )}</div>`;
  }
});
