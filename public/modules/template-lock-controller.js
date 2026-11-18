// ✅ template-lock-controller.js (modular template-first lock flow controller)

import { saveSectionToSession } from "./form-save-restore.js";

/**
 * Attach listeners to image radio buttons and control form access
 * @param {string} sectionId - e.g., "section2"
 * @param {string} typeKey - e.g., "wedding"
 */
** existing… */
export function initTemplateLock(sectionId, typeKey) {
  const section   = document.getElementById(sectionId);
  if (!section) return;

  const locker    = section.querySelector(".form-locker");
  const prefix    = typeKey.slice(0, 3);             // "wed"
  const radioYes  = section.querySelector(`#radioUseImageYes_${prefix}`);
  const radioNo   = section.querySelector(`#radioUseImageNo_${prefix}`);

  if (!radioYes || !radioNo || !locker) return;

  locker.style.display = "block";
  section.querySelectorAll(".lockable").forEach(el => el.style.pointerEvents = "none");

  [radioYes, radioNo].forEach(radio => {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      const useOwnImage = radio === radioYes;

      // 🔴 Remember the chosen mode so people.js can restore the UI
      sessionStorage.setItem("msi_image_mode", useOwnImage ? "user" : "msi");

      // also remember where to write back the selected template id
      sessionStorage.setItem("templateTargetFieldId", `${typeKey}selectedTemplateInput`);
      sessionStorage.setItem("templateSelected", "false");

      saveSectionToSession(sectionId, typeKey);

      const templatePage = useOwnImage
        ? `${prefix}-tmplt-wit-usr-img.html`
        : `${prefix}-tmplt-wit-msi-img.html`;

      window.location.href = `/templates/prvtInvis-tmplts/${typeKey}/` + templatePage + `?target=${typeKey}selectedTemplateInput`;
    });
  });
}



/** existing… */
export function unlockFormAfterTemplate(sectionId, typeKey) {
  const section       = document.getElementById(sectionId);
  if (!section) return;

  const locker        = section.querySelector(".form-locker");
  const prefix        = typeKey.slice(0, 3);
  const radioYes      = section.querySelector(`#radioUseImageYes_${prefix}`);
  const radioNo       = section.querySelector(`#radioUseImageNo_${prefix}`);
  const templateInput = section.querySelector(`#${typeKey}selectedTemplateInput`);

  if (!locker || !templateInput) return;

  if (templateInput.value) {
    locker.style.display = "none";
    section.querySelectorAll(".lockable").forEach(el => el.style.pointerEvents = "auto");

    // prevent re-picking
    [radioYes, radioNo].forEach(el => el && (el.disabled = true));
    const chooseBtn = section.querySelector("#launchTemplateSelector");
    if (chooseBtn) chooseBtn.disabled = true;

    console.log(`🔓 Form unlocked for ${typeKey}`);
  }
}