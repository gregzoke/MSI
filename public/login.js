// login.js — production-safe version with MSI auth-page translation

import { setLogLevel } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getDatabase,
  get,
  ref,
  child,
  set,
  update
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import { getToken } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";
import { app, appCheck } from "./modules/firebase-init.js";
import { loadAssetsBatch } from "./modules/storage-utils.js";
import { authI18nReady, t } from "./js/auth-i18n.js";

setLogLevel("debug");
authI18nReady.catch(() => { });

const EmailInp = document.getElementById("emailInp");
const PassInp = document.getElementById("passwordInp");
const MainForm = document.getElementById("MainForm");
const ForgotPassword = document.getElementById("forgotpasslabel");
// ADD — Verification-email resend control.
const ResendVerification =
  document.getElementById("resendVerificationBtn");

const assets = [
  {
    path: "public/Logos/Si-logo.png",
    elementId: "logoImg",
    fallback: "/assets/logo-fallback.png"
  }
];

const auth = getAuth(app);
const db = getDatabase(app);
const dbref = ref(db);
const storage = getStorage(app, "myspecialinvitation-1c8dd.firebasestorage.app");

const STORAGE_KEYS = {
  activeScopeKind: "activeScopeKind",
  activeScopeId: "activeScopeId",
  availableScopes: "availableScopes"
};

// ADD — Account-deletion recovery must run before UsersAuthList
// auto-provisioning, because that profile is intentionally removed mid-flow.
const ACCOUNT_DELETION_RESUMABLE_STATUSES = new Set([
  "prepared",
  "executing_rtdb",
  "rtdb_deleted",
  "executing_firestore",
  "firestore_deleted",
  "executing_storage",
  "storage_deleted",
  "executing_drive",
  "drive_deleted",
  "auth_deleting"
]);

// ADD — DEV status endpoint used only during the validated DEV phase.
function getAccountDeletionStatusUrl_() {
  const host = String(window.location.hostname || "").toLowerCase();

  if (host === "localhost" || host === "127.0.0.1") {
    return "http://127.0.0.1:5001/myspecialinvitation-dev/europe-west1/getAccountDeletionStatus";
  }

  return "https://europe-west1-myspecialinvitation-dev.cloudfunctions.net/getAccountDeletionStatus";
}

