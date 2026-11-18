// event-toggle-utils.js

/**
 * Hides an event block and clears its input values (except Event 1 which must remain).
 * @param {string} eventNumber - e.g. '2', '3'
 * @param {string} typeSuffix - e.g. 'Wed', 'Bday'
 */
export function hideEventBlock(eventNumber, typeSuffix) {
  if (eventNumber === '1') return;
  const block = document.getElementById(`event${eventNumber}Block${typeSuffix}`);
  if (!block) {
    console.warn(`❌ Could not find event${eventNumber}Block${typeSuffix}`);
    return;
  }

  console.log(`✅ Hiding event${eventNumber}Block${typeSuffix}`);
  block.style.display = "none";

  // clear fields
  const inputs = block.querySelectorAll("input, select, textarea");
  inputs.forEach(input => {
    if (input.type === "checkbox" || input.type === "radio") {
      input.checked = false;
    } else {
      input.value = "";
    }
  });
}
/*:::::::::::::::::::::::::::::showEventBlock Not required any more (because new event add button already existed) ::::::::::::::::::::::::::::*/

/**
 * Shows a previously hidden event block.
 * @param {string} eventNumber - e.g. '2', '3'
 * @param {string} typeSuffix - e.g. 'Wed', 'Bday'
 */
/*
export function showEventBlock(eventNumber, typeSuffix) {
  const block = document.getElementById(`event${eventNumber}Block${typeSuffix}`);
  if (!block) return;
  block.style.display = "block";
}
*/