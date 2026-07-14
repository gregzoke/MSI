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

    yes: "Yes",
    no: "No",
    maybe: "Maybe",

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

    yes: "Sì",
    no: "No",
    maybe: "Forse",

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
  },

  fr: {
    languageLabel: "Langue",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "Une page simple en ligne pour annoncer la date de votre événement.",
    logout: "Déconnexion",

    createYourSaveMyDate: "Créer votre Save My Date",
    category: "Catégorie",
    selectCategory: "Sélectionner une catégorie",
    private: "Privé",
    corporate: "Entreprise",

    chooseTemplate: "Choisir un modèle",
    selectCategoryToShowTemplates: "Sélectionnez une catégorie pour afficher les modèles.",
    noTemplateSelected: "Aucun modèle sélectionné.",

    hostName: "Nom de l’organisateur",
    eventReason: "Événement / Motif",
    eventReasonPlaceholder: "ex. Mariage, Anniversaire, Remise de diplôme, Lancement de produit",
    date: "Date",
    city: "Ville",
    country: "Pays",
    formalInvitationToFollow: "Une invitation officielle suivra.",

    continue: "Continuer",
    creatingOrder: "Création de la commande...",

    preview: "Aperçu",
    selectTemplateToPreview: "Sélectionnez un modèle pour voir l’aperçu.",
    saveMyDatePreview: "Aperçu Save My Date",
    previewingTemplate: "Aperçu de {template}",
    selectTemplateFallbackPreview: "Sélectionnez un modèle pour voir l’aperçu. Un aperçu de secours est affiché pour le moment.",

    reviewAndPay: "Vérifier et payer",
    reviewBeforePayment: "Votre commande Save My Date a été créée. Veuillez vérifier les détails avant le paiement.",
    orderId: "ID de commande",
    template: "Modèle",
    location: "Lieu",
    amount: "Montant",
    proceedToPayment: "Procéder au paiement",
    proceedToPaymentTitle: "Procéder au paiement",

    orderCreatedPaymentNotStarted: "Commande créée. Le paiement n’a pas encore commencé.",
    noOrderReadyForPayment: "Aucune commande Save My Date n’est prête pour le paiement.",
    openingCheckout: "Ouverture du paiement...",
    openingSecureStripeCheckout: "Ouverture du paiement sécurisé Stripe...",
    checkoutUrlMissing: "L’URL de paiement n’a pas été retournée.",
    couldNotOpenCheckout: "Impossible d’ouvrir le paiement.",
    orderCreatedNoOrderId: "La commande a été créée, mais aucun ID de commande n’a été retourné.",
    orderCreationFailed: "Échec de la création de la commande",

    userMustClickProceedToPayment: "L’utilisateur doit cliquer sur Procéder au paiement.",

    // Success / host dashboard page
    paymentReceivedTitle: "Paiement reçu - Save My Date",
    paymentReceived: "Paiement reçu",
    paymentReceivedThanks: "Merci. Le paiement de votre Save My Date a été effectué avec succès.",
    checking: "Vérification...",
    missingOrderId: "ID de commande manquant.",
    loadingOrder: "Chargement de la commande...",
    unknown: "inconnu",
    couldNotLoadOrder: "Impossible de charger la commande.",

    shareYourSaveMyDate: "Partager votre Save My Date",
    shareLinkInstructions: "Envoyez ce lien aux invités afin qu’ils puissent voir votre Save My Date et répondre.",
    copyShareLink: "Copier le lien de partage",
    copied: "Copié",

    yes: "Oui",
    no: "Non",
    maybe: "Peut-être",

    responses: "Réponses",
    total: "Total",
    name: "Nom",
    email: "Email",
    response: "Réponse",
    note: "Note",
    submittedAt: "Date",
    noResponsesYet: "Aucune réponse pour le moment.",
    guest: "Invité",

    createAnotherSaveMyDate: "Créer un autre Save My Date",

    // Public guest response page
    saveMyDatePreviewTitle: "Aperçu Save My Date",
    loadingSaveMyDate: "Chargement de Save My Date...",
    invalidSaveMyDateLink: "Lien Save My Date invalide.",
    couldNotLoadSaveMyDate: "Impossible de charger cette page Save My Date.",

    canYouMakeIt: "Pouvez-vous venir ?",
    yourName: "Votre nom",
    yourEmail: "Votre email",
    optional: "Facultatif",
    yourAnswer: "Votre réponse",
    yourNote: "Note",
    iAgreeToThe: "J’accepte les",
    termsAndConditions: "Conditions générales",
    and: "et",
    privacyNotice: "Avis de confidentialité",
    submitResponse: "Envoyer la réponse",
    submitting: "Envoi...",
    submittingYourResponse: "Envoi de votre réponse...",
    responseSubmitted: "Merci. Votre réponse a été envoyée.",
    couldNotSubmitResponse: "Impossible d’envoyer la réponse.",

    dateFallback: "Date",
    hostNameFallback: "Nom de l’organisateur",
    eventReasonFallback: "Événement / Motif",

    // Terms page
    termsTitle: "Conditions générales - Save My Date",
    termsHeading: "Conditions générales",
    lastUpdated: "Dernière mise à jour : 30 juin 2026",
    termsPara1: "Save My Date permet aux organisateurs de créer et de partager des annonces de date en ligne. Les invités peuvent envoyer des réponses de disponibilité telles que Oui, Non ou Peut-être.",
    termsPara2: "En envoyant une réponse, vous confirmez que les informations fournies sont exactes au mieux de vos connaissances et peuvent être partagées avec l’organisateur de la page Save My Date.",
    termsPara3: "Cette page est une version initiale et doit être remplacée par des conditions définitives relues par un juriste avant le lancement public.",

    // Privacy page
    privacyTitle: "Avis de confidentialité - Save My Date",
    privacyHeading: "Avis de confidentialité",
    privacyPara1: "Lorsque vous envoyez une réponse à Save My Date, nous pouvons collecter votre nom, votre adresse email, votre réponse de présence, une note facultative, l’heure d’envoi et l’agent utilisateur de votre navigateur.",
    privacyPara2: "Votre réponse est mise à la disposition de l’organisateur qui a partagé avec vous le lien Save My Date. Nous utilisons ces informations pour fournir le service de collecte des réponses Save My Date.",
    privacyPara3: "Cette page est une version initiale et doit être remplacée par un texte de confidentialité définitif relu par un juriste avant le lancement public."
  },

  es: {
    languageLabel: "Idioma",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "Una página sencilla en línea para anunciar la fecha de tu evento.",
    logout: "Cerrar sesión",

    createYourSaveMyDate: "Crea tu Save My Date",
    category: "Categoría",
    selectCategory: "Selecciona una categoría",
    private: "Privado",
    corporate: "Corporativo",

    chooseTemplate: "Elige una plantilla",
    selectCategoryToShowTemplates: "Selecciona una categoría para mostrar las plantillas.",
    noTemplateSelected: "No se ha seleccionado ninguna plantilla.",

    hostName: "Nombre del organizador",
    eventReason: "Evento / Motivo",
    eventReasonPlaceholder: "ej. Boda, Fiesta de cumpleaños, Graduación, Lanzamiento de producto",
    date: "Fecha",
    city: "Ciudad",
    country: "País",
    formalInvitationToFollow: "La invitación formal seguirá.",

    continue: "Continuar",
    creatingOrder: "Creando pedido...",

    preview: "Vista previa",
    selectTemplateToPreview: "Selecciona una plantilla para ver la vista previa.",
    saveMyDatePreview: "Vista previa de Save My Date",
    previewingTemplate: "Vista previa de {template}",
    selectTemplateFallbackPreview: "Selecciona una plantilla para ver la vista previa. Por ahora se muestra una vista previa de reserva.",

    reviewAndPay: "Revisar y pagar",
    reviewBeforePayment: "Tu pedido de Save My Date se ha creado. Revisa los detalles antes del pago.",
    orderId: "ID del pedido",
    paymentStatus: "Estado del pago",
    template: "Plantilla",
    location: "Lugar",
    amount: "Importe",
    proceedToPayment: "Proceder al pago",
    proceedToPaymentTitle: "Proceder al pago",

    orderCreatedPaymentNotStarted: "Pedido creado. El pago aún no ha comenzado.",
    noOrderReadyForPayment: "No hay ningún pedido de Save My Date listo para el pago.",
    openingCheckout: "Abriendo el pago...",
    openingSecureStripeCheckout: "Abriendo el pago seguro de Stripe...",
    checkoutUrlMissing: "No se devolvió la URL de pago.",
    couldNotOpenCheckout: "No se pudo abrir el pago.",
    orderCreatedNoOrderId: "El pedido fue creado, pero no se devolvió ningún ID de pedido.",
    orderCreationFailed: "No se pudo crear el pedido",

    userMustClickProceedToPayment: "El usuario debe hacer clic en Proceder al pago.",

    // Success / host dashboard page
    paymentReceivedTitle: "Pago recibido - Save My Date",
    paymentReceived: "Pago recibido",
    paymentReceivedThanks: "Gracias. El pago de tu Save My Date se completó correctamente.",
    checking: "Comprobando...",
    missingOrderId: "Falta el ID del pedido.",
    loadingOrder: "Cargando pedido...",
    unknown: "desconocido",
    couldNotLoadOrder: "No se pudo cargar el pedido.",

    shareYourSaveMyDate: "Comparte tu Save My Date",
    shareLinkInstructions: "Envía este enlace a los invitados para que puedan ver tu Save My Date y responder.",
    copyShareLink: "Copiar enlace para compartir",
    copied: "Copiado",

    yes: "Sí",
    no: "No",
    maybe: "Quizás",

    responses: "Respuestas",
    total: "Total",
    name: "Nombre",
    email: "Correo electrónico",
    response: "Respuesta",
    note: "Nota",
    submittedAt: "Fecha",
    noResponsesYet: "Todavía no hay respuestas.",
    guest: "Invitado",

    createAnotherSaveMyDate: "Crear otro Save My Date",

    // Public guest response page
    saveMyDatePreviewTitle: "Vista previa de Save My Date",
    loadingSaveMyDate: "Cargando Save My Date...",
    invalidSaveMyDateLink: "Enlace de Save My Date no válido.",
    couldNotLoadSaveMyDate: "No se pudo cargar esta página de Save My Date.",

    canYouMakeIt: "¿Puedes asistir?",
    yourName: "Tu nombre",
    yourEmail: "Tu correo electrónico",
    optional: "Opcional",
    yourAnswer: "Tu respuesta",
    yourNote: "Nota",
    iAgreeToThe: "Acepto los",
    termsAndConditions: "Términos y condiciones",
    and: "y",
    privacyNotice: "Aviso de privacidad",
    submitResponse: "Enviar respuesta",
    submitting: "Enviando...",
    submittingYourResponse: "Enviando tu respuesta...",
    responseSubmitted: "Gracias. Tu respuesta ha sido enviada.",
    couldNotSubmitResponse: "No se pudo enviar la respuesta.",

    dateFallback: "Fecha",
    hostNameFallback: "Nombre del organizador",
    eventReasonFallback: "Evento / Motivo",

    // Terms page
    termsTitle: "Términos y condiciones - Save My Date",
    termsHeading: "Términos y condiciones",
    lastUpdated: "Última actualización: 30 de junio de 2026",
    termsPara1: "Save My Date permite a los organizadores crear y compartir avisos de fecha en línea. Los invitados pueden enviar respuestas de disponibilidad como Sí, No o Quizás.",
    termsPara2: "Al enviar una respuesta, confirmas que la información proporcionada es exacta según tu leal saber y entender, y que puede compartirse con el organizador de la página Save My Date.",
    termsPara3: "Esta página es una versión inicial y debe sustituirse por términos definitivos revisados por un abogado antes del lanzamiento público.",

    // Privacy page
    privacyTitle: "Aviso de privacidad - Save My Date",
    privacyHeading: "Aviso de privacidad",
    privacyPara1: "Cuando envías una respuesta a Save My Date, podemos recopilar tu nombre, dirección de correo electrónico, respuesta de asistencia, nota opcional, hora de envío y el agente de usuario del navegador.",
    privacyPara2: "Tu respuesta se pone a disposición del organizador que compartió contigo el enlace de Save My Date. Usamos esta información para prestar el servicio de recopilación de respuestas de Save My Date.",
       privacyPara3: "Esta página es una versión inicial y debe sustituirse por un texto definitivo de privacidad revisado por un abogado antes del lanzamiento público."
  },

  de: {
    languageLabel: "Sprache",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "Eine einfache Online-Seite, um das Datum Ihrer Veranstaltung anzukündigen.",
    logout: "Abmelden",

    createYourSaveMyDate: "Erstellen Sie Ihr Save My Date",
    category: "Kategorie",
    selectCategory: "Kategorie auswählen",
    private: "Privat",
    corporate: "Geschäftlich",

    chooseTemplate: "Vorlage auswählen",
    selectCategoryToShowTemplates: "Wählen Sie eine Kategorie aus, um die Vorlagen anzuzeigen.",
    noTemplateSelected: "Keine Vorlage ausgewählt.",

    hostName: "Name des Gastgebers",
    eventReason: "Veranstaltung / Anlass",
    eventReasonPlaceholder: "z. B. Hochzeit, Geburtstagsfeier, Abschlussfeier, Produkteinführung",
    date: "Datum",
    city: "Stadt",
    country: "Land",
    formalInvitationToFollow: "Die formelle Einladung folgt.",

    continue: "Weiter",
    creatingOrder: "Bestellung wird erstellt...",

    preview: "Vorschau",
    selectTemplateToPreview: "Wählen Sie eine Vorlage aus, um die Vorschau anzuzeigen.",
    saveMyDatePreview: "Save My Date Vorschau",
    previewingTemplate: "Vorschau von {template}",
    selectTemplateFallbackPreview: "Wählen Sie eine Vorlage aus, um die Vorschau anzuzeigen. Vorläufig wird eine Ersatzvorschau angezeigt.",

    reviewAndPay: "Prüfen und bezahlen",
    reviewBeforePayment: "Ihre Save My Date-Bestellung wurde erstellt. Bitte prüfen Sie die Angaben vor der Zahlung.",
    orderId: "Bestell-ID",
    paymentStatus: "Zahlungsstatus",
    template: "Vorlage",
    location: "Ort",
    amount: "Betrag",
    proceedToPayment: "Zur Zahlung fortfahren",
    proceedToPaymentTitle: "Zur Zahlung fortfahren",

    orderCreatedPaymentNotStarted: "Bestellung erstellt. Die Zahlung wurde noch nicht gestartet.",
    noOrderReadyForPayment: "Es ist noch keine Save My Date-Bestellung zur Zahlung bereit.",
    openingCheckout: "Zahlungsseite wird geöffnet...",
    openingSecureStripeCheckout: "Sichere Stripe-Zahlungsseite wird geöffnet...",
    checkoutUrlMissing: "Die Zahlungs-URL wurde nicht zurückgegeben.",
    couldNotOpenCheckout: "Die Zahlungsseite konnte nicht geöffnet werden.",
    orderCreatedNoOrderId: "Die Bestellung wurde erstellt, aber es wurde keine Bestell-ID zurückgegeben.",
    orderCreationFailed: "Bestellung konnte nicht erstellt werden",

    userMustClickProceedToPayment: "Der Benutzer muss auf Zur Zahlung fortfahren klicken.",

    // Success / host dashboard page
    paymentReceivedTitle: "Zahlung erhalten - Save My Date",
    paymentReceived: "Zahlung erhalten",
    paymentReceivedThanks: "Vielen Dank. Die Zahlung für Ihr Save My Date wurde erfolgreich abgeschlossen.",
    checking: "Wird geprüft...",
    missingOrderId: "Bestell-ID fehlt.",
    loadingOrder: "Bestellung wird geladen...",
    unknown: "unbekannt",
    couldNotLoadOrder: "Bestellung konnte nicht geladen werden.",

    shareYourSaveMyDate: "Teilen Sie Ihr Save My Date",
    shareLinkInstructions: "Senden Sie diesen Link an Ihre Gäste, damit sie Ihr Save My Date ansehen und antworten können.",
    copyShareLink: "Freigabelink kopieren",
    copied: "Kopiert",

    yes: "Ja",
    no: "Nein",
    maybe: "Vielleicht",

    responses: "Antworten",
    total: "Gesamt",
    name: "Name",
    email: "E-Mail",
    response: "Antwort",
    note: "Notiz",
    submittedAt: "Datum",
    noResponsesYet: "Noch keine Antworten.",
    guest: "Gast",

    createAnotherSaveMyDate: "Ein weiteres Save My Date erstellen",

    // Public guest response page
    saveMyDatePreviewTitle: "Save My Date Vorschau",
    loadingSaveMyDate: "Save My Date wird geladen...",
    invalidSaveMyDateLink: "Ungültiger Save My Date-Link.",
    couldNotLoadSaveMyDate: "Diese Save My Date-Seite konnte nicht geladen werden.",

    canYouMakeIt: "Können Sie teilnehmen?",
    yourName: "Ihr Name",
    yourEmail: "Ihre E-Mail-Adresse",
    optional: "Optional",
    yourAnswer: "Ihre Antwort",
    yourNote: "Notiz",
    iAgreeToThe: "Ich akzeptiere die",
    termsAndConditions: "Allgemeinen Geschäftsbedingungen",
    and: "und",
    privacyNotice: "Datenschutzhinweise",
    submitResponse: "Antwort senden",
    submitting: "Wird gesendet...",
    submittingYourResponse: "Ihre Antwort wird gesendet...",
    responseSubmitted: "Vielen Dank. Ihre Antwort wurde gesendet.",
    couldNotSubmitResponse: "Antwort konnte nicht gesendet werden.",

    dateFallback: "Datum",
    hostNameFallback: "Name des Gastgebers",
    eventReasonFallback: "Veranstaltung / Anlass",

    // Terms page
    termsTitle: "Allgemeine Geschäftsbedingungen - Save My Date",
    termsHeading: "Allgemeine Geschäftsbedingungen",
    lastUpdated: "Zuletzt aktualisiert: 30. Juni 2026",
    termsPara1: "Save My Date ermöglicht es Gastgebern, Online-Datumsankündigungen zu erstellen und zu teilen. Gäste können Verfügbarkeitsantworten wie Ja, Nein oder Vielleicht übermitteln.",
    termsPara2: "Mit dem Absenden einer Antwort bestätigen Sie, dass die von Ihnen bereitgestellten Informationen nach bestem Wissen korrekt sind und mit dem Gastgeber der Save My Date-Seite geteilt werden dürfen.",
    termsPara3: "Diese Seite ist eine erste Version und sollte vor dem öffentlichen Start durch endgültige, rechtlich geprüfte Bedingungen ersetzt werden.",

    // Privacy page
    privacyTitle: "Datenschutzhinweis - Save My Date",
    privacyHeading: "Datenschutzhinweis",
    privacyPara1: "Wenn Sie eine Save My Date-Antwort senden, können wir Ihren Namen, Ihre E-Mail-Adresse, Ihre Teilnahmeantwort, eine optionale Notiz, den Zeitpunkt der Übermittlung und den Browser-User-Agent erfassen.",
    privacyPara2: "Ihre Antwort wird dem Gastgeber zur Verfügung gestellt, der den Save My Date-Link mit Ihnen geteilt hat. Wir verwenden diese Informationen, um den Save My Date-Antworterfassungsdienst bereitzustellen.",
        privacyPara3: "Diese Seite ist eine erste Version und sollte vor dem öffentlichen Start durch einen endgültigen, rechtlich geprüften Datenschutztext ersetzt werden."
  },

  ja: {
    languageLabel: "言語",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "イベントの日付を知らせるためのシンプルなオンラインページです。",
    logout: "ログアウト",

    createYourSaveMyDate: "Save My Date を作成",
    category: "カテゴリー",
    selectCategory: "カテゴリーを選択",
    private: "プライベート",
    corporate: "法人",

    chooseTemplate: "テンプレートを選択",
    selectCategoryToShowTemplates: "テンプレートを表示するにはカテゴリーを選択してください。",
    noTemplateSelected: "テンプレートが選択されていません。",

    hostName: "主催者名",
    eventReason: "イベント / 理由",
    eventReasonPlaceholder: "例：結婚式、誕生日パーティー、卒業式、製品発表",
    date: "日付",
    city: "都市",
    country: "国",
    formalInvitationToFollow: "正式な招待状は後日お送りします。",

    continue: "続行",
    creatingOrder: "注文を作成しています...",

    preview: "プレビュー",
    selectTemplateToPreview: "プレビューするテンプレートを選択してください。",
    saveMyDatePreview: "Save My Date プレビュー",
    previewingTemplate: "{template} のプレビュー",
    selectTemplateFallbackPreview: "プレビューするテンプレートを選択してください。現在は代替プレビューが表示されています。",

    reviewAndPay: "確認して支払う",
    reviewBeforePayment: "Save My Date の注文が作成されました。お支払い前に内容をご確認ください。",
    orderId: "注文ID",
    paymentStatus: "支払い状況",
    template: "テンプレート",
    location: "場所",
    amount: "金額",
    proceedToPayment: "支払いへ進む",
    proceedToPaymentTitle: "支払いへ進む",

    orderCreatedPaymentNotStarted: "注文が作成されました。支払いはまだ開始されていません。",
    noOrderReadyForPayment: "支払い可能な Save My Date 注文はありません。",
    openingCheckout: "決済画面を開いています...",
    openingSecureStripeCheckout: "Stripe の安全な決済画面を開いています...",
    checkoutUrlMissing: "決済URLが返されませんでした。",
    couldNotOpenCheckout: "決済画面を開けませんでした。",
    orderCreatedNoOrderId: "注文は作成されましたが、注文IDが返されませんでした。",
    orderCreationFailed: "注文の作成に失敗しました",

    userMustClickProceedToPayment: "ユーザーは「支払いへ進む」をクリックする必要があります。",

    paymentReceivedTitle: "支払いを受け取りました - Save My Date",
    paymentReceived: "支払いを受け取りました",
    paymentReceivedThanks: "ありがとうございます。Save My Date のお支払いが正常に完了しました。",
    checking: "確認中...",
    missingOrderId: "注文IDがありません。",
    loadingOrder: "注文を読み込んでいます...",
    unknown: "不明",
    couldNotLoadOrder: "注文を読み込めませんでした。",

    shareYourSaveMyDate: "Save My Date を共有",
    shareLinkInstructions: "このリンクをゲストに送ると、Save My Date を表示して回答できます。",
    copyShareLink: "共有リンクをコピー",
    copied: "コピーしました",

    yes: "はい",
    no: "いいえ",
    maybe: "未定",

    responses: "回答",
    total: "合計",
    name: "名前",
    email: "メール",
    response: "回答",
    note: "メモ",
    submittedAt: "日付",
    noResponsesYet: "まだ回答はありません。",
    guest: "ゲスト",

    createAnotherSaveMyDate: "別の Save My Date を作成",

    saveMyDatePreviewTitle: "Save My Date プレビュー",
    loadingSaveMyDate: "Save My Date を読み込んでいます...",
    invalidSaveMyDateLink: "Save My Date のリンクが無効です。",
    couldNotLoadSaveMyDate: "この Save My Date ページを読み込めませんでした。",

    canYouMakeIt: "参加できますか？",
    yourName: "お名前",
    yourEmail: "メールアドレス",
    optional: "任意",
    yourAnswer: "回答",
    yourNote: "メモ",
    iAgreeToThe: "同意します：",
    termsAndConditions: "利用規約",
    and: "および",
    privacyNotice: "プライバシー通知",
    submitResponse: "回答を送信",
    submitting: "送信中...",
    submittingYourResponse: "回答を送信しています...",
    responseSubmitted: "ありがとうございます。回答が送信されました。",
    couldNotSubmitResponse: "回答を送信できませんでした。",

    dateFallback: "日付",
    hostNameFallback: "主催者名",
    eventReasonFallback: "イベント / 理由",

    termsTitle: "利用規約 - Save My Date",
    termsHeading: "利用規約",
    lastUpdated: "最終更新日：2026年6月30日",
    termsPara1: "Save My Date は、主催者がオンラインで日付のお知らせを作成し共有できるサービスです。ゲストは「はい」「いいえ」「未定」などの参加可否を送信できます。",
    termsPara2: "回答を送信することで、提供する情報がご自身の知る限り正確であり、Save My Date ページの主催者と共有される場合があることを確認します。",
    termsPara3: "このページは初期版です。公開前に、弁護士が確認した正式な規約文に置き換える必要があります。",

    privacyTitle: "プライバシー通知 - Save My Date",
    privacyHeading: "プライバシー通知",
    privacyPara1: "Save My Date の回答を送信する際、氏名、メールアドレス、参加回答、任意のメモ、送信時刻、ブラウザーのユーザーエージェントを収集する場合があります。",
    privacyPara2: "回答は、Save My Date リンクを共有した主催者に提供されます。この情報は Save My Date の回答収集サービスを提供するために使用されます。",
    privacyPara3: "このページは初期版です。公開前に、弁護士が確認した正式なプライバシー文言に置き換える必要があります。"
  },

  ru: {
    languageLabel: "Язык",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "Простая онлайн-страница для объявления даты вашего события.",
    logout: "Выйти",

    createYourSaveMyDate: "Создайте свой Save My Date",
    category: "Категория",
    selectCategory: "Выберите категорию",
    private: "Частное",
    corporate: "Корпоративное",

    chooseTemplate: "Выберите шаблон",
    selectCategoryToShowTemplates: "Выберите категорию, чтобы показать шаблоны.",
    noTemplateSelected: "Шаблон не выбран.",

    hostName: "Имя организатора",
    eventReason: "Событие / Повод",
    eventReasonPlaceholder: "например: свадьба, день рождения, выпускной, запуск продукта",
    date: "Дата",
    city: "Город",
    country: "Страна",
    formalInvitationToFollow: "Официальное приглашение будет отправлено позже.",

    continue: "Продолжить",
    creatingOrder: "Создание заказа...",

    preview: "Предпросмотр",
    selectTemplateToPreview: "Выберите шаблон для предпросмотра.",
    saveMyDatePreview: "Предпросмотр Save My Date",
    previewingTemplate: "Предпросмотр {template}",
    selectTemplateFallbackPreview: "Выберите шаблон для предпросмотра. Пока отображается резервный предпросмотр.",

    reviewAndPay: "Проверить и оплатить",
    reviewBeforePayment: "Ваш заказ Save My Date создан. Проверьте данные перед оплатой.",
    orderId: "ID заказа",
    paymentStatus: "Статус оплаты",
    template: "Шаблон",
    location: "Место",
    amount: "Сумма",
    proceedToPayment: "Перейти к оплате",
    proceedToPaymentTitle: "Перейти к оплате",

    orderCreatedPaymentNotStarted: "Заказ создан. Оплата еще не начата.",
    noOrderReadyForPayment: "Нет заказа Save My Date, готового к оплате.",
    openingCheckout: "Открытие страницы оплаты...",
    openingSecureStripeCheckout: "Открытие защищенной страницы оплаты Stripe...",
    checkoutUrlMissing: "URL оплаты не был возвращен.",
    couldNotOpenCheckout: "Не удалось открыть страницу оплаты.",
    orderCreatedNoOrderId: "Заказ был создан, но ID заказа не был возвращен.",
    orderCreationFailed: "Не удалось создать заказ",

    userMustClickProceedToPayment: "Пользователь должен нажать «Перейти к оплате».",

    paymentReceivedTitle: "Оплата получена - Save My Date",
    paymentReceived: "Оплата получена",
    paymentReceivedThanks: "Спасибо. Оплата вашего Save My Date успешно завершена.",
    checking: "Проверка...",
    missingOrderId: "Отсутствует ID заказа.",
    loadingOrder: "Загрузка заказа...",
    unknown: "неизвестно",
    couldNotLoadOrder: "Не удалось загрузить заказ.",

    shareYourSaveMyDate: "Поделитесь своим Save My Date",
    shareLinkInstructions: "Отправьте эту ссылку гостям, чтобы они могли открыть ваш Save My Date и ответить.",
    copyShareLink: "Скопировать ссылку",
    copied: "Скопировано",

    yes: "Да",
    no: "Нет",
    maybe: "Возможно",

    responses: "Ответы",
    total: "Итого",
    name: "Имя",
    email: "Email",
    response: "Ответ",
    note: "Заметка",
    submittedAt: "Дата",
    noResponsesYet: "Ответов пока нет.",
    guest: "Гость",

    createAnotherSaveMyDate: "Создать еще один Save My Date",

    saveMyDatePreviewTitle: "Предпросмотр Save My Date",
    loadingSaveMyDate: "Загрузка Save My Date...",
    invalidSaveMyDateLink: "Недействительная ссылка Save My Date.",
    couldNotLoadSaveMyDate: "Не удалось загрузить эту страницу Save My Date.",

    canYouMakeIt: "Вы сможете прийти?",
    yourName: "Ваше имя",
    yourEmail: "Ваш email",
    optional: "Необязательно",
    yourAnswer: "Ваш ответ",
    yourNote: "Заметка",
    iAgreeToThe: "Я принимаю",
    termsAndConditions: "Условия использования",
    and: "и",
    privacyNotice: "Уведомление о конфиденциальности",
    submitResponse: "Отправить ответ",
    submitting: "Отправка...",
    submittingYourResponse: "Отправка вашего ответа...",
    responseSubmitted: "Спасибо. Ваш ответ отправлен.",
    couldNotSubmitResponse: "Не удалось отправить ответ.",

    dateFallback: "Дата",
    hostNameFallback: "Имя организатора",
    eventReasonFallback: "Событие / Повод",

    termsTitle: "Условия использования - Save My Date",
    termsHeading: "Условия использования",
    lastUpdated: "Последнее обновление: 30 июня 2026 г.",
    termsPara1: "Save My Date позволяет организаторам создавать и отправлять онлайн-уведомления о дате события. Гости могут отправлять ответы о доступности, например Да, Нет или Возможно.",
    termsPara2: "Отправляя ответ, вы подтверждаете, что предоставленная вами информация является точной, насколько вам известно, и может быть передана организатору страницы Save My Date.",
    termsPara3: "Эта страница является начальной версией и должна быть заменена окончательными условиями, проверенными юристом, до публичного запуска.",

    privacyTitle: "Уведомление о конфиденциальности - Save My Date",
    privacyHeading: "Уведомление о конфиденциальности",
    privacyPara1: "Когда вы отправляете ответ Save My Date, мы можем собирать ваше имя, адрес электронной почты, ответ о посещении, необязательную заметку, время отправки и user-agent браузера.",
    privacyPara2: "Ваш ответ становится доступен организатору, который поделился с вами ссылкой Save My Date. Мы используем эту информацию для предоставления сервиса сбора ответов Save My Date.",
    privacyPara3: "Эта страница является начальной версией и должна быть заменена окончательным текстом о конфиденциальности, проверенным юристом, до публичного запуска."
  },

  sw: {
    languageLabel: "Lugha",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "Ukurasa rahisi wa mtandaoni wa kutangaza tarehe ya tukio lako.",
    logout: "Toka",

    createYourSaveMyDate: "Tengeneza Save My Date yako",
    category: "Kategoria",
    selectCategory: "Chagua kategoria",
    private: "Binafsi",
    corporate: "Kampuni",

    chooseTemplate: "Chagua kiolezo",
    selectCategoryToShowTemplates: "Chagua kategoria ili kuonyesha violezo.",
    noTemplateSelected: "Hakuna kiolezo kilichochaguliwa.",

    hostName: "Jina la mwenyeji",
    eventReason: "Tukio / Sababu",
    eventReasonPlaceholder: "mf. Harusi, Sherehe ya kuzaliwa, Mahafali, Uzinduzi wa bidhaa",
    date: "Tarehe",
    city: "Jiji",
    country: "Nchi",
    formalInvitationToFollow: "Mwaliko rasmi utafuata.",

    continue: "Endelea",
    creatingOrder: "Inatengeneza oda...",

    preview: "Hakikisho",
    selectTemplateToPreview: "Chagua kiolezo ili kuona hakikisho.",
    saveMyDatePreview: "Hakikisho la Save My Date",
    previewingTemplate: "Hakikisho la {template}",
    selectTemplateFallbackPreview: "Chagua kiolezo ili kuona hakikisho. Kwa sasa hakikisho mbadala linaonyeshwa.",

    reviewAndPay: "Kagua na ulipe",
    reviewBeforePayment: "Oda yako ya Save My Date imetengenezwa. Tafadhali kagua maelezo kabla ya kulipa.",
    orderId: "Nambari ya oda",
    paymentStatus: "Hali ya malipo",
    template: "Kiolezo",
    location: "Mahali",
    amount: "Kiasi",
    proceedToPayment: "Endelea kulipa",
    proceedToPaymentTitle: "Endelea kulipa",

    orderCreatedPaymentNotStarted: "Oda imetengenezwa. Malipo bado hayajaanza.",
    noOrderReadyForPayment: "Hakuna oda ya Save My Date iliyo tayari kulipiwa.",
    openingCheckout: "Inafungua ukurasa wa malipo...",
    openingSecureStripeCheckout: "Inafungua ukurasa salama wa malipo wa Stripe...",
    checkoutUrlMissing: "URL ya malipo haijarejeshwa.",
    couldNotOpenCheckout: "Haikuwezekana kufungua ukurasa wa malipo.",
    orderCreatedNoOrderId: "Oda imetengenezwa, lakini nambari ya oda haijarejeshwa.",
    orderCreationFailed: "Kutengeneza oda kumeshindikana",

    userMustClickProceedToPayment: "Mtumiaji lazima abonyeze Endelea kulipa.",

    paymentReceivedTitle: "Malipo yamepokelewa - Save My Date",
    paymentReceived: "Malipo yamepokelewa",
    paymentReceivedThanks: "Asante. Malipo ya Save My Date yako yamekamilika kwa mafanikio.",
    checking: "Inakagua...",
    missingOrderId: "Nambari ya oda haipo.",
    loadingOrder: "Inapakia oda...",
    unknown: "haijulikani",
    couldNotLoadOrder: "Haikuwezekana kupakia oda.",

    shareYourSaveMyDate: "Shiriki Save My Date yako",
    shareLinkInstructions: "Tuma kiungo hiki kwa wageni ili waweze kuona Save My Date yako na kujibu.",
    copyShareLink: "Nakili kiungo cha kushiriki",
    copied: "Imenakiliwa",

    yes: "Ndiyo",
    no: "Hapana",
    maybe: "Labda",

    responses: "Majibu",
    total: "Jumla",
    name: "Jina",
    email: "Barua pepe",
    response: "Jibu",
    note: "Ujumbe",
    submittedAt: "Tarehe",
    noResponsesYet: "Bado hakuna majibu.",
    guest: "Mgeni",

    createAnotherSaveMyDate: "Tengeneza Save My Date nyingine",

    saveMyDatePreviewTitle: "Hakikisho la Save My Date",
    loadingSaveMyDate: "Inapakia Save My Date...",
    invalidSaveMyDateLink: "Kiungo cha Save My Date si sahihi.",
    couldNotLoadSaveMyDate: "Haikuwezekana kupakia ukurasa huu wa Save My Date.",

    canYouMakeIt: "Unaweza kuhudhuria?",
    yourName: "Jina lako",
    yourEmail: "Barua pepe yako",
    optional: "Si lazima",
    yourAnswer: "Jibu lako",
    yourNote: "Ujumbe",
    iAgreeToThe: "Ninakubali",
    termsAndConditions: "Sheria na Masharti",
    and: "na",
    privacyNotice: "Taarifa ya Faragha",
    submitResponse: "Tuma jibu",
    submitting: "Inatuma...",
    submittingYourResponse: "Inatuma jibu lako...",
    responseSubmitted: "Asante. Jibu lako limetumwa.",
    couldNotSubmitResponse: "Haikuwezekana kutuma jibu.",

    dateFallback: "Tarehe",
    hostNameFallback: "Jina la mwenyeji",
    eventReasonFallback: "Tukio / Sababu",

    termsTitle: "Sheria na Masharti - Save My Date",
    termsHeading: "Sheria na Masharti",
    lastUpdated: "Ilisasishwa mwisho: 30 Juni 2026",
    termsPara1: "Save My Date inawawezesha wenyeji kutengeneza na kushiriki matangazo ya tarehe mtandaoni. Wageni wanaweza kutuma majibu ya upatikanaji kama Ndiyo, Hapana au Labda.",
    termsPara2: "Kwa kutuma jibu, unathibitisha kuwa taarifa unazotoa ni sahihi kadiri ya ufahamu wako na zinaweza kushirikiwa na mwenyeji wa ukurasa wa Save My Date.",
    termsPara3: "Ukurasa huu ni toleo la mwanzo na unapaswa kubadilishwa na masharti ya mwisho yaliyopitiwa na mwanasheria kabla ya uzinduzi wa umma.",

    privacyTitle: "Taarifa ya Faragha - Save My Date",
    privacyHeading: "Taarifa ya Faragha",
    privacyPara1: "Unapotuma jibu la Save My Date, tunaweza kukusanya jina lako, anwani ya barua pepe, jibu la kuhudhuria, ujumbe wa hiari, muda wa kutuma na user-agent ya kivinjari.",
    privacyPara2: "Jibu lako linaonyeshwa kwa mwenyeji aliyeshiriki nawe kiungo cha Save My Date. Tunatumia taarifa hizi kutoa huduma ya ukusanyaji wa majibu ya Save My Date.",
    privacyPara3: "Ukurasa huu ni toleo la mwanzo na unapaswa kubadilishwa na maandishi ya mwisho ya faragha yaliyopitiwa na mwanasheria kabla ya uzinduzi wa umma."
  },

  zh: {
    languageLabel: "语言",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "用于通知活动日期的简洁在线页面。",
    logout: "退出登录",

    createYourSaveMyDate: "创建您的 Save My Date",
    category: "类别",
    selectCategory: "选择类别",
    private: "私人",
    corporate: "企业",

    chooseTemplate: "选择模板",
    selectCategoryToShowTemplates: "请选择一个类别以显示模板。",
    noTemplateSelected: "尚未选择模板。",

    hostName: "主办方名称",
    eventReason: "活动 / 原因",
    eventReasonPlaceholder: "例如：婚礼、生日派对、毕业典礼、产品发布",
    date: "日期",
    city: "城市",
    country: "国家",
    formalInvitationToFollow: "正式邀请函随后发送。",

    continue: "继续",
    creatingOrder: "正在创建订单...",

    preview: "预览",
    selectTemplateToPreview: "请选择一个模板进行预览。",
    saveMyDatePreview: "Save My Date 预览",
    previewingTemplate: "正在预览 {template}",
    selectTemplateFallbackPreview: "请选择一个模板进行预览。目前显示备用预览。",

    reviewAndPay: "确认并付款",
    reviewBeforePayment: "您的 Save My Date 订单已创建。付款前请检查详细信息。",
    orderId: "订单ID",
    paymentStatus: "付款状态",
    template: "模板",
    location: "地点",
    amount: "金额",
    proceedToPayment: "继续付款",
    proceedToPaymentTitle: "继续付款",

    orderCreatedPaymentNotStarted: "订单已创建。付款尚未开始。",
    noOrderReadyForPayment: "目前没有可付款的 Save My Date 订单。",
    openingCheckout: "正在打开付款页面...",
    openingSecureStripeCheckout: "正在打开安全的 Stripe 付款页面...",
    checkoutUrlMissing: "未返回付款URL。",
    couldNotOpenCheckout: "无法打开付款页面。",
    orderCreatedNoOrderId: "订单已创建，但未返回订单ID。",
    orderCreationFailed: "订单创建失败",

    userMustClickProceedToPayment: "用户必须点击继续付款。",

    paymentReceivedTitle: "付款已收到 - Save My Date",
    paymentReceived: "付款已收到",
    paymentReceivedThanks: "谢谢。您的 Save My Date 付款已成功完成。",
    checking: "正在检查...",
    missingOrderId: "缺少订单ID。",
    loadingOrder: "正在加载订单...",
    unknown: "未知",
    couldNotLoadOrder: "无法加载订单。",

    shareYourSaveMyDate: "分享您的 Save My Date",
    shareLinkInstructions: "将此链接发送给宾客，他们可以查看您的 Save My Date 并回复。",
    copyShareLink: "复制分享链接",
    copied: "已复制",

    yes: "是",
    no: "否",
    maybe: "也许",

    responses: "回复",
    total: "总计",
    name: "姓名",
    email: "电子邮件",
    response: "回复",
    note: "备注",
    submittedAt: "日期",
    noResponsesYet: "暂无回复。",
    guest: "宾客",

    createAnotherSaveMyDate: "创建另一个 Save My Date",

    saveMyDatePreviewTitle: "Save My Date 预览",
    loadingSaveMyDate: "正在加载 Save My Date...",
    invalidSaveMyDateLink: "Save My Date 链接无效。",
    couldNotLoadSaveMyDate: "无法加载此 Save My Date 页面。",

    canYouMakeIt: "您能参加吗？",
    yourName: "您的姓名",
    yourEmail: "您的电子邮件",
    optional: "可选",
    yourAnswer: "您的回复",
    yourNote: "备注",
    iAgreeToThe: "我同意",
    termsAndConditions: "条款和条件",
    and: "和",
    privacyNotice: "隐私通知",
    submitResponse: "提交回复",
    submitting: "正在提交...",
    submittingYourResponse: "正在提交您的回复...",
    responseSubmitted: "谢谢。您的回复已提交。",
    couldNotSubmitResponse: "无法提交回复。",

    dateFallback: "日期",
    hostNameFallback: "主办方名称",
    eventReasonFallback: "活动 / 原因",

    termsTitle: "条款和条件 - Save My Date",
    termsHeading: "条款和条件",
    lastUpdated: "最后更新：2026年6月30日",
    termsPara1: "Save My Date 允许主办方创建并分享在线日期通知。宾客可以提交“是”、“否”或“也许”等参加回复。",
    termsPara2: "提交回复即表示您确认所提供的信息据您所知是准确的，并且可能会与 Save My Date 页面主办方共享。",
    termsPara3: "此页面为初始版本，在公开发布前应替换为经律师审阅的最终条款。",

    privacyTitle: "隐私通知 - Save My Date",
    privacyHeading: "隐私通知",
    privacyPara1: "当您提交 Save My Date 回复时，我们可能会收集您的姓名、电子邮件地址、参加回复、可选备注、提交时间以及浏览器 user-agent。",
    privacyPara2: "您的回复会提供给与您分享 Save My Date 链接的主办方。我们使用这些信息来提供 Save My Date 回复收集服务。",
    privacyPara3: "此页面为初始版本，在公开发布前应替换为经律师审阅的最终隐私文本。"
  },

  ar: {
    languageLabel: "اللغة",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "صفحة بسيطة عبر الإنترنت للإعلان عن تاريخ مناسبتك.",
    logout: "تسجيل الخروج",

    createYourSaveMyDate: "أنشئ صفحة Save My Date الخاصة بك",
    category: "الفئة",
    selectCategory: "اختر الفئة",
    private: "خاص",
    corporate: "شركات",

    chooseTemplate: "اختر قالبًا",
    selectCategoryToShowTemplates: "اختر فئة لعرض القوالب.",
    noTemplateSelected: "لم يتم اختيار أي قالب.",

    hostName: "اسم المضيف",
    eventReason: "المناسبة / السبب",
    eventReasonPlaceholder: "مثال: زفاف، عيد ميلاد، تخرج، إطلاق منتج",
    date: "التاريخ",
    city: "المدينة",
    country: "الدولة",
    formalInvitationToFollow: "ستتبع الدعوة الرسمية لاحقًا.",

    continue: "متابعة",
    creatingOrder: "جارٍ إنشاء الطلب...",

    preview: "معاينة",
    selectTemplateToPreview: "اختر قالبًا لعرض المعاينة.",
    saveMyDatePreview: "معاينة Save My Date",
    previewingTemplate: "معاينة {template}",
    selectTemplateFallbackPreview: "اختر قالبًا لعرض المعاينة. يتم عرض معاينة بديلة حاليًا.",

    reviewAndPay: "المراجعة والدفع",
    reviewBeforePayment: "تم إنشاء طلب Save My Date الخاص بك. يرجى مراجعة التفاصيل قبل الدفع.",
    orderId: "رقم الطلب",
    paymentStatus: "حالة الدفع",
    template: "القالب",
    location: "الموقع",
    amount: "المبلغ",
    proceedToPayment: "المتابعة إلى الدفع",
    proceedToPaymentTitle: "المتابعة إلى الدفع",

    orderCreatedPaymentNotStarted: "تم إنشاء الطلب. لم تبدأ عملية الدفع بعد.",
    noOrderReadyForPayment: "لا يوجد طلب Save My Date جاهز للدفع.",
    openingCheckout: "جارٍ فتح صفحة الدفع...",
    openingSecureStripeCheckout: "جارٍ فتح صفحة الدفع الآمنة عبر Stripe...",
    checkoutUrlMissing: "لم يتم إرجاع رابط الدفع.",
    couldNotOpenCheckout: "تعذر فتح صفحة الدفع.",
    orderCreatedNoOrderId: "تم إنشاء الطلب، لكن لم يتم إرجاع رقم الطلب.",
    orderCreationFailed: "فشل إنشاء الطلب",

    userMustClickProceedToPayment: "يجب على المستخدم النقر على المتابعة إلى الدفع.",

    paymentReceivedTitle: "تم استلام الدفع - Save My Date",
    paymentReceived: "تم استلام الدفع",
    paymentReceivedThanks: "شكرًا لك. تم إكمال دفع Save My Date بنجاح.",
    checking: "جارٍ التحقق...",
    missingOrderId: "رقم الطلب مفقود.",
    loadingOrder: "جارٍ تحميل الطلب...",
    unknown: "غير معروف",
    couldNotLoadOrder: "تعذر تحميل الطلب.",

    shareYourSaveMyDate: "شارك Save My Date الخاص بك",
    shareLinkInstructions: "أرسل هذا الرابط إلى الضيوف حتى يتمكنوا من عرض Save My Date والرد.",
    copyShareLink: "نسخ رابط المشاركة",
    copied: "تم النسخ",

    yes: "نعم",
    no: "لا",
    maybe: "ربما",

    responses: "الردود",
    total: "الإجمالي",
    name: "الاسم",
    email: "البريد الإلكتروني",
    response: "الرد",
    note: "ملاحظة",
    submittedAt: "التاريخ",
    noResponsesYet: "لا توجد ردود حتى الآن.",
    guest: "ضيف",

    createAnotherSaveMyDate: "إنشاء Save My Date آخر",

    saveMyDatePreviewTitle: "معاينة Save My Date",
    loadingSaveMyDate: "جارٍ تحميل Save My Date...",
    invalidSaveMyDateLink: "رابط Save My Date غير صالح.",
    couldNotLoadSaveMyDate: "تعذر تحميل صفحة Save My Date هذه.",

    canYouMakeIt: "هل يمكنك الحضور؟",
    yourName: "اسمك",
    yourEmail: "بريدك الإلكتروني",
    optional: "اختياري",
    yourAnswer: "إجابتك",
    yourNote: "ملاحظة",
    iAgreeToThe: "أوافق على",
    termsAndConditions: "الشروط والأحكام",
    and: "و",
    privacyNotice: "إشعار الخصوصية",
    submitResponse: "إرسال الرد",
    submitting: "جارٍ الإرسال...",
    submittingYourResponse: "جارٍ إرسال ردك...",
    responseSubmitted: "شكرًا لك. تم إرسال ردك.",
    couldNotSubmitResponse: "تعذر إرسال الرد.",

    dateFallback: "التاريخ",
    hostNameFallback: "اسم المضيف",
    eventReasonFallback: "المناسبة / السبب",

    termsTitle: "الشروط والأحكام - Save My Date",
    termsHeading: "الشروط والأحكام",
    lastUpdated: "آخر تحديث: 30 يونيو 2026",
    termsPara1: "يتيح Save My Date للمضيفين إنشاء ومشاركة إشعارات تاريخ المناسبات عبر الإنترنت. يمكن للضيوف إرسال ردود التوفر مثل نعم أو لا أو ربما.",
    termsPara2: "بإرسال رد، تؤكد أن المعلومات التي تقدمها دقيقة على حد علمك، وقد تتم مشاركتها مع مضيف صفحة Save My Date.",
    termsPara3: "هذه الصفحة نسخة أولية ويجب استبدالها بشروط نهائية تمت مراجعتها قانونيًا قبل الإطلاق العام.",

    privacyTitle: "إشعار الخصوصية - Save My Date",
    privacyHeading: "إشعار الخصوصية",
    privacyPara1: "عند إرسال رد على Save My Date، قد نجمع اسمك وعنوان بريدك الإلكتروني ورد الحضور والملاحظة الاختيارية ووقت الإرسال وبيانات user-agent للمتصفح.",
    privacyPara2: "يتم إتاحة ردك للمضيف الذي شارك رابط Save My Date معك. نستخدم هذه المعلومات لتقديم خدمة جمع الردود في Save My Date.",
    privacyPara3: "هذه الصفحة نسخة أولية ويجب استبدالها بنص خصوصية نهائي تمت مراجعته قانونيًا قبل الإطلاق العام."
  },

  he: {
    languageLabel: "שפה",

    saveMyDate: "Save My Date",
    saveMyDateIntro: "עמוד מקוון פשוט להודעה על תאריך האירוע שלך.",
    logout: "התנתק",

    createYourSaveMyDate: "צור את Save My Date שלך",
    category: "קטגוריה",
    selectCategory: "בחר קטגוריה",
    private: "פרטי",
    corporate: "עסקי",

    chooseTemplate: "בחר תבנית",
    selectCategoryToShowTemplates: "בחר קטגוריה כדי להציג תבניות.",
    noTemplateSelected: "לא נבחרה תבנית.",

    hostName: "שם המארח",
    eventReason: "אירוע / סיבה",
    eventReasonPlaceholder: "לדוגמה: חתונה, יום הולדת, סיום לימודים, השקת מוצר",
    date: "תאריך",
    city: "עיר",
    country: "מדינה",
    formalInvitationToFollow: "הזמנה רשמית תישלח בהמשך.",

    continue: "המשך",
    creatingOrder: "יוצר הזמנה...",

    preview: "תצוגה מקדימה",
    selectTemplateToPreview: "בחר תבנית לתצוגה מקדימה.",
    saveMyDatePreview: "תצוגה מקדימה של Save My Date",
    previewingTemplate: "תצוגה מקדימה של {template}",
    selectTemplateFallbackPreview: "בחר תבנית לתצוגה מקדימה. כרגע מוצגת תצוגה חלופית.",

    reviewAndPay: "בדיקה ותשלום",
    reviewBeforePayment: "הזמנת Save My Date שלך נוצרה. אנא בדוק את הפרטים לפני התשלום.",
    orderId: "מזהה הזמנה",
    paymentStatus: "סטטוס תשלום",
    template: "תבנית",
    location: "מיקום",
    amount: "סכום",
    proceedToPayment: "המשך לתשלום",
    proceedToPaymentTitle: "המשך לתשלום",

    orderCreatedPaymentNotStarted: "ההזמנה נוצרה. התשלום עדיין לא התחיל.",
    noOrderReadyForPayment: "אין הזמנת Save My Date שמוכנה לתשלום.",
    openingCheckout: "פותח את עמוד התשלום...",
    openingSecureStripeCheckout: "פותח את עמוד התשלום המאובטח של Stripe...",
    checkoutUrlMissing: "כתובת התשלום לא הוחזרה.",
    couldNotOpenCheckout: "לא ניתן לפתוח את עמוד התשלום.",
    orderCreatedNoOrderId: "ההזמנה נוצרה, אך לא הוחזר מזהה הזמנה.",
    orderCreationFailed: "יצירת ההזמנה נכשלה",

    userMustClickProceedToPayment: "המשתמש חייב ללחוץ על המשך לתשלום.",

    paymentReceivedTitle: "התשלום התקבל - Save My Date",
    paymentReceived: "התשלום התקבל",
    paymentReceivedThanks: "תודה. התשלום עבור Save My Date הושלם בהצלחה.",
    checking: "בודק...",
    missingOrderId: "מזהה ההזמנה חסר.",
    loadingOrder: "טוען הזמנה...",
    unknown: "לא ידוע",
    couldNotLoadOrder: "לא ניתן לטעון את ההזמנה.",

    shareYourSaveMyDate: "שתף את Save My Date שלך",
    shareLinkInstructions: "שלח קישור זה לאורחים כדי שיוכלו לצפות ב-Save My Date שלך ולהשיב.",
    copyShareLink: "העתק קישור לשיתוף",
    copied: "הועתק",

    yes: "כן",
    no: "לא",
    maybe: "אולי",

    responses: "תגובות",
    total: "סה״כ",
    name: "שם",
    email: "אימייל",
    response: "תגובה",
    note: "הערה",
    submittedAt: "תאריך",
    noResponsesYet: "אין תגובות עדיין.",
    guest: "אורח",

    createAnotherSaveMyDate: "צור Save My Date נוסף",

    saveMyDatePreviewTitle: "תצוגה מקדימה של Save My Date",
    loadingSaveMyDate: "טוען את Save My Date...",
    invalidSaveMyDateLink: "קישור Save My Date אינו תקין.",
    couldNotLoadSaveMyDate: "לא ניתן לטעון את עמוד Save My Date הזה.",

    canYouMakeIt: "האם תוכל להגיע?",
    yourName: "השם שלך",
    yourEmail: "האימייל שלך",
    optional: "אופציונלי",
    yourAnswer: "התשובה שלך",
    yourNote: "הערה",
    iAgreeToThe: "אני מסכים ל",
    termsAndConditions: "תנאים והגבלות",
    and: "ו",
    privacyNotice: "הודעת פרטיות",
    submitResponse: "שלח תגובה",
    submitting: "שולח...",
    submittingYourResponse: "שולח את התגובה שלך...",
    responseSubmitted: "תודה. התגובה שלך נשלחה.",
    couldNotSubmitResponse: "לא ניתן לשלוח את התגובה.",

    dateFallback: "תאריך",
    hostNameFallback: "שם המארח",
    eventReasonFallback: "אירוע / סיבה",

    termsTitle: "תנאים והגבלות - Save My Date",
    termsHeading: "תנאים והגבלות",
    lastUpdated: "עודכן לאחרונה: 30 ביוני 2026",
    termsPara1: "Save My Date מאפשר למארחים ליצור ולשתף הודעות תאריך מקוונות. אורחים יכולים לשלוח תשובות זמינות כגון כן, לא או אולי.",
    termsPara2: "בעת שליחת תגובה, אתה מאשר שהמידע שסיפקת נכון למיטב ידיעתך ועשוי להיות משותף עם מארח עמוד Save My Date.",
    termsPara3: "עמוד זה הוא גרסה ראשונית ויש להחליפו בתנאים סופיים שנבדקו משפטית לפני ההשקה הציבורית.",

    privacyTitle: "הודעת פרטיות - Save My Date",
    privacyHeading: "הודעת פרטיות",
    privacyPara1: "כאשר אתה שולח תגובת Save My Date, אנו עשויים לאסוף את שמך, כתובת האימייל שלך, תשובת ההשתתפות, הערה אופציונלית, זמן השליחה ו-user-agent של הדפדפן.",
    privacyPara2: "התגובה שלך זמינה למארח ששיתף איתך את קישור Save My Date. אנו משתמשים במידע זה כדי לספק את שירות איסוף התגובות של Save My Date.",
    privacyPara3: "עמוד זה הוא גרסה ראשונית ויש להחליפו בנוסח פרטיות סופי שנבדק משפטית לפני ההשקה הציבורית."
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