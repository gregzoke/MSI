/* public-smd/modules/smd-i18n.js */

/**
 * Save My Date frontend-only translation helper.
 *
 * Scope:
 * - SMD pages only.
 * - Does not touch MSI / MSI QR.
 * - Does not touch Firebase Functions, payment, CORS, or database logic.
 */

export const SMD_LANG_STORAGE_KEY = "smdLang";

export const SMD_SUPPORTED_LANGS = [
  { code: "en", label: "English" },
  { code: "it", label: "Italiano" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "de", label: "Deutsch" },
  { code: "ja", label: "日本語" },
  { code: "ru", label: "Русский" },
  { code: "sw", label: "Kiswahili" },
  { code: "zh", label: "中文" },
  { code: "ar", label: "العربية" },
  { code: "he", label: "עברית" }
];

const RTL_LANGS = new Set(["ar", "he"]);

const SMD_TRANSLATIONS = {
  en: {
    languageLabel: "Language",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "Simple one-page save-the-date page.",
    logout: "Logout",

    createYourSaveMyDate: "Create your Save My Date",
    category: "Category",
    selectCategory: "Select category",
    private: "Private",
    corporate: "Corporate",

    chooseTemplate: "Choose a template",
    selectCategoryToShowTemplates: "Select a category to show templates.",
    noTemplateSelected: "No template selected.",

    hostName: "Host Name",
    eventReason: "Event / Reason",
    eventReasonPlaceholder: "e.g. Wedding, Birthday Party, Graduation, Product Launch",
    date: "Date",
    city: "City",
    country: "Country",
    formalInvitationToFollow: "Formal Invitation to follow.",

    continue: "Continue",
    creatingOrder: "Creating order...",

    preview: "Preview",
    selectTemplateToPreview: "Select a template to preview.",
    saveMyDatePreview: "Save My Date Preview",

    previewingTemplate: "Previewing {template}",
    selectTemplateFallbackPreview: "Select a template to preview. A fallback preview is shown for now.",

    reviewAndPay: "Review and pay",
    reviewBeforePayment: "Your Save My Date order has been created. Please review the details before payment.",
    orderId: "Order ID",
    template: "Template",
    location: "Location",
    amount: "Amount",
    proceedToPayment: "Proceed to payment",
    proceedToPaymentTitle: "Proceed to Payment",

    orderCreatedPaymentNotStarted: "Order created. Payment has not started yet.",
    noOrderReadyForPayment: "No Save My Date order is ready for payment yet.",
    openingCheckout: "Opening checkout...",
    openingSecureStripeCheckout: "Opening secure Stripe checkout...",
    checkoutUrlMissing: "Checkout URL was not returned.",
    couldNotOpenCheckout: "Could not open checkout.",
    orderCreatedNoOrderId: "Order was created, but no order ID was returned.",
    orderCreationFailed: "Order creation failed",

      userMustClickProceedToPayment: "User must click Proceed to Payment.",

    // Success / host dashboard page
    paymentReceivedTitle: "Payment Received - Save My Date",
    paymentReceived: "Payment received",
    paymentReceivedThanks: "Thank you. Your Save My Date payment was completed successfully.",
    checking: "Checking...",
    missingOrderId: "Missing order ID.",
    loadingOrder: "Loading order...",
    unknown: "unknown",
    couldNotLoadOrder: "Could not load order.",

    shareYourSaveMyDate: "Share your Save My Date",
    shareLinkInstructions: "Send this link to guests so they can view your Save My Date and respond.",
    copyShareLink: "Copy share link",
    copied: "Copied",

    responses: "Responses",
    total: "Total",
    name: "Name",
    email: "Email",
    response: "Response",
    note: "Note",
    submittedAt: "Date",
    noResponsesYet: "No responses yet.",
    guest: "Guest",

    createAnotherSaveMyDate: "Create another Save My Date",

    // Public guest response page
    saveMyDatePreviewTitle: "Save My Date preview",
    loadingSaveMyDate: "Loading Save My Date...",
    invalidSaveMyDateLink: "Invalid Save My Date link.",
    couldNotLoadSaveMyDate: "Could not load this Save My Date page.",

    canYouMakeIt: "Can you make it?",
    yourName: "Your name",
    yourEmail: "Your email",
    optional: "Optional",
    yourAnswer: "Your answer",
    yourNote: "Note",
    iAgreeToThe: "I agree to the",
    termsAndConditions: "Terms & Conditions",
    and: "and",
    privacyNotice: "Privacy Notice",
    submitResponse: "Submit response",
    submitting: "Submitting...",
    submittingYourResponse: "Submitting your response...",
    responseSubmitted: "Thank you. Your response has been submitted.",
    couldNotSubmitResponse: "Could not submit response.",

       dateFallback: "Date",
    hostNameFallback: "Host Name",
    eventReasonFallback: "Event / Reason",

    // Terms page
    termsTitle: "Terms & Conditions - Save My Date",
    termsHeading: "Terms & Conditions",
    lastUpdated: "Last updated: 30 June 2026",
    termsPara1: "Save My Date allows hosts to create and share online date notices. Guests may submit availability responses such as Yes, No, or Maybe.",
    termsPara2: "By submitting a response, you confirm that the information you provide is accurate to the best of your knowledge and may be shared with the host of the Save My Date page.",
    termsPara3: "This page is a starter version and should be replaced with final lawyer-reviewed terms before public launch.",

    // Privacy page
    privacyTitle: "Privacy Notice - Save My Date",
    privacyHeading: "Privacy Notice",
    privacyPara1: "When you submit a Save My Date response, we may collect your name, email address, attendance answer, optional note, submission time, and browser user-agent.",
    privacyPara2: "Your response is made available to the host who shared the Save My Date link with you. We use this information to provide the Save My Date response collection service.",
    privacyPara3: "This page is a starter version and should be replaced with final lawyer-reviewed privacy wording before public launch."
  },

  it: {
    languageLabel: "Lingua",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "Una semplice pagina online per comunicare la data dell’evento.",
    logout: "Esci",

    createYourSaveMyDate: "Crea il tuo Save My Date",
    category: "Categoria",
    selectCategory: "Seleziona categoria",
    private: "Privato",
    corporate: "Aziendale",

    chooseTemplate: "Scegli un modello",
    selectCategoryToShowTemplates: "Seleziona una categoria per mostrare i modelli.",
    noTemplateSelected: "Nessun modello selezionato.",

    hostName: "Nome dell’organizzatore",
    eventReason: "Evento / Motivo",
    eventReasonPlaceholder: "es. Matrimonio, Festa di compleanno, Laurea, Lancio prodotto",
    date: "Data",
    city: "Città",
    country: "Paese",
    formalInvitationToFollow: "Seguirà invito formale.",

    continue: "Continua",
    creatingOrder: "Creazione dell’ordine...",

    preview: "Anteprima",
    selectTemplateToPreview: "Seleziona un modello per vedere l’anteprima.",
    saveMyDatePreview: "Anteprima Save My Date",

    previewingTemplate: "Anteprima di {template}",
    selectTemplateFallbackPreview: "Seleziona un modello per vedere l’anteprima. Per ora viene mostrata un’anteprima di riserva.",

    reviewAndPay: "Rivedi e paga",
    reviewBeforePayment: "Il tuo ordine Save My Date è stato creato. Controlla i dettagli prima del pagamento.",
    orderId: "ID ordine",
    template: "Modello",
    location: "Luogo",
    amount: "Importo",
    proceedToPayment: "Procedi al pagamento",
    proceedToPaymentTitle: "Procedi al pagamento",

    orderCreatedPaymentNotStarted: "Ordine creato. Il pagamento non è ancora iniziato.",
    noOrderReadyForPayment: "Nessun ordine Save My Date è pronto per il pagamento.",
    openingCheckout: "Apertura del checkout...",
    openingSecureStripeCheckout: "Apertura del checkout sicuro Stripe...",
    checkoutUrlMissing: "L’URL del checkout non è stato restituito.",
    couldNotOpenCheckout: "Impossibile aprire il checkout.",
    orderCreatedNoOrderId: "L’ordine è stato creato, ma non è stato restituito alcun ID ordine.",
    orderCreationFailed: "Creazione dell’ordine non riuscita",

    userMustClickProceedToPayment: "L’utente deve cliccare su Procedi al pagamento.",

    // Success / host dashboard page
    paymentReceivedTitle: "Pagamento ricevuto - Save My Date",
    paymentReceived: "Pagamento ricevuto",
    paymentReceivedThanks: "Grazie. Il pagamento del tuo Save My Date è stato completato con successo.",
    checking: "Verifica in corso...",
    missingOrderId: "ID ordine mancante.",
    loadingOrder: "Caricamento ordine...",
    unknown: "sconosciuto",
    couldNotLoadOrder: "Impossibile caricare l’ordine.",

    shareYourSaveMyDate: "Condividi il tuo Save My Date",
    shareLinkInstructions: "Invia questo link agli ospiti affinché possano visualizzare il tuo Save My Date e rispondere.",
    copyShareLink: "Copia link di condivisione",
    copied: "Copiato",

    responses: "Risposte",
    total: "Totale",
    name: "Nome",
    email: "Email",
    response: "Risposta",
    note: "Nota",
    submittedAt: "Data",
    noResponsesYet: "Nessuna risposta ancora.",
    guest: "Ospite",

    createAnotherSaveMyDate: "Crea un altro Save My Date",

    // Public guest response page
    saveMyDatePreviewTitle: "Anteprima Save My Date",
    loadingSaveMyDate: "Caricamento Save My Date...",
    invalidSaveMyDateLink: "Link Save My Date non valido.",
    couldNotLoadSaveMyDate: "Impossibile caricare questa pagina Save My Date.",

    canYouMakeIt: "Puoi partecipare?",
    yourName: "Il tuo nome",
    yourEmail: "La tua email",
    optional: "Facoltativo",
    yourAnswer: "La tua risposta",
    yourNote: "Nota",
    iAgreeToThe: "Accetto i",
    termsAndConditions: "Termini e condizioni",
    and: "e",
    privacyNotice: "Informativa sulla privacy",
    submitResponse: "Invia risposta",
    submitting: "Invio in corso...",
    submittingYourResponse: "Invio della risposta in corso...",
    responseSubmitted: "Grazie. La tua risposta è stata inviata.",
    couldNotSubmitResponse: "Impossibile inviare la risposta.",

    dateFallback: "Data",
    hostNameFallback: "Nome dell’organizzatore",
    eventReasonFallback: "Evento / Motivo",

    // Terms page
    termsTitle: "Termini e condizioni - Save My Date",
    termsHeading: "Termini e condizioni",
    lastUpdated: "Ultimo aggiornamento: 30 giugno 2026",
    termsPara1: "Save My Date consente agli organizzatori di creare e condividere comunicazioni online relative alla data di un evento. Gli ospiti possono inviare risposte di disponibilità come Sì, No o Forse.",
    termsPara2: "Inviando una risposta, confermi che le informazioni fornite sono accurate per quanto a tua conoscenza e possono essere condivise con l’organizzatore della pagina Save My Date.",
    termsPara3: "Questa pagina è una versione iniziale e dovrebbe essere sostituita con termini definitivi revisionati da un legale prima del lancio pubblico.",

    // Privacy page
    privacyTitle: "Informativa sulla privacy - Save My Date",
    privacyHeading: "Informativa sulla privacy",
    privacyPara1: "Quando invii una risposta a Save My Date, possiamo raccogliere il tuo nome, indirizzo email, risposta di partecipazione, nota facoltativa, ora di invio e user-agent del browser.",
    privacyPara2: "La tua risposta viene resa disponibile all’organizzatore che ha condiviso con te il link Save My Date. Utilizziamo queste informazioni per fornire il servizio di raccolta risposte Save My Date.",
    privacyPara3: "Questa pagina è una versione iniziale e dovrebbe essere sostituita con un testo definitivo sulla privacy revisionato da un legale prima del lancio pubblico."
  }
};

