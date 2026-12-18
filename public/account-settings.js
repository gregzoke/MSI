// ============================================================================
// account-settings.js
//
// Customer-facing MSI account deletion flow.
//
// DEV phase:
// Uses the validated staged account-deletion backend.
//
// Translation-ready:
// All customer-visible strings have i18n keys/fallbacks.
// ============================================================================


import {
  getAuth,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  signOut
} from
  "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";


import {
  getToken
} from
  "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";


import {
  app,
  appCheck
} from
  "./modules/firebase-init.js";


import {
  authI18nReady,
  t
} from
  "./js/auth-i18n.js";


// ============================================================================
// FIREBASE
// ============================================================================

const auth =
  getAuth(app);


let currentUser_ =
  null;


let deletionCompleted_ =
  false;


let deletionRunning_ =
  false;


const el = {

  accountEmail:
    document.getElementById(
      "accountEmail"
    ),


  open:
    document.getElementById(
      "openDeleteAccount"
    ),


  overlay:
    document.getElementById(
      "deleteAccountOverlay"
    ),


  step1:
    document.getElementById(
      "deleteStep1"
    ),


  step2:
    document.getElementById(
      "deleteStep2"
    ),


  step3:
    document.getElementById(
      "deleteStep3"
    ),


  step4:
    document.getElementById(
      "deleteStep4"
    ),


  cancelStep1:
    document.getElementById(
      "cancelDeleteStep1"
    ),


  continueStep1:
    document.getElementById(
      "continueDeleteStep1"
    ),


  backStep2:
    document.getElementById(
      "backDeleteStep2"
    ),


  verifyPassword:
    document.getElementById(
      "verifyDeletePassword"
    ),


  password:
    document.getElementById(
      "deletePassword"
    ),


  understand:
    document.getElementById(
      "deleteUnderstand"
    ),


  confirmationText:
    document.getElementById(
      "deleteConfirmationText"
    ),


  cancelFinal:
    document.getElementById(
      "cancelFinalDelete"
    ),


  finalDelete:
    document.getElementById(
      "finalDeleteAccount"
    ),


  progressPrepare:
    document.getElementById(
      "progressPrepare"
    ),


  progressData:
    document.getElementById(
      "progressData"
    ),


  progressVerify:
    document.getElementById(
      "progressVerify"
    ),


  progressAuth:
    document.getElementById(
      "progressAuth"
    ),


  error:
    document.getElementById(
      "deleteError"
    ),


  success:
    document.getElementById(
      "deleteSuccess"
    ),


  returnToLogin:
    document.getElementById(
      "returnToLogin"
    ),

};


// ============================================================================
// I18N
// ============================================================================

function accountT_(
  key,
  fallback,
  vars = {}
) {

  try {

    return String(
      t(
        key,
        fallback,
        vars
      )
    );

  } catch (_) {

    return String(
      fallback || key
    );
  }
}


function applyAccountSettingsI18n_() {

  document
    .querySelectorAll(
      "[data-i18n]"
    )
    .forEach(
      (node) => {

        const key =
          String(
            node.getAttribute(
              "data-i18n"
            ) || ""
          ).trim();


        if (!key) {
          return;
        }


        if (
          !node.dataset.i18nFallback
        ) {

          node.dataset.i18nFallback =
            node.textContent || "";
        }


        node.textContent =
          accountT_(
            key,
            node.dataset.i18nFallback
          );
      }
    );


  const rawLanguage =
    String(
      localStorage.getItem(
        "msiSelectedLanguage"
      ) ||
      localStorage.getItem(
        "i18nextLng"
      ) ||
      document.documentElement.lang ||
      "en"
    );


  const language =
    rawLanguage
      .split("-")[0]
      .toLowerCase();


  document.documentElement.lang =
    language || "en";


  document.documentElement.dir =
    [
      "ar",
      "he"
    ].includes(language)
      ? "rtl"
      : "ltr";
}


authI18nReady

  .then(
    () => {
      applyAccountSettingsI18n_();
    }
  )

  .catch(
    () => {
      applyAccountSettingsI18n_();
    }
  );


// ============================================================================
// FUNCTIONS BASE
// ============================================================================

