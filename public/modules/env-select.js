// /modules/env-select.js
// Provides:
//   - getFirebaseConfig(): returns the active Firebase config (from initialized app)
//   - getFnBase(): returns the correct Cloud Functions base URL for prod/dev/emulator

import { app } from "./firebase-init.js";

/** Return the active Firebase config (back-compat with older code) */
export function getFirebaseConfig() {
  return app?.options || window?.MSI_FIREBASE_CONFIG || {};
}

/** Return the correct Cloud Functions base, region-aware */
export function getFnBase() {
  const cfg = getFirebaseConfig();
  const projectId = cfg.projectId || "";
  const host = location.hostname;

  // Local emulator?
  const IS_LOCAL =
    host === "localhost" || host === "127.0.0.1";

  // Your functions are deployed in europe-west1
  const REGION = "europe-west1";

  if (IS_LOCAL) {
    // Functions emulator default base:
    // http://127.0.0.1:5001/<projectId>/<region>
    return `http://127.0.0.1:5001/${projectId}/${REGION}`;
  }

  // Hosted (prod or dev projects)
  // https://<region>-<projectId>.cloudfunctions.net
  return `https://${REGION}-${projectId}.cloudfunctions.net`;
}
