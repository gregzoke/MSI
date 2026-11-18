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

  // Save My Date DEV hosts
  "savemysidate-dev.web.app",
  "savemysidate-dev.firebaseapp.com",
]);

const IS_DEV = DEV_HOSTS.has(HOST);

// ------------------ Firebase configs --------------------
const CONFIGS = {
  prod: {
    apiKey: "AIzaSyAMp_KUjqBabs2Yu2zKeufNcryds4daCrs",
    authDomain: "myspecialinvitation-1c8dd.firebaseapp.com",
    projectId: "myspecialinvitation-1c8dd",
    storageBucket: "myspecialinvitation-1c8dd.firebasestorage.app",
    databaseURL: "https://myspecialinvitation-1c8dd-default-rtdb.europe-west1.firebasedatabase.app",
    messagingSenderId: "403148137311",
    appId: "1:403148137311:web:39ee80928796082ca4ccea",
    measurementId: "G-2CSR9TBSWZ"
  },

  dev: {
   apiKey: "AIzaSyCUTNGr8E1oKYkGSQ4atVVis6iBjZcUuLs",
  authDomain: "myspecialinvitation-dev.firebaseapp.com",
  databaseURL: "https://myspecialinvitation-dev-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "myspecialinvitation-dev",
  storageBucket: "myspecialinvitation-dev.firebasestorage.app",
  messagingSenderId: "848776899513",
  appId: "1:848776899513:web:0842d615bbf4c5dc602468"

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

        // Save My Date PROD only
          "www.savemysidate.com": "6Le9xk8tAAAAADHcIjPTVTGpHvKaFPP5UcPchQH-",
          "savemysidate.com": "6Le9xk8tAAAAADHcIjPTVTGpHvKaFPP5UcPchQH-",
          "savemysidate-721a9.web.app": "6Le9xk8tAAAAADHcIjPTVTGpHvKaFPP5UcPchQH-",
          "savemysidate-721a9.firebaseapp.com": "6Le9xk8tAAAAADHcIjPTVTGpHvKaFPP5UcPchQH-",

        // Save My Date DEV
          "savemysidate-dev.web.app": "6LfMu6ctAAAAAMXcHwGQHsoH5xPY4nPAnM7wtmnM",
          "savemysidate-dev.firebaseapp.com": "6LfMu6ctAAAAAMXcHwGQHsoH5xPY4nPAnM7wtmnM",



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