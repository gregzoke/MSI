// public-smd/modules/smd-auth.js

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

import { auth } from "./firebase-init-smd.js";

export function getReturnUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("return") || "/index.html";
}

export async function loginWithEmailPassword(email, password) {
  await setPersistence(auth, browserLocalPersistence);

  const result = await signInWithEmailAndPassword(auth, email, password);

  sessionStorage.setItem("smd-user-creds", JSON.stringify({
    uid: result.user.uid,
    email: result.user.email
  }));

  return result.user;
}

export async function logoutSaveMyDateUser() {
  await signOut(auth);
  sessionStorage.removeItem("smd-user-creds");
  window.location.href = "/login.html";
}

export function requireSaveMyDateAuth({ redirect = true } = {}) {
  return new Promise((resolve) => {
    onAuthStateChanged(auth, (user) => {
      window.smdUser = user || null;

      if (!user && redirect) {
        const returnTo = `${window.location.pathname}${window.location.search}`;
        window.location.href = `/login.html?return=${encodeURIComponent(returnTo)}`;
        resolve(null);
        return;
      }

      resolve(user);
    });
  });
}

export function bindLogoutButton(buttonId = "smdLogoutBtn") {
  const btn = document.getElementById(buttonId);
  if (!btn) return;

  btn.addEventListener("click", async () => {
    try {
      await logoutSaveMyDateUser();
    } catch (err) {
      console.error("[SMD] Logout failed:", err);
      alert("Logout failed. Please try again.");
    }
  });
}