// public-smd/modules/smd-api.js

import { auth, appCheck } from "./firebase-init-smd.js";
import { getToken as getAppCheckToken } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";

function getSmdFnBase() {
  const h = window.location.hostname;

  const isLocal =
    h === "localhost" ||
    h === "127.0.0.1";

  const isDev =
    h === "savemysidate-dev.web.app" ||
    h === "savemysidate-dev.firebaseapp.com";

  if (isLocal) {
    return "http://127.0.0.1:5001/myspecialinvitation-dev/europe-west1";
  }

  if (isDev) {
    return "https://europe-west1-myspecialinvitation-dev.cloudfunctions.net";
  }

  return "https://europe-west1-myspecialinvitation-1c8dd.cloudfunctions.net";
}

async function getAppCheckTokenSafe_() {
  try {
    if (!appCheck) return "";

    const result = await getAppCheckToken(appCheck, false);
    return result?.token || "";
  } catch (err) {
    console.warn("[SMD API] App Check token unavailable:", err);
    return "";
  }
}

async function getIdTokenOrThrow() {
  const user = auth.currentUser || window.smdUser;

  if (!user) {
    throw new Error("Not signed in.");
  }

  return await user.getIdToken();
}

async function postSmdPublicJson(functionName, payload = {}) {
  const appCheckToken = await getAppCheckTokenSafe_();

  if (!appCheckToken) {
    throw new Error("Secure validation is not ready. Please refresh and try again.");
  }

  const url = `${getSmdFnBase()}/${functionName}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Firebase-AppCheck": appCheckToken,
    },
    body: JSON.stringify(payload)
  });

  const raw = await res.text();

  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = {
      ok: false,
      raw
    };
  }

  if (!res.ok || data.ok === false) {
    const msg = data?.error || raw || `Request failed: ${res.status}`;
    throw new Error(msg);
  }

  return data;
}

export async function postSmdJson(functionName, payload) {
  const token = await getIdTokenOrThrow();
  const appCheckToken = await getAppCheckTokenSafe_();

  if (!appCheckToken) {
    throw new Error("Secure validation is not ready. Please refresh and try again.");
  }

  const url = `${getSmdFnBase()}/${functionName}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-Firebase-AppCheck": appCheckToken,
    },
    body: JSON.stringify(payload)
  });

  const raw = await res.text();

  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = {
      ok: false,
      raw
    };
  }

  if (!res.ok || data.ok === false) {
    const msg = data?.error || raw || `Request failed: ${res.status}`;
    throw new Error(msg);
  }

  return data;
}

export async function createSaveMyDateOrder(payload) {
  return await postSmdJson("createSaveMyDateOrder", payload);
}
export async function createSaveMyDateCheckoutSession(orderId) {
  return await postSmdJson("createSaveMyDateCheckoutSession", {
    orderId
  });
}

export async function getSaveMyDatePublicOrder(orderId, token) {
  return await postSmdPublicJson("getSaveMyDatePublicOrder", {
    orderId,
    token
  });
}

export async function submitSaveMyDateResponse(payload) {
  return await postSmdPublicJson("submitSaveMyDateResponse", payload);
}

export async function getSaveMyDateHostSummary(orderId) {
  return await postSmdJson("getSaveMyDateHostSummary", {
    orderId
  });
}