function normalizeLang_(value) {
  const raw = String(value || "").trim().toLowerCase();
  const short = raw.split("-")[0];

  return SMD_SUPPORTED_LANGS.some((row) => row.code === short)
    ? short
    : "en";
}

export function getSmdLang() {
  const stored = localStorage.getItem(SMD_LANG_STORAGE_KEY);
  return normalizeLang_(stored || navigator.language || "en");
}

export function setSmdLang(lang) {
  const clean = normalizeLang_(lang);
  localStorage.setItem(SMD_LANG_STORAGE_KEY, clean);
  return clean;
}

export function smdT(key, fallback = "") {
  const lang = getSmdLang();
  const cleanKey = String(key || "").trim();

  if (!cleanKey) return fallback || "";

  return (
    SMD_TRANSLATIONS?.[lang]?.[cleanKey] ||
    SMD_TRANSLATIONS?.en?.[cleanKey] ||
    fallback ||
    cleanKey
  );
}

export function applySmdTranslations(root = document) {
  const lang = getSmdLang();

  document.documentElement.lang = lang;
  document.documentElement.dir = RTL_LANGS.has(lang) ? "rtl" : "ltr";

  root.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    el.textContent = smdT(key, el.textContent || "");
  });

  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    el.setAttribute("placeholder", smdT(key, el.getAttribute("placeholder") || ""));
  });

  root.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
    const key = el.getAttribute("data-i18n-aria-label");
    el.setAttribute("aria-label", smdT(key, el.getAttribute("aria-label") || ""));
  });

  root.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    el.setAttribute("title", smdT(key, el.getAttribute("title") || ""));
  });
}

export function initSmdI18n(options = {}) {
  const selectId = options.selectId || "smdLangSelect";
  const select = document.getElementById(selectId);

  if (select) {
    select.innerHTML = SMD_SUPPORTED_LANGS.map((row) => {
      const selected = row.code === getSmdLang() ? "selected" : "";
      return `<option value="${row.code}" ${selected}>${row.label}</option>`;
    }).join("");

    select.value = getSmdLang();

    select.addEventListener("change", () => {
      setSmdLang(select.value);
      applySmdTranslations(document);
      document.dispatchEvent(new CustomEvent("smd:languagechange", {
        detail: {
          lang: getSmdLang()
        }
      }));
    });
  }

  applySmdTranslations(document);

  return {
    lang: getSmdLang(),
    t: smdT
  };
}