function getAccountFunctionsBase_() {

  const host =
    String(
      window.location.hostname || ""
    ).toLowerCase();


  if (
    host === "localhost" ||
    host === "127.0.0.1"
  ) {

    return (
      "http://127.0.0.1:5001/" +
      "myspecialinvitation-dev/" +
      "europe-west1"
    );
  }


  if (

    host ===
    "myspecialinvitation-dev.web.app" ||

    host ===
    "myspecialinvitation-dev.firebaseapp.com"

  ) {

    return (
      "https://europe-west1-" +
      "myspecialinvitation-dev." +
      "cloudfunctions.net"
    );
  }


  return (
    "https://europe-west1-" +
    "myspecialinvitation-1c8dd." +
    "cloudfunctions.net"
  );
}


// ============================================================================
// ADD — DEV STATUS / RESUME UI
// ============================================================================

function isDevAccountSettings_() {

  const host =
    String(
      window.location.hostname || ""
    ).toLowerCase();


  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "myspecialinvitation-dev.web.app" ||
    host === "myspecialinvitation-dev.firebaseapp.com"
  );
}


async function callAccountFunction_(
  functionName,
  body = {},
  forceIdTokenRefresh = false
) {

  if (!currentUser_) {

    throw new Error(
      accountT_(
        "account_delete.error.not_signed_in",
        "You are no longer signed in."
      )
    );
  }


  const idToken =
    await currentUser_
      .getIdToken(
        forceIdTokenRefresh
      );


  if (!appCheck) {

    throw new Error(
      accountT_(
        "account_delete.error.app_check",
        "Account security verification is unavailable. Please reload the page."
      )
    );
  }


  const appCheckResult =
    await getToken(
      appCheck,
      false
    );


  if (
    !appCheckResult?.token
  ) {

    throw new Error(
      accountT_(
        "account_delete.error.app_check",
        "Account security verification is unavailable. Please reload the page."
      )
    );
  }


  const response =
    await fetch(

      `${getAccountFunctionsBase_()}/${functionName}`,

      {

        method:
          "POST",

        headers: {

          "Content-Type":
            "application/json",

          "Authorization":
            `Bearer ${idToken}`,

          "X-Firebase-AppCheck":
            appCheckResult.token,

        },

        body:
          JSON.stringify(
            body || {}
          ),

      }

    );


  const text =
    await response.text();


  let result = {};


  try {

    result =
      text
        ? JSON.parse(text)
        : {};

  } catch (_) {

    result = {
      error:
        text ||
        `HTTP ${response.status}`
    };
  }


  if (!response.ok) {

    const err =
      new Error(

        String(
          result?.error ||
          `Request failed with HTTP ${response.status}.`
        )

      );


    err.httpStatus =
      response.status;


    err.result =
      result;


    throw err;
  }


  return result;
}


function setDeleteStep_(
  step
) {

  const map = {

    1:
      el.step1,

    2:
      el.step2,

    3:
      el.step3,

    4:
      el.step4,

  };


  for (
    const [key, node]
    of Object.entries(map)
  ) {

    if (!node) {
      continue;
    }


    node.hidden =
      Number(key) !==
      Number(step);
  }
}


function openDeleteModal_() {

  clearDeleteError_();


  if (el.password) {
    el.password.value = "";
  }


  if (el.understand) {
    el.understand.checked = false;
  }


  if (el.confirmationText) {
    el.confirmationText.value = "";
  }


  setDeleteStep_(1);


  el.overlay
    ?.classList
    .add(
      "is-open"
    );
}


function closeDeleteModal_() {

  if (
    deletionRunning_
  ) {
    return;
  }


  el.overlay
    ?.classList
    .remove(
      "is-open"
    );
}


// ============================================================================
// ERRORS
// ============================================================================

function clearAccountDeleteInfo_() {
  const node = document.getElementById("accountDeleteWorkflowInfo");
  if (node) { node.hidden = true; node.textContent = ""; }
}

