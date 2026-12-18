import { app, appCheck } from './modules/firebase-init.js';
import { getAuth, onAuthStateChanged, EmailAuthProvider, reauthenticateWithCredential } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import { getToken } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-functions.js';

const DEV=['myspecialinvitation-dev.web.app','myspecialinvitation-dev.firebaseapp.com'].includes(location.hostname);
const PROD=['www.myspecialinvitation.com','myspecialinvitation.com','myspecialinvitation-1c8dd.web.app','myspecialinvitation-1c8dd.firebaseapp.com'].includes(location.hostname);
const PROJECT=DEV?'myspecialinvitation-dev':PROD?'myspecialinvitation-1c8dd':null;
const ENV=DEV?'DEV':PROD?'PROD':'Unknown';
document.querySelector('.environment').textContent=ENV+' environment';
const REF=/^[a-f0-9]{64}$/;
const DRIVE_ID=/^[A-Za-z0-9_-]{10,200}$/;
const $=id=>document.getElementById(id);
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text)n.textContent=String(text);if(cls)n.className=cls;return n;};
const fmt=v=>Number.isSafeInteger(v)&&v>0?new Date(v).toLocaleString(): '—';
const count=v=>Number.isSafeInteger(v)&&v>=0?String(v):'—';
const auth=getAuth(app);
const functions=getFunctions(app,'europe-west1');
const endpoints={list:httpsCallable(functions,'adminListDriveCleanupRequestsV2',{timeout:60000}),get:httpsCallable(functions,'adminGetDriveCleanupRequestV2',{timeout:60000}),write:httpsCallable(functions,'adminAttestDriveCleanupV2',{timeout:60000})};
let actor=null, session=0, listVersion=0, detailVersion=0, selected=null, rows=[], cursor=null, skipped=0, listing=false, writing=false, detailLoading=false;
const initialRef=new URLSearchParams(location.search).get('ref');
let pendingRef=initialRef&&REF.test(initialRef)?initialRef:null;
function notice(message,kind=''){ $('status').className='notice'+(kind?' '+kind:'');$('status').textContent=message||'';$('status').hidden=!message; }
function feedback(id,message,kind=''){const n=$(id);if(!n)return;n.className='notice'+(kind?' '+kind:'');n.textContent=message;n.hidden=!message;}
function canUse(epoch){return epoch===session&&actor&&auth.currentUser?.uid===actor.uid;}
function stateOf(r){if(r?.identityValid!==true)return 'review';if(r.accessState==='pending_review'&&r.cleanupState==='pending'&&!r.accountClosedAt)return 'access';if(r.accessState==='verified'&&!r.accountClosedAt&&['pending','verified'].includes(r.cleanupState))return 'closure';if(r.accessState==='verified'&&r.accountClosedAt&&r.cleanupState==='pending')return 'cleanup';if(r.accessState==='verified'&&r.accountClosedAt&&r.cleanupState==='verified')return r.manifestMinimizedAt?'completed':'review';return 'review';}
const labels={access:'Awaiting access review',closure:'Awaiting account closure',cleanup:'Awaiting permanent cleanup',completed:'Completed',review:'Requires review'};
const emailLabels={pending:'Pending',sending:'In progress',sent:'Submission recorded',requires_review:'Requires review',not_required:'Not required',unknown:'Unknown'};
function pill(r){const k=stateOf(r);return el('span',labels[k],'state '+k);}
function setControls(){const busy=writing||detailLoading;$('refresh').disabled=listing||writing;$('more').disabled=listing||writing;$('reload-detail').disabled=busy;$('refresh').textContent=listing?'Refreshing…':'Refresh requests';$('more').textContent=listing?'Loading…':'Load older requests';$('reload-detail').textContent=detailLoading?'Refreshing…':'Refresh request';for(const b of $('requests').querySelectorAll('button'))b.disabled=busy;}
function clearSensitive(){rows=[];cursor=null;skipped=0;selected=null;listing=false;writing=false;detailLoading=false;$('requests').replaceChildren();$('detail-body').replaceChildren();$('detail-panel').hidden=true;$('workspace').hidden=true;$('list-warning').hidden=true;feedback('list-feedback','');feedback('detail-feedback','');}
async function call(kind,data,epoch){if(!canUse(epoch))throw Error('Administrator session changed. Sign in again.');if(!appCheck)throw Error('MSI App Check is unavailable. Reload the page.');const token=await getToken(appCheck,false);if(!token?.token)throw Error('MSI App Check verification is unavailable.');if(!canUse(epoch))throw Error('Administrator session changed.');let response;try{response=await endpoints[kind](data);}catch(error){if(canUse(epoch)&&/^(?:functions\/)?(?:permission-denied|unauthenticated)$/.test(String(error.code||''))){actor=null;session++;clearSensitive();$('operator').textContent='Administrator access not verified';notice('Administrator access was denied or revoked. Sign in again with an authorized account.','error');}throw error;}if(!canUse(epoch))throw Error('Administrator session changed.');return response.data;}
function renderList(){
  for(const key of ['access','closure','cleanup','completed']) $('metric-'+key).textContent=String(rows.filter(r=>stateOf(r)===key).length);
  const filter=$('filter').value;
  const visible=rows.filter(r=>filter==='all'||stateOf(r)===filter);
  const body=$('requests');body.replaceChildren();
  for(const r of visible){
    const tr=el('tr');if(selected?.reference===r.reference)tr.className='selected';
    const ref=el('td');ref.append(el('strong',r.reference.slice(0,12),'mono'),el('span',fmt(r.readyAt),'subline'));
    const artifacts=el('td');artifacts.append(el('span',`${count(r.candidateFolderCount)} folders · ${count(r.candidatePdfCount)} PDFs`),el('span',`${count(r.candidateTicketCount)} tickets`,'subline'));
    const state=el('td');state.append(pill(r));
    const mail=el('td',emailLabels[r.notificationState]||'Unknown');if(r.notificationSentAt)mail.append(el('span',fmt(r.notificationSentAt),'subline'));
    const action=el('td');const b=el('button','Open','button secondary');b.type='button';b.setAttribute('aria-label','Open cleanup request '+r.reference.slice(0,12));b.addEventListener('click',()=>openRequest(r.reference,true));action.append(b);
    tr.append(ref,artifacts,state,mail,action);body.append(tr);
  }
  $('empty').hidden=visible.length!==0;
  $('list-summary').textContent=`${visible.length} displayed · ${rows.length} loaded${cursor?' · older records available':''}`;
  $('list-warning').hidden=skipped===0;$('list-warning').textContent=skipped?`${skipped} record(s) had invalid request identity or readiness. Investigate with the privileged fallback tool; no approval was performed.`:'';
  $('more').hidden=!cursor;setControls();
}
async function loadList(reset=true){if(listing||writing||!actor||(!reset&&!cursor))return;const epoch=session,version=++listVersion;listing=true;setControls();feedback('list-feedback','Loading requests…');
  try{const response=await call('list',{cursor:reset?null:cursor},epoch);if(!canUse(epoch)||version!==listVersion)return;if(response?.project!==PROJECT||!Array.isArray(response.rows))throw Error('Unexpected MSI DEV list response.');const map=new Map((reset?[]:rows).map(r=>[r.reference,r]));if(reset)skipped=0;for(const r of response.rows){if(REF.test(r.reference))map.set(r.reference,r);}rows=[...map.values()].sort((a,b)=>(b.readyAt||0)-(a.readyAt||0)||b.reference.localeCompare(a.reference));cursor=response.nextCursor||null;skipped+=Number(response.skipped||0);renderList();feedback('list-feedback','Requests updated: '+new Date().toLocaleString(),'success');}
  catch(e){if(canUse(epoch)&&version===listVersion)feedback('list-feedback',e.message||'Unable to load cleanup requests.','error');}
  finally{if(canUse(epoch)&&version===listVersion){listing=false;setControls();}}
}
function fact(label,value){const d=el('div','','fact');d.append(el('span',label),el('strong',value));return d;}
function driveLink(id,kind){if(typeof id!=='string'||!DRIVE_ID.test(id))return el('span','Invalid recorded Drive ID — investigate.','notice warning');const a=el('a','','drive-link');a.href=kind==='folder'?`https://drive.google.com/drive/folders/${encodeURIComponent(id)}`:`https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';a.append(el('strong',kind==='folder'?'Open folder ↗':'Open PDF ↗'),el('span',id,'mono'));return a;}
function linkGroup(ids,kind){const d=el('div','','links');for(const id of ids||[])d.append(driveLink(id,kind));return d;}
function group(title){const d=el('div','','group');d.append(el('h3',title));return d;}
function details(title){const d=el('details','','ticket');d.append(el('summary',title));return d;}
function auditLine(parent,label,value){const p=el('p');p.append(el('strong',label+': '),document.createTextNode(String(value??'—')));parent.append(p);}
function manifestSection(m){
  const d=group('Recorded Drive candidates');
  d.append(el('p','Candidate references are not a complete or independently verified Drive inventory. Use your authorized '+ENV+' Shared Drive manager account to verify the ticket identity and actual HostPdf parent scope, inspect matching folders and all children (including trash and unrecorded objects), and check inherited as well as direct sharing. Do not delete the protected root or unrelated objects. A 404 or inaccessible object is not proof of absence.','notice warning'));
  const seenF=new Set(),seenP=new Set();
  for(const t of m.ticketCandidates){
    const ticket=details(`${t.ticketId} · ${t.ticketFolderIds.length} folder(s) · ${t.pdfFileIds.length} PDF reference(s)`);
    if(t.pdfJobIds.length)ticket.append(el('p','PDF jobs: '+t.pdfJobIds.join(', '),'muted mono'));
    if(t.ticketFolderIds.length){ticket.append(linkGroup(t.ticketFolderIds,'folder'));t.ticketFolderIds.forEach(id=>seenF.add(id));}
    else ticket.append(el('p','No recorded folder. Search the approved '+ENV+' HostPdf root, including trash, using this ticket ID.','muted'));
    if(t.pdfFileIds.length){ticket.append(linkGroup(t.pdfFileIds,'pdf'));t.pdfFileIds.forEach(id=>seenP.add(id));}
    else ticket.append(el('p','No recorded PDF references. This does not establish that no files exist.','muted'));
    ticket.open=t.ticketFolderIds.length+t.pdfFileIds.length<=6;d.append(ticket);
  }
  const extraF=m.ticketFolderIds.filter(id=>!seenF.has(id)),extraP=m.pdfFileIds.filter(id=>!seenP.has(id));
  if(extraF.length||extraP.length){const extra=details('Unmapped recorded references — investigate scope before any action');extra.append(linkGroup(extraF,'folder'),linkGroup(extraP,'pdf'));extra.open=true;d.append(extra);}
  const sharing=details('Recorded host-sharing addresses (permission audit only)');sharing.append(el('p','Review all customer, guest, public, group, domain and inherited sharing permissions — not just these recorded addresses.','muted'));if(m.hostEmails.length){for(const address of m.hostEmails)sharing.append(el('p',address,'mono'));}else sharing.append(el('p','No host addresses recorded. Independently verify permissions.','muted'));d.append(sharing);
  return d;
}
function checkedLabel(text){const label=el('label','','check');const input=el('input');input.type='checkbox';input.required=true;label.append(input,el('span',text));return {label,input};}
function actionForm(r,action){
  const form=el('form','','action-box');const minimize=action==='minimize',access=action==='approve-access';const title=minimize?'Remove temporary manifest details':access?'Confirm access verification':'Confirm permanent deletion';
  form.append(el('h3',title));
  form.append(el('p',minimize?'Only temporary candidate IDs and host-sharing addresses are removed from the administrative record. Existing verified audit attestations and counts are retained.':access?'New background requests close automatically after access verification. Leave permanent cleanup unchecked if it is still pending. Permanent Drive deletion is not performed by this action.':'Confirm only after all verified in-scope Drive artifacts have been permanently deleted, including trash, and their absence independently established. The page records your attestation; it does not delete files.','muted'));
  let both=null,scope=null,proof=null,evidence=null;
  if(minimize){proof=checkedLabel('I confirm that account closure and permanent cleanup have been verified and temporary references are no longer required.');form.append(proof.label);}
  else{
    scope=checkedLabel('I verified ticket ownership, the approved '+ENV+' HostPdf scope, and all relevant folders/children including trash and unrecorded artifacts.');
    proof=checkedLabel(access?'I removed or verified absence of customer, guest, public and other unauthorized sharing access, including inherited access.':'I verified permanent deletion and independently confirmed absence; no relevant object is merely inaccessible.');
    form.append(scope.label,proof.label);
    if(access){
      both=checkedLabel('Also confirm permanent cleanup. I permanently deleted all verified in-scope artifacts, including trash, and independently confirmed absence. Inaccessible objects do not count as absent.');
      both.input.required=false;form.append(both.label);
      both.input.addEventListener('change',()=>{b.textContent=both.input.checked?'Confirm access and permanent cleanup':'Confirm access only';});
    }
    const label=el('label','Verification evidence (no guest names or customer email addresses)');evidence=el('textarea');evidence.required=true;evidence.minLength=10;evidence.maxLength=1000;evidence.rows=3;evidence.placeholder='Record the actual scope and verification checks you performed.';label.append(evidence);form.append(label);
  }
  const pwLabel=el('label','MSI administrator password — not your Google Workspace password. Required only when your MSI authentication is no longer recent.');const password=el('input');password.type='password';password.autocomplete='current-password';pwLabel.append(password);form.append(pwLabel);
  const b=el('button',title,'button');b.type='submit';form.append(b);const local=el('p','','notice');local.hidden=true;local.setAttribute('role','status');local.setAttribute('aria-live','polite');form.append(local);const report=(message,kind='')=>{local.className='notice'+(kind?' '+kind:'');local.textContent=message;local.hidden=!message;};
  form.addEventListener('submit',async e=>{e.preventDefault();if(writing||detailLoading||selected?.reference!==r.reference||selected?.manifestHash!==r.manifestHash)return;if(!form.reportValidity())return;
    const actualEvidence=evidence?.value.trim()||'';
    if(!minimize&&(actualEvidence.length<10||actualEvidence.length>1000||/[^\s@]+@[^\s@]+\.[^\s@]+/.test(actualEvidence))){report('Enter factual verification evidence (10–1000 characters) without email addresses.','warning');return;}
    const epoch=session;if(listing){listVersion++;listing=false;feedback('list-feedback','List refresh interrupted by confirmation. Refresh requests to update the list.','warning');}writing=true;b.disabled=true;b.textContent='Processing…';report('Checking administrator authentication…');setControls();let attempted=false;
    try{
      const user=auth.currentUser;if(!canUse(epoch)||!user)throw Error('Administrator session changed.');const token=await user.getIdTokenResult(true);const authTime=Number(token.claims.auth_time||0);
      if(!authTime||Date.now()-authTime*1000>=12*60*1000){
        if(!user.providerData.some(p=>p.providerId==='password')||!user.email)throw Error('Sign in again with your MSI administrator account, reopen this request, and retry.');
        if(!password.value){password.focus();throw Error('Enter your MSI administrator password (not your Google Workspace password), then submit again.');}
        await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password.value));await user.getIdToken(true);
      }
      password.value='';if(!canUse(epoch))throw Error('Administrator session changed.');
      const payload={reference:r.reference,manifestHash:r.manifestHash,action};if(minimize)payload.confirmMinimize=proof.input.checked;else{payload.scopeVerified=scope.input.checked;payload[access?'accessRestricted':'permanentlyDeletedVerified']=proof.input.checked;payload.evidence=actualEvidence;if(both?.input.checked){payload.action='confirm-both';payload.permanentlyDeletedVerified=true;}}
      report('Recording your verification…');attempted=true;const saved=await call('write',payload,epoch);if(!canUse(epoch))return;if(saved?.reference!==r.reference)throw Error('Unexpected approval response.');
      selected=saved;renderDetail(saved);const index=rows.findIndex(x=>x.reference===saved.reference);if(index>=0)rows[index]=saved;renderList();
      const message=access?(payload.action==='confirm-both'?'Both verifications recorded. Background closure pending.':'Access recorded. Permanent cleanup remains pending.'):minimize?'Temporary manifest details removed; verified audit retained.':'Permanent cleanup verification recorded. Temporary manifest details removed.';feedback('detail-feedback',message,'success');$('detail-feedback').scrollIntoView({block:'nearest'});
    }catch(error){if(canUse(epoch)){const credentialError=['auth/invalid-credential','auth/wrong-password','auth/invalid-login-credentials'].includes(error.code);report((credentialError?'MSI administrator password was not accepted. Enter your MSI login password, not your Google Workspace password, or sign in again.':error.message||'Approval could not be completed.')+(attempted?' Refresh the request before retrying; the update outcome may be uncertain.':''),'error');}}
    finally{password.value='';if(canUse(epoch)){writing=false;b.disabled=false;b.textContent=title;setControls();}}
  });return form;
}
function renderDetail(r){
  $('detail-panel').hidden=false;$('detail-title').textContent='Request '+r.reference.slice(0,12);const body=$('detail-body');body.replaceChildren();body.append(el('span',r.reference,'reference mono'),pill(r));
  const facts=el('div','','facts');facts.append(fact('Received',fmt(r.readyAt)),fact('Recorded tickets',count(r.candidateTicketCount)),fact('Recorded folders / PDFs',`${count(r.candidateFolderCount)} / ${count(r.candidatePdfCount)}`),fact('Sharing access',r.accessState==='verified'?'Verified by administrator':'Pending review'),fact('Firebase Auth closure',r.accountClosedAt?fmt(r.accountClosedAt):'Not yet recorded'),fact('Permanent cleanup',r.cleanupState==='verified'?'Verified by administrator':'Pending'),fact('Email submission',emailLabels[r.notificationState]||'Unknown'),fact('Email attempts',count(r.notificationAttempts)),fact('Temporary manifest',r.manifestMinimized?'Removed after verification':'Retained for review'));body.append(facts);
  if(r.manifest)body.append(manifestSection(r.manifest));else if(r.manifestMinimized)body.append(el('p','The account closure and cleanup attestations are recorded. Temporary folder/file references and recorded host addresses have been removed from this request.','notice success'));
  const audit=el('details','','audit');audit.append(el('summary','Audit details'));auditLine(audit,'Manifest hash',r.manifestHash);
  for(const [name,att] of [['Access review',r.accessAttestation],['Permanent cleanup',r.cleanupAttestation]])if(att){auditLine(audit,name+' operator',att.reviewedBy);auditLine(audit,name+' time',fmt(att.reviewedAt));auditLine(audit,name+' evidence',att.evidence);}
  body.append(audit);
  if(r.manifest&&!r.manifestMinimized){
    if(stateOf(r)==='access')body.append(actionForm(r,'approve-access'));
    else if(stateOf(r)==='closure')body.append(el('p','Access verified. Background requests close automatically after the final checks. Legacy requests require separate administrative review. Refresh this request after closure.','notice'));
    else if(stateOf(r)==='cleanup')body.append(actionForm(r,'confirm-deleted'));
    else if(r.cleanupState==='verified'&&r.accessState==='verified'&&r.accountClosedAt)body.append(actionForm(r,'minimize'));
  }
}
async function openRequest(reference,scroll=false){if(!actor||writing||!REF.test(reference))return;const epoch=session,version=++detailVersion;detailLoading=true;selected=null;feedback('detail-feedback','Refreshing request…');$('detail-panel').hidden=false;$('detail-title').textContent='Request '+reference.slice(0,12);$('detail-body').replaceChildren(el('p','Verifying request and manifest…','muted'));setControls();
  const url=new URL(location.href);url.searchParams.set('ref',reference);history.replaceState(null,'',url.pathname+url.search);
  try{const r=await call('get',{reference},epoch);if(!canUse(epoch)||version!==detailVersion)return;if(r?.reference!==reference)throw Error('Request reference mismatch.');selected=r;renderDetail(r);const index=rows.findIndex(x=>x.reference===r.reference);if(index>=0)rows[index]=r;renderList();feedback('detail-feedback','Request updated: '+new Date().toLocaleString(),'success');if(scroll){$('detail-title').focus({preventScroll:true});$('detail-panel').scrollIntoView({block:'start'});}}
  catch(e){if(canUse(epoch)&&version===detailVersion){$('detail-body').replaceChildren(el('p',e.message||'Unable to verify this request.','notice error'));feedback('detail-feedback','Request was not opened. No approval was performed.','error');}}
  finally{if(canUse(epoch)&&version===detailVersion){detailLoading=false;setControls();}}
}
$('refresh').addEventListener('click',()=>loadList(true));$('more').addEventListener('click',()=>loadList(false));$('filter').addEventListener('change',renderList);$('reload-detail').addEventListener('click',()=>{const ref=selected?.reference||new URLSearchParams(location.search).get('ref');if(ref&&REF.test(ref))openRequest(ref);});
if(app?.options?.projectId!==PROJECT||!PROJECT){$('operator').textContent='Environment blocked';notice('Hosting and project do not match. No administrative data has been requested.','error');}
else onAuthStateChanged(auth,async user=>{
  const epoch=++session;actor=null;listVersion++;detailVersion++;clearSensitive();
  if(!user){$('operator').textContent='Not signed in';notice('Sign in to MSI '+ENV+' with your existing administrator account, then reopen this page or the notification link.','warning');return;}
  try{const token=await user.getIdTokenResult(true);if(epoch!==session)return;if(token.claims.admin!==true){$('operator').textContent='Access denied';notice('An active MSI administrator role is required. No cleanup data has been requested.','error');return;}
    actor={uid:user.uid};$('operator').textContent='Administrator: '+(user.email||user.uid);notice('Verifying administrative access…');
    // Show protected controls only after the backend has accepted this session.
    const first=await call('list',{cursor:null},epoch);if(!canUse(epoch))return;if(first?.project!==PROJECT||!Array.isArray(first.rows))throw Error('Unexpected MSI DEV list response.');
    rows=first.rows.filter(r=>REF.test(r.reference));cursor=first.nextCursor||null;skipped=Number(first.skipped||0);$('workspace').hidden=false;renderList();notice('');
    const ref=pendingRef||new URLSearchParams(location.search).get('ref');pendingRef=null;if(ref&&REF.test(ref))await openRequest(ref,true);else if(initialRef&&!REF.test(initialRef))notice('The notification reference is invalid. Select a request from the list.','warning');
  }catch(error){if(epoch===session){actor=null;clearSensitive();$('operator').textContent='Administrator access not verified';notice(error.message||'Administrator authorization failed.','error');}}
});
