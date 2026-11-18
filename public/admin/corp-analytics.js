import { db, auth } from "/modules/firebase-init.js";
import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";



let currentEntries = [];
let currentTicketId = "";

function qp(name) {
  return new URLSearchParams(location.search).get(name)?.trim() || "";
}

function safe(v) {
  return v == null ? "" : String(v);
}

function esc(s) {
  return safe(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeBool(v) {
  const s = safe(v).trim().toLowerCase();
  return v === true || s === "true" || s === "yes" || s === "1" || s === "on";
}

function countBy(rows, keyFn) {
  const out = {};
  for (const r of rows || []) {
    const k = keyFn(r) || "unknown";
    out[k] = (out[k] || 0) + 1;
  }
  return out;
}


// ADD — Display-only analytics helpers. No historical records are modified.
let analyticsCopy = {};
let lastAnalyticsRender = null;
function analyticsT(key, fallback) { return analyticsCopy["corpAnalytics." + key] || fallback; }
function responseValue(row) { return safe(row?.attending).trim().toLowerCase(); }
function attendanceValue(row) {
  const value = safe(row?.attendanceType).trim().toLowerCase().replace(/[\s-]+/g, "_");
  return ["virtual", "in_person"].includes(value) ? value : "unspecified";
}
function analyticsCounts(rows) {
  const responses = {yes:0, no:0, other:0};
  const types = {virtual:0, in_person:0, unspecified:0};
  for (const row of rows || []) {
    const answer = responseValue(row);
    responses[answer === "yes" || answer === "no" ? answer : "other"]++;
    if (answer === "yes") types[attendanceValue(row)]++;
  }
  return {responses, types};
}
async function loadAnalyticsCopy(language) {
  const raw = language || window.i18next?.resolvedLanguage || window.i18next?.language || qp("lang") || qp("lng") || (()=>{try{return localStorage.getItem("i18nextLng")}catch{return ""}})() || document.documentElement.lang || "en";
  const code = safe(raw).toLowerCase().split(/[-_]/)[0];
  const read = async code => {
    try { const res = await fetch(`/locales/${encodeURIComponent(code)}.json`, {cache:"no-cache"}); return res.ok ? await res.json() : {}; }
    catch { return {}; }
  };
  const [en, local] = await Promise.all([read("en"), code === "en" ? Promise.resolve({}) : read(code)]);
  analyticsCopy = {...en, ...local};
}
function setMetricCaption(id, label) {
  const metric = document.getElementById(id);
  const parent = metric?.parentElement;
  if (!parent) return;
  const existing = parent.querySelector("[data-analytics-invitees-label]");
  if (existing) { existing.textContent=label; return; }
  const walker = document.createTreeWalker(parent, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (/^\s*total invitees\s*$/i.test(node.nodeValue)) {
      node.nodeValue = label;
      node.parentElement?.removeAttribute("data-i18n");
      node.parentElement?.setAttribute("data-analytics-invitees-label", "1");
      return;
    }
  }
  // Common metric-card markup places the label immediately before the value.
  if (metric.previousElementSibling) {
    metric.previousElementSibling.textContent = label;
    metric.previousElementSibling.removeAttribute("data-i18n");
    metric.previousElementSibling.setAttribute("data-analytics-invitees-label", "1");
  }
}
function renderAttendanceExtras(counts) {
  const host = document.getElementById("attendanceBars");
  if (!host) return;
  let extra = document.getElementById("analyticsAttendanceExtras");
  if (!extra) {
    extra = document.createElement("section");
    extra.id = "analyticsAttendanceExtras";
    extra.style.cssText = "margin-top:24px;padding-top:20px;border-top:1px solid #d9deea;";
    host.insertAdjacentElement("afterend", extra);
  }
  const total = Object.values(counts.responses).reduce((a,b)=>a+b,0);
  const colors = {yes:"#16a34a",no:"#dc2626",other:"#64748b"};
  let end = 0;
  const stops = Object.entries(counts.responses).filter(([,n])=>n>0).map(([key,n])=>{
    const start=end; end+=n/Math.max(total,1)*100;
    return `${colors[key]} ${start}% ${end}%`;
  });
  const labels = {yes:analyticsT("yes","Yes"),no:analyticsT("no","No"),other:analyticsT("other","Other / not specified")};
  extra.innerHTML = `<h3>${esc(analyticsT("responses","RSVP responses"))}</h3>
    <div style="display:flex;flex-wrap:wrap;gap:20px;align-items:center;margin:16px 0 24px;">
      <div aria-hidden="true" style="width:130px;height:130px;flex:0 0 130px;border-radius:50%;background:${total?`conic-gradient(${stops.join(",")})`:"#e5e7eb"};"></div>
      <ul style="padding-inline-start:20px;">${total?Object.entries(counts.responses).map(([k,n])=>`<li><span style="color:${colors[k]};" aria-hidden="true">●</span> ${esc(labels[k])}: ${n} (${Math.round(n/total*100)}%)</li>`).join(""):`<li>${esc(analyticsT("no_data","No responses yet."))}</li>`}</ul>
    </div>
    <h3>${esc(analyticsT("attendance_types","Attendance type — attending guests"))}</h3>
    <p>${esc(analyticsT("attendance_note","Among guests who answered Yes. Missing or unrecognized attendance types are shown as Not specified."))}</p>
    <div id="attendanceTypeBars"></div>`;
  renderBars("attendanceTypeBars", {
    [analyticsT("virtual","Virtual")]: counts.types.virtual,
    [analyticsT("in_person","In person")]: counts.types.in_person,
    [analyticsT("unspecified","Not specified")]: counts.types.unspecified
  });
}


// ADD — Translate existing static HTML without changing recorded guest/host content.
const analyticsStaticText = new WeakMap();
const analyticsStaticKeys = {"corporate invitation analytics": "page_title", "share": "share", "download rsvp csv": "download_csv", "back to host admin": "back_admin", "total rsvp": "total_rsvp", "attending yes": "attending_yes", "livestream": "livestream", "guest list count": "guest_count", "responses received": "responses_received", "confirmed attendance": "confirmed_attendance", "host livestream setting": "host_livestream", "attendance type": "attendance_type", "relationship breakdown": "relationship_breakdown", "attendance overview": "attendance_overview", "location summary": "location_summary", "corporate event summary": "event_summary", "country / city": "country_city", "count": "count", "ticket": "ticket", "invitation type": "invitation_type", "primary name": "primary_name", "comment": "comment", "payment": "payment", "latest news": "latest_news", "guest": "guest", "company": "company", "relationship": "relationship", "attending": "attending", "location": "location", "updates": "updates", "message": "message", "email": "email", "all": "all", "search…": "search", "no rsvp entries yet.": "no_entries", "no location data yet.": "no_location", "unknown": "unknown", "analytics link copied to clipboard.": "link_copied", "sharing failed.": "share_failed", "missing ticket id.": "missing_ticket", "ticket not found.": "ticket_not_found", "failed to load analytics.": "load_failed", "no data yet.": "no_data_yet", "corporate event": "corporate_event", "total invitees": "guest_list", "in person": "in_person", "virtual": "virtual", "yes": "yes", "no": "no", "all relationships": "all", "all attendance types": "all", "all attendance": "all", "all responses": "all", "all types": "all", "guest name": "guest", "company name": "company", "attendance": "attending", "notify about updates": "updates", "notify updates": "updates", "rsvp details": "responses", "rsvp detail": "responses", "rsvp detail table": "responses", "rsvp entries": "responses", "guest responses": "responses", "rsvp response details": "responses", "search": "search"};
function applyAnalyticsStaticCopy() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const el = node.parentElement;
    if (!el || el.closest('script,style,textarea,td,#pageSubtitle,#detailTable,#locationTable,#relationshipBars,#attendanceBars,#analyticsAttendanceExtras,[id^="summary"],#metricLivestream')) continue;
    const original = analyticsStaticText.get(node) || node.nodeValue;
    const key = analyticsStaticKeys[original.trim().replace(/\s+/g," ").toLowerCase()];
    if (!key) continue;
    analyticsStaticText.set(node, original);
    node.nodeValue=original.replace(original.trim(),analyticsT(key,original.trim()));
    el.removeAttribute("data-i18n");
  }
  const search=document.getElementById("filterSearch");
  if(search){ search.placeholder=analyticsT("search","Search…"); search.setAttribute("aria-label",analyticsT("search","Search…")); }
  const relationship=document.getElementById("filterRelationship");
  if(relationship) for(const option of relationship.options){
    const key="rsvp.corporate.relationship."+safe(option.value).trim().toLowerCase();
    if(analyticsCopy[key]) option.textContent=analyticsCopy[key];
  }
}

