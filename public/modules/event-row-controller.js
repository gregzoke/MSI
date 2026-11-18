



/*
🔁 addNextEventRow(typeSuffix)
Shows the next available event row (e.g., Event 2 or 3)
Automatically disables the button when all 3 are added
❌ removeEventRow(eventNumber, typeSuffix)
Hides Event 2 or 3
Clears all input fields in the block
Re-enables the “Add Event” button and updates the row tracker

*/




let currentRow = 1; // start from event 1 (always visible)

/**
 * Adds the next available event row (event 2 or 3) if not already shown.
 * @param {string} typeSuffix - e.g. 'Wed'
 */


const eventRowTracker = {}; // Track event rows per type suffix


/**
 * Dynamically adds the next visible event block (up to 3), and saves session.
 * @param {string} typeSuffix - Suffix used in event block IDs, e.g., "Wed" or "Bday"
 * 
 * generalize the addNextEventRow function so that it works flexibly across all invitation types by dynamically:
 * Determining the sectionId (based on the visible section),
 * Inferring the typeKey (e.g. "wedding", "birthday", etc.) from a data attribute or a known element,
 * And making it future-proof for additional event types.
 * 
 * ✅ To Make This Work:
 * 1. You must mark each section with a hidden input like:
 * <input type="hidden" name="invitationType" value="wedding" />
 * Or alternatively make sure there's a global element like:
 * <input type="hidden" id="selectedInvitationType" value="wedding" />
 * This helps the function dynamically extract the correct typeKey.
 * 
 */
export function addNextEventRow() {
  console.log("🟡 addNextEventRow fired");

  // Detect active section
  const section = [...document.querySelectorAll('[id^="section"]')].find(
    (s) => s.style.display !== "none"
  );

  if (!section) {
    console.error("❌ No active section found");
    return;
  }

  const sectionId = section.id; // e.g., section2
  const typeKey = section.dataset.invitationType || "wedding"; // fallback
  const typeSuffix = typeKey.charAt(0).toUpperCase() + typeKey.slice(1, 3); // e.g., 'Wed', 'Bda'

  // Count currently visible optional events
  let currentVisible = 0;
  for (let i = 2; i <= 3; i++) {
    const block = document.getElementById(`event${i}Block${typeSuffix}`);
    if (block && block.style.display !== "none") {
      currentVisible++;
    }
  }

  const nextEvent = currentVisible + 2;
  if (nextEvent > 3) return;

  const nextBlock = document.getElementById(`event${nextEvent}Block${typeSuffix}`);
 if (nextBlock) {
  nextBlock.style.display = "block";
  nextBlock.classList.remove("msi-event-manually-hidden");
  nextBlock.dataset.msiHiddenEvent = "0";
  nextBlock.removeAttribute("aria-hidden");

  nextBlock.querySelectorAll("input, select, textarea").forEach((el) => {
    el.disabled = false;
  });

  console.log(`✅ Showing event${nextEvent}Block${typeSuffix}`);
}

  if (nextEvent === 3) {
    const btn = document.getElementById("addEventBtn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Maximum events added";
    }
  }


}




export function removeEventRow(eventNumber, typeSuffix) {
  if (eventNumber === '1') return;

  const block = document.getElementById(`event${eventNumber}Block${typeSuffix}`);
  if (!block) return;

  // 1. Hide the row
  block.style.display = "none";

  // 2. Clear its fields
  const inputs = block.querySelectorAll("input, select, textarea");
  inputs.forEach(input => {
    if (input.type === "checkbox" || input.type === "radio") {
      input.checked = false;
    } else {
      input.value = "";
    }
  });

  // 3. Console check and hotfix (this part is enough)
  setTimeout(() => {
    const addBtn = document.getElementById("addEventBtn");
    if (addBtn) {
      addBtn.disabled = false;
      addBtn.removeAttribute("disabled");
      addBtn.textContent = "Add Event ✅";
      addBtn.style.pointerEvents = "auto";
      addBtn.style.opacity = "1";

      console.log("✅ Add Event button forcibly re-enabled via hotfix");
      console.log("⏪ Button state:", addBtn.disabled);
    }
  }, 200);
}

