// people-static-i18n.js
// Static people.html translation layer.
// Dynamic alerts, summaries, edit-mode messages and generated labels remain in people.js
// and are intentionally handled in the next translation phase.

(() => {
  "use strict";

  const RTL_LANGUAGES = new Set(["ar", "he", "fa", "ur"]);

  function normalizeLanguage_(value) {
    return String(value || "en").split("-")[0].toLowerCase().trim() || "en";
  }

  function i18nReady_() {
    const i18n = window.i18next;
    if (!i18n || typeof i18n.t !== "function" || i18n.isInitialized !== true) {
      return false;
    }

    if (typeof i18n.hasLoadedNamespace === "function") {
      try {
        return i18n.hasLoadedNamespace("translation");
      } catch {
        return false;
      }
    }

    return true;
  }

  function t_(key, fallback) {
    try {
      if (i18nReady_()) {
        return window.i18next.t(key, { defaultValue: fallback });
      }
    } catch (error) {
      console.warn("[PEOPLE-I18N] fallback used:", key, error?.message || error);
    }

    return fallback;
  }

  function selectedNodes_(selector, index) {
    const nodes = Array.from(document.querySelectorAll(selector));
    if (index == null) return nodes;
    return nodes[index] ? [nodes[index]] : [];
  }

  function setText_(binding) {
    const value = t_(binding.key, binding.fallback);
    selectedNodes_(binding.selector, binding.index).forEach((element) => {
      element.textContent = value;
    });
  }

  function setHtml_(binding) {
    const value = t_(binding.key, binding.fallback);
    selectedNodes_(binding.selector, binding.index).forEach((element) => {
      // Translation files are MSI-controlled resources.
      element.innerHTML = value;
    });
  }

  function setLeadingText_(binding) {
    const value = t_(binding.key, binding.fallback);
    selectedNodes_(binding.selector, binding.index).forEach((element) => {
      const firstTextNode = Array.from(element.childNodes)
        .find((node) => node.nodeType === Node.TEXT_NODE);

      if (firstTextNode) {
        firstTextNode.nodeValue = value;
      } else {
        element.insertBefore(document.createTextNode(value), element.firstChild);
      }
    });
  }

  function setAttribute_(binding) {
    const value = t_(binding.key, binding.fallback);

    selectedNodes_(binding.selector, binding.index).forEach((element) => {
      element.setAttribute(binding.attribute, value);

      // Bootstrap moves tooltip titles to data-bs-original-title after initialization.
      if (binding.attribute === "title" && element.hasAttribute("data-bs-toggle")) {
        element.setAttribute("data-bs-original-title", value);
      }
    });
  }

  const TEXT_BINDINGS = [
    { selector: "title", key: "people.page.title", fallback: "MySpecialInvitation" },

    { selector: "#hostAdminWrap small.text-muted", key: "people.portal.host_hint", fallback: "To manage existing invitations (if you have one), go to:" },
    { selector: "#lnkHostAdmin small", key: "people.portal.host_link", fallback: "Host-Admin-Dashboard" },
    { selector: "#agentDashboardWrap small.text-muted", key: "people.portal.agent_hint", fallback: "To view your sales-agent activity, go to:" },
    { selector: "#lnkAgentDashboard small", key: "people.portal.agent_link", fallback: "Agent-Dashboard" },
    { selector: "#scannerPortalWrap small.text-muted", key: "people.portal.scanner_hint", fallback: "To access your QR scanning workspace, go to:" },
    { selector: "#lnkScannerPortal small", key: "people.portal.scanner_link", fallback: "MSI QR Code" },

    { selector: "#exampleModalLabel", key: "people.account.delete_title", fallback: "Delete Confirmation" },
    { selector: "#exampleModal .modal-body > p", key: "people.account.delete_question", fallback: "Do you want to delete this user?" },
    { selector: "label[for='passwordInp']", key: "people.account.password", fallback: "Password" },
    { selector: "#exampleModal .modal-footer .btn-secondary", key: "people.common.no", fallback: "No" },
    { selector: "#confirmdeletebtn", key: "people.account.delete_yes", fallback: "Yes, Delete" },
    { selector: "#signoutbutton", key: "people.account.sign_out", fallback: "Sign Out" },

    { selector: "#section1 h5", index: 0, key: "people.selection.private_title", fallback: "Select Your Private Invitation Type" },
    { selector: "#privateInvitations option[value='']", key: "people.selection.private_lock_hint", fallback: "This selection will lock corporate invitation selection(below)" },
    { selector: "#section1 h5", index: 1, key: "people.selection.corporate_title", fallback: "Select Your Corporate Invitation Type" },
    { selector: "#corporateInvitations option[value='']", key: "people.selection.corporate_lock_hint", fallback: "This selection will lock private invitation selection(above)" },

    { selector: "#privateInvitations option[value='Wedding']", key: "people.type.wedding", fallback: "Wedding" },
    { selector: "#privateInvitations option[value='Birthday']", key: "people.type.birthday", fallback: "Birthday" },
    { selector: "#privateInvitations option[value='Prvtprty']", key: "people.type.private_party", fallback: "Private Party" },
    { selector: "#privateInvitations option[value='Clbprty']", key: "people.type.club_party", fallback: "Club Party" },
    { selector: "#privateInvitations option[value='Anivsry']", key: "people.type.anniversary", fallback: "Anniversary" },
    { selector: "#privateInvitations option[value='Christ']", key: "people.type.christian", fallback: "Christian" },
    { selector: "#privateInvitations option[value='Muslim']", key: "people.type.muslim", fallback: "Muslim" },
    { selector: "#privateInvitations option[value='Judea']", key: "people.type.jewish", fallback: "Jewish" },
    { selector: "#privateInvitations option[value='Buddha']", key: "people.type.buddhist", fallback: "Buddhist" },
    { selector: "#privateInvitations option[value='Grdtn']", key: "people.type.graduation", fallback: "Graduation" },
    { selector: "#privateInvitations option[value='Funrl']", key: "people.type.funeral", fallback: "Funeral" },
    { selector: "#privateInvitations option[value='Othrs']", key: "people.type.others", fallback: "Others" },

    { selector: "#corporateInvitations option[value='Evnt']", key: "people.type.event", fallback: "Event" },
    { selector: "#corporateInvitations option[value='Cnvtn']", key: "people.type.convention", fallback: "Convention" },
    { selector: "#corporateInvitations option[value='Ingurtn']", key: "people.type.inauguration", fallback: "Inauguration" },
    { selector: "#corporateInvitations option[value='Anivsry']", key: "people.type.anniversary", fallback: "Anniversary" },
    { selector: "#corporateInvitations option[value='Yrendprty']", key: "people.type.year_end_party", fallback: "Year End Party" },
    { selector: "#corporateInvitations option[value='Sminr']", key: "people.type.seminar", fallback: "Seminar" },
    { selector: "#corporateInvitations option[value='Othrs']", key: "people.type.others", fallback: "Others" },

    { selector: "#uploadBlock h4", index: 0, key: "people.image_choice.intro", fallback: "To start, you can:" },
    { selector: "#uploadBlock h6", index: 0, key: "people.image_choice.add_local", fallback: "Add your locally stored image to the invitation template" },
    { selector: "#uploadBlock h4", index: 1, key: "people.common.or", fallback: "OR" },
    { selector: "#uploadBlock h6", index: 1, key: "people.image_choice.use_ready_made", fallback: "Use MySpecialInvitation ready-made images" },
    { selector: "#uploadBlock h4", index: 2, key: "people.image_choice.start_selection", fallback: "Start with making a selection below" },
    { selector: "label[for='radioUseImageYes_wed'] span", key: "people.image_choice.use_personal_image", fallback: "Use My Personal Image" },

    { selector: "#guideStepUpload", key: "people.upload.step_1", fallback: "STEP-1: Proceed with uploading your image here" },
    { selector: "#guideStepForm", key: "people.upload.step_2", fallback: "STEP-2: Fill out the form below and submit" },
    { selector: "label[for='fileInput']", key: "people.upload.label", fallback: "Upload your image" },

    { selector: "#typeFields_wedding h3 u", key: "people.private.wedding.title", fallback: "Bride and Bridegroom Details" },
    { selector: "#typeFields_wedding .invalid-feedback", index: 0, key: "people.private.wedding.bride_required", fallback: "Bride Name is required." },
    { selector: "#typeFields_wedding .invalid-feedback", index: 1, key: "people.private.wedding.groom_required", fallback: "Bridegroom Name is required." },

    { selector: "#typeFields_birthday h3 u", key: "people.private.birthday.title", fallback: "Birthday Details" },

    { selector: "#typeFields_private_privateparty h3 u", key: "people.private.private_party.title", fallback: "Private Party Details" },
    { selector: "#typeFields_private_clubparty h3 u", key: "people.private.club_party.title", fallback: "Club Party Details" },
    { selector: "#typeFields_private_anniversary h3 u", key: "people.private.anniversary.title", fallback: "Anniversary Details" },
    { selector: "#typeFields_private_christian h3 u", key: "people.private.christian.title", fallback: "Christian Invitation Details" },
    { selector: "#typeFields_private_muslim h3 u", key: "people.private.muslim.title", fallback: "Muslim Invitation Details" },
    { selector: "#typeFields_private_jewish h3 u", key: "people.private.jewish.title", fallback: "Jewish Invitation Details" },
    { selector: "#typeFields_private_buddhist h3 u", key: "people.private.buddhist.title", fallback: "Buddhist Invitation Details" },
    { selector: "#typeFields_private_graduation h3 u", key: "people.private.graduation.title", fallback: "Graduation Details" },
    { selector: "#typeFields_private_funeral h3 u", key: "people.private.funeral.title", fallback: "Funeral / Memorial Details" },

    {
      selector: [
        "#typeFields_birthday .invalid-feedback",
        "#typeFields_private_privateparty .invalid-feedback:first-of-type",
        "#typeFields_private_clubparty .invalid-feedback:first-of-type",
        "#typeFields_private_anniversary .invalid-feedback:first-of-type",
        "#typeFields_private_christian .invalid-feedback:first-of-type",
        "#typeFields_private_muslim .invalid-feedback:first-of-type",
        "#typeFields_private_jewish .invalid-feedback:first-of-type",
        "#typeFields_private_buddhist .invalid-feedback:first-of-type",
        "#typeFields_private_graduation .invalid-feedback:first-of-type",
        "#typeFields_private_funeral .invalid-feedback:first-of-type"
      ].join(","),
      key: "people.validation.name_required",
      fallback: "Name is required."
    },
    {
      selector: [
        "#typeFields_private_privateparty .invalid-feedback:last-of-type",
        "#typeFields_private_clubparty .invalid-feedback:last-of-type",
        "#typeFields_private_anniversary .invalid-feedback:last-of-type",
        "#typeFields_private_christian .invalid-feedback:last-of-type",
        "#typeFields_private_muslim .invalid-feedback:last-of-type",
        "#typeFields_private_jewish .invalid-feedback:last-of-type",
        "#typeFields_private_buddhist .invalid-feedback:last-of-type",
        "#typeFields_private_graduation .invalid-feedback:last-of-type",
        "#typeFields_private_funeral .invalid-feedback:last-of-type"
      ].join(","),
      key: "people.validation.invitation_note_required",
      fallback: "Invitation note is required."
    },

    { selector: "#typeFields_others h3 u", key: "people.others.title", fallback: "Other Invitation Details" },
    { selector: "#typeFields_others .invalid-feedback", index: 0, key: "people.others.label_required", fallback: "Invitation type / title is required." },
    { selector: "#typeFields_others .invalid-feedback", index: 1, key: "people.others.description_validation", fallback: "Description is optional, but must be shorter than 500 characters." },

    { selector: "#typeFields_event h3 u", key: "people.corporate.event.title", fallback: "Corporate Event Details" },
    { selector: "#typeFields_event .invalid-feedback", index: 0, key: "people.corporate.event.name_required", fallback: "Event name is required." },
    { selector: "#typeFields_event .invalid-feedback", index: 1, key: "people.validation.invitation_note_required", fallback: "Invitation note is required." },

    { selector: "#typeFields_convention h3 u", key: "people.corporate.convention.title", fallback: "Corporate Convention Details" },
    { selector: "#typeFields_convention .invalid-feedback", index: 0, key: "people.corporate.convention.name_required", fallback: "Convention name is required." },
    { selector: "#typeFields_convention .invalid-feedback", index: 1, key: "people.validation.invitation_note_required", fallback: "Invitation note is required." },

    { selector: "#typeFields_inauguration h3 u", key: "people.corporate.inauguration.title", fallback: "Corporate Inauguration Details" },
    { selector: "#typeFields_inauguration .invalid-feedback", index: 0, key: "people.corporate.inauguration.name_required", fallback: "Inauguration name is required." },
    { selector: "#typeFields_inauguration .invalid-feedback", index: 1, key: "people.validation.invitation_note_required", fallback: "Invitation note is required." },

    { selector: "#typeFields_corporate_anniversary h3 u", key: "people.corporate.anniversary.title", fallback: "Anniversary Details" },
    { selector: "#typeFields_corporate_anniversary .invalid-feedback", index: 0, key: "people.corporate.anniversary.name_required", fallback: "Anniversary name is required." },
    { selector: "#typeFields_corporate_anniversary .invalid-feedback", index: 1, key: "people.validation.invitation_note_required", fallback: "Invitation note is required." },

    { selector: "#typeFields_yearendparty h3 u", key: "people.corporate.year_end_party.title", fallback: "Year End Party Details" },
    { selector: "#typeFields_yearendparty .invalid-feedback", index: 0, key: "people.corporate.year_end_party.name_required", fallback: "Year end party name is required." },
    { selector: "#typeFields_yearendparty .invalid-feedback", index: 1, key: "people.validation.invitation_note_required", fallback: "Invitation note is required." },

    { selector: "#typeFields_seminar h3 u", key: "people.corporate.seminar.title", fallback: "Corporate Seminar Details" },
    { selector: "#typeFields_seminar .invalid-feedback", index: 0, key: "people.corporate.seminar.name_required", fallback: "Seminar name is required." },
    { selector: "#typeFields_seminar .invalid-feedback", index: 1, key: "people.validation.invitation_note_required", fallback: "Invitation note is required." },

    { selector: "[id^='livestreamBlock_'] .form-label strong", key: "people.livestream.label", fallback: "With livestream" },
    { selector: "input[id^='hasLivestreamYes_'] + label", key: "people.common.yes", fallback: "Yes" },
    { selector: "input[id^='hasLivestreamNo_'] + label", key: "people.common.no", fallback: "No" },

    { selector: "#eventDetailsTitle", key: "people.events.section_title", fallback: "Event Details" },
    { selector: "#eventAddressNotice", key: "people.events.address_notice", fallback: "ATTENTION: Accurate addressing is important, will determine location map precision later" },
    { selector: "#event1RequiredNotice", key: "people.events.event1_required_notice", fallback: "Event Type-1 is required" },

    { selector: "#tpy1Evt option[value='']", key: "people.events.add_type_1", fallback: "Add: Event Type-1 *" },
    { selector: "#tpy2Evt option[value='']", key: "people.events.add_type_2", fallback: "Add: Event Type-2" },
    { selector: "#tpy3Evt option[value='']", key: "people.events.add_type_3", fallback: "Add: Event Type-3" },
    { selector: "select[id^='tpy'][id$='Evt'] option[value='Religious']", key: "people.events.type.religious", fallback: "Religious" },
    { selector: "select[id^='tpy'][id$='Evt'] option[value='Restauration']", key: "people.events.type.restauration", fallback: "Restauration" },
    { selector: "select[id^='tpy'][id$='Evt'] option[value='Refreshment']", key: "people.events.type.refreshment", fallback: "Refreshment" },
    { selector: "select[id^='tpy'][id$='Evt'] option[value='Party']", key: "people.events.type.party", fallback: "Party" },
    { selector: "select[id^='tpy'][id$='Evt'] option[value='Outdoor']", key: "people.events.type.outdoor", fallback: "Outdoor" },
    { selector: "select[id^='tpy'][id$='Evt'] option[value='Sit-in']", key: "people.events.type.sit_in", fallback: "Sit-in" },
    { selector: "select[id^='tpy'][id$='Evt'] option[value='Others']", key: "people.events.type.others_comment", fallback: "Others (please describe with a comment)" },
    { selector: ".msi-event-row .invalid-feedback", key: "people.events.address_validation", fallback: "Address is required." },
    { selector: "[data-msi-remove-event-block='event2BlockWed']", key: "people.events.remove_2", fallback: "✖ Remove Event 2, if not needed" },
    { selector: "[data-msi-remove-event-block='event3BlockWed']", key: "people.events.remove_3", fallback: "✖ Remove Event 3, if not needed" },

    { selector: "#personalizationTitle", key: "people.personalization.title", fallback: "Personalization" },
    { selector: "#personalizationQuestion", key: "people.personalization.question", fallback: "Would you like to personalize the invitations with your guests' names?" },
    { selector: "#personalizationYesLabel", key: "people.common.yes", fallback: "Yes" },
    { selector: "#personalizationNoLabel", key: "people.common.no", fallback: "No" },
    { selector: "#numDropdownWed option[value='']", key: "people.personalization.guest_count_placeholder", fallback: "Select number of guests for the invitation" },

    { selector: "#pdfQrPackageBlock h4 u", key: "people.pdf_qr.title", fallback: "PDF / QR Ticket Option" },
    { selector: "#pdfQrPackageBlock > p", key: "people.pdf_qr.description", fallback: "Guest names are used for RSVP and invitation management. Personalized PDF/QR tickets are optional and are charged separately." },
    { selector: "label[for='pdfQrNo']", key: "people.pdf_qr.digital_only", fallback: "Digital invitation only — no personalized PDF/QR tickets" },
    { selector: "label[for='pdfQrYes']", key: "people.pdf_qr.add_tickets", fallback: "Add personalized PDF/QR tickets — €3 per ticket" },
    { selector: "#pdfQrQuantityHint", key: "people.pdf_qr.quantity_hint", fallback: "If you already entered guest names, we can suggest the same number, but you can adjust it." },
    { selector: "#pdfQrQuantityBlock .invalid-feedback", key: "people.pdf_qr.quantity_required", fallback: "Please enter the number of personalized PDF/QR tickets you want to buy." },

    { selector: "#promotionsTitle", key: "people.promotions.title", fallback: "Promotions" },
    { selector: "#wedprmocd + .invalid-feedback", key: "people.promotions.invalid", fallback: "Does not match." },

    { selector: "label[for='tncCheckbox']", key: "people.terms.label", fallback: "Agree to terms and conditions" },
    { selector: "#tncCheckbox ~ .invalid-feedback", key: "people.terms.required", fallback: "You must agree before submitting." },

    { selector: "#buttonTextWed", key: "people.actions.send", fallback: "Send" },

    { selector: "#summaryModal .modal-title font[color='green']", key: "people.summary.publish_now", fallback: "Save this draft and publish the Invitation now-" },
    { selector: "#summaryChoiceOr", key: "people.summary.or", fallback: "or" },
    { selector: "#summaryModal .modal-title font[color='red']", key: "people.summary.cancel_correct", fallback: "-Cancel to Correct(if required)" },
    { selector: "#confirmSubmitBtn", key: "people.actions.save_draft", fallback: "Save Draft" },
    { selector: "#cancelSubmitBtn", key: "people.actions.cancel", fallback: "Cancel" }
  ];

  const HTML_BINDINGS = [
    {
      selector: "label[for='radioUseImageNo_wed'] span",
      key: "people.image_choice.use_msi_template_html",
      fallback: "Use MySpecialInvitation<br>Template"
    }
  ];

  const LEADING_TEXT_BINDINGS = [
    { selector: ".msi-event-date-col .msi-mini-field-label", key: "people.events.date", fallback: "📅 Date" },
    { selector: ".msi-event-time-col .msi-mini-field-label", key: "people.events.time", fallback: "⏰ Time" }
  ];

  const ATTRIBUTE_BINDINGS = [
    { selector: "#exampleModal .btn-close, #summaryModal .btn-close", attribute: "aria-label", key: "people.common.close", fallback: "Close" },
    { selector: "#passwordInp", attribute: "placeholder", key: "people.account.password", fallback: "Password" },

    { selector: ".page-header img", attribute: "alt", key: "people.alt.banner", fallback: "MSI banner" },
    { selector: "label[for='radioUseImageNo_wed'] img", attribute: "alt", key: "people.image_choice.alt_msi", fallback: "Use default image" },
    { selector: "label[for='radioUseImageYes_wed'] img", attribute: "alt", key: "people.image_choice.alt_personal", fallback: "Upload your image" },
    { selector: "body > div[align='right'] img", attribute: "alt", key: "people.alt.logo", fallback: "Logo" },

    { selector: "#BrideNm", attribute: "placeholder", key: "people.private.wedding.bride_placeholder", fallback: "Bride Name" },
    { selector: "#BridegrmNm", attribute: "placeholder", key: "people.private.wedding.groom_placeholder", fallback: "Bridegroom Name" },
    { selector: "#weddingStry", attribute: "placeholder", key: "people.private.wedding.statement_placeholder", fallback: "Your invitation statement. (e.g. we are happy to invite you to our wedding)" },

    { selector: "#BdayNm", attribute: "placeholder", key: "people.private.birthday.name_placeholder", fallback: "Celebrant Name" },
    { selector: "#bdaycmnt", attribute: "placeholder", key: "people.private.birthday.statement_placeholder", fallback: "Your invitation statement. (e.g. We are happy to invite you to the birthday celebration...)" },

    { selector: "#PrivatePartyNm", attribute: "placeholder", key: "people.private.private_party.name_placeholder", fallback: "Private Party Name" },
    { selector: "#privatepartycmnt", attribute: "placeholder", key: "people.private.private_party.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our private party...)" },

    { selector: "#ClubPartyNm", attribute: "placeholder", key: "people.private.club_party.name_placeholder", fallback: "Club Party Name" },
    { selector: "#clubpartycmnt", attribute: "placeholder", key: "people.private.club_party.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our club party...)" },

    { selector: "#PrivateAnniversaryNm", attribute: "placeholder", key: "people.private.anniversary.name_placeholder", fallback: "Anniversary Name" },
    { selector: "#privateanniversarycmnt", attribute: "placeholder", key: "people.private.anniversary.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our anniversary celebration...)" },

    { selector: "#ChristianNm", attribute: "placeholder", key: "people.private.christian.name_placeholder", fallback: "Christian Invitation Name" },
    { selector: "#christiancmnt", attribute: "placeholder", key: "people.private.christian.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our Christian ceremony...)" },

    { selector: "#MuslimNm", attribute: "placeholder", key: "people.private.muslim.name_placeholder", fallback: "Muslim Invitation Name" },
    { selector: "#muslimcmnt", attribute: "placeholder", key: "people.private.muslim.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our Muslim ceremony...)" },

    { selector: "#JewishNm", attribute: "placeholder", key: "people.private.jewish.name_placeholder", fallback: "Jewish Invitation Name" },
    { selector: "#jewishcmnt", attribute: "placeholder", key: "people.private.jewish.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our Jewish ceremony...)" },

    { selector: "#BuddhistNm", attribute: "placeholder", key: "people.private.buddhist.name_placeholder", fallback: "Buddhist Invitation Name" },
    { selector: "#buddhistcmnt", attribute: "placeholder", key: "people.private.buddhist.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our Buddhist ceremony...)" },

    { selector: "#GraduationNm", attribute: "placeholder", key: "people.private.graduation.name_placeholder", fallback: "Graduation Name" },
    { selector: "#graduationcmnt", attribute: "placeholder", key: "people.private.graduation.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our graduation celebration...)" },

    { selector: "#FuneralNm", attribute: "placeholder", key: "people.private.funeral.name_placeholder", fallback: "Funeral / Memorial Name" },
    { selector: "#funeralcmnt", attribute: "placeholder", key: "people.private.funeral.statement_placeholder", fallback: "Your invitation statement. (e.g. We invite you to join us for a memorial service...)" },

    { selector: "#otherInvitationLabel", attribute: "placeholder", key: "people.others.label_placeholder", fallback: "Invitation type / title (e.g. House Warming, Baby Shower, Team Dinner)" },
    { selector: "#otherInvitationDescription", attribute: "placeholder", key: "people.others.description_placeholder", fallback: "Optional invitation description or note to your invitees" },

    { selector: "#EvntNm", attribute: "placeholder", key: "people.corporate.event.name_placeholder", fallback: "Event Name" },
    { selector: "#evntcmnt", attribute: "placeholder", key: "people.corporate.event.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our corporate event...)" },

    { selector: "#ConventionNm", attribute: "placeholder", key: "people.corporate.convention.name_placeholder", fallback: "Convention Name" },
    { selector: "#conventioncmnt", attribute: "placeholder", key: "people.corporate.convention.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our convention...)" },

    { selector: "#InaugurationNm", attribute: "placeholder", key: "people.corporate.inauguration.name_placeholder", fallback: "Inauguration Name" },
    { selector: "#inaugurationcmnt", attribute: "placeholder", key: "people.corporate.inauguration.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our inauguration...)" },

    { selector: "#CorporateAnniversaryNm", attribute: "placeholder", key: "people.corporate.anniversary.name_placeholder", fallback: "Anniversary Name" },
    { selector: "#corporateanniversarycmnt", attribute: "placeholder", key: "people.corporate.anniversary.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our anniversary...)" },

    { selector: "#YearEndPartyNm", attribute: "placeholder", key: "people.corporate.year_end_party.name_placeholder", fallback: "Year End Party Name" },
    { selector: "#yearendpartycmnt", attribute: "placeholder", key: "people.corporate.year_end_party.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our year end party...)" },

    { selector: "#SeminarNm", attribute: "placeholder", key: "people.corporate.seminar.name_placeholder", fallback: "Seminar Name" },
    { selector: "#seminarcmnt", attribute: "placeholder", key: "people.corporate.seminar.statement_placeholder", fallback: "Your invitation statement. (e.g. We are pleased to invite you to our seminar...)" },

    { selector: "#eventDetailsInfo", attribute: "title", key: "people.events.tooltip", fallback: "You can register up to 3 different events(main event, followup event etc...)" },
    { selector: "input[id^='tpy'][id$='Dt']", attribute: "aria-label", key: "people.events.date_aria", fallback: "Event date" },
    { selector: "input[id^='tpy'][id$='Tm']", attribute: "aria-label", key: "people.events.time_aria", fallback: "Event time" },

    { selector: "#tpy1Ctry", attribute: "placeholder", key: "people.events.country_required", fallback: "Country *" },
    { selector: "#tpy1Cty", attribute: "placeholder", key: "people.events.city_required", fallback: "City *" },
    { selector: "#tpy1Adrs", attribute: "placeholder", key: "people.events.address_required", fallback: "Address *" },
    { selector: "#tpy2Ctry, #tpy3Ctry", attribute: "placeholder", key: "people.events.country", fallback: "Country" },
    { selector: "#tpy2Cty, #tpy3Cty", attribute: "placeholder", key: "people.events.city", fallback: "City" },
    { selector: "#tpy2Adrs, #tpy3Adrs", attribute: "placeholder", key: "people.events.address", fallback: "Address" },
    { selector: "#tpy1Cmnt, #tpy2Cmnt, #tpy3Cmnt", attribute: "placeholder", key: "people.events.comment", fallback: "Comment" },

    { selector: "#personalizationInfo", attribute: "title", key: "people.personalization.tooltip", fallback: "Select 'Yes' to enable selection box below" },
    { selector: "#guestOrdersInfo", attribute: "title", key: "people.personalization.order_tooltip", fallback: "1 order comes with max 100 guests names possibility. 2 orders = 200 guests names, 3 orders = 300 guests names etc..." },

    { selector: "#pdfQrQuantityInput", attribute: "placeholder", key: "people.pdf_qr.quantity_placeholder", fallback: "Number of personalized PDF/QR tickets here. Example: 5" },
    { selector: "#wedprmocd", attribute: "placeholder", key: "people.promotions.placeholder", fallback: "Type promo code here, if you have one(10% 0ff)" }
  ];

  const CSS_VARIABLE_BINDINGS = [
    { name: "--msi-event-card-1-title", key: "people.events.card_1", fallback: "Event 1 — Required" },
    { name: "--msi-event-card-2-title", key: "people.events.card_2", fallback: "Event 2 — Optional" },
    { name: "--msi-event-card-3-title", key: "people.events.card_3", fallback: "Event 3 — Optional" }
  ];

  function applyDirection_() {
    const language = normalizeLanguage_(
      window.i18next?.resolvedLanguage ||
      window.i18next?.language ||
      localStorage.getItem("msiSelectedLanguage") ||
      document.documentElement.lang ||
      "en"
    );

    document.documentElement.lang = language;
    document.documentElement.dir = RTL_LANGUAGES.has(language) ? "rtl" : "ltr";

    const switcher = document.getElementById("languageSwitcher");
    if (switcher && Array.from(switcher.options).some((option) => option.value === language)) {
      switcher.value = language;
    }
  }

  function applyPeopleStaticTranslations_() {
    applyDirection_();

    TEXT_BINDINGS.forEach(setText_);
    HTML_BINDINGS.forEach(setHtml_);
    LEADING_TEXT_BINDINGS.forEach(setLeadingText_);
    ATTRIBUTE_BINDINGS.forEach(setAttribute_);

    CSS_VARIABLE_BINDINGS.forEach((binding) => {
      const value = t_(binding.key, binding.fallback);
      document.documentElement.style.setProperty(binding.name, JSON.stringify(value));
    });
  }

  function bindLanguageSwitcher_() {
    const switcher = document.getElementById("languageSwitcher");
    if (!switcher || switcher.dataset.peopleI18nBound === "1") return;

    switcher.dataset.peopleI18nBound = "1";

    switcher.addEventListener("change", async () => {
      const language = normalizeLanguage_(switcher.value);

      try {
        localStorage.setItem("msiSelectedLanguage", language);
      } catch {}

      if (window.i18next?.language !== language) {
        await window.i18next?.changeLanguage?.(language);
      }

      applyPeopleStaticTranslations_();
    });
  }

  function bindI18nEvents_() {
    const i18n = window.i18next;
    if (!i18n || typeof i18n.on !== "function") return false;

    if (window.__msiPeopleStaticI18nEventsBound) return true;
    window.__msiPeopleStaticI18nEventsBound = true;

    i18n.on("initialized", applyPeopleStaticTranslations_);
    i18n.on("loaded", applyPeopleStaticTranslations_);
    i18n.on("languageChanged", applyPeopleStaticTranslations_);

    return true;
  }

  function boot_() {
    bindLanguageSwitcher_();
    bindI18nEvents_();
    applyPeopleStaticTranslations_();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot_, { once: true });
  } else {
    boot_();
  }

  // i18n-init-umd.js loads locale files asynchronously.
  [0, 100, 300, 700, 1500].forEach((delay) => {
    setTimeout(() => {
      bindLanguageSwitcher_();
      bindI18nEvents_();
      applyPeopleStaticTranslations_();
    }, delay);
  });
})();