function showAccountDeleteInfo_(message) {
  clearDeleteError_();
  if (!el.error) return;
  let node = document.getElementById("accountDeleteWorkflowInfo");
  if (!node) {
    node = document.createElement("p");
    node.id = "accountDeleteWorkflowInfo";
    node.setAttribute("role", "status");
    node.setAttribute("aria-live", "polite");
    Object.assign(node.style, {backgroundColor:"#edf5fb", color:"#24465e", border:"1px solid #c8dce9", borderRadius:"8px", padding:"12px", margin:"12px 0", lineHeight:"1.5"});
    el.error.insertAdjacentElement("afterend", node);
  }
  node.textContent = String(message || "");
  node.hidden = !message;
}

function clearDeleteError_() {
  clearAccountDeleteInfo_();

  if (!el.error) {
    return;
  }


  el.error.textContent = "";


  el.error
    .classList
    .remove(
      "is-visible"
    );
}


function showDeleteError_(
  message
) {
  clearAccountDeleteInfo_();

  if (!el.error) {
    return;
  }


  el.error.textContent =
    String(
      message ||
      accountT_(
        "account_delete.error.generic",
        "Account deletion could not be completed. Please try again."
      )
    );


  el.error
    .classList
    .add(
      "is-visible"
    );
}


// ============================================================================
// PROGRESS
// ============================================================================

function progressText_(
  state
) {

  if (
    state === "done"
  ) {

    return accountT_(
      "account_delete.progress.done",
      "Done"
    );
  }


  if (
    state === "working"
  ) {

    return accountT_(
      "account_delete.progress.working",
      "Working…"
    );
  }


  return "…";
}


function setProgress_(
  element,
  state
) {

  if (!element) {
    return;
  }


  element.textContent =
    progressText_(
      state
    );
}


// ============================================================================
// PASSWORD REAUTHENTICATION
// ============================================================================

async function verifyCurrentPassword_() {

  if (!currentUser_) {

    throw new Error(
      accountT_(
        "account_delete.error.not_signed_in",
        "You are no longer signed in."
      )
    );
  }


  const password =
    String(
      el.password?.value || ""
    );


  if (!password) {

    throw new Error(
      accountT_(
        "account_delete.error.password_required",
        "Enter your password."
      )
    );
  }


  if (
    el.understand?.checked !==
    true
  ) {

    throw new Error(
      accountT_(
        "account_delete.error.confirm_required",
        "Confirm that you understand this action cannot be undone."
      )
    );
  }


  const confirmation =
    String(
      el.confirmationText?.value ||
      ""
    )
      .trim()
      .toUpperCase();


  if (
    confirmation !==
    "DELETE"
  ) {

    throw new Error(
      accountT_(
        "account_delete.error.type_delete",
        "Type DELETE exactly as shown."
      )
    );
  }


  const email =
    String(
      currentUser_.email || ""
    ).trim();


  if (!email) {

    throw new Error(
      accountT_(
        "account_delete.error.email_password_only",
        "Password confirmation is unavailable for this account."
      )
    );
  }


  const credential =
    EmailAuthProvider
      .credential(
        email,
        password
      );


  await reauthenticateWithCredential(
    currentUser_,
    credential
  );


  // Force a fresh token containing the new auth_time.
  await currentUser_
    .getIdToken(
      true
    );
}


async function runDeletionWorkflow_() {
  if(deletionRunning_ || deletionCompleted_) return;
  deletionRunning_=true;
  clearDeleteError_();
  document.getElementById('closeUnconfirmed').hidden=true;
  setDeleteStep_(4);
  setProgress_(el.progressPrepare,'working');
  try {
    const host=location.hostname.toLowerCase();
    const dev=isDevAccountSettings_();
    const prod=['www.myspecialinvitation.com','myspecialinvitation.com','myspecialinvitation-1c8dd.web.app','myspecialinvitation-1c8dd.firebaseapp.com'].includes(host);
    if(!(dev||prod) || app.options.projectId!==(dev?'myspecialinvitation-dev':'myspecialinvitation-1c8dd')) throw Error('project');
    const confirmation=dev?'DELETE_DEV_MSI_ACCOUNT_AND_SERVICE_DATA':'DELETE_PROD_MSI_ACCOUNT_AND_SERVICE_DATA';
    const result=await callAccountFunction_('requestAccountDeletionV3',{confirmation},true);
    if(result?.ok!==true || result.accepted!==true || (result.accessBlocked!==true && result.durable!==true)) throw Error('unconfirmed');
    deletionCompleted_=true;
    el.overlay.classList.remove('is-open');
    el.success.classList.add('is-visible');
    el.open.disabled=true;
    if(el.accountEmail) el.accountEmail.textContent='';
    el.success.scrollIntoView?.({block:'nearest'});
    try { clearLocalAuthState_(); } catch {}
    await signOut(auth).catch(()=>{});
  } catch {
    el.progressPrepare.textContent='';
    showDeleteError_(accountT_('account_delete.error.generic','We could not confirm acceptance. Please contact MSI support.'));
    document.getElementById('closeUnconfirmed').hidden=false;
  } finally { deletionRunning_=false; }
}
document.getElementById('closeUnconfirmed').addEventListener('click',closeDeleteModal_);

