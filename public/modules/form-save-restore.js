// ✅ form-save-restore.js — section-based save/restore for single form architecture


// form-save-restore.js
export function restoreFormSectionFromSession(formId, sectionId) {
  const data = JSON.parse(sessionStorage.getItem("savedFormData"));
  if (!data) return;

  const section = document.getElementById(sectionId);
  if (!section) return;

  for (const [key, value] of Object.entries(data)) {
    const el = section.querySelector(`#${key}`);
    if (el) {
      el.value = value;
    }
  }
}


/**
 * ✅ This version is fully aligned with your architecture — 
 * a single form (id="customerForm") containing multiple section# 
 * blocks for each invitation type.
 * You can now:
 * Use saveSectionToSession("section2", "wedding") to save only the Wedding section.
 * Use restoreSectionFromSession("section2", "wedding") when the section is revealed.
 * Add auto-save triggers when leaving a section or opening a template popup.
 * Apply the same pattern for other sections: "section3", "section4", etc.
 * 
 */
export function saveSectionToSession(sectionId, typeKey) {
  const section = document.getElementById(sectionId);
  if (!section) return;

  const formData = {};
  const elements = section.querySelectorAll("input, select, textarea");

  elements.forEach((el) => {
    const id = el.id;
    if (!id) return;

    if ((el.type === "checkbox" || el.type === "radio") && !el.checked) return;
    if (el.value?.trim()) {
      formData[id] = el.value;
    }
  });

  


    // ✅ SAVE guest names from listContainer
  const guestInputs = section.querySelectorAll("#listContainer .guest-name-input");
  const guestNames = [...guestInputs]
    .map((input) => input.value.trim())
    .filter((v) => v !== "");
  if (guestNames.length) {
    formData.guestNames = guestNames;
  }


}



/**
 * Restore saved inputs, selects, textareas from sessionStorage.
 * Rebuilds guest names and restores visible event blocks if stored.
 * @param {string} sectionId - ID of the section to restore (e.g., 'section2')
 * @param {string} typeKey - Invitation type (e.g., 'wedding')
 */

export function restoreSectionFromSession(sectionId, typeKey) {
  const section = document.getElementById(sectionId);
  if (!section) return;

  const stored = sessionStorage.getItem(`formData_${typeKey}`);
  if (!stored) {
    console.warn(`⚠️ No stored data for ${typeKey}`);
    return;
  }

  const data = JSON.parse(stored);
  console.log(`🔁 Restoring section [${sectionId}] for type: ${typeKey}`, data);

  Object.entries(data).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if (!el) {
      console.warn(`❌ Element not found for id: ${id}`);
      return;
    }

    if (el.type === "checkbox" || el.type === "radio") {
      el.checked = true;
    } else if (el.tagName === "SELECT") {
      el.value = value;
      el.dispatchEvent(new Event("change"));
    } else {
      el.value = value;
    }


        // 🔁 Unhide Event2 or Event3 if their inputs contain any value
    ["2", "3"].forEach(num => {
      const prefix = `tpy${num}`;
      const hasData = ["Evt", "Dt", "Tm", "Ctry", "Cty", "Adrs", "Cmnt"].some(suffix => {
        const el = document.getElementById(`${prefix}${suffix}`);
        return el && el.value && el.value.trim() !== "";
      });

      const block = document.getElementById(`event${num}BlockWed`);
      if (hasData && block) {
        block.style.display = "block";
      }

    
    });


  });
/** 
  // ✅ Restore guest names
  if (data.guestNames?.length) {
    const guestListContainer = section.querySelector("#listContainer");
    if (guestListContainer) {
      guestListContainer.innerHTML = ""; // Clear existing
      data.guestNames.forEach((name) => {
        const input = document.createElement("input");
        input.className = "guest-name-input";
        input.value = name;
        input.placeholder = "Guest name";
        guestListContainer.appendChild(input);
      });
    }
  }

  console.log(`✅ Finished restoring section [${sectionId}]`);

*/

  // Restore guest names
  const guestListContainer = section.querySelector("#listContainer");
  if (data.guestNames?.length && guestListContainer) {
    guestListContainer.innerHTML = "";
    data.guestNames.forEach((name) => {
      const input = document.createElement("input");
      input.className = "guest-name-input";
      input.value = name;
      input.placeholder = "Guest name";
      guestListContainer.appendChild(input);
    });
  }

 
  console.log(`✅ Finished restoring section [${sectionId}]`);

}