function renderBars(hostId, obj, colorMap = {}) {
  const host = document.getElementById(hostId);
  if (!host) return;

  const total = Math.max(
    Object.values(obj || {}).reduce((a, b) => a + b, 0),
    1
  );

  host.innerHTML = Object.entries(obj || {})
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => {
      const pct = Math.round((count / total) * 100);
      const color = colorMap[label] || "#2563eb";

      return `
        <div class="bar-row">
          <div class="bar-label">
            <span>${esc(label)}</span>
            <span>${count} (${pct}%)</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${pct}%; background:${color};"></div>
          </div>
        </div>
      `;
    }).join("") || `<div class="muted">${esc(analyticsT("no_data_yet","No data yet."))}</div>`;
}

async function loadTicket(ticketId) {
  const snap = await get(ref(db, `tickets/${ticketId}`));
  return snap.exists() ? (snap.val() || {}) : null;
}

async function loadRsvp(ticketId) {
  const snap = await get(ref(db, `rsvpResponses/${ticketId}`));
  if (!snap.exists()) return [];
  return Object.entries(snap.val() || {}).map(([id, row]) => ({ id, ...(row || {}) }));
}


function getFilteredEntries() {
  const q = safe(document.getElementById("filterSearch")?.value).toLowerCase().trim();
  const relationship = safe(document.getElementById("filterRelationship")?.value).toLowerCase().trim();
  const attending = safe(document.getElementById("filterAttending")?.value).toLowerCase().trim();
  const attendanceType = safe(document.getElementById("filterAttendanceType")?.value).toLowerCase().trim();

  return (currentEntries || []).filter((r) => {
    const haystack = [
      r.guestName,
      r.companyName,
      r.email,
      r.guestCountry,
      r.guestCity,
      r.relationshipType,
      r.attendanceType,
    ].map(safe).join(" ").toLowerCase();

    if (q && !haystack.includes(q)) return false;
    if (relationship && safe(r.relationshipType).toLowerCase() !== relationship) return false;
    if (attending && safe(r.attending).toLowerCase() !== attending) return false;
    if (attendanceType && attendanceValue(r) !== attendanceType) return false;

    return true;
  });
}