function clearLocalAuthState_() {

  const localKeys = [

    "msi-auth",

    "msi-auth-ts",

    "msi_login_origin",

    "activeScopeKind",

    "activeScopeId",

    "availableScopes",

  ];


  const sessionKeys = [

    "user-info",

    "user-creds",

    "msi-auth",

    "msi-via",

  ];


  for (
    const key
    of localKeys
  ) {

    localStorage.removeItem(
      key
    );
  }


  for (
    const key
    of sessionKeys
  ) {

    sessionStorage.removeItem(
      key
    );
  }
}


// ============================================================================
// AUTH STATE
// ============================================================================

onAuthStateChanged(

  auth,

  (user) => {

    currentUser_ =
      user || null;


    if (
      deletionCompleted_
    ) {
      return;
    }


    if (!user && deletionRunning_) return;
    if (!user) {

      window.location.replace(
        "/login.html"
      );

      return;
    }


    if (
      el.accountEmail
    ) {

      el.accountEmail.textContent =
        user.email ||
        user.uid;
    }


  }

);


// ============================================================================
// EVENTS
// ============================================================================

el.open
  ?.addEventListener(
    "click",
    openDeleteModal_
  );


el.cancelStep1
  ?.addEventListener(
    "click",
    closeDeleteModal_
  );


el.continueStep1
  ?.addEventListener(

    "click",

    () => {

      clearDeleteError_();

      setDeleteStep_(2);

      el.password?.focus();

    }

  );


el.backStep2
  ?.addEventListener(

    "click",

    () => {

      clearDeleteError_();

      setDeleteStep_(1);

    }

  );


el.verifyPassword
  ?.addEventListener(

    "click",

    async () => {

      clearDeleteError_();


      el.verifyPassword.disabled =
        true;


      try {

        await verifyCurrentPassword_();


        // Do not retain password in DOM.
        el.password.value = "";


        setDeleteStep_(3);


      } catch (err) {

        // ADD — retain specific local validation messages while keeping
        // Firebase authentication failures customer-friendly.
        const reauthMessage =
          accountT_(
            "account_delete.error.reauth",
            "Password confirmation failed. Please check your password and try again."
          );


        const alertMessage =
          err?.code
            ? reauthMessage
            : String(
                err?.message ||
                reauthMessage
              );

        alert(
          alertMessage
        );


        console.warn(
          "[ACCOUNT DELETE] reauthentication failed:",
          err?.code ||
          err?.message ||
          err
        );


      } finally {

        el.verifyPassword.disabled =
          false;
      }

    }

  );


el.cancelFinal
  ?.addEventListener(
    "click",
    closeDeleteModal_
  );


el.finalDelete
  ?.addEventListener(

    "click",

    async () => {

      el.finalDelete.disabled =
        true;


      try {

        await runDeletionWorkflow_();

      } finally {

        if (
          !deletionCompleted_
        ) {

          el.finalDelete.disabled =
            false;
        }
      }

    }

  );


el.returnToLogin
  ?.addEventListener(

    "click",

    () => {

      window.location.replace(
        "/login.html"
      );

    }

  );


// Escape closes the modal before destructive execution begins.

document.addEventListener(

  "keydown",

  (event) => {

    if (
      event.key === "Escape" &&
      !deletionRunning_
    ) {

      closeDeleteModal_();
    }

  }

);
