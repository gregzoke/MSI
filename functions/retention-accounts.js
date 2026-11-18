'use strict';

const LIMIT = 100;
const DAY = 86400000;

function time(value) {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value > 100000000000 ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function inspectAccount({ db, auth, uid, now }) {
  if (!auth) return { blockers: ['auth_inventory_not_configured'] };
  let user;
  try { user = await auth.getUser(uid); }
  catch (error) {
    return { blockers: [error.code === 'auth/user-not-found' ? 'auth_account_missing' : 'auth_activity_lookup_failed'] };
  }
  async function rows(query) {
    const snap = await query.limitToFirst(LIMIT + 1).get();
    const result = [];
    snap.forEach(child => { result.push(child.val()); });
    return result;
  }
  const [tickets, orders, scanners, scopes, agent, sales, activity] = await Promise.all([
    rows(db.ref('tickets').orderByChild('ownerUid').equalTo(uid)),
    rows(db.ref('saveMyDateOrders').orderByChild('ownerUid').equalTo(uid)),
    rows(db.ref(`scannerEntitlements/${uid}`).orderByKey()),
    rows(db.ref(`accessScopes/${uid}`).orderByKey()),
    db.ref(`agentAccounts/${uid}`).get(),
    db.ref(`agentSalesByUid/${uid}`).limitToFirst(1).get(),
    db.ref(`retention/accountActivity/${uid}`).get(),
  ]);
  const blockers = [];
  if ([tickets, orders, scanners, scopes].some(list => list.length > LIMIT)) blockers.push('service_inventory_limit_reached');
  const active = { invitations: 0, smd: 0, scanner: 0, scopes: 0 };
  const observed = [];
  for (const [kind, list] of [['invitations', tickets], ['smd', orders], ['scanner', scanners]]) {
    for (const row of list) {
      if (!row || typeof row !== 'object') { blockers.push('invalid_service_record'); continue; }
      const dates = [row.createdAt, row.updatedAt, row.retentionLastEditedAt, row.payment?.checkoutCreatedAt];
      observed.push(...dates.map(time).filter(Boolean));
      if (row.retentionHold || row.retention?.hold) blockers.push('service_retention_hold');
      if (row.access?.isDeleted || ['deleted', 'withdrawn', 'cancelled'].includes(row.status?.lifecycle || row.status)) continue;
      const states = [row.access?.paymentStatus, row.payment?.status, row.paymentStatus].filter(Boolean);
      const paid = states.some(state => ['paid', 'gifted'].includes(state));
      if (kind === 'scanner') {
        const end = time(row.validTo);
        if (!end || end > now) active.scanner++;
      } else if (paid) {
        // Conservative until a complete per-product access/expiry audit is available.
        // A paid SMD order without explicit expiry always requires service review.
        const end = time(row.access?.expiresAt);
        if (!end || end > now) active[kind]++;
      } else if (states.some(state => ['pending', 'draft', 'unpaid', 'checkout_created'].includes(state))) {
        blockers.push('unresolved_unpurchased_service');
      } else blockers.push('unknown_service_payment_state');
    }
  }
  for (const scope of scopes) {
    if (!scope || ['revoked', 'expired', 'disabled', 'deleted'].includes(scope.status)) continue;
    const end = time(scope.validTo);
    if (!end || end > now) active.scopes++;
  }
  if (Object.values(active).some(count => count > 0)) blockers.push('active_or_unverified_service_access');
  if (agent.exists() || sales.exists()) blockers.push('agent_relationship_or_financial_obligations_require_review');
  if (user.disabled) blockers.push('disabled_account_requires_review');
  const metadata = user.metadata || {};
  const authDates = [metadata.creationTime, metadata.lastSignInTime, metadata.lastRefreshTime].map(time).filter(Boolean);
  if (!time(metadata.lastSignInTime)) blockers.push('missing_verified_sign_in_date');
  const accountActivity = time(activity.val()?.at);
  const allDates = [...authDates, ...observed, ...(accountActivity ? [accountActivity] : [])];
  const lastActivityAt = allDates.length ? Math.max(...allDates) : null;
  if (lastActivityAt > now + DAY) blockers.push('account_activity_in_future');
  return { checkedAt: now, lastActivityAt, authLastSignInAt: time(metadata.lastSignInTime),
    authLastRefreshAt: time(metadata.lastRefreshTime), activeServices: active,
    inventoryCounts: { invitations: tickets.length, smd: orders.length, scanner: scanners.length, scopes: scopes.length },
    blockers: [...new Set(blockers)] };
}

// Record only changes to customer-editable form content. The CloudEvent time is
// stable across retries and the max prevents older deliveries moving time back.
async function trackFormActivity({ db, collection, id, eventAt, ownerUid }) {
  if (!['tickets', 'saveMyDateOrders'].includes(collection) || !time(eventAt)) throw new Error('Invalid activity event');
  const ref = db.ref(`retention/activity/${collection}/${id}`);
  await ref.transaction(old => old?.at >= eventAt ? old : { at: eventAt, source: 'form_write_event' });
  if (ownerUid) {
    await db.ref(`retention/accountActivity/${ownerUid}`).transaction(old => old?.at >= eventAt ? old : { at: eventAt });
  }
}

module.exports = { inspectAccount, trackFormActivity };
