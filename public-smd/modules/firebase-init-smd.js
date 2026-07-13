// /modules/firebase-init.js
// One file for both PROD and DEV. Safe, deterministic init.

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged, browserLocalPersistence, setPersistence } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";

// ------------------ Host → environment ---------------------
// ---------- This is only for environment selection: --------
// ---------- DEV host → use CONFIGS.dev ---------------------
// ---------- PROD host → use CONFIGS.prod -------------------

/* My file uses DEV_HOSTS to decide whether to use CONFIGS.dev or CONFIGS.prod, 
and separately uses SITE_KEYS to decide whether to initialize App Check. */

const HOST = window.location.hostname;
const DEV_HOSTS = new Set([
  "localhost",
  "127.0.0.1",

  // MSI DEV hosts
  "myspecialinvitation-dev.web.app",
  "myspecialinvitation-dev.firebaseapp.com",

  // Save My Date DEV hosts
  "savemysidate-dev.web.app",
  "savemysidate-dev.firebaseapp.com",
]);

const IS_DEV = DEV_HOSTS.has(HOST);

// ------------------ Firebase configs --------------------
const CONFIGS = {
  prod: {
    apiKey: "AIzaSyC4clpOpoYypz6yzhJmw1fxm__LejKa_LE",
    authDomain: "myspecialinvitation-1c8dd.firebaseapp.com",
    projectId: "myspecialinvitation-1c8dd",
    //storageBucket: "myspecialinvitation-1c8dd.appspot.com",
    storageBucket: "myspecialinvitation-1c8dd.firebasestorage.app",
    databaseURL: "https://myspecialinvitation-1c8dd-default-rtdb.europe-west1.firebasedatabase.app",
    messagingSenderId: "403148137311",
    appId: "1:403148137311:web:ce3222e350332e2aa4ccea",
    measurementId: "G-HYMN1BP86W"
  },
  dev: {
    apiKey: "AIzaSyDx4hr1Ub9M_UJGWUNadLx-cGEc2-EK_zc",
    authDomain: "myspecialinvitation-dev.firebaseapp.com",
    projectId: "myspecialinvitation-dev",
    storageBucket: "myspecialinvitation-dev.firebasestorage.app",
    // IMPORTANT: use the actual RTDB URL of the *dev* project (create DB if missing)
    databaseURL: "https://myspecialinvitation-dev-default-rtdb.europe-west1.firebasedatabase.app",
    messagingSenderId: "848776899513",
    appId: "1:848776899513:web:769f6d90089c622b602468",
    //measurementId: "YOUR_DEV_MEASUREMENT_ID"
  }
};


const ACTIVE_CONFIG = IS_DEV ? CONFIGS.dev : CONFIGS.prod;

// ------------------ Initialize (no top-level throws) ----
let _app, _auth, _db, _storage, _appCheck;
let _authReadyResolve;
const _authReady = new Promise(r => { _authReadyResolve = r; });

(function safeInit(){
  try {
    _app = initializeApp(ACTIVE_CONFIG);
    _auth = getAuth(_app);
    _db = getDatabase(_app);
   // _storage = getStorage(_app);
    _storage = getStorage(_app, `gs://${ACTIVE_CONFIG.storageBucket}`);

    // Make auth persistence best-effort, never throw
    setPersistence(_auth, browserLocalPersistence).catch(e => {
      console.warn("[auth] setPersistence skipped:", e?.message || e);
    });

    onAuthStateChanged(_auth, (user) => {
      _authReadyResolve(user || null);
    });

    // App Check only where we have mapped keys
    const SITE_KEYS = {
        "myspecialinvitation-1c8dd.web.app": "6Lf_XyMrAAAAAEIAT2nX4l_HeGBBcNsCSrpepyEw",
        "www.myspecialinvitation.com":       "6LeEbKcqAAAAADNAegct7jWw-lhjV9mLBgC7nT5k",
        "myspecialinvitation.com":           "6LeEbKcqAAAAADNAegct7jWw-lhjV9mLBgC7nT5k",

      // dev keys optional:
      // "myspecialinvitation-dev.web.app":   "YOUR_RECAPTCHA_ENTERPRISE_SITE_KEY_DEV",
      // "myspecialinvitation-dev.firebaseapp.com": "YOUR_RECAPTCHA_ENTERPRISE_SITE_KEY_DEV",

        // Save My Date PROD only
          "www.savemysidate.com": "6Le9xk8tAAAAANvlnhJl-gwdp3mTMV56gvkoLVwV",
          "savemysidate.com": "6Le9xk8tAAAAANvlnhJl-gwdp3mTMV56gvkoLVwV",
          "savemysidate-721a9.web.app": "6Le9xk8tAAAAANvlnhJl-gwdp3mTMV56gvkoLVwV",
          "savemysidate-721a9.firebaseapp.com": "6Le9xk8tAAAAANvlnhJl-gwdp3mTMV56gvkoLVwV"




    };
    const key = SITE_KEYS[HOST] || null;
    const IS_LOCAL = HOST === "localhost" || HOST === "127.0.0.1";
    if (!IS_LOCAL && key) {
      try {
        _appCheck = initializeAppCheck(_app, {
          provider: new ReCaptchaEnterpriseProvider(key),
          isTokenAutoRefreshEnabled: true,
        });
        console.log("[AppCheck] enabled on host:", HOST);
      } catch (e) {
        console.warn("[AppCheck] init failed:", e?.message || e);
      }
    } else {
      console.log("[AppCheck] not enabled on host:", HOST, "key:", key ? "present" : "none");
    }


    // Expose globals & fire ready event
    window.firebaseApp = _app;
    window.MSI_FIREBASE_CONFIG = ACTIVE_CONFIG;
    window.MSI_ENV = IS_DEV ? "dev" : "prod";
    window.dispatchEvent(new CustomEvent("msi:firebase-ready", {
      detail: { projectId: _app.options.projectId, env: window.MSI_ENV }
    }));
    console.log("[firebase-init] ready →", { projectId: _app.options.projectId, env: window.MSI_ENV });

        // debug only
    console.log("[firebase-init] bucket →", _app.options.storageBucket);

  } catch (e) {
    console.error("[firebase-init] FATAL init error:", e);
    // Still expose something to avoid crashes downstream
    window.firebaseApp = _app || null;
    window.MSI_FIREBASE_CONFIG = ACTIVE_CONFIG;
    window.MSI_ENV = IS_DEV ? "dev" : "prod";
    _authReadyResolve(null);
  }
})();

// ------------------ Exports (stable) --------------------
export const app = _app;
export const auth = _auth;
export const db = _db;
export const storage = _storage;
export const appCheck = _appCheck || null;
export const authReady = _authReady;

console.log("[SMD Firebase Config]", {
  projectId: app.options.projectId,
  authDomain: app.options.authDomain,
  databaseURL: app.options.databaseURL,
  storageBucket: app.options.storageBucket,
  currentHost: window.location.host
});