// ADD — Read-only deletion-job check. When the profile is already missing, a
// verification failure stops login so deleted data cannot be recreated.
async function getAccountDeletionRecovery_(user) {
  if (String(app?.options?.projectId || "") !== "myspecialinvitation-dev") {
    return {
      exists: false,
      canResume: false,
      status: "not_prepared"
    };
  }

  if (!appCheck) {
    throw new Error("Account deletion status verification is unavailable.");
  }

  const [idToken, appCheckResult] = await Promise.all([
    user.getIdToken(),
    getToken(appCheck, false)
  ]);

  if (!appCheckResult?.token) {
    throw new Error("Account deletion status verification is unavailable.");
  }

  const response = await fetch(getAccountDeletionStatusUrl_(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${idToken}`,
      "X-Firebase-AppCheck": appCheckResult.token
    },
    body: JSON.stringify({})
  });

  const responseText = await response.text();
  let result = {};

  try {
    result = responseText ? JSON.parse(responseText) : {};
  } catch (_) {
    result = {};
  }

  if (!response.ok || result?.ok !== true) {
    throw new Error(
      String(
        result?.error ||
        `Account deletion status verification failed with HTTP ${response.status}.`
      )
    );
  }

  return result;
}

// ADD — Preserve only the normal authentication markers required to enter
// Account Settings; do not recreate a deleted profile.
function persistDeletionRecoveryLogin_(user) {
  sessionStorage.setItem("user-creds", JSON.stringify(user));
  sessionStorage.setItem("msi-auth", "ok");
  sessionStorage.setItem("msi-via", "account-deletion-resume");

  localStorage.setItem("msi-auth", "ok");
  localStorage.setItem("msi-auth-ts", String(Date.now()));
  localStorage.setItem("msi_login_origin", location.origin);
}

function friendlyLoginError(err) {
  const code = String(err?.code || "");

  if (code.includes("auth/invalid-credential") ||
    code.includes("auth/user-not-found") ||
    code.includes("auth/wrong-password")) {
    return t("auth.login.error.invalid_credentials", "The email address or password is incorrect.");
  }

  if (code.includes("auth/invalid-email")) {
    return t("auth.login.error.invalid_email", "Email format is invalid.");
  }

  if (code.includes("auth/user-disabled")) {
    return t("auth.login.error.user_disabled", "This account has been disabled.");
  }

  if (code.includes("auth/too-many-requests")) {
    return t("auth.login.error.too_many_requests", "Too many login attempts. Please wait and try again.");
  }

  if (code.includes("auth/network-request-failed")) {
    return t("auth.login.error.network", "A network error occurred. Check your connection and try again.");
  }

  return t("auth.login.error.generic", "Login error: {{message}}", {
    message: err?.message || String(err)
  });
}

(async () => {
  try {
    if (appCheck) {
      try {
        await getToken(appCheck);
      } catch (e) {
        console.warn("[AppCheck] prime token failed (non-fatal):", e?.message || e);
      }
    }

    await loadAssetsBatch(assets);
  } catch (e) {
    console.warn("⚠️ Asset preload warning:", e?.message || e);
  }
})();

let isSubmitting = false;

MainForm?.addEventListener("submit", async (evt) => {
  evt.preventDefault();
  if (isSubmitting) return;
  isSubmitting = true;

  try {
    if (appCheck) {
      const tok = await getToken(appCheck);
      if (!tok?.token) {
        alert(t(
          "auth.login.app_check_unavailable",
          "App Check token unavailable. Please reload the page and try again."
        ));
        isSubmitting = false;
        return;
      }
    }

    const creds = await signInWithEmailAndPassword(auth, EmailInp.value, PassInp.value);

    // ADD — Reading an existing profile is safe. Deletion status must be
    // verified before a missing profile can ever be auto-created.
    let snap =
      await get(
        child(
          dbref,
          "UsersAuthList/" + creds.user.uid
        )
      );

    let deletionRecovery = null;
    let deletionRecoveryError = null;

    try {
      deletionRecovery =
        await getAccountDeletionRecovery_(creds.user);
    } catch (error) {
      deletionRecoveryError = error;
    }

    // ADD — Existing normal accounts may continue through a temporary status
    // outage. A missing profile cannot be recreated until verification works.
    if (deletionRecoveryError && !snap.exists()) {
      throw deletionRecoveryError;
    }

    if (deletionRecoveryError) {
      console.warn(
        "[ACCOUNT DELETE] status check unavailable for existing profile:",
        deletionRecoveryError?.message || deletionRecoveryError
      );
    }

    const deletionStatus =
      String(deletionRecovery?.status || "not_prepared").trim();

    if (
      deletionRecovery?.exists === true &&
      deletionRecovery?.canResume === true &&
      ACCOUNT_DELETION_RESUMABLE_STATUSES.has(deletionStatus)
    ) {
      persistDeletionRecoveryLogin_(creds.user);
      location.replace("/account-settings.html?resumeDeletion=1");
      return;
    }

    if (
      deletionRecovery?.exists === true &&
      deletionStatus === "completed"
    ) {
      throw new Error(
        "Account deletion is already complete. This account cannot be reopened."
      );
    }


    // ADD — Email verification gate.
    //
    // Existing MSI users are grandfathered unless their profile explicitly
    // requires verification.
    //
    // A missing profile also requires verification before auto-provisioning,
    // except account-deletion recovery, which was already handled above.
    const profile =
      snap.exists()
        ? snap.val()
        : null;

    const emailVerificationRequired =
      !snap.exists() ||
      profile?.emailVerificationRequired === true ||
      profile?.registrationStatus === "pending_email_verification";

    if (
      emailVerificationRequired &&
      creds.user.emailVerified !== true
    ) {
      try {
        await signOut(auth);
      } catch (_) {
        // Login is blocked regardless.
      }

      alert(t(
        "auth.login.email_not_verified",
        "Your email address has not yet been verified.\n\nPlease open the verification email sent by MySpecialInvitation and click the verification link before signing in.\n\nIf you cannot find the email, check your Spam/Junk folder and mark it as “Not spam”.\n\nIf necessary, enter your email address and password again and click “Resend Verification Email”."
      ));

      isSubmitting = false;
      return;
    }

    // ADD — Firebase confirms the email is verified.
    // Promote a pending MSI profile to active.
    if (
      emailVerificationRequired &&
      creds.user.emailVerified === true &&
      snap.exists()
    ) {
      try {
        await update(
          ref(
            db,
            `UsersAuthList/${creds.user.uid}`
          ),
          {
            emailVerified: true,
            emailVerificationRequired: false,
            registrationStatus: "active",
            emailVerifiedAt: new Date().toISOString()
          }
        );
      } catch (error) {
        // Firebase Auth is the authoritative verification result.
        // Do not deny login only because this metadata update failed.
        console.warn(
          "[LOGIN] Could not update email-verification metadata:",
          error?.message || error
        );
      }
    }





    if (!snap.exists()) {
      const email = creds.user.email || EmailInp.value || "";
      const guessFirst = (email.split("@")[0] || "").slice(0, 20) || "User";

      try {
        await set(ref(db, `UsersAuthList/${creds.user.uid}`), {
          email,
          firstname: guessFirst,
          lastname: "",

          // ADD — Missing-profile recreation is allowed only after verification.
          emailVerified: true,
          emailVerificationRequired: false,
          registrationStatus: "active",

          createdAt: new Date().toISOString(),
          autoProvisioned: true
        });

        snap = await get(child(dbref, "UsersAuthList/" + creds.user.uid));
      } catch (e) {
        console.error("❌ Could not auto-create UsersAuthList record:", e);
      }
    }

    if (!snap.exists()) {
      alert(t(
        "auth.login.profile_not_found",
        "User profile not found in UsersAuthList.\n\nThis usually means:\n- you registered in a different Firebase project (DEV versus PROD), or\n- the UsersAuthList/<uid> record was never written.\n\nCheck the console logs for projectId/dbURL and verify the UID key in RTDB."
      ));
      isSubmitting = false;
      return;
    }

    const userInfo = {
      firstname: snap.val().firstname,
      lastname: snap.val().lastname
    };

    sessionStorage.setItem("user-info", JSON.stringify(userInfo));
    sessionStorage.setItem("user-creds", JSON.stringify(creds.user));
    sessionStorage.setItem("msi-auth", "ok");
    sessionStorage.setItem("msi-via", "login");

    localStorage.setItem("msi-auth", "ok");
    localStorage.setItem("msi-auth-ts", String(Date.now()));
    localStorage.setItem("msi_login_origin", location.origin);

    await new Promise((resolve) => setTimeout(resolve, 120));
    location.replace("/people.html?via=login");
  } catch (err) {
    console.error("❌ Login error:", err?.code, err?.message);
    alert(friendlyLoginError(err));
    isSubmitting = false;
  }
});

ForgotPassword?.addEventListener("click", async () => {
  try {
    await sendPasswordResetEmail(auth, EmailInp.value);
    alert(t(
      "auth.login.reset_sent",
      "A password reset link has been sent to your email."
    ));
  } catch (err) {
    console.error("❌ Reset error:", err?.code, err?.message);

    const code = String(err?.code || "");
    if (code.includes("auth/missing-email") || !String(EmailInp?.value || "").trim()) {
      alert(t(
        "auth.login.reset_email_required",
        "Enter your email address before requesting a password reset."
      ));
      return;
    }

    alert(t("auth.login.reset_error", "Password reset error: {{message}}", {
      message: err?.message || String(err)
    }));
  }
});

// ADD — Resend Firebase email-verification message.
ResendVerification?.addEventListener(
  "click",
  async () => {
    const email =
      String(EmailInp?.value || "").trim();

    const password =
      String(PassInp?.value || "").trim();

    if (!email || !password) {
      alert(t(
        "auth.login.verification_credentials_required",
        "Enter your email address and password above, then click “Resend Verification Email”."
      ));

      return;
    }

    try {
      const creds =
        await signInWithEmailAndPassword(
          auth,
          email,
          password
        );

      if (creds.user.emailVerified === true) {
        alert(t(
          "auth.login.email_already_verified",
          "This email address is already verified. You can sign in normally."
        ));

        return;
      }

      auth.languageCode =
        String(document.documentElement.lang || "en")
          .trim()
          .toLowerCase()
          .split("-")[0];

      await sendEmailVerification(
        creds.user,
        {
          url: `${window.location.origin}/login.html?verified=1`
        }
      );

      alert(t(
        "auth.login.verification_resent",
        "A new verification email has been sent to {{email}}.\n\nPlease check your Inbox. If you do not see it, check your Spam/Junk folder and mark the message as “Not spam”.",
        { email }
      ));
    } catch (err) {
      console.error(
        "❌ Verification resend error:",
        err?.code,
        err?.message
      );

      alert(friendlyLoginError(err));
    } finally {
      // ADD — Resending verification must not establish an MSI login session.
      try {
        if (auth.currentUser) {
          await signOut(auth);
        }
      } catch (_) { }
    }
  }
);

console.log("✅ Storage initialized for project:", storage.app.options.projectId);
