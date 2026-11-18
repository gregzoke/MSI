const JSON_URL = "/databases/tmplts-core-img-link.json";

// Example usage:
// /templates/template-picker.html?type=wedding&mode=mis
// /templates/template-picker.html?type=wedding&mode=usr
function getParams_() {
  const p = new URLSearchParams(location.search);
  return {
    type: (p.get("type") || "wedding").trim().toLowerCase(),
    mode: (p.get("mode") || "mis").trim().toLowerCase(), // "mis" or "usr"
    // optional: return target (input id) if you still use it
    target: (p.get("target") || "").trim(),
  };
}

async function loadJson_() {
  const r = await fetch(JSON_URL, { cache: "no-store" });
  if (!r.ok) throw new Error(`Failed to load ${JSON_URL}: ${r.status}`);
  return await r.json();
}

function el_(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k === "dataset") Object.assign(e.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of children) e.append(c);
  return e;
}

function renderGallery_(container, templatesMap) {
  container.innerHTML = "";

  const entries = Object.entries(templatesMap || {});
  // stable ordering: by numeric suffix if present, else key
  entries.sort((a, b) => {
    const ax = a[0].match(/(\d+)$/)?.[1];
    const bx = b[0].match(/(\d+)$/)?.[1];
    if (ax && bx) return Number(ax) - Number(bx);
    return a[0].localeCompare(b[0]);
  });

  if (entries.length === 0) {
    container.append(el_("div", { class: "text-muted" }, "No templates found."));
    return;
  }

  for (const [templateId, url] of entries) {
    const card = el_("button", {
      type: "button",
      class: "tmpl-card",
      dataset: { templateId, url },
    });

    const img = el_("img", {
      class: "tmpl-img",
      alt: templateId,
      loading: "lazy",
      src: url,
    });

    const label = el_("div", { class: "tmpl-label" }, templateId);

    card.append(img, label);
    container.append(card);
  }
}

function wireSelection_() {
  const gallery = document.getElementById("gallery");
  const confirmBtn = document.getElementById("confirmBtn");
  let selectedId = "";
  let selectedUrl = "";

  gallery.addEventListener("click", (e) => {
    const btn = e.target.closest(".tmpl-card");
    if (!btn) return;

    gallery.querySelectorAll(".tmpl-card.selected").forEach((x) => x.classList.remove("selected"));
    btn.classList.add("selected");

    selectedId = btn.dataset.templateId || "";
    selectedUrl = btn.dataset.url || "";
    confirmBtn.disabled = !selectedId;
  });

  confirmBtn.addEventListener("click", () => {
    if (!selectedId) return;

    // Store in sessionStorage (your current pattern)
    sessionStorage.setItem("selectedTemplateId", selectedId);
    sessionStorage.setItem("templateSelected", "true");

    // If you use a target field id from opener:
    const { target } = getParams_();
    if (target) sessionStorage.setItem("templateTargetFieldId", target);

    // Notify opener (standalone pages)
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(
        { type: "MSI_TEMPLATE_SELECTED", templateId: selectedId, url: selectedUrl, target },
        window.location.origin
      );
    }

    window.close();
  });

  document.getElementById("cancelBtn")?.addEventListener("click", () => window.close());
}

(async function main() {
  try {
    const { type, mode } = getParams_();
    const data = await loadJson_();

    // NOTE: your JSON uses "mis" not "msi"
    const templatesMap = data?.[type]?.[mode] || {};

    renderGallery_(document.getElementById("gallery"), templatesMap);
    wireSelection_();
  } catch (e) {
    console.error(e);
    const g = document.getElementById("gallery");
    if (g) g.innerHTML = `<div class="text-danger">Failed to load templates: ${String(e?.message || e)}</div>`;
  }
})();