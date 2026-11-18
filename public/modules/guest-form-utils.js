// guest-form-utils.js

/**
 * Binds the full guest form flow for one invitation type.
 * Handles dropdown population, list generation, show/hide toggle, and clear-on-no behavior.
 *
 * @param {string} typeSuffix - e.g., 'Wed', 'Bday', 'Corp1'
 * @param {number} maxGuests - max dropdown value (default: 100)
 */
export function bindGuestFormBehavior(typeSuffix, maxGuests = 100) {
  const radioYes = document.getElementById(`radioYesInvt${typeSuffix}`);
  const radioNo = document.getElementById(`radioNoInvt${typeSuffix}`);
  const formBlock = document.getElementById(`guestFormBlock${typeSuffix}`);
  const dropdown = document.getElementById(`numDropdown${typeSuffix}`);
  const listContainer = document.getElementById(`listContainer${typeSuffix}`);


  // confirming the elements exist.
  if (!radioYes || !radioNo || !formBlock || !dropdown || !listContainer) return;


  // ✅ Fallback: ensure "No" is selected by default if nothing is selected
  if (!radioYes.checked && !radioNo.checked) {
  radioNo.checked = true;
}


  // Populate the dropdown
  dropdown.innerHTML = "";
  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = `Select how many guests names you want printed on invitations (up to ${maxGuests} per order)`;
  defaultOption.disabled = true;
  defaultOption.selected = true;
  dropdown.appendChild(defaultOption);

  for (let i = 1; i <= maxGuests; i++) {
    const option = document.createElement("option");
    option.value = i;
    option.textContent = i;
    dropdown.appendChild(option);
  }

  // Dropdown change event: generate guest input list
  dropdown.addEventListener("change", function () {
    const count = parseInt(dropdown.value, 10);
    listContainer.innerHTML = "";
    for (let i = 1; i <= count; i++) {
      const input = document.createElement("input");
      input.type = "text";
      input.placeholder = `Invitee Name ${i}`;
      input.className = "listItem";
      input.maxLength = 30;
      listContainer.appendChild(input);
      listContainer.appendChild(document.createElement("br"));
    }
  });

  // Show/hide and clear form logic
  function updateVisibility() {
    const show = radioYes.checked;
    formBlock.style.display = show ? "block" : "none";
    dropdown.disabled = !show;
    if (!show) {
      dropdown.value = "";
      listContainer.innerHTML = "";
    }
  }

  // Bind radio changes
  radioYes.addEventListener("change", updateVisibility);
  radioNo.addEventListener("change", updateVisibility);

  // Initialize state
  updateVisibility();
}
