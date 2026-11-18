// /modules/picker-page.js
//
// A robust picker initializer that:
// - Enables Confirm only when a template is selected
// - Normalizes group → MODE ("usr" → "user", "msi"/"mis" → "msi")
// - Always navigates back with ?section=<type>&ts=1&tid=<id>&mode=<MODE>
// - Preserves an optional defaultReturn (string or function)
//
// Usage from picker pages (no change except you may omit defaultReturn):
//   import { initPicker } from "/modules/picker-page.js";
//   document.addEventListener("DOMContentLoaded", () => {
//     initPicker({ invitationType: "wedding", group: "usr", defaultReturn: "/people.html?section=wedding", targetParam: "target" });
//   });

export function initPicker(options = {}) {
  const {
    invitationType = "wedding",
    group = "usr",
    defaultReturn = "/people.html",   // can be string OR function(baseId, MODE, opts) -> URL string
    targetParam = "target",
  } = options;

  const MODE = normalizeMode(group);  // "user" | "msi"

  // Elements
  const confirmBtn = document.getElementById("confirmBtn");
  const radios = () => document.querySelectorAll('input[name="templateSelect"]');

  // Enable/disable Confirm based on selection (preserves your existing disabled UX)
  const syncConfirmState = () => {
    const picked = document.querySelector('input[name="templateSelect"]:checked');
    if (confirmBtn) confirmBtn.disabled = !picked;
  };

  // Wire selection highlighting/preview convenience if your markup uses it
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement)) return;
    if (t.name !== "templateSelect") return;

    // Optional: highlight selected card
    try {
      document.querySelectorAll(".template").forEach(el => el.classList.remove("selected"));
      t.closest(".template")?.classList.add("selected");
    } catch {}

    // Optional: show preview if your cards store a data-preview
    const prevUrl = t.dataset?.preview || t.getAttribute?.("data-preview");
    if (prevUrl) {
      const img = document.getElementById("previewImg");
      if (img) img.src = prevUrl;
    }

    // Keep Confirm state in sync
    syncConfirmState();
  }, { capture: true });

  // Ensure Confirm is not a submit button (prevents params loss)
  if (confirmBtn?.tagName === "BUTTON" && !confirmBtn.getAttribute("type")) {
    confirmBtn.setAttribute("type", "button");
  }
  confirmBtn?.closest("form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true });

  // Main Confirm navigation (the single source of truth)
  confirmBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();

    const picked = document.querySelector('input[name="templateSelect"]:checked');
    if (!picked) {
      alert("Please select a template first.");
      return;
    }

    const baseId = normalizeBaseId(picked.value);

    // Persist defensively (same-origin)
    try {
      sessionStorage.setItem("selectedTemplateId", baseId);
      sessionStorage.setItem("selectedTemplateHtml", `${baseId}.html`);
      sessionStorage.setItem("templateSelected", "true");
      sessionStorage.setItem("msi_image_mode", MODE);
    } catch {}

    // Build the return URL (string or function supported)
    const url =
      typeof defaultReturn === "function"
        ? String(defaultReturn(baseId, MODE, { invitationType, group, targetParam }))
        : withFlags(defaultReturn || "/people.html", { invitationType, baseId, MODE });

    // If the URL didn’t include ts/tid/mode yet, ensure they’re appended
    const back = new URL(url, location.origin);
    ensureFlags(back, { invitationType, baseId, MODE });

    // Final hop
    // console.log("[picker] navigating →", back.toString());
    location.assign(back.toString());
  });

  // Initialize Confirm state on load
  syncConfirmState();

  // Helpers
  function normalizeBaseId(id) {
    return String(id || "").trim().replace(/\.html$/i, "");
  }
  function normalizeMode(g) {
    const s = String(g || "").toLowerCase();
    if (s.startsWith("ms")) return "msi";  // "msi" / "mis"
    if (s === "usr" || s === "user") return "user";
    return "user";
  }
  function withFlags(base, { invitationType, baseId, MODE }) {
    // Accept ?section already present, otherwise add it
    const u = new URL(base, location.origin);
    if (!u.searchParams.has("section") && invitationType) {
      u.searchParams.set("section", invitationType);
    }
    u.searchParams.set("ts", "1");
    u.searchParams.set("tid", baseId);
    u.searchParams.set("mode", MODE);
    return u.toString();
  }
  function ensureFlags(u, { invitationType, baseId, MODE }) {
    if (invitationType && !u.searchParams.has("section")) u.searchParams.set("section", invitationType);
    if (!u.searchParams.has("ts")) u.searchParams.set("ts", "1");
    if (!u.searchParams.has("tid")) u.searchParams.set("tid", baseId);
    if (!u.searchParams.has("mode")) u.searchParams.set("mode", MODE);
  }
}
