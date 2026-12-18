// modules/file-validation-utils.js

/**
 * Validates a file input field based on size, type, and upload intent
 * @param {HTMLInputElement} fileInput - The file input DOM element
 * @param {boolean} wantsUpload - Whether the user selected to upload an image
 * @param {Array} missing - The shared array where validation errors are pushed
 * @param {number} maxSizeMB - Optional: Maximum allowed file size in MB (default 50)
 */
// Helper used here; define once if not already in your file
function currentImageMode() {
  const raw = sessionStorage.getItem("msi_image_mode");
  return raw === "usr" ? "user" : raw; // normalize legacy
}

/**
 * Validate image upload with mode awareness.
 * - MSI mode: no file required, skip checks.
 * - USER mode: file required + original validations.
 * - No mode (Phase-1): respect wantsUpload (radio) + original validations.
 * 
 * mode-aware behavior:
 * msi → skip image requirement (template supplies image)
 *  user → require file + run your validations
 * no mode yet (Phase-1) → fall back to your radio (wantsUpload) logic
 */
// Resolve validation text at call time using the page's active language.
function imageValidationT_(key, fallback) {
  try {
    const i18n = globalThis.window?.i18next;
    if (i18n?.isInitialized === true && typeof i18n.t === "function") {
      return String(i18n.t(key, { defaultValue: fallback }));
    }
  } catch (_) { }
  return fallback;
}

export function validateImageUpload(fileInputEl, wantsUpload, missingList) {
  const mode = currentImageMode();
  const file = fileInputEl?.files?.[0];

  // 1) MSI mode → no upload required
  if (mode === "msi") return;

  // 2) USER mode → must have a file; then apply original checks
  if (mode === "user") {
    if (!file) {
      missingList.push(imageValidationT_("people.validation.upload_image_required", "Please upload an image."));
      return;
    }
    if (!file.type?.startsWith?.("image/")) {
      missingList.push(imageValidationT_("people.validation.upload_image_only", "Only image files are allowed."));
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      missingList.push(imageValidationT_("people.validation.upload_image_size", "Image must be under 50MB."));
      return;
    }
    return;
  }

  // 3) No mode yet (Phase-1) → fall back to radio ("Yes" requires file)
  if (!wantsUpload) return; // user picked "No" → nothing to validate

  // Original validations (unchanged)
  if (!file) {
    missingList.push(imageValidationT_("people.validation.upload_image_yes_required", "Image is required when 'Yes' is selected."));
    return;
  }
  if (!file.type?.startsWith?.("image/")) {
    missingList.push(imageValidationT_("people.validation.upload_image_only", "Only image files are allowed."));
    return;
  }
  if (file.size > 50 * 1024 * 1024) {
    missingList.push(imageValidationT_("people.validation.upload_image_size", "Image must be under 50MB."));
    return;
  }
}
