

// Adjust this import path to your existing shared Firebase init module.
import { auth, db } from "/modules/firebase-init.js";

import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { ref, get } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";

console.log("[AGENT-ACCESS] VERSION = 2026-04-24-b");

export function formatDate(value, language) {
  if (!value) return "-";
  const d = new Date(Number(value));
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString(language);
}

export function formatMoney(value, currency = "CHF") {
  const amount = Number(value || 0);
  return `${amount.toFixed(2)} ${currency}`;
}

// Read active derived portal scopes from accessScopes/{uid}.
function normalizeScopeEntries(raw = {}) {
  return Object.entries(raw).map(([scopeId, scope]) => ({
    scopeId,
    ...(scope || {})
  }));
}

// Check whether one derived scope is currently active by status + validity window.
function isScopeActive(scope) {
  const now = Date.now();
  const status = String(scope?.status || "").trim().toLowerCase();
  const validFrom = Number(scope?.validFrom || 0);
  const validTo = Number(scope?.validTo || 0);

  if (status !== "active") return false;
  if (validFrom && now < validFrom) return false;
  if (validTo && now > validTo) return false;
  return true;
}

// Load the agent/admin access context for the dashboard from accessScopes first,
// then enrich it with profile/account details for display.
export async function getAgentAccessContext() {
  return new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      unsubscribe();

      if (!user) {
        reject(Object.assign(new Error("You must sign in first."), {portalCopyKey: "signin"}));
        return;
      }

      try {
        const [profileSnap, accountSnap, scopesSnap] = await Promise.all([
          get(ref(db, `UsersAuthList/${user.uid}`)),
          get(ref(db, `agentAccounts/${user.uid}`)),
          get(ref(db, `accessScopes/${user.uid}`))
        ]);

        const profile = profileSnap.exists() ? profileSnap.val() : {};
        const account = accountSnap.exists() ? accountSnap.val() : null;

        const scopes = scopesSnap.exists()
          ? normalizeScopeEntries(scopesSnap.val()).filter(isScopeActive)
          : [];

        const adminScope =
          scopes.find((s) => String(s.kind || "").toLowerCase() === "admin") || null;

        const agentScope =
          scopes.find((s) => String(s.kind || "").toLowerCase() === "agent") || null;

        if (!agentScope && !adminScope) {
          reject(Object.assign(new Error("This page is available only for agent or admin users."), {portalCopyKey: "agent_only"}));
          return;
        }

        const effectiveScope = agentScope || adminScope;

        const validFrom = Number(
          account?.validFrom ||
          effectiveScope?.validFrom ||
          0
        );

        const validTo = Number(
          account?.validTo ||
          effectiveScope?.validTo ||
          0
        );

        const now = Date.now();
        const expired = Boolean(validTo && now > validTo);

        const rawStatus = String(
          account?.status ||
          effectiveScope?.status ||
          "active"
        ).toLowerCase();

        const blocked =
          !adminScope &&
          (["blocked", "revoked", "inactive"].includes(rawStatus) || expired);

        resolve({
          user,
          profile,
          account,
          scopes,
          role: adminScope ? "admin" : "agent",
          status: expired ? "expired" : rawStatus,
          validFrom,
          validTo,
          expired,
          blocked
        });
      } catch (error) {
        reject(error);
      }
    });
  });
}