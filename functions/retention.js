'use strict';

const crypto = require('node:crypto');
const { inspectAccount } = require('./retention-accounts');
const { emailLanguage, noticeCopy } = require('./retention-notices');
const DAY = 86400000;
const DEFAULTS = Object.freeze({
  enabled: false,
  noticesEnabled: false,
  servicePeriodsConfirmed: false,
  policyVersion: 'msi-retention-it-v1',
  jurisdiction: 'IT',
  financialYears: 10,
  eventMonths: 12,
  deletionGraceDays: 30,
  reminderDays: 30,
  draftDays: 90,
  rejectedAgentMonths: 6,
  inactiveAccountMonths: 24,
  accountNoticeDays: 30,
  supportMonths: 12,
  securityLogDays: 90,
  temporaryFileDays: 7,
  backupDays: 30,
  acceptanceYears: null,
  adminNotes: '',
  batchSize: 25,
  maxRowsPerRun: 250,
});
const ROOTS = ['tickets', 'saveMyDateOrders', 'scannerEntitlements', 'agentPromoRequests', 'UsersAuthList'];

function settings(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid retention settings');
  const unknown = Object.keys(input).filter(key => !(key in DEFAULTS));
  if (unknown.length) throw new Error(`Unknown retention settings: ${unknown.join(', ')}`);
  const config = { ...DEFAULTS, ...input };
  for (const key of ['enabled', 'noticesEnabled', 'servicePeriodsConfirmed']) {
    if (typeof config[key] !== 'boolean') throw new Error(`Invalid ${key}`);
  }
  for (const key of Object.keys(DEFAULTS).filter(key => typeof DEFAULTS[key] === 'number')) {
    if (!Number.isSafeInteger(config[key]) || config[key] < 1 || config[key] > 36500) throw new Error(`Invalid ${key}`);
  }
  if (config.batchSize > 100 || config.maxRowsPerRun > 1000) throw new Error('Retention batch limit exceeded');
  if (config.reminderDays >= config.draftDays) throw new Error('Draft notice must precede expiry');
  if (config.acceptanceYears !== null && (!Number.isSafeInteger(config.acceptanceYears) || config.acceptanceYears < 1)) throw new Error('Invalid acceptanceYears');
  if (typeof config.adminNotes !== 'string' || config.adminNotes.length > 2000) throw new Error('Invalid adminNotes');
  if (!['IT', 'CH'].includes(config.jurisdiction)) throw new Error('Unsupported jurisdiction');
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(config.policyVersion)) throw new Error('Invalid policyVersion');
  return config;
}

function timestamp(value) {
  return Number.isSafeInteger(value) && value > 100000000000 ? value : null;
}

function addMonths(ms, count) {
  const date = new Date(ms);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + count);
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, end));
  return date.getTime();
}

function eventDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value ? ms : null;
}

