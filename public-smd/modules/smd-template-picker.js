// public-smd/modules/smd-template-picker.js

const TEMPLATE_MAP_URL = "/databases/SaveMyDateTemplateMap.json";

let templateMapCache = null;
let selectedTemplate = null;

function byId(id) {
  return document.getElementById(id);
}

async function loadTemplateMap() {
  if (templateMapCache) return templateMapCache;

  const res = await fetch(TEMPLATE_MAP_URL, { cache: "no-store" });

  if (!res.ok) {
    throw new Error(`Failed to load SaveMyDateTemplateMap.json: ${res.status}`);
  }

  templateMapCache = await res.json();
  return templateMapCache;
}

function clearTemplateSelectionUi() {
  document.querySelectorAll(".smd-template-card").forEach((card) => {
    card.classList.remove("selected");
  });
}

function setSelectedTemplate(template) {
  selectedTemplate = template || null;

  sessionStorage.setItem("smdSelectedTemplateId", selectedTemplate?.templateId || "");
  sessionStorage.setItem("smdSelectedTemplate", JSON.stringify(selectedTemplate || {}));

  const hidden = byId("smdSelectedTemplateId");
  if (hidden) hidden.value = selectedTemplate?.templateId || "";

  const label = byId("smdSelectedTemplateLabel");
  if (label) {
    label.textContent = selectedTemplate
      ? `Selected template: ${selectedTemplate.label} (${selectedTemplate.templateId})`
      : "No template selected.";
  }

  window.dispatchEvent(
    new CustomEvent(
      selectedTemplate ? "smd:template-selected" : "smd:template-cleared",
      { detail: { template: selectedTemplate } }
    )
  );
}


function createTemplateCard(template) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "smd-template-card";
  card.dataset.templateId = template.templateId;

  card.innerHTML = `
    <div class="smd-template-thumb-wrap">
      <img
        class="smd-template-thumb"
        src="${template.thumbnailPath}"
        alt="${template.label}"
        loading="lazy"
      />
    </div>
    <div class="smd-template-meta">
      <strong>${template.label}</strong>
      <span>${template.templateId}</span>
    </div>
  `;

  card.addEventListener("click", () => {
    clearTemplateSelectionUi();
    card.classList.add("selected");
    setSelectedTemplate(template);
  });

  return card;
}

export async function renderTemplatesForCategory(category) {
  const gallery = byId("smdTemplateGallery");
  const status = byId("smdTemplateStatus");

  if (!gallery) return;

  gallery.innerHTML = "";
  setSelectedTemplate(null);

  const cleanCategory = String(category || "").trim().toLowerCase();

  if (!cleanCategory) {
    if (status) status.textContent = "Select a category to show templates.";
    return;
  }

  try {
    const map = await loadTemplateMap();
    const templates =
      map?.[cleanCategory]?.save_my_date?.msi?.filter((x) => x.enabled !== false) || [];

    if (!templates.length) {
      if (status) status.textContent = `No templates found for category: ${cleanCategory}`;
      return;
    }

    if (status) status.textContent = `${templates.length} templates available.`;

    templates.forEach((template) => {
      gallery.appendChild(createTemplateCard(template));
    });
  } catch (err) {
    console.error("[SMD] Template render failed:", err);
    if (status) status.textContent = "Template loading failed. Please refresh.";
  }
}

export function getSelectedTemplate() {
  return selectedTemplate;
}

export function requireSelectedTemplate() {
  if (!selectedTemplate?.templateId) {
    alert("Please select a Save My Date template.");
    byId("smdTemplateGallery")?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
    return null;
  }

  return selectedTemplate;
}

export function bindTemplateCategoryListener(categorySelectId = "smdCategory") {
  const select = byId(categorySelectId);
  if (!select) return;

  select.addEventListener("change", () => {
    renderTemplatesForCategory(select.value);
  });

  if (select.value) {
    renderTemplatesForCategory(select.value);
  } else {
    renderTemplatesForCategory("");
  }
}