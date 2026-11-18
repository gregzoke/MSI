// /modules/submit-handler.js
// -----------------------------------------------------------------------------
// Handles mergeAndPublishV2 Cloud Function call.
// Uses getFnBase() so it automatically works for prod, dev, or emulator.
// -----------------------------------------------------------------------------

import { getFnBase } from "./env-select.js";

/**
 * Calls the mergeAndPublishV2 Cloud Function.
 * Returns the published URL string or throws on error.
 */
export async function handleFinalSubmission(args) {
  const {
    ticketId,
    templateId,
    uid,
    language,
    preferredLanguage,
    placeholders,
    doNotEscape,
    usedKeys,
    sourcePath,
    debugNoScripts,
    group,
    idToken, // optional
    appCheckToken = "",
  } = args || {};

  if (!appCheckToken) {
    throw new Error("Secure validation is not ready. Please refresh and try again.");
  }

  const base = getFnBase();

  const headers = {
    "Content-Type": "application/json",
    "X-Firebase-AppCheck": appCheckToken,
  };

  if (idToken) headers.Authorization = `Bearer ${idToken}`;

  // Build request body explicitly (so JSON.stringify(body) is correct)
  const body = {
    ticketId,
    templateId,
    uid,
    language,
    preferredLanguage,
    placeholders,
    doNotEscape,
    usedKeys,
    sourcePath,
    debugNoScripts: !!debugNoScripts,
    group,

    // IMPORTANT: triggers publish email on server (server sends ONCE idempotently)
    requestPublishEmail: true,
  };

  const r = await fetch(`${base}/mergeAndPublishV2`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const data = await r.json().catch(() => ({}));

  if (!r.ok) {
    throw new Error(`merge failed: ${r.status} ${data?.error || ""}`.trim());
  }

  return data;
}