function hash(value) {
  const canonical = item => {
    if (Array.isArray(item)) return item.map(canonical);
    if (item && typeof item === 'object') return Object.fromEntries(
      Object.keys(item).sort().map(key => [key, canonical(item[key])]));
    return item;
  };
  return crypto.createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

function evaluate(root, row, config, now, evidence = {}) {
  const access = row.access || {};
  const payment = row.payment || {};
  const result = { policyVersion: config.policyVersion, jurisdiction: config.jurisdiction,
    assessedAt: now, expiryAt: null, noticeAt: null, deletionDueAt: null,
    blockers: [], phase: 'review', financialRetention: {
      years: config.financialYears, trigger: 'last_accounting_entry',
      deleteAfter: null, status: 'preserve_pending_verified_accounting_date',
    } };
  const paymentStatus = access.paymentStatus || payment.status || row.paymentStatus;
  const paymentStates = [access.paymentStatus, payment.status, row.paymentStatus].filter(Boolean);
  const hasSettledPayment = paymentStates.some(state => ['paid', 'gifted'].includes(state));
  const lifecycle = typeof row.status === 'object' ? row.status?.lifecycle : row.status;
  if (access.isDeleted || lifecycle === 'deleted' || lifecycle === 'withdrawn') {
    result.blockers.push('prior_deletion_requires_asset_reconciliation');
  } else if (root === 'UsersAuthList') {
    if (!evidence.account) result.blockers.push('needs_auth_activity_and_active_service_inventory');
    else {
      result.accountEvidence = evidence.account;
      result.blockers.push(...evidence.account.blockers);
      if (evidence.account.lastActivityAt) {
        result.inactivityReviewAt = addMonths(evidence.account.lastActivityAt, config.inactiveAccountMonths);
        result.expiryAt = result.inactivityReviewAt;
        result.accountNoticeRequiredDays = config.accountNoticeDays;
        result.accountReviewOnly = true;
        // A notice must be sent after inactivity is established. No account
        // deletion date is assigned before delivery and service revalidation.
        result.blockers.push(now >= result.inactivityReviewAt ? 'account_closure_notice_required' : 'account_inactivity_period_not_reached');
      } else result.blockers.push('missing_verified_account_activity');
    }
  } else if (root === 'scannerEntitlements') {
    result.expiryAt = timestamp(row.validTo);
    result.blockers.push('shared_checkins_require_mapping');
  } else if (root === 'agentPromoRequests') {
    if (!['rejected', 'withdrawn'].includes(row.status)) result.blockers.push('no_final_rejection_or_withdrawal');
    else {
      const decision = timestamp(row.status === 'withdrawn' ? row.withdrawnAt : row.reviewedAt);
      if (decision) result.expiryAt = addMonths(decision, config.rejectedAgentMonths);
      else result.blockers.push('missing_final_decision_date');
    }
  } else if (hasSettledPayment) {
    if (paymentStates.some(state => !['paid', 'gifted'].includes(state))) result.blockers.push('conflicting_payment_states');
    const form = row.form || {};
    let events = root === 'saveMyDateOrders' ? [{ date: form.date }] : form.events;
    if (events && !Array.isArray(events) && typeof events === 'object') events = Object.values(events);
    events = Array.isArray(events) ? events.filter(event => event && Object.values(event).some(Boolean)) : [];
    const days = events.map(event => eventDay(event.Date || event.date));
    if (!days.length || days.some(day => day === null)) result.blockers.push('missing_or_ambiguous_event_date');
    else {
      // Use the same end-of-event-day convention for SMD and invitation retention.
      result.expiryAt = addMonths(Math.max(...days), config.eventMonths) + DAY;
      if (!config.servicePeriodsConfirmed) result.blockers.push('service_periods_need_confirmation');
    }
  } else if (['tickets', 'saveMyDateOrders'].includes(root) &&
    paymentStates.every(state => ['pending', 'draft', 'unpaid', 'checkout_created'].includes(state)) &&
    (['draft', 'final', 'published'].includes(lifecycle) ||
      root === 'saveMyDateOrders' && (paymentStatus === 'checkout_created' || lifecycle === 'created' && paymentStatus === 'draft'))) {
    result.retentionCategory = 'unpurchased';
    result.retentionRule = '90-day inactivity rule shared with drafts; period configurable through draftDays';
    const candidates = {
      retentionLastEditedAt: row.retentionLastEditedAt,
      verifiedFormActivityAt: evidence.activity?.at,
      updatedAt: row.updatedAt,
      createdAt: row.createdAt,
      accessCreatedAt: access.createdAt,
      checkoutCreatedAt: payment.checkoutCreatedAt,
      publishEmailSentAt: row.status?.publishEmailSentAt,
    };
    const dates = Object.entries(candidates).filter(([, value]) => timestamp(value));
    const activityAt = dates.length ? Math.max(...dates.map(([, value]) => value)) : null;
    result.activityAt = activityAt;
    result.activityEvidence = dates.map(([field]) => field);
    if (activityAt) result.expiryAt = activityAt + config.draftDays * DAY;
    else result.blockers.push('missing_activity_date');
    if (!timestamp(row.retentionLastEditedAt) && !timestamp(evidence.activity?.at)) result.blockers.push('legacy_activity_requires_verification');
    if (activityAt > now) result.blockers.push('activity_timestamp_in_future');
    if (payment.checkoutSessionId || paymentStatus === 'checkout_created') {
      result.blockers.push('stripe_checkout_requires_reconciliation');
    }
    if (Number(payment.amountPaid || 0) > 0 || Number(payment.amountPaidMinor || 0) > 0 ||
      Number(access.amountPaid || 0) > 0 || Number(access.amountPaidMinor || 0) > 0 ||
      timestamp(payment.paidAt) || timestamp(access.paidAt) || payment.paymentRef || access.paymentRef) {
      result.blockers.push('payment_evidence_requires_review');
    }
  } else result.blockers.push('unclassified_payment_or_publication_state');
  if (!result.expiryAt && !result.blockers.length) result.blockers.push('missing_expiry_date');
  if (row.retentionHold || row.retention?.hold) result.blockers.push('retention_hold');
  if (result.expiryAt) {
    result.noticeAt = result.expiryAt - config.reminderDays * DAY;
    result.deletionDueAt = result.retentionCategory === 'unpurchased'
      ? result.expiryAt : result.expiryAt + config.deletionGraceDays * DAY;
  }
  if (root === 'UsersAuthList') {
    result.noticeAt = null;
    result.deletionDueAt = null;
  }
  if (!result.blockers.length) {
    result.phase = now >= result.deletionDueAt ? 'manual_cleanup_due'
      : now >= result.expiryAt ? 'expired' : now >= result.noticeAt ? 'notice_due' : 'scheduled';
  }
  return result;
}

function pdfReferences(row, job) {
  const references = new Map();
  const scan = (value, location = '', depth = 0) => {
    if (!value || typeof value !== 'object' || depth > 12) return;
    for (const [key, child] of Object.entries(value)) {
      if (['pdfFileId', 'ticketFolderId', 'folderIdUsed'].includes(key) && typeof child === 'string' && child.trim()) {
        const type = key === 'pdfFileId' ? 'drive_file' : 'drive_folder_review';
        references.set(`${type}:${child}`, { type, id: child, source: `${location}/${key}` });
      }
      if (['pdfPath', 'pdfStoragePath'].includes(key) && typeof child === 'string' && child.trim()) {
        references.set(`storage:${child}`, { type: 'storage_pdf', path: child, source: `${location}/${key}` });
      }
      scan(child, `${location}/${key}`, depth + 1);
    }
  };
  scan(row.pdf, 'record/pdf');
  scan(job, 'latestPdfJob');
  return [...references.values()];
}

function createService({ db, sendEmail, auth, projectId = process.env.GCLOUD_PROJECT, clock = Date.now }) {
  async function config() {
    const value = settings((await db.ref('retention/config').get()).val() || {});
    const policy = { ...value };
    for (const key of ['enabled', 'noticesEnabled', 'batchSize', 'maxRowsPerRun', 'adminNotes']) delete policy[key];
    // RTDB removes null properties on persistence. Compare the stored form.
    for (const key of Object.keys(policy)) {
      if (policy[key] === null) delete policy[key];
    }
    const registry = db.ref(`retention/policies/${value.policyVersion}`);
    const claim = await registry.transaction(old => old || policy);
    if (hash(claim.snapshot.val()) !== hash(policy)) {
      throw new Error('Retention policy changed; supply a new policyVersion before proceeding');
    }
    return value;
  }

  async function loadSource(root, id, owner) {
    if (!ROOTS.includes(root)) throw new Error('Invalid retention category');
    for (const value of [id, ...(root === 'scannerEntitlements' ? [owner] : [])]) {
      if (typeof value !== 'string' || !value || value.length > 180 || /[.#$\[\]/\u0000-\u001f]/.test(value)) throw new Error('Invalid record identifier');
    }
    const path = root === 'scannerEntitlements' ? `${root}/${owner}/${id}` : `${root}/${id}`;
    const row = (await db.ref(path).get()).val();
    if (!row) return null;
    const jobId = row.pdf?.latestJobId;
    let job = null;
    if (jobId) {
      if (typeof jobId !== 'string' || /[.#$\[\]/\u0000-\u001f]/.test(jobId)) throw new Error('Invalid PDF job identifier');
      job = (await db.ref(`pdfJobs/${jobId}`).get()).val();
    }
    const evidence = {};
    if (root === 'UsersAuthList') evidence.account = await inspectAccount({ db, auth, uid: id, now: clock() });
    if (['tickets', 'saveMyDateOrders'].includes(root)) {
      evidence.activity = (await db.ref(`retention/activity/${root}/${id}`).get()).val();
    }
    // Exclude inspection time from the fingerprint so identical evidence stays stable.
    const stableAccount = evidence.account ? { ...evidence.account } : null;
    if (stableAccount) delete stableAccount.checkedAt;
    return { root, id, owner: owner || null, path, row, job, evidence,
      fingerprint: hash({ row, job, activity: evidence.activity || null, account: stableAccount }) };
  }

  async function assess(root, id, owner, cfg) {
    const source = await loadSource(root, id, owner);
    const key = hash([root, owner || '', id]);
    if (!source) {
      await db.ref(`retention/items/${key}`).remove();
      return null;
    }
    const policy = evaluate(root, source.row, cfg, clock(), source.evidence);
    const refs = pdfReferences(source.row, source.job);
    const hasPdf = refs.length > 0 || source.row.pdf && source.row.pdf.status !== 'not_started';
    if (hasPdf && root !== 'tickets') policy.blockers.push('pdf_mapping_requires_review');
    if (source.job && !['done', 'completed', 'error', 'failed', 'cancelled'].includes(source.job.status)) policy.blockers.push('pdf_job_not_terminal');
    if (policy.blockers.length) policy.phase = 'review';
    const manifest = { references: refs, latestJobId: source.row.pdf?.latestJobId || null,
      inventoryStatus: hasPdf ? 'manual_inventory_required' : 'no_pdf_references_found',
      note: 'Folder IDs are review locations. Check historical jobs and unreferenced files before confirming removal.' };
    const item = { ...policy, root, id, owner: source.owner, sourcePath: source.path,
      fingerprint: source.fingerprint, manifest,
      automaticDeletionEnabled: false };
    const saved = await db.ref(`retention/items/${key}`).transaction(old => {
      const value = { ...item };
      if (old && (old.policyVersion !== item.policyVersion || old.blockers?.includes('policy_change_requires_review'))) {
        value.blockers = [...value.blockers, 'policy_change_requires_review'];
        value.phase = 'review';
      }
      value.manualCompletion = old?.fingerprint === item.fingerprint &&
        old.policyVersion === item.policyVersion ? old.manualCompletion || null : null;
      return value;
    });
    Object.assign(item, saved.snapshot.val());
    return { key, item, source };
  }

  async function notice(entry, cfg, test = null) {
    const noticeTime = test ? entry.item.noticeAt : clock();
    if ((!cfg.noticesEnabled && !test) || !['tickets', 'saveMyDateOrders'].includes(entry.item.root)) return;
    if (entry.item.blockers.length || noticeTime < entry.item.noticeAt) return;
    // Send only while the proposed expiry is still in the future, so a late first run
    // never claims that advance notice was given. Past-due items stay for review.
    if (noticeTime >= entry.item.expiryAt) return;
    const fresh = await loadSource(entry.item.root, entry.item.id, entry.item.owner);
    if (!fresh || fresh.fingerprint !== entry.item.fingerprint) return;
    const email = String(fresh.row.ownerEmail || '').trim();
    if (!email || /[\r\n]/.test(email) || !email.includes('@')) return;
    if (test && (fresh.row.ownerUid !== test.ownerUid || email.toLowerCase() !== test.email.toLowerCase())) return;
    const language = emailLanguage(fresh.row);
    if (!language) {
      await db.ref(`retention/noticeReviews/${entry.key}`).set({ reason: 'verified_notice_language_required', checkedAt: clock() });
      return;
    }
    const ref = db.ref(`retention/${test ? 'schedulerTestNotices' : 'notices'}/${entry.key}/${hash([cfg.policyVersion, entry.item.expiryAt])}`);
    return deliverNotice(ref, email, language, entry.item.expiryAt,
      test ? '[SCHEDULER TEST]' : null);
  }

  async function deliverNotice(ref, email, language, expiryAt, testLabel) {
    const claim = await ref.transaction(old => old ? undefined : { state: 'sending', startedAt: clock() });
    if (!claim.committed) return { duplicate: true, state: (await ref.get()).val()?.state };
    const copy = noticeCopy(language, expiryAt);
    if (testLabel) {
      copy.subject = `${testLabel} ${copy.subject}`;
      copy.html = `<p>${testLabel} using a simulated reminder date.</p>${copy.html}`;
    }
    try {
      await sendEmail({ to: email, ...copy });
    } catch (error) {
      await ref.update({ state: 'delivery_uncertain', checkedAt: clock() });
      return { state: 'delivery_uncertain' };
    }
    await ref.update({ state: 'sent', sentAt: clock() });
    return { state: 'sent' };
  }


  async function page(path, cursor, limit) {
    let query = db.ref(path).orderByKey();
    if (cursor) query = query.startAfter(cursor);
    const snap = await query.limitToFirst(limit).get();
    const rows = [];
    snap.forEach(child => { rows.push([child.key, child.val()]); });
    return rows;
  }

  async function run() {
    const cfg = await config();
    if (!cfg.enabled) return { paused: true };
    const lockRef = db.ref('retention/runLease');
    const token = crypto.randomUUID();
    const lock = await lockRef.transaction(old => old?.until > clock() ? undefined : { token, until: clock() + 540000 });
    if (!lock.committed) return { busy: true };
    let processed = 0;
    const collections = {};
    const started = clock();
    try {
      if (projectId === 'myspecialinvitation-1c8dd') {
        const test = (await db.ref('retention/prodSchedulerTest').get()).val();
        if (test?.enabled === true) {
          const language = emailLanguage({ preferredLanguage: test.language });
          if (cfg.noticesEnabled || !auth || !language || typeof test.email !== 'string' ||
              typeof test.ownerUid !== 'string' || !test.ownerUid) {
            throw new Error('PROD test requires ordinary notices off, a verified account and a supported language');
          }
          const user = await auth.getUser(test.ownerUid);
          const email = user.email;
          if (user.disabled || user.emailVerified !== true || !email ||
              email.toLowerCase() !== test.email.trim().toLowerCase()) {
            throw new Error('PROD test recipient must match the verified Auth account');
          }
          const expiryAt = clock() + cfg.reminderDays * DAY;
          const delivery = await deliverNotice(db.ref('retention/prodSchedulerTestNotice'),
            email, language, expiryAt, '[PROD SCHEDULER TEST]');
          const result = { at: clock(), ...delivery };
          await db.ref('retention/prodSchedulerTestLastRun').set(result);
          return result;
        }
      }
      if (projectId === 'myspecialinvitation-dev') {
        const test = (await db.ref('retention/schedulerTest').get()).val();
        if (test?.enabled === true) {
          if (cfg.noticesEnabled || !auth || typeof test.email !== 'string' ||
              typeof test.ownerUid !== 'string' || !test.ownerUid) {
            throw new Error('Scheduler test requires notices disabled and a verified DEV test account');
          }
          const user = await auth.getUser(test.ownerUid);
          if (user.disabled || !user.emailVerified || user.email?.toLowerCase() !== test.email.toLowerCase()) {
            throw new Error('Scheduler test recipient must match the verified DEV account');
          }
          const entry = await assess('tickets', test.ticketId, null, cfg);
          if (!entry || entry.source.row.ownerUid !== test.ownerUid ||
              String(entry.source.row.ownerEmail || '').trim().toLowerCase() !== test.email.toLowerCase() ||
              entry.item.retentionCategory !== 'unpurchased' || entry.item.blockers.length ||
              !entry.item.noticeAt || clock() >= entry.item.expiryAt || !emailLanguage(entry.source.row)) {
            throw new Error('Scheduler test requires an eligible unpurchased ticket owned by the test account with a supported language');
          }
          await notice(entry, cfg, test);
          const result = { at: clock(), ticketId: entry.item.id, reportKey: entry.key,
            simulatedNoticeAt: entry.item.noticeAt };
          await db.ref('retention/schedulerTestLastRun').set(result);
          return result;
        }
      }
      for (const root of ROOTS) {
        let cursor = (await db.ref(`retention/cursors/${root}`).get()).val() || {};
        let exhausted = false;
        const processedBefore = processed;
        let pagesRead = 0;
        while (!exhausted && processed < cfg.maxRowsPerRun && clock() - started <= 240000) {
          const remaining = cfg.maxRowsPerRun - processed;
          const rows = await page(root, cursor.key, Math.min(cfg.batchSize, remaining));
          pagesRead++;
          if (!rows.length) {
            await db.ref(`retention/cursors/${root}`).remove();
            exhausted = true;
            continue;
          }
          for (const [id] of rows) {
            if (clock() - started > 240000 || processed >= cfg.maxRowsPerRun) break;
            if (root === 'scannerEntitlements') {
              let ownerDone = false;
              while (!ownerDone && processed < cfg.maxRowsPerRun && clock() - started <= 240000) {
                const childRows = await page(`${root}/${id}`, cursor.owner === id ? cursor.childKey : null,
                  Math.min(cfg.batchSize, cfg.maxRowsPerRun - processed));
                if (!childRows.length) {
                  ownerDone = true;
                  continue;
                }
                for (const [childId] of childRows) {
                  if (clock() - started > 240000 || processed >= cfg.maxRowsPerRun) break;
                  const entry = await assess(root, childId, id, cfg);
                  if (entry) await notice(entry, cfg);
                  cursor = { key: cursor.key || null, owner: id, childKey: childId };
                  await db.ref(`retention/cursors/${root}`).set(cursor);
                  processed++;
                }
              }
              if (!ownerDone) break;
            } else {
              const entry = await assess(root, id, null, cfg);
              if (entry) await notice(entry, cfg);
              processed++;
            }
            cursor = { key: id };
            await db.ref(`retention/cursors/${root}`).set(cursor);
          }
        }
        collections[root] = { processed: processed - processedBefore, pagesRead, exhausted,
          cursor: exhausted ? null : cursor.key || null };
      }
      await db.ref('retention/lastRun').set({ at: clock(), processed, policyVersion: cfg.policyVersion,
        scanVersion: 'multi-page-v2', collections });
      return { processed };
    } finally {
      // A cold transaction can initially see null. Propose null so the server
      // can compare and rerun with its current value instead of aborting locally.
      await lockRef.transaction(old => {
        if (old === null || old.token === token) return null;
        return undefined; // Preserve a lease acquired by another invocation.
      });
    }
  }

  async function complete(data, actorUid) {
    const cfg = await config();
    if (!['tickets', 'saveMyDateOrders'].includes(data.root)) throw new Error('PDF completion is for event records only');
    if (data.confirmFilesRemoved !== true || typeof data.fingerprint !== 'string') throw new Error('Explicit file-removal confirmation and fingerprint required');
    const entry = await assess(data.root, data.id, data.owner, cfg);
    if (!entry || entry.item.fingerprint !== data.fingerprint) throw new Error('Source changed; review the refreshed manifest');
    if (entry.item.blockers.length || !entry.item.expiryAt || clock() < entry.item.expiryAt) throw new Error('Record is blocked or has not expired');
    const completion = { actorUid, confirmedAt: clock(), fingerprint: entry.item.fingerprint,
      policyVersion: cfg.policyVersion, statement: 'Administrator confirms manual file inventory and removal completed' };
    await db.ref(`retention/items/${entry.key}/manualCompletion`).set(completion);
    return { recorded: true, sourceDeletionPerformed: false };
  }

  return { run, assess, complete, config };
}

module.exports = { DEFAULTS, settings, timestamp, addMonths, eventDay, evaluate, pdfReferences, createService };
