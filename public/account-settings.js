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


// ADD — last status returned by the DEV read-only status endpoint.
let deletionStatus_ =
  "not_prepared";


// ADD — Consume the one-time login recovery request only after the durable
// backend status confirms that the deletion job is resumable.
let deletionResumePromptHandled_ =
  false;


// ============================================================================
// ELEMENTS
// ============================================================================

const el = {

  accountEmail:
    document.getElementById(
      "accountEmail"
    ),


  open:
    document.getElementById(
      "openDeleteAccount"
    ),


  // ADD — DEV-only status/resume elements.
  devStatus:
    document.getElementById(
      "deleteDevStatus"
    ),


  devStatusText:
    document.getElementById(
      "deleteDevStatusText"
    ),


  devStageList:
    document.getElementById(
      "deleteDevStageList"
    ),


  resume:
    document.getElementById(
      "resumeDeleteAccount"
    ),


  devStatusError:
    document.getElementById(
      "deleteDevStatusError"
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


function deletionStageIndex_(
  status
) {

  const stageByStatus = {

    not_prepared: -1,
    prepared: 0,
    executing_rtdb: 0,
    rtdb_deleted: 1,
    executing_firestore: 1,
    firestore_deleted: 2,
    executing_storage: 2,
    storage_deleted: 3,
    executing_drive: 3,
    drive_deleted: 4,
    auth_deleting: 4,
    completed: 5,

  };


  return Object.prototype.hasOwnProperty.call(
    stageByStatus,
    status
  )
    ? stageByStatus[status]
    : -1;
}


function deletionStatusLabel_(
  status
) {

  const labels = {

    not_prepared: ["account_delete.status.not_prepared", "Not started"],
    prepared: ["account_delete.status.prepared", "Prepared — ready to continue"],
    executing_rtdb: ["account_delete.status.executing_rtdb", "RTDB deletion interrupted — resume available"],
    rtdb_deleted: ["account_delete.status.rtdb_deleted", "RTDB deleted — resume available"],
    executing_firestore: ["account_delete.status.executing_firestore", "Firestore deletion interrupted — resume available"],
    firestore_deleted: ["account_delete.status.firestore_deleted", "Firestore deleted — resume available"],
    executing_storage: ["account_delete.status.executing_storage", "Storage deletion interrupted — resume available"],
    storage_deleted: ["account_delete.status.storage_deleted", "Storage deleted — resume available"],
    executing_drive: ["account_delete.status.executing_drive", "Google Drive deletion interrupted — resume available"],
    drive_deleted: ["account_delete.status.drive_deleted", "Service data deleted — ready to close account"],
    auth_deleting: ["account_delete.status.auth_deleting", "Auth deletion interrupted — resume available"],
    completed: ["account_delete.status.completed", "Completed"],

  };

  const label = labels[status];
  return label
    ? accountT_(label[0], label[1])
    : status || accountT_("account_delete.status.unknown", "Unknown");
}


function renderDeletionStatus_(
  status
) {

  if (
    !isDevAccountSettings_() ||
    !el.devStatus
  ) {
    return;
  }


  deletionStatus_ =
    String(
      status || "not_prepared"
    ).trim();


  el.devStatus.hidden =
    false;


  if (el.devStatusText) {

    el.devStatusText.textContent =
      deletionStatusLabel_(
        deletionStatus_
      );
  }


  const completedIndex =
    deletionStageIndex_(
      deletionStatus_
    );


  el.devStageList
    ?.querySelectorAll(
      "[data-delete-stage]"
    )
    .forEach(
      (node, index) => {

        const complete =
          index <= completedIndex;


        node.classList.toggle(
          "is-complete",
          complete
        );


        const stageFallback = String(node.textContent || "").replace(/^[✓○]\s*/, "");
        const stageLabel = accountT_(node.dataset.deleteLabelKey || "", stageFallback);
        node.textContent = `${complete ? "✓" : "○"} ${stageLabel}`;
      }
    );


  if (el.resume) {

    el.resume.hidden =
      [
        "not_prepared",
        "completed"
      ].includes(
        deletionStatus_
      );
  }


  if (el.open) {

    el.open.textContent =
      deletionStatus_ === "not_prepared"
        ? accountT_(
            "account_delete.open_button",
            "Delete My MSI Account"
          )
        : accountT_(
            "account_delete.status.review_button",
            "Review Account Deletion"
          );
  }
}


async function refreshDeletionStatus_() {

  if (
    !isDevAccountSettings_() ||
    !currentUser_
  ) {
    return;
  }


  if (el.devStatus) {
    el.devStatus.hidden = false;
  }


  if (el.devStatusText) {
    el.devStatusText.textContent = accountT_(
      "account_delete.status.checking",
      "Checking…"
    );


  document
    .querySelectorAll(
      "[data-i18n-aria-label]"
    )
    .forEach(
      (node) => {

        const key = String(
          node.getAttribute("data-i18n-aria-label") || ""
        ).trim();

        if (!key) {
          return;
        }

        const fallback = node.getAttribute("aria-label") || "";
        node.setAttribute(
          "aria-label",
          accountT_(key, fallback)
        );
      }
    );
  }


  if (el.devStatusError) {
    el.devStatusError.hidden = true;
    el.devStatusError.textContent = "";
  }


  try {

    const result =
      await callAccountFunction_(
        "getAccountDeletionStatus"
      );


    renderDeletionStatus_(
      result?.status ||
      "not_prepared"
    );


    // ADD — A user redirected from login should immediately see the password
    // confirmation required to resume, without remembering where to click.
    if (
      deletionResumePromptHandled_ !== true &&
      result?.canResume === true &&
      new URLSearchParams(
        window.location.search
      ).get("resumeDeletion") === "1"
    ) {
      deletionResumePromptHandled_ = true;

      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );

      openResumeDeleteModal_();
    }

  } catch (err) {

    if (el.devStatusText) {
      el.devStatusText.textContent = accountT_(
        "account_delete.status.unavailable",
        "Unavailable"
      );
    }


    if (el.devStatusError) {

      el.devStatusError.textContent =
        String(
          err?.message ||
          accountT_(
            "account_delete.status.load_error",
            "Could not load deletion status."
          )
        );

      el.devStatusError.hidden = false;
    }
  }
}


function openResumeDeleteModal_() {

  openDeleteModal_();


  // Always reauthenticate before a resumed destructive operation.
  setDeleteStep_(2);


  el.password?.focus();
}


// ============================================================================
// BACKEND CALL
// ============================================================================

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


// ADD — Keep one browser workflow while selecting the confirmation contract
// from the hosting environment. Unknown public hosts remain PROD by design,
// matching getAccountFunctionsBase_().
const ACCOUNT_DELETION_CONFIRMATIONS_ =
  Object.freeze({
    dev: Object.freeze({
      rtdb: "DELETE_DEV_RTDB_OPERATIONAL_DATA",
      firestore: "DELETE_DEV_FIRESTORE_OPERATIONAL_DATA",
      storage: "DELETE_DEV_STORAGE_OPERATIONAL_DATA",
      drive: "DELETE_DEV_GOOGLE_DRIVE_OPERATIONAL_DATA",
      auth: "DELETE_DEV_FIREBASE_AUTH_ACCOUNT",
    }),
    prod: Object.freeze({
      rtdb: "DELETE_PROD_RTDB_OPERATIONAL_DATA",
      firestore: "DELETE_PROD_FIRESTORE_OPERATIONAL_DATA",
      storage: "DELETE_PROD_STORAGE_OPERATIONAL_DATA",
      drive: "DELETE_PROD_GOOGLE_DRIVE_OPERATIONAL_DATA",
      auth: "DELETE_PROD_FIREBASE_AUTH_ACCOUNT",
    }),
  });


function accountDeletionConfirmation_(stage) {
  const environment =
    isDevAccountSettings_()
      ? "dev"
      : "prod";


  const confirmation =
    ACCOUNT_DELETION_CONFIRMATIONS_
      [environment]
      ?.[stage];


  if (!confirmation) {
    throw new Error(
      "Account-deletion confirmation is not configured."
    );
  }


  return confirmation;
}


// ADD — Retry only indeterminate read-only Workspace inventory transport
// failures. Business/safety failures (including account ineligibility) are
// never retried or converted into success.
function isRetryableAccountDeletionInventoryError_(
  err
) {

  return (
    Number(err?.httpStatus || 0) === 502 &&
    /(?:DEV|PROD) Drive read-only GAS inventory (?:returned non-JSON output|HTTP failure|request failed)/i.test(
      String(
        err?.message ||
        err ||
        ""
      )
    )
  );
}


// ADD — The read-only inventory operation is idempotent. This replaces the
// manual page refreshes previously needed when the Apps Script response
// gateway returned HTML, an empty body, 404/5xx, or timed out.
async function prepareAccountDeletionWithInventoryRetry_() {

  const retryDelaysMs = [
    0,
    1500,
    3000,
    5000,
    8000
  ];


  let lastError = null;


  for (
    let attempt = 0;
    attempt < retryDelaysMs.length;
    attempt += 1
  ) {

    if (
      retryDelaysMs[attempt] > 0
    ) {
      await new Promise(
        (resolve) =>
          setTimeout(
            resolve,
            retryDelaysMs[attempt]
          )
      );
    }


    try {
      return await callAccountFunction_(
        "prepareAccountDeletion"
      );
    } catch (err) {
      lastError = err;


      if (
        !isRetryableAccountDeletionInventoryError_(
          err
        ) ||
        attempt ===
          retryDelaysMs.length - 1
      ) {
        throw err;
      }


      console.warn(
        "[ACCOUNT DELETE] transient Drive inventory response; retrying preparation",
        {
          attempt:
            attempt + 1,
          maxAttempts:
            retryDelaysMs.length,
          error:
            String(
              err?.message ||
              err ||
              "Unknown inventory response failure."
            )
        }
      );
    }
  }


  throw lastError ||
    new Error(
      "Account deletion preparation could not be completed."
    );
}


// ADD — Recognize only transport/gateway failures for automatic stage resume.
// Backend validation, eligibility, ownership, manifest, and safety errors are
// intentionally excluded.
function isTransientAccountDeletionStageError_(
  err
) {

  const httpStatus =
    Number(
      err?.httpStatus ||
      0
    );


  const errorMessage =
    String(
      err?.message ||
      err ||
      ""
    );


  // ADD — Backend executors may return a validated JSON response with an
  // explicit retryable flag even when the HTTP status is 409. Honor only that
  // explicit contract; ordinary 409 safety failures remain terminal.
  if (
    err?.result?.retryable === true
  ) {
    return true;
  }


  // ADD — Google Advanced Drive can surface this temporary Workspace
  // authentication-service outage through a valid JSON 409 response. It is
  // not a customer credential, eligibility, or manifest failure.
  if (
    /Authentication backend unavailable|Authenticatiebackend[^.]*niet beschikbaar/i.test(
      errorMessage
    )
  ) {
    return true;
  }


  if (
    [
      408,
      429,
      502,
      503,
      504
    ].includes(httpStatus)
  ) {
    return true;
  }


  return (
    !httpStatus &&
    /Failed to fetch|NetworkError|network request failed|load failed|request timed out/i.test(
      errorMessage
    )
  );
}


// ADD — Replace manual browser refreshes for resumable deletion executors.
// After a transient response, re-read the durable job status. If the backend
// already advanced, return that status; otherwise retry the same exact,
// idempotent stage while the page remains open.
async function callResumableAccountDeletionStage_(
  functionName,
  body,
  resumableStatuses
) {

  const allowedStatuses =
    Array.isArray(resumableStatuses)
      ? resumableStatuses
      : [];


  const maximumAttempts = 100;


  for (
    let attempt = 1;
    attempt <= maximumAttempts;
    attempt += 1
  ) {

    try {
      const result =
        await callAccountFunction_(
          functionName,
          body
        );


      clearDeleteError_();


      return result;

    } catch (err) {

      if (
        !isTransientAccountDeletionStageError_(
          err
        )
      ) {
        throw err;
      }


      if (
        attempt === maximumAttempts
      ) {
        throw new Error(
          "Account deletion is still waiting for a service response. Please use Resume deletion to continue."
        );
      }


      showDeleteError_(
        "Account deletion is still processing. A temporary service response was received. We will check again automatically."
      );


      console.warn(
        "[ACCOUNT DELETE] transient resumable-stage response",
        {
          functionName,
          attempt,
          maxAttempts:
            maximumAttempts,
          httpStatus:
            Number(
              err?.httpStatus ||
              0
            ),
          error:
            String(
              err?.message ||
              err ||
              "Unknown transport failure."
            )
        }
      );


      await new Promise(
        (resolve) =>
          setTimeout(
            resolve,
            10_000
          )
      );


      try {
        const statusResult =
          await callAccountFunction_(
            "getAccountDeletionStatus"
          );


        const durableStatus =
          String(
            statusResult?.status ||
            ""
          ).trim();


        if (
          durableStatus &&
          !allowedStatuses.includes(
            durableStatus
          )
        ) {
          clearDeleteError_();


          return {
            ok: true,
            status:
              durableStatus,
            resumedAfterTransientResponse:
              true
          };
        }

      } catch (statusErr) {

        if (
          !isTransientAccountDeletionStageError_(
            statusErr
          )
        ) {
          throw statusErr;
        }
      }
    }
  }


  throw new Error(
    "Account deletion could not resume automatically."
  );
}


// ADD — Return a compact, non-personal diagnostic for the final read-only
// verification. IDs, paths, and manifest contents are intentionally omitted.
function accountDeletionVerificationSummary_(
  verification
) {

  const value =
    verification || {};


  return [
    `status=${String(value?.jobStatus || "unknown")}`,
    `planHash=${value?.planHashVerified === true}`,
    `firestoreManifest=${value?.firestoreManifestVerified === true}`,
    `storageManifest=${value?.storageManifestHashVerified === true}`,
    `rtdbRemaining=${Number(value?.operationalDeletion?.rtdb?.remainingCount || 0)}`,
    `rtdbRoots=${JSON.stringify(value?.operationalDeletion?.rtdb?.remainingRootCounts || {})}`,
    `firestoreRemaining=${Number(value?.operationalDeletion?.firestore?.remainingCount || 0)}`,
    `storageRemaining=${Number(value?.operationalDeletion?.storage?.remainingCount || 0)}`,
    `retentionVerified=${value?.retention?.verified === true}`,
    `retentionMissing=${Number(value?.retention?.missingCount || 0)}`,
    `retentionConflicts=${Number(value?.retention?.conflictCount || 0)}`,
    `driveRemaining=${Number(value?.googleDrive?.remainingObjectCount || 0)}`,
    `driveLookupErrors=${Number(value?.googleDrive?.lookupErrorCount || 0)}`,
    `driveClear=${value?.googleDrive?.clear === true}`,
    `authExists=${value?.auth?.userExists === true}`
  ].join(", ");
}


// ADD — Identify immutable final-verification failures. These must never be
// retried as if successful and must never be bypassed.
function accountDeletionVerificationHardFailure_(
  verification
) {

  const value =
    verification || {};


  const failures = [];


  if (
    value?.jobStatus &&
    value.jobStatus !== "drive_deleted"
  ) {
    failures.push(
      `unexpected job status: ${value.jobStatus}`
    );
  }


  if (value?.planHashVerified === false) {
    failures.push("deletion-plan hash mismatch");
  }


  if (value?.firestoreManifestVerified === false) {
    failures.push("Firestore manifest mismatch");
  }


  if (value?.storageManifestHashVerified === false) {
    failures.push("Storage manifest hash mismatch");
  }


  if (
    Number(
      value?.retention?.missingCount ||
      0
    ) > 0
  ) {
    failures.push("retained financial record missing");
  }


  if (
    Number(
      value?.retention?.conflictCount ||
      0
    ) > 0
  ) {
    failures.push("retained financial record conflict");
  }


  if (value?.auth?.userExists === false) {
    failures.push("Firebase Auth user is unexpectedly missing");
  }


  return failures;
}


// ADD — Final verification is read-only. Poll temporary settling/lookup
// conditions instead of requiring manual refreshes. Success still requires the
// backend to return readyForAuthDeletion === true.
async function verifyAccountDeletionPreAuthWithPolling_() {

  const maximumAttempts = 60;
  let lastVerification = null;
  let lastTransportError = null;


  for (
    let attempt = 1;
    attempt <= maximumAttempts;
    attempt += 1
  ) {

    try {
      const verification =
        await callAccountFunction_(
          "verifyAccountDeletionPreAuth"
        );


      lastVerification = verification;
      lastTransportError = null;


      if (
        verification
          ?.readyForAuthDeletion === true
      ) {
        clearDeleteError_();
        return verification;
      }


      const hardFailures =
        accountDeletionVerificationHardFailure_(
          verification
        );


      if (hardFailures.length > 0) {
        throw new Error(
          `Final account-deletion verification stopped: ${hardFailures.join("; ")}. ${accountDeletionVerificationSummary_(verification)}`
        );
      }


      const remainingRtdbCount =
        Number(
          verification
            ?.operationalDeletion
            ?.rtdb
            ?.remainingCount ||
          0
        );


      if (
        remainingRtdbCount > 0
      ) {
        // ADD — Re-run the exact frozen RTDB deletion idempotently without
        // changing the current drive_deleted status, then verify again.
        await callResumableAccountDeletionStage_(
          "executeAccountDeletionRtdb",
          {
            confirmation:
              accountDeletionConfirmation_("rtdb")
          },
          [
            "drive_deleted"
          ]
        );
      }
      console.warn(
        "[ACCOUNT DELETE] final verification not settled; retrying",
        {
          attempt,
          maxAttempts:
            maximumAttempts,
          summary:
            accountDeletionVerificationSummary_(
              verification
            )
        }
      );

    } catch (err) {

      if (
        !isTransientAccountDeletionStageError_(
          err
        )
      ) {
        throw err;
      }


      lastTransportError = err;


      console.warn(
        "[ACCOUNT DELETE] transient final-verification response; retrying",
        {
          attempt,
          maxAttempts:
            maximumAttempts,
          httpStatus:
            Number(
              err?.httpStatus ||
              0
            ),
          error:
            String(
              err?.message ||
              err ||
              "Unknown verification transport failure."
            )
        }
      );
    }


    if (attempt < maximumAttempts) {
      showDeleteError_(
        "Account deletion is completing its final safety checks. We will check again automatically."
      );


      await new Promise(
        (resolve) =>
          setTimeout(
            resolve,
            10_000
          )
      );
    }
  }


  const finalDetail =
    lastVerification
      ? accountDeletionVerificationSummary_(
          lastVerification
        )
      : String(
          lastTransportError?.message ||
          "No verification response was received."
        );


  throw new Error(
    `Final account-deletion verification did not settle automatically. ${finalDetail}`
  );
}


// ============================================================================
// MODAL
// ============================================================================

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

function clearDeleteError_() {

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


// ADD — The backend permits final Auth deletion only within 15 minutes of
// password reauthentication. Long Drive deletions can legitimately exceed
// that window, so check with a safety margin before the final call.
async function accountAuthIsRecentForFinalDeletion_() {

  if (!currentUser_) {
    return false;
  }


  const tokenResult =
    await currentUser_
      .getIdTokenResult(
        true
      );


  const authTimeSeconds =
    Number(
      tokenResult
        ?.claims
        ?.auth_time ||
      0
    );


  if (!authTimeSeconds) {
    return false;
  }


  return (
    Date.now() -
    (authTimeSeconds * 1000)
  ) < (12 * 60 * 1000);
}


// ADD — Return a long-running deletion to password confirmation without
// losing its persisted backend stage or presenting a destructive-data error.
function requestFreshAuthToFinishDeletion_() {

  if (el.password) {
    el.password.value = "";
  }


  setProgress_(
    el.progressAuth,
    "pending"
  );


  setDeleteStep_(2);


  alert(
    "For security, please enter your password again to close the account. Service-data deletion is already complete."
  );


  el.password?.focus();
}


// ============================================================================
// DELETION WORKFLOW
// ============================================================================

async function runDeletionWorkflow_() {

  if (
    deletionRunning_
  ) {
    return;
  }


  deletionRunning_ =
    true;


  clearDeleteError_();


  setDeleteStep_(4);


  // ADD — clear any progress left from an earlier interrupted attempt.
  [
    el.progressPrepare,
    el.progressData,
    el.progressVerify,
    el.progressAuth
  ].forEach(
    (node) => {
      setProgress_(node, "pending");
    }
  );


  setProgress_(
    el.progressPrepare,
    "working"
  );


  try {

    // ========================================================
    // DETERMINE WHETHER WE ARE STARTING OR RESUMING
    // ========================================================

    let statusResult =
      await callAccountFunction_(
        "getAccountDeletionStatus"
      );


    let status =
      String(
        statusResult?.status ||
        "not_prepared"
      ).trim();


    // ========================================================
    // PREPARE
    // ========================================================

    if (
      status ===
      "not_prepared"
    ) {

      // Persist any required minimal financial archive first.
      await callAccountFunction_(
        "persistAccountRetentionArchive"
      );


      const prepared =
        await prepareAccountDeletionWithInventoryRetry_();


      status =
        String(
          prepared?.status ||
          "prepared"
        ).trim();
    }


    setProgress_(
      el.progressPrepare,
      "done"
    );


    setProgress_(
      el.progressData,
      "working"
    );


    // ========================================================
    // RTDB
    // ========================================================

    if (
      [
        "prepared",
        "executing_rtdb"
      ].includes(status)
    ) {

      const result =
        await callResumableAccountDeletionStage_(

          "executeAccountDeletionRtdb",

          {
            confirmation:
              accountDeletionConfirmation_("rtdb")
          },

          [
            "prepared",
            "executing_rtdb"
          ]

        );


      status =
        String(
          result?.status ||
          "rtdb_deleted"
        ).trim();
    }


    // ========================================================
    // FIRESTORE
    // ========================================================

    if (
      [
        "rtdb_deleted",
        "executing_firestore"
      ].includes(status)
    ) {

      const result =
        await callResumableAccountDeletionStage_(

          "executeAccountDeletionFirestore",

          {
            confirmation:
              accountDeletionConfirmation_("firestore")
          },

          [
            "rtdb_deleted",
            "executing_firestore"
          ]

        );


      status =
        String(
          result?.status ||
          "firestore_deleted"
        ).trim();
    }


    // ========================================================
    // STORAGE
    // ========================================================

    if (
      [
        "firestore_deleted",
        "executing_storage"
      ].includes(status)
    ) {

      const result =
        await callResumableAccountDeletionStage_(

          "executeAccountDeletionStorage",

          {
            confirmation:
              accountDeletionConfirmation_("storage")
          },

          [
            "firestore_deleted",
            "executing_storage"
          ]

        );


      status =
        String(
          result?.status ||
          "storage_deleted"
        ).trim();
    }

    // ADD
    // ========================================================
    // GOOGLE DRIVE
    // ========================================================

    // ADD — Continue bounded, idempotent Drive batches automatically.
    // A reload or closed page is still safe because the backend persists
    // executing_drive and resumes from the same frozen manifest.
    for (
      let driveBatchAttempt = 0;
      [
        "storage_deleted",
        "executing_drive"
      ].includes(status);
      driveBatchAttempt += 1
    ) {

      if (
        driveBatchAttempt >= 100
      ) {
        throw new Error(
          "Google Drive deletion did not finish within the safe batch limit. Please resume the deletion."
        );
      }


      const result =
        await callResumableAccountDeletionStage_(

          "executeAccountDeletionDrive",

          {
            confirmation:
              accountDeletionConfirmation_("drive")
          },

          [
            "storage_deleted",
            "executing_drive"
          ]

        );


      status =
        String(
          result?.status ||
          "drive_deleted"
        ).trim();


      if (
        status ===
        "executing_drive"
      ) {
        await new Promise(
          (resolve) =>
            setTimeout(
              resolve,
              750
            )
        );
      }
    }


    setProgress_(
      el.progressData,
      "done"
    );


    // ========================================================
    // FINAL VERIFICATION
    // ========================================================

    setProgress_(
      el.progressVerify,
      "working"
    );


    if (
      status ===
      "drive_deleted"
    ) {

      await verifyAccountDeletionPreAuthWithPolling_();
    }


    setProgress_(
      el.progressVerify,
      "done"
    );


    // ========================================================
    // FIREBASE AUTH — LAST
    // ========================================================

    setProgress_(
      el.progressAuth,
      "working"
    );


    if (
      [
        "drive_deleted",
        "auth_deleting"
      ].includes(status)
    ) {

      // ADD — Do not let a long Drive run reach the backend with an expired
      // recent-auth window. The next submission resumes from drive_deleted.
      if (
        !await accountAuthIsRecentForFinalDeletion_()
      ) {
        requestFreshAuthToFinishDeletion_();
        return;
      }

      const finalResult =
        await callAccountFunction_(

          "executeAccountDeletionAuth",

          {
            confirmation:
              accountDeletionConfirmation_("auth")
          },

          true

        );


      if (
        finalResult
          ?.accountDeletionCompleted !==
        true ||
        finalResult
          ?.authDeleted !==
        true
      ) {

        throw new Error(
          accountT_(
            "account_delete.error.auth_delete",
            "Account access could not be closed."
          )
        );
      }


      status =
        "completed";
    }


    if (
      status !==
      "completed"
    ) {

      throw new Error(
        accountT_(
          "account_delete.error.incomplete",
          "Account deletion did not reach the completed state."
        )
      );
    }


    setProgress_(
      el.progressAuth,
      "done"
    );


    // ========================================================
    // SUCCESS
    // ========================================================

    deletionCompleted_ =
      true;


    await signOut(
      auth
    ).catch(
      () => { }
    );


    clearLocalAuthState_();


    el.overlay
      ?.classList
      .remove(
        "is-open"
      );


    el.success
      ?.classList
      .add(
        "is-visible"
      );


    el.open?.setAttribute(
      "disabled",
      "disabled"
    );


    // ADD — prevent the DEV panel from showing stale pre-deletion status.
    if (el.devStatus) {
      el.devStatus.hidden = true;
    }


  } catch (err) {

    const errorMessage =
      String(
        err?.message ||
        ""
      );


    // ADD — Server-side fallback for a boundary race around the 15-minute
    // recent-auth limit. All completed deletion stages remain resumable.
    if (
      /Recent authentication is required before account deletion\./i.test(
        errorMessage
      )
    ) {
      await refreshDeletionStatus_();
      requestFreshAuthToFinishDeletion_();
      return;
    }

    console.error(
      "[ACCOUNT DELETE] failed:",
      err
    );


    showDeleteError_(

      errorMessage ||

      accountT_(
        "account_delete.error.generic",
        "Account deletion could not be completed. Please try again."
      )

    );


    // ADD — expose the precise resumable stage after a failed attempt.
    await refreshDeletionStatus_();


  } finally {

    deletionRunning_ =
      false;
  }
}


// ============================================================================
// LOCAL AUTH CLEANUP
// ============================================================================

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


    // ADD — read-only DEV status check after authentication is ready.
    void refreshDeletionStatus_();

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


// ADD — resume still requires password reauthentication.
el.resume
  ?.addEventListener(
    "click",
    openResumeDeleteModal_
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
        "/login.html?accountDeleted=1"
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
