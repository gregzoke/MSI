// register.js — production-safe version with MSI auth-page translation

import { setLogLevel } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getDatabase, ref, set } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import { getToken } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";
import { highlightField } from "./dist/form-section-utils.js";
import { app, appCheck } from "./modules/firebase-init.js";
import { authI18nReady, t } from "./js/auth-i18n.js";

setLogLevel("debug");
authI18nReady.catch(() => { });

const EmailInp = document.getElementById("emailInp");
const PassInp = document.getElementById("passwordInp");
const FnameInp = document.getElementById("fnameInp");
const LnameInp = document.getElementById("lnameInp");
const MainForm = document.getElementById("MainForm");
const Btn = document.getElementById("registerBtn");

const formElements = {
  tncCheckbox: document.getElementById("tncCheckbox")
};

const auth = getAuth(app);
const db = getDatabase(app);

console.log("[REGISTER] projectId:", app?.options?.projectId);
console.log("[REGISTER] dbURL:", app?.options?.databaseURL);

let isSubmitting = false;

function friendlyAuthError(err) {
  const code = String(err?.code || "");

  if (code.includes("auth/email-already-in-use")) {
    return t("auth.register.error.email_in_use", "This email is already registered. Please sign in instead.");
  }

  if (code.includes("auth/weak-password")) {
    return t("auth.register.error.weak_password", "Password is too weak. Use at least 6 characters, preferably 10 or more.");
  }

  if (code.includes("auth/invalid-email")) {
    return t("auth.register.error.invalid_email", "Email format is invalid.");
  }

  if (code.includes("auth/network-request-failed")) {
    return t("auth.register.error.network", "A network error occurred. Check your connection and try again.");
  }

  return t("auth.register.error.generic", "Registration error: {{message}}", {
    message: err?.message || String(err)
  });
}

async function requireAppCheckTokenOrExplain() {
  if (!appCheck) return null;

  try {
    const tok = await getToken(appCheck);
    if (!tok?.token) throw new Error("App Check token missing.");
    return tok.token;
  } catch (e) {
    console.error("[AppCheck] token error:", e);

    alert(t(
      "auth.register.app_check_failed",
      "App Check failed (reCAPTCHA).\n\nFix checklist:\n1) Make sure register.html includes the same reCAPTCHA script and site key used by login.html.\n2) In the Google Cloud reCAPTCHA Enterprise key settings, allow this domain and localhost when testing locally.\n3) In Firebase Console → App Check, make sure the web app uses the same provider and key.\n\nAfter fixing it, reload the page and try again."
    ));
    return null;
  }
}

MainForm?.addEventListener("submit", async (evt) => {
  evt.preventDefault();
  if (isSubmitting) return;
  isSubmitting = true;
  if (Btn) Btn.disabled = true;

  try {
    const email = (EmailInp.value || "").trim();
    const password = (PassInp.value || "").trim();
    const firstname = (FnameInp.value || "").trim();
    const lastname = (LnameInp.value || "").trim();

    if (!email || !password || !firstname || !lastname) {
      alert(t("auth.register.fill_all_fields", "Please fill in all fields."));
      return;
    }

    const appCheckToken = await requireAppCheckTokenOrExplain();
    if (appCheck && !appCheckToken) return;

    if (!formElements.tncCheckbox?.checked) {
      highlightField?.("tncCheckbox");
      alert(t("auth.register.terms_required", "Terms and Conditions must be accepted."));
      isSubmitting = false;
      return;
    }

    const creds =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    const uid = creds.user.uid;

    // ADD — New MSI registrations must verify their supplied email.
    await set(ref(db, `UsersAuthList/${uid}`), {
      email,
      firstname,
      lastname,

      emailVerified: false,
      emailVerificationRequired: true,
      registrationStatus: "pending_email_verification",

      createdAt: new Date().toISOString()
    });

    // ADD — Ask Firebase to use the language selected on the MSI page.
    auth.languageCode =
      String(document.documentElement.lang || "en")
        .trim()
        .toLowerCase()
        .split("-")[0];

    // ADD — Return the user to MSI Login after Firebase verification.
    const verificationActionSettings = {
      url: `${window.location.origin}/login.html?verified=1`
    };

    let verificationSendError = null;

    try {
      await sendEmailVerification(
        creds.user,
        verificationActionSettings
      );
    } catch (error) {
      verificationSendError = error;

      console.error(
        "❌ Verification email could not be sent:",
        error?.code,
        error?.message
      );
    }

    // ADD — An unverified registration must not remain authenticated.
    try {
      await signOut(auth);
    } catch (signOutError) {
      console.warn(
        "[REGISTER] sign-out after registration failed:",
        signOutError?.message || signOutError
      );
    }

    if (verificationSendError) {
      alert(t(
        "auth.register.verification_send_failed",
        "Your account was created, but we could not send the verification email.\n\nPlease go to Login, enter your email address and password, and use “Resend Verification Email”.\n\nAlso check your Spam/Junk folder."
      ));

      location.replace(
        "/login.html?verification=resend"
      );

      return;
    }

    alert(t(
      "auth.register.verification_sent",
      "Your account has been created.\n\nA verification email has been sent to {{email}}.\n\nYou must verify your email address before signing in.\n\nIMPORTANT: If you do not see the email, please check your Spam/Junk folder and mark the message as “Not spam” so future MySpecialInvitation emails can reach your Inbox.",
      { email }
    ));

    location.replace(
      "/login.html?verification=pending"
    );
  } catch (err) {
    console.error("❌ Registration error:", err?.code, err?.message);
    alert(friendlyAuthError(err));
  } finally {
    isSubmitting = false;
    if (Btn) Btn.disabled = false;
  }
});
