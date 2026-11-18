// guest-form-toggle.js

/*
✅ Guest form logic is now fully modularized in guest-form-utils.js via:

🔁 bindGuestFormBehavior(typeSuffix, maxGuests = 100)
This one function handles:

Dropdown population

List generation

Show/hide based on Yes/No radio buttons

Clearing inputs if "No" is selected

✅ How to Use (e.g. in people.js)
✅ 1. In your HTML
Make sure the IDs follow the convention:

html
Copy
Edit
<input id="radioYesInvtWed" ...>
<input id="radioNoInvtWed" ...>
<select id="numDropdownWed">...</select>
<div id="listContainerWed"></div>
<div id="guestFormBlockWed">...</div>
✅ 2. In your script (after importing):
javascript
Copy
Edit
import { bindGuestFormBehavior } from "./js/guest-form-utils.js";

document.addEventListener("DOMContentLoaded", () => {
  bindGuestFormBehavior("Wed");
  bindGuestFormBehavior("Bday");
  // Add others as needed
});

*/



/**
 * Binds radio button logic to show/hide and enable/disable the guest form fields.
 * Works for multiple invitation types by passing type suffix.
 *
 * @param {string} typeSuffix - e.g. 'Wed', 'Bday', 'Corp' (used to find matching element IDs)
 */
export function bindGuestFormToggle(typeSuffix) {
  const radioYes = document.getElementById(`radioYesInvt${typeSuffix}`);
  const radioNo = document.getElementById(`radioNoInvt${typeSuffix}`); // optional
  const formBlock = document.getElementById(`guestFormBlock${typeSuffix}`);
  const dropdown = document.getElementById(`numDropdown${typeSuffix}`);

  if (!radioYes || !formBlock || !dropdown) return;

  function updateVisibility() {
    const show = radioYes.checked;
    formBlock.style.display = show ? "block" : "none";
    dropdown.disabled = !show;
  }

  radioYes.addEventListener("change", updateVisibility);
  if (radioNo) {
    radioNo.addEventListener("change", updateVisibility);
  }

  updateVisibility(); // Run on load
}