function renderDetailTable(rows) {
  const host = document.getElementById("detailTable");
  if (!host) return;

  host.innerHTML =
    (rows || []).map(r => `
      <tr>
        <td>${esc(r.guestName || "—")}</td>
        <td>${esc(r.companyName || "—")}</td>
        <td><span class="pill">${esc(r.relationshipType || "—")}</span></td>
        <td>${esc(["yes","no"].includes(responseValue(r)) ? analyticsT(responseValue(r),responseValue(r)) : (r.attending || "—"))}</td>
        <td>${esc(responseValue(r) === "yes" ? analyticsT(attendanceValue(r), attendanceValue(r)) : "—")}</td>
        <td>${esc([r.guestCountry, r.guestCity].filter(Boolean).join(" / ") || "—")}</td>
        <td>${r.notifyAboutUpdates === true ? analyticsT("yes","Yes") : analyticsT("no","No")}</td>
      </tr>
    `).join("") || `<tr><td colspan="7" class="muted">${esc(analyticsT("no_entries","No RSVP entries yet."))}</td></tr>`;
}

function refreshDetailFilters() {
  renderDetailTable(getFilteredEntries());
}

function downloadCsv(rows, fileName = "corporate-rsvp.csv") {
  const headers = [
    "guestName",
    "email",
    "companyName",
    "relationshipType",
    "attending",
    "attendanceType",
    "guestCountry",
    "guestCity",
    "notifyAboutUpdates",
    "message",
  ];

  const csv = [
    headers.join(","),
    ...(rows || []).map((r) =>
      headers.map((h) => {
        const val = safe(r[h]).replaceAll('"', '""');
        return `"${val}"`;
      }).join(",")
    ),
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();

  URL.revokeObjectURL(url);
}

async function shareAnalyticsPage() {
  const url = location.href;
  const title = document.getElementById("pageTitle")?.textContent || analyticsT("page_title","Corporate Invitation Analytics");

  if (navigator.share) {
    await navigator.share({ title, url });
    return;
  }

  await navigator.clipboard.writeText(url);
  alert(analyticsT("link_copied","Analytics link copied to clipboard."));
}

function bindTopActions() {
  const shareBtn = document.getElementById("shareAnalyticsBtn");
  const csvBtn = document.getElementById("downloadRsvpCsvBtn");

  if (shareBtn && shareBtn.dataset.bound !== "1") {
    shareBtn.dataset.bound = "1";
    shareBtn.addEventListener("click", async () => {
      try {
        await shareAnalyticsPage();
      } catch (e) {
        console.error("[corp-analytics] share failed:", e);
        alert(analyticsT("share_failed","Sharing failed."));
      }
    });
  }

  if (csvBtn && csvBtn.dataset.bound !== "1") {
    csvBtn.dataset.bound = "1";
    csvBtn.addEventListener("click", () => {
      const rows = getFilteredEntries();
      const fileName = `corporate-rsvp-${currentTicketId || "ticket"}.csv`;
      downloadCsv(rows, fileName);
    });
  }
}

function render(ticketId, ticket, entries) {

    currentTicketId = ticketId;
    currentEntries = entries || [];

  const form = ticket?.form || {};
  const access = ticket?.access || {};

  const invitees = Array.isArray(form.guestList)
    ? form.guestList.map(x => safe(x).trim()).filter(Boolean)
    : [];

  const totalInvitees = invitees.length;
  const totalRsvp = entries.length;

  lastAnalyticsRender = {ticketId, ticket, entries};
  const counts = analyticsCounts(entries);
  const attendingYes = counts.responses.yes;
  const virtualCount = counts.types.virtual;
  const inPersonCount = counts.types.in_person;
  setMetricCaption("metricInvitees", analyticsT("guest_list","Guests on guest list"));
  const metric = document.getElementById("metricInvitees");
  if (metric) metric.title = analyticsT("guest_list_note","Names recorded when creating the invitation");

  document.getElementById("metricInvitees").textContent = String(totalInvitees);
  document.getElementById("metricRsvp").textContent = String(totalRsvp);
  document.getElementById("metricYes").textContent = String(attendingYes);
  document.getElementById("metricLivestream").textContent = normalizeBool(form.hasLivestream) ? analyticsT("yes","Yes") : analyticsT("no","No");
  document.getElementById("metricVirtual").textContent = String(virtualCount);
  document.getElementById("metricInPerson").textContent = String(inPersonCount);

  const relationshipCounts = countBy(entries, r => safe(r.relationshipType).toLowerCase() || "unknown");
  renderBars("relationshipBars", relationshipCounts);

  const attendanceCounts = {
    [analyticsT("yes","Yes")]: counts.responses.yes,
    [analyticsT("no","No")]: counts.responses.no
  };
  if (counts.responses.other) attendanceCounts[analyticsT("other","Other / not specified")] = counts.responses.other;
  renderBars("attendanceBars", attendanceCounts, {
    [analyticsT("yes","Yes")]: "#16a34a",
    [analyticsT("no","No")]: "#dc2626"
  });
  renderAttendanceExtras(counts);

  const locationCounts = countBy(entries, r => {
    const country = safe(r.guestCountry).trim();
    const city = safe(r.guestCity).trim();
    return [country, city].filter(Boolean).join(" / ") || analyticsT("unknown","Unknown");
  });

  const locationRows = Object.entries(locationCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => `<tr><td>${esc(label)}</td><td>${count}</td></tr>`)
    .join("");

  document.getElementById("locationTable").innerHTML =
    locationRows || `<tr><td colspan="2" class="muted">${esc(analyticsT("no_location","No location data yet."))}</td></tr>`;

  document.getElementById("summaryTicket").textContent = ticketId;
  document.getElementById("summaryType").textContent =
    safe(ticket?.invitationType || form.type || ticket?.typeKey || "—");
  document.getElementById("summaryName").textContent =
    safe(form.name1 || form.eventName || form.companyName || "—");
  document.getElementById("summaryComment").textContent =
    safe(form.comment || form.eventComment || "—");
  document.getElementById("summaryPayment").textContent =
    safe(access.paymentStatus || "pending");
  document.getElementById("summaryNews").textContent =
    safe(ticket?.latestNews?.text || "—");

renderDetailTable(currentEntries);

  document.getElementById("pageTitle").textContent = analyticsT("page_title","Corporate Invitation Analytics");
  document.title=analyticsT("page_title","Corporate Invitation Analytics");
  document.getElementById("pageSubtitle").textContent =
    `${safe(form.name1 || form.eventName || analyticsT("corporate_event","Corporate Event"))} • Ticket ${ticketId}`;

  document.getElementById("backToHostAdmin").href =
    `/admin/hostadmin.html?ticket=${encodeURIComponent(ticketId)}`;
  applyAnalyticsStaticCopy();
}

function fail(msg) {
  document.getElementById("pageTitle").textContent = analyticsT("page_title","Corporate Invitation Analytics");
  document.title=analyticsT("page_title","Corporate Invitation Analytics");
  document.getElementById("pageSubtitle").textContent = msg;
}

async function main() {
  await loadAnalyticsCopy();
  applyAnalyticsStaticCopy();
  const typeFilter = document.getElementById("filterAttendanceType");
  if (typeFilter && !Array.from(typeFilter.options).some(o=>o.value === "unspecified")) {
    const option = document.createElement("option"); option.value="unspecified";
    option.textContent=analyticsT("unspecified","Not specified"); typeFilter.appendChild(option);
  }
  if (window.i18next?.on) window.i18next.on("languageChanged", async code => {
    await loadAnalyticsCopy(code);
    applyAnalyticsStaticCopy();
    if (lastAnalyticsRender) { const {ticketId,ticket,entries}=lastAnalyticsRender; render(ticketId,ticket,entries); refreshDetailFilters(); }
    const option = typeFilter?.querySelector('option[value="unspecified"]');
    if (option) option.textContent=analyticsT("unspecified","Not specified");
  });
  bindFilterUi();
  bindTopActions();

  const ticketId = qp("ticket");
  if (!ticketId) {
    fail(analyticsT("missing_ticket","Missing ticket id."));
    return;
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      location.replace("/login.html");
      return;
    }

    try {
      const [ticket, entries] = await Promise.all([
        loadTicket(ticketId),
        loadRsvp(ticketId),
      ]);

      if (!ticket) {
        fail(analyticsT("ticket_not_found","Ticket not found."));
        return;
      }

      render(ticketId, ticket, entries);
    } catch (e) {
      console.error("[corp-analytics] failed:", e);
      fail(e?.message || analyticsT("load_failed","Failed to load analytics."));
    }
  });
}

function bindFilterUi() {
  ["filterSearch", "filterRelationship", "filterAttending", "filterAttendanceType"]
    .forEach((id) => {
      const el = document.getElementById(id);
      if (!el || el.dataset.bound === "1") return;
      el.dataset.bound = "1";
      el.addEventListener("input", refreshDetailFilters);
      el.addEventListener("change", refreshDetailFilters);
    });
}

document.addEventListener("DOMContentLoaded", main);