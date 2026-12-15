import {openDatabase, initializeDatabase, saveDatabase, CONFLICT} from './storage.mjs';
import {fetchRepository,fetchRepositoryStructure,repositoryFileKind,repositoryStructureContext,fetchRepositoryFile,repositoryFileContext ,repositoryFolderSuggestions} from './workspace.mjs';
import {composeContext,contextEntryMatches,contextSize,handoffBody} from './context.mjs';
import {STATUSES, EMPTY, change, parseState, search} from './model.mjs';
import {motionDuration, playMotion, enterView, showLayer, closeLayer, installLayerEvents, createReorderController} from './motion.mjs';
const $=s=>document.querySelector(s);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=name=>`<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
const KEY='heimr.workspace.v1';
let previousRoute='', previousWorld=null, previousTab=null;
let state=EMPTY(), blocked=false, temporary=false, loadError='', current=null, tab='overview', filter='All', editing=null, pendingDelete=null, timer;
let storageUnavailable=false, rawWorkspace=null, storageConflict=false, database=null, saving=false, legacyMode=false, channel=null;
async function initStorage(){
 let legacy=null, readable=true, migrated=false;
 try{legacy=localStorage.getItem(KEY);migrated=localStorage.getItem('heimr.storage.backend')==='indexeddb';}catch{readable=false;}
 try{database=await openDatabase(globalThis.indexedDB);}catch{if(migrated){storageUnavailable=true;blocked=true;rawWorkspace=legacy;loadError='Your IndexedDB workspace is unavailable. Reopen Heimr in the original browser. The recovery export, if available, is the old migration snapshot.';return;}legacyMode=readable;temporary=!readable;}
 if(database){
   try{rawWorkspace=await initializeDatabase(database,legacy);try{localStorage.setItem('heimr.storage.backend','indexeddb');}catch{}}
   catch{storageUnavailable=true;blocked=true;loadError='Workspace database could not be read. Existing data has not been overwritten.';return;}
   try{channel=new BroadcastChannel('heimr.workspace.changes');channel.onmessage=e=>{if(e.data?.type==='changed'){storageConflict=true;notify(CONFLICT);$('#save-state').textContent='Reload to save';}};}catch{}
 }else rawWorkspace=legacy;
 if(!temporary){try{state=parseState(rawWorkspace);}catch{blocked=true;loadError='Workspace could not be read. Existing storage has not been overwritten.';}}
}
async function writeWorkspace(next){
 const serialized=JSON.stringify(next);
 if(new Blob([serialized]).size>5*1024*1024)throw Error('Workspace exceeds the 5 MB backup limit. Export and reduce its size before saving.');
 if(temporary)return;
 try{
   if(database){rawWorkspace=await saveDatabase(database,rawWorkspace,serialized);try{channel?.postMessage({type:'changed'});}catch{}return;}
   if(localStorage.getItem(KEY)!==rawWorkspace)throw Error(CONFLICT);
   localStorage.setItem(KEY,serialized);
   if(localStorage.getItem(KEY)!==serialized)throw Error(CONFLICT);
   rawWorkspace=serialized;
 }catch(err){if(err.message===CONFLICT){storageConflict=true;$('#save-state').textContent='Reload to save';throw err;}throw new Error('Could not save changes to browser storage. Open Heimr in a normal browser window or use the local server. Changes were not applied.');}
}
try{document.documentElement.dataset.theme=localStorage.getItem('heimr.theme')||'light';}catch{}
const world=()=>state.worlds.find(w=>w.id===current);
const formatDate=s=>new Intl.DateTimeFormat('en',{month:'short',day:'numeric',year:'numeric'}).format(new Date(s));
const status=w=>`<span class="status" data-status="${escape(w.status)}">${escape(w.status)}</span>`;
const btn=(label,action,cls='',extra='')=>`<button class="button ${cls}" data-action="${action}" ${extra}>${label}</button>`;
function notify(msg){clearTimeout(timer);const n=$('#notice');n.classList.remove('leaving');n.textContent=msg;timer=setTimeout(()=>{n.classList.add('leaving');timer=setTimeout(()=>{n.textContent='';n.classList.remove('leaving');},motionDuration('toast-exit'));},3000);}
async function persist(action){if(blocked)throw Error(loadError);if(saving)throw Error('Another save is in progress. Try again.');saving=true;try{const next=change(state,action);await writeWorkspace(next);state=next;return next;}finally{saving=false;}}
function go(id=null,section='overview'){current=id;tab=section;render();}
function openWelcome(){if(document.querySelector('dialog[open]'))return;reorder.cancel();$('.shell').hidden=true;$('#intro').hidden=false;window.scrollTo(0,0);$('.intro-brand').focus({preventScroll:true});}
function finishWelcome(start=false){if($('#intro').hidden)return;$('#intro').hidden=true;$('.shell').hidden=false;window.scrollTo(0,0);previousRoute='';render();if(start&&!state.worlds.length&&!blocked)edit('create-world');else $('#content [data-action=new-world]')?.focus({preventScroll:true});}

function render(){
 finishCanvas(null,true);
 reorder.cancel();
 const w=world();if(current&&!w)current=null;
 const route=`${current||'home'}:${tab}`;const changed=route!==previousRoute;const sameWorld=!!w&&previousWorld===w.id;const tabChanged=sameWorld&&previousTab!==tab;
 $('.home').classList.toggle('active',!w);
 $('#world-nav').innerHTML=state.worlds.map(x=>`<button class="nav world-link ${x.id===current?'active':''}" data-action="open-world" data-id="${escape(x.id)}" ${x.id===current?'aria-current="page"':''}><span class="world-dot"></span><span>${escape(x.name)}</span></button>`).join('');
 const dark=document.documentElement.dataset.theme==='dark';$('#theme-button').innerHTML=icon(dark?'sun':'moon')+(dark?'Light mode':'Dark mode');
 $('#breadcrumb').innerHTML=w?`<button data-action="home">Worlds</button>${icon('arrow')}<strong>${escape(w.name)}</strong>`:'<strong>Worlds</strong>';
 $('#save-state').textContent=blocked?'Storage unavailable':temporary?'Temporary session':storageConflict?'Reload to save':legacyMode?'Limited storage':'';
 const content=$('#content');
 const markup=(blocked?`<div class="error-banner" role="alert">${escape(loadError)}</div>`:temporary?'<div class="error-banner" role="status">Browser storage is blocked. Changes last only until this page closes. Export your workspace to keep them.</div>':'')+(w?renderWorld(w):renderHome());
 if(tabChanged && !blocked && content.querySelector('.view-body')){
   const scratch=document.createElement('div');scratch.innerHTML=markup;
   const oldTabs=content.querySelector('.tabs');
   for(const b of oldTabs.querySelectorAll('button')){const active=b.dataset.tab===tab;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
   content.querySelector('.view-body').replaceWith(scratch.querySelector('.view-body'));
   enterView(content.querySelector('.view-body'),14);
 }else{content.innerHTML=markup;if(changed)enterView(content,18);}
 previousRoute=route;previousWorld=w?.id||null;previousTab=tab;
}
async function createDemo(){
  if(blocked){notify(loadError);return;}
  try{const next=await persist({type:'create-demo'});go(next.worlds[0].id);$('#content').focus({preventScroll:true});notify(temporary?'Example created for this session':'Example world created');}catch(error){notify(error.message);}
}
function renderHome(){const list=state.worlds.filter(w=>filter==='All'||w.status===filter).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));return `<div class="page-head"><h1>Worlds</h1>${state.worlds.length?`<div class="actions">${btn('Explore example','create-demo')}${btn(icon('plus')+' New world','new-world','primary')}</div>`:''}</div>${state.worlds.length?`<div class="toolbar"><span class="muted">${list.length} ${list.length===1?'world':'worlds'}</span><select class="filter" id="status-filter" aria-label="Filter by status">${['All',...STATUSES].map(s=>`<option ${s===filter?'selected':''}>${s}</option>`).join('')}</select></div><table class="table"><thead><tr><th>Name</th><th>Status</th><th>Updated</th></tr></thead><tbody>${list.map(w=>`<tr><td><button data-action="open-world" data-id="${escape(w.id)}">${escape(w.name)}</button><span class="sub">${escape(w.stack)}</span></td><td>${status(w)}</td><td>${formatDate(w.updatedAt)}</td></tr>`).join('')}</tbody></table>${!list.length?'<p class="empty">No worlds match this filter.</p>':''}`:`<div class="home-empty"><div class="empty-symbol">${icon('world')}</div><h2>No worlds yet</h2><p>Create a world to keep a project’s context and decisions together.</p><div class="demo-actions">${btn(icon('plus')+' Create world','new-world','primary')}${btn('Explore example','create-demo')}</div><p class="demo-note muted">A ready-to-use example of Heimr itself, saved as a separate world.</p></div>`}`;}
function renderWorld(w){return `<div class="page-head"><div><h1>${escape(w.name)}</h1><div style="margin-top:7px">${status(w)}</div></div><div class="actions">${btn(icon('download')+' Export context','export-world')}${btn(icon('edit')+' Edit','edit-world')}</div></div><nav class="tabs" aria-label="World sections">${['overview','context','decisions','memory','profiles','canvas','repository'].map(t=>`<button class="${t===tab?'active':''}" data-action="tab" data-tab="${t}" ${t===tab?'aria-current="page"':''}>${t[0].toUpperCase()+t.slice(1)}</button>`).join('')}</nav><div class="view-body">${tab==='overview'?`<div class="overview"><div><div class="section-title"><h2>Overview</h2></div><p class="summary ${w.summary?'':'muted'}">${escape(w.summary||'No description.')}</p><div class="section-gap"><div class="section-title"><h2>Context</h2><button class="quiet" data-action="tab" data-tab="context">View all</button></div>${w.context.length?w.context.slice(0,3).map(e=>`<div class="entry"><button class="quiet" data-action="jump" data-kind="context" data-id="${escape(e.id)}">${escape(e.title)}</button></div>`).join(''):'<button class="quiet empty-link" data-action="add-overview-entry" data-tab="context">Add context</button>'}</div><div class="section-gap"><div class="section-title"><h2>Decisions</h2><button class="quiet" data-action="tab" data-tab="decisions">View all</button></div>${w.decisions.length?w.decisions.slice(0,3).map(e=>`<div class="entry"><button class="quiet" data-action="jump" data-kind="decisions" data-id="${escape(e.id)}">${escape(e.title)}</button></div>`).join(''):'<button class="quiet empty-link" data-action="add-overview-entry" data-tab="decisions">Add a decision</button>'}</div></div><aside><h2>Details</h2>${[['Stack',w.stack||'—'],['Created',formatDate(w.createdAt)],['Updated',formatDate(w.updatedAt)]].map(([k,v])=>`<div class="detail"><span>${k}</span><span>${escape(v)}</span></div>`).join('')}<div class="section-gap"><button class="quiet delete" data-action="delete-world">Delete world</button></div></aside></div>`:tab==='profiles'?renderProfiles(w):tab==='canvas'?renderCanvas(w):tab==='repository'?renderRepository(w):renderEntries(w)}</div>`;}
function renderEntries(w){const singular=({context:'context',decisions:'decision',memory:'memory entry'})[tab];return `<div class="section-title"><h2>${({context:'Context',decisions:'Decisions',memory:'Project memory'})[tab]}</h2><div class="actions">${tab==='memory'?btn('Record handoff','new-handoff'):''}${btn(icon('plus')+' New '+singular,'new-entry','primary')}</div></div>${w[tab].length?`<div class="entry-list">${w[tab].map(e=>`<article class="entry sortable-entry" data-entry-id="${escape(e.id)}" id="entry-${escape(e.id)}" tabindex="-1"><button class="drag-handle" aria-label="Reorder ${escape(e.title)}; use Up or Down arrow" title="Drag to reorder" ${w[tab].length<2?'disabled':''}>${icon('grip')}</button><div class="entry-body"><h3>${escape(e.title)}</h3><p>${escape(e.body)}</p><time datetime="${escape(tab==='memory'?e.createdAt:e.updatedAt)}">${formatDate(tab==='memory'?e.createdAt:e.updatedAt)}</time></div><div class="entry-actions">${tab==='memory'?btn('Prepare handoff','prepare-handoff','','data-id="'+escape(e.id)+'"'):''}<button class="quiet" data-action="edit-entry" data-id="${escape(e.id)}">Edit</button><button class="quiet delete" data-action="delete-entry" data-id="${escape(e.id)}">Delete</button></div></article>`).join('')}</div>`:`<p class="empty">${({context:'No context entries.',decisions:'No decisions yet.',memory:'No memory entries yet.'})[tab]}</p>`}`;}
const field=(name,label,value,max,required=false,area=false)=>`<label class="field">${label}${area?`<textarea name="${name}" maxlength="${max}" ${required?'required':''}>${escape(value)}</textarea>`:`<input name="${name}" value="${escape(value)}" maxlength="${max}" ${required?'required':''}>`}</label>`;
function edit(type,entryId){if(blocked){notify(loadError);return;}const w=world();editing={type,worldId:w?.id,kind:tab,entryId};const isWorld=type.endsWith('world');const existing=type.startsWith('edit')?(isWorld?w:w[tab].find(e=>e.id===entryId)):null;$('#editor-title').textContent=(existing?'Edit ':'New ')+(isWorld?'world':({context:'context',decisions:'decision',memory:'memory entry'})[tab]);$('#fields').innerHTML=isWorld?field('name','Name',existing?.name||'',80,true)+field('summary','Description',existing?.summary||'',3000,false,true)+field('stack','Stack',existing?.stack||'',200)+`<label class="field">Status<select name="status">${STATUSES.map(s=>`<option ${s===(existing?.status||'Planning')?'selected':''}>${s}</option>`).join('')}</select></label>`:field('title','Title',existing?.title||'',120,true)+field('body',({context:'Content',decisions:'Decision and rationale',memory:'Progress, issues and next steps'})[tab],existing?.body||'',20000,true,true);$('#form-error').textContent='';showLayer($('#editor'));$('#fields input').focus();}
// Run the save action directly: embedded previews can block native form submission.
function recordHandoff(){
  if(blocked){notify(loadError);return;}if(!world()||tab!=='memory')return;
  edit('create-entry');editing.handoff=true;
  $('#editor-title').textContent='Record handoff';
  $('#fields').innerHTML=field('title','Title','',120,true)+field('progress','Completed / progress','',4500,true,true)+field('blockers','Open issues','',4500,false,true)+field('next','Next steps','',4500,true,true)+field('verification','Verification','',4500,false,true);
  $('#fields input').focus();
}
function prepareHandoff(id){
  if(!world()?.memory.some(e=>e.id===id))return;
  openContextExport();
  if(!$('#context-export').open)return;
  for(const el of $('#export-selection').querySelectorAll('[data-export-kind], [data-select-all]')){el.checked=el.dataset.exportKind==='memory'&&el.value===id;el.indeterminate=false;}
  const memory=[...$('#export-selection').querySelectorAll('[data-export-kind="memory"]')],all=$('#export-selection [data-select-all="memory"]');
  if(all){all.checked=memory.length===1;all.indeterminate=memory.length>1;}
  $('#export-task').value='Continue from this handoff. Review the recorded progress, unresolved issues and next steps before making changes.';
  updateContextExport();
}
function bindSave(form, save){
  const submit=form.querySelector('[type="submit"]');
  const run=()=>{if(submit.disabled||!form.closest('dialog').open||form.closest('dialog').classList.contains('closing'))return;if(form.reportValidity())save(form);};
  submit.addEventListener('click',e=>{e.preventDefault();run();});
  form.addEventListener('submit',e=>{e.preventDefault();run();});
  form.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!e.repeat&&e.target instanceof HTMLInputElement&&!['checkbox','radio','button','submit'].includes(e.target.type)){e.preventDefault();run();}});
}
function formError(selector,error){const el=$(selector);el.textContent=error instanceof Error?error.message:String(error);el.scrollIntoView({block:'nearest'});}
bindSave($('#edit-form'),async form=>{const submit=form.querySelector('[type=submit]');submit.disabled=true;try{if(!editing)return;$('#form-error').textContent='';const fields=Object.fromEntries(new FormData(form));if(editing.handoff)fields.body=handoffBody(fields);const next=await persist({...editing,fields});const type=editing.type;closeLayer($('#editor'),()=>{if(type==='create-world')go(next.worlds[0].id);else render();notify(temporary?'Saved for this session':'Saved');});}catch(error){formError('#form-error',error);}finally{submit.disabled=false;}});
function confirmDelete(type,entryId){const w=world();if(!w)return;pendingDelete={type,worldId:w.id,kind:tab,entryId};$('#confirm-text').textContent=type==='delete-world'?`Delete ${w.name} and all its project data? This cannot be undone.`:'Delete this entry? This cannot be undone.';showLayer($('#confirmation'));}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
let exportSnapshot=null;
function openContextExport(profileId=''){
  const w=world();if(!w||document.querySelector('dialog[open]'))return;
  exportSnapshot=structuredClone(w);
  $('#export-search').value='';$('#export-selected-only').checked=false;$('#export-budget').value='0';
  const section=(kind,label)=>`<fieldset class="export-group"><legend>${label}</legend>${w[kind].length?`<label class="export-check export-all"><input type="checkbox" data-select-all="${kind}" checked> All ${label.toLowerCase()}</label>${w[kind].map(e=>`<label class="export-check export-item"><input type="checkbox" data-export-kind="${kind}" value="${escape(e.id)}" checked><span>${escape(e.title)}</span></label>`).join('')}`:'<span class="muted export-empty">No entries</span>'}</fieldset>`;
  $('#export-selection').innerHTML=`<label class="export-check export-overview"><input id="export-overview" type="checkbox" checked> Overview</label><label class="export-check"><input id="export-architecture" type="checkbox" ${w.graph.nodes.length?'':'disabled'}> Architecture (${w.graph.nodes.length} nodes)</label><label class="export-check"><input id="export-repository" type="checkbox" ${w.repository?'':'disabled'}> Linked repository</label>${section('context','Context')}${section('decisions','Decisions')}${section('memory','Project memory')}`;
  $('#export-profile').innerHTML='<option value="">Custom</option>'+w.profiles.map(p=>`<option value="${escape(p.id)}">${escape(p.name)}</option>`).join('');$('#export-profile').value=profileId;applyProfile();showLayer($('#context-export'));
}
function updateContextExport(){
  if(!exportSnapshot)return;
  const selected=kind=>[...document.querySelectorAll(`[data-export-kind="${kind}"]:checked`)].map(e=>e.value);
  const format=$('#export-format').value;
  const output=composeContext(exportSnapshot,{includeOverview:$('#export-overview').checked,contextIds:selected('context'),decisionIds:selected('decisions'),memoryIds:selected('memory'),includeArchitecture:$('#export-architecture').checked,includeRepository:$('#export-repository').checked,task:$('#export-task').value,format});
  $('#export-preview').value=output;$('#export-feedback').textContent='';
  updateExportBudget();filterExportSelection();
}
$('#export-selection').addEventListener('change',e=>{
  const kind=e.target.dataset.selectAll||e.target.dataset.exportKind;if(kind){const entries=[...document.querySelectorAll(`[data-export-kind="${kind}"]`)];const all=document.querySelector(`[data-select-all="${kind}"]`);if(e.target===all)entries.forEach(x=>x.checked=all.checked);else{const count=entries.filter(x=>x.checked).length;all.checked=count===entries.length;all.indeterminate=count>0&&count<entries.length;}}updateContextExport();
});
function updateExportBudget(){
  const budget=Number($('#export-budget').value),size=contextSize($('#export-preview').value,budget),fmt=n=>n.toLocaleString('en');
  $('#export-count').textContent=fmt(size.characters)+' characters · '+fmt(size.bytes)+' bytes';
  const status=$('#export-budget-status');status.classList.toggle('over-budget',size.overBy>0);
  status.textContent=size.overBy?fmt(size.overBy)+' characters over budget. Nothing has been removed.':budget?fmt(budget-size.characters)+' characters remaining. Not a token count.':'Character counts are not model token counts.';
}
function filterExportSelection(){
  if(!exportSnapshot)return;
  const term=$('#export-search').value,only=$('#export-selected-only').checked;
  let visible=0,selected=0,total=0;
  const maps=Object.fromEntries(['context','decisions','memory'].map(kind=>[kind,new Map((exportSnapshot[kind]??[]).map(e=>[e.id,e]))]));
  for(const el of $('#export-selection').querySelectorAll('[data-export-kind]')){
    const entry=maps[el.dataset.exportKind].get(el.value);
    const show=(!only||el.checked)&&!!entry&&contextEntryMatches(entry,term);
    el.closest('label').hidden=!show;total++;if(show)visible++;if(el.checked)selected++;
  }
  $('#export-selection-status').textContent=selected+' of '+total+' entries selected · '+visible+' visible. Filters do not change selection.';
}
$('#export-search').addEventListener('input',filterExportSelection);
$('#export-selected-only').addEventListener('change',filterExportSelection);
$('#export-budget').addEventListener('change',updateExportBudget);
$('#export-clear').addEventListener('click',()=>{
  $('#export-overview').checked=false;$('#export-architecture').checked=false;$('#export-repository').checked=false;
  for(const el of $('#export-selection').querySelectorAll('[data-export-kind], [data-select-all]')){el.checked=false;el.indeterminate=false;}
  updateContextExport();
});
$('#export-task').addEventListener('input',updateContextExport);$('#export-format').addEventListener('change',updateContextExport);
async function copyContext(){const preview=$('#export-preview'),output=preview.value;try{await navigator.clipboard.writeText(output);if(preview.value===output&&$('#context-export').open)$('#export-feedback').textContent='Copied';}catch{if(!$('#context-export').open)return;preview.focus();preview.select();$('#export-feedback').textContent='Press Ctrl/Cmd+C to copy';}}
function downloadContext(){if(!exportSnapshot)return;const format=$('#export-format').value;const name=exportSnapshot.name.replace(/[^a-zA-Z0-9_-]/g,'-').slice(0,70)||'world';download(`${name}-context.${format==='json'?'json':'md'}`,$('#export-preview').value,format==='json'?'application/json':'text/markdown;charset=utf-8');}
function results(){const q=$('#query').value;const all=search(state,q),matches=all.slice(0,100);$('#results').innerHTML=(q.trim()?'':`<button class="result" data-action="new-from-search">${icon('plus')} New world</button>`)+matches.map(r=>`<button class="result" data-action="result" data-world="${escape(r.worldId)}" data-kind="${r.kind}" data-id="${escape(r.entryId||'')}">${escape(r.title)}<small>${escape(r.detail)}</small></button>`).join('')+(!matches.length&&q.trim()?'<p class="empty">No results.</p>':all.length>matches.length?'<p class="empty">Refine your search for more results.</p>':'');}
function openSearch(){if(document.querySelector('dialog[open]'))return;$('#query').value='';results();showLayer($('#palette'));$('#query').focus();}
function jump(kind,id){if(tab!==kind){tab=kind;render();}const item=document.getElementById('entry-'+id);if(item){item.focus();item.scrollIntoView({block:'nearest'});}}
$('#query').addEventListener('input',results);$('#query').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#results button')?.click();}if(e.key==='ArrowDown'){e.preventDefault();$('#results button')?.focus();}});
$('#results').addEventListener('keydown',e=>{const list=[...$('#results').querySelectorAll('button')],i=list.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(e.key==='ArrowUp'&&i===0)$('#query').focus();else list[(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length]?.focus();}});
document.addEventListener('keydown',e=>{if($('#intro').hidden&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch();}});
document.addEventListener('change',e=>{if(e.target.id==='status-filter'){filter=e.target.value;render();$('#status-filter')?.focus();}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b||b.closest('dialog.closing'))return;e.preventDefault();if(saving)return;const a=b.dataset.action,id=b.dataset.id;switch(a){case'help':if(!document.querySelector('dialog[open]'))showLayer($('#help-dialog'));break;case'close-help':closeLayer($('#help-dialog'));break;case'help-worlds':closeLayer($('#help-dialog'),()=>{go();$('#content').focus({preventScroll:true});});break;case'about':if(!document.querySelector('dialog[open]'))showLayer($('#about-dialog'));break;case'close-about':closeLayer($('#about-dialog'));break;case'welcome':if($('#about-dialog').open)closeLayer($('#about-dialog'),openWelcome);else openWelcome();break;case'welcome-start':finishWelcome(true);break;case'welcome-skip':finishWelcome();break;case'home':go();break;case'restore':$('#restore-file').click();break;case'cancel-restore':closeLayer($('#restore-dialog'));break;case'confirm-restore':restoreWorkspace();break;case'new-profile':openContextExport();break;case'use-profile':openContextExport(id);break;case'save-profile':saveProfile();break;case'delete-profile':case'delete-node':case'delete-edge':confirmExtraDelete(a,id);break;case'new-node':extraEdit('create-node');break;case'edit-node':extraEdit('edit-node',id);break;case'new-edge':extraEdit('create-edge');break;case'link-repo':extraEdit('set-repository');break;case'unlink-repo':confirmExtraDelete('set-repository');break;case'close-extra':closeLayer($('#extra-editor'));break;case'refresh-repo':refreshRepo();break;case'scan-repo':scanRepo();break;case'repo-to-context':repoToContext();break;case'repo-file-context':readRepoFile(b.dataset.path);break;case'open-world':go(id);break;case'create-demo':await createDemo();break;case'new-world':edit('create-world');break;case'edit-world':edit('edit-world');break;case'add-overview-entry':tab=b.dataset.tab;render();edit('create-entry');break;case'new-handoff':recordHandoff();break;case'prepare-handoff':prepareHandoff(id);break;case'folder-node':draftFolderNode(b.dataset.folder);break;case'new-entry':edit('create-entry');break;case'edit-entry':edit('edit-entry',id);break;case'close-editor':closeLayer($('#editor'));break;case'delete-world':confirmDelete('delete-world');break;case'delete-entry':confirmDelete('delete-entry',id);break;case'cancel-delete':closeLayer($('#confirmation'));break;case'confirm-delete':try{await persist(pendingDelete);const type=pendingDelete.type;closeLayer($('#confirmation'),()=>{if(type==='delete-world')go();else render();});}catch(err){closeLayer($('#confirmation'));notify(err.message);}break;case'tab':tab=b.dataset.tab;render();document.querySelector(`.tabs [data-tab="${tab}"]`)?.focus();break;case'jump':jump(b.dataset.kind,id);break;case'search':openSearch();break;case'close-search':closeLayer($('#palette'));break;case'new-from-search':closeLayer($('#palette'),()=>edit('create-world'));break;case'result':closeLayer($('#palette'),()=>{go(b.dataset.world,b.dataset.kind);if(id)jump(b.dataset.kind,id);});break;case'theme':document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('heimr.theme',document.documentElement.dataset.theme);}catch{notify('Theme preference could not be saved.');}render();break;case'export-world':openContextExport();break;case'close-export':closeLayer($('#context-export'));break;case'copy-context':copyContext();break;case'download-context':downloadContext();break;case'backup':{if(blocked){if(rawWorkspace!==null){download('heimr-recovery.json',rawWorkspace,'application/json');notify('Original workspace exported for recovery');}else notify(loadError);break;}download('heimr-workspace.json',JSON.stringify(state),'application/json');break;}}});
window.addEventListener('storage',e=>{if(!database&&!temporary&&(e.key===KEY||e.key===null)){try{const latest=localStorage.getItem(KEY);if(latest===rawWorkspace)return;storageConflict=true;notify(CONFLICT);$('#save-state').textContent='Reload to save';}catch{notify('Workspace storage is unavailable.');}}});
for(const dialog of document.querySelectorAll('dialog')){dialog.addEventListener('cancel',e=>{if(saving){e.preventDefault();e.stopImmediatePropagation();}});installLayerEvents(dialog);}
const reorder=createReorderController({root:$('#content'),announce:msg=>{$('#reorder-status').textContent=msg;},commit:async (ids,id,dy)=>{
  try{const before=new Map([...document.querySelectorAll('.sortable-entry')].map(el=>[el.dataset.entryId,el.getBoundingClientRect().top]));await persist({type:'reorder-entries',worldId:current,kind:tab,ids});render();for(const el of document.querySelectorAll('.sortable-entry')){if(el.dataset.entryId===id&&dy)continue;const offset=before.get(el.dataset.entryId)-el.getBoundingClientRect().top;if(Math.abs(offset)>1)playMotion(el,[{transform:`translateY(${offset}px)`},{transform:'translateY(0)'}],motionDuration('reorder'));}const row=document.getElementById('entry-'+id);row?.querySelector('.drag-handle')?.focus({preventScroll:true});if(dy)playMotion(row,[{transform:`translateY(${dy}px)`,boxShadow:'0 8px 24px #0002'},{transform:'translateY(0)',boxShadow:'0 0 0 transparent'}],motionDuration('settle'));$('#reorder-status').textContent=`Moved to position ${ids.indexOf(id)+1} of ${ids.length}.`;}
  catch(e){render();notify(e.message);}
}});

function renderProfiles(w){return `<div class="section-title"><h2>Profiles</h2>${btn(icon('plus')+' New profile','new-profile','primary')}</div>${w.profiles.length?w.profiles.map(p=>`<article class="entry"><div class="entry-body"><h3>${escape(p.name)}</h3><p class="muted">${p.contextIds.length} context · ${p.decisionIds.length} decisions · ${(p.memoryIds??[]).length} memory · ${escape(p.format)}</p></div><div class="entry-actions">${btn('Open','use-profile','','data-id="'+p.id+'"')}<button class="quiet delete" data-action="delete-profile" data-id="${p.id}">Delete</button></div></article>`).join(''):'<p class="empty">No profiles yet.</p>'}`;}
function applyProfile(){const p=exportSnapshot.profiles.find(x=>x.id===$('#export-profile').value);$('#export-overview').checked=p?.includeOverview??true;$('#export-architecture').checked=!$('#export-architecture').disabled&&!!p?.includeArchitecture;$('#export-repository').checked=!$('#export-repository').disabled&&!!p?.includeRepository;for(const el of document.querySelectorAll('[data-export-kind]'))el.checked=p?(p[({context:'contextIds',decisions:'decisionIds',memory:'memoryIds'})[el.dataset.exportKind]]??[]).includes(el.value):el.dataset.exportKind!=='memory';for(const el of document.querySelectorAll('[data-select-all]')){const items=[...document.querySelectorAll(`[data-export-kind="${el.dataset.selectAll}"]`)];const n=items.filter(x=>x.checked).length;el.checked=n===items.length;el.indeterminate=n>0&&n<items.length;}$('#export-task').value=p?.task||'';$('#export-format').value=p?.format||'markdown';updateContextExport();}
$('#export-profile').addEventListener('change',applyProfile);
function saveProfile(){if(blocked){notify(loadError);return;}const p=exportSnapshot.profiles.find(x=>x.id===$('#export-profile').value);const options={includeOverview:$('#export-overview').checked,includeArchitecture:$('#export-architecture').checked,includeRepository:$('#export-repository').checked,contextIds:[...document.querySelectorAll('[data-export-kind="context"]:checked')].map(x=>x.value),decisionIds:[...document.querySelectorAll('[data-export-kind="decisions"]:checked')].map(x=>x.value),memoryIds:[...document.querySelectorAll('[data-export-kind="memory"]:checked')].map(x=>x.value),task:$('#export-task').value,format:$('#export-format').value};const wid=exportSnapshot.id;closeLayer($('#context-export'),()=>{extraEdit(p?'edit-profile':'create-profile',p?.id,{name:p?.name||'',...options},wid);});}
const scanningRepositories=new Set();
const readingRepositories=new Set();
function renderRepository(w){const r=w.repository;return `<div class="section-title"><h2>Repository</h2>${btn(r?'Change repository':'Link repository','link-repo','primary')}</div>${r?`<div class="repo-panel"><a class="repo-link" href="https://github.com/${escape(r.name)}" target="_blank" rel="noopener noreferrer">${escape(r.name)} ↗</a><p>${escape(r.description)}</p><div class="repo-details">${[['Language',r.language||'—'],['Default branch',r.branch||'—'],['Stars',r.stars],['Open issues / PRs',r.issues]].map(([k,v])=>`<div class="detail"><span>${k}</span><span>${escape(v)}</span></div>`).join('')}</div><div class="toolbar"><span class="muted">Updated ${formatDate(r.fetchedAt)}</span><div class="actions">${btn('Refresh','refresh-repo')}<button class="quiet delete" data-action="unlink-repo">Unlink</button></div></div>${renderRepositoryStructure(w)}</div>`:'<p class="empty">No repository linked.</p>'}`;}

function renderRepositoryStructure(w){
 const r=w.repository,s=r.structure,busy=scanningRepositories.has(w.id);
 return `<section class="repo-structure"><div class="section-title"><h2>Repository structure</h2>${btn(busy?'Scanning…':s?'Rescan':'Scan repository','scan-repo','',busy||blocked?'disabled':'')}</div>${s?`<div class="repo-scan-meta"><span>${s.paths.length.toLocaleString('en')} recorded files${s.partial?' · Partial snapshot':''}</span><a href="https://github.com/${escape(r.name)}/tree/${s.commit}" target="_blank" rel="noopener noreferrer" title="View scanned revision">${s.commit.slice(0,7)} ↗</a><span>Scanned ${formatDate(s.scannedAt)}</span></div><div class="repo-tools"><label class="field">Find a file<input id="repo-file-filter" type="search" placeholder="Search paths" autocomplete="off"></label><label class="field">Type<select id="repo-file-kind"><option>All files</option><option>Dependency manifest</option><option>Configuration</option><option>Documentation</option></select></label></div><div id="repo-file-count" class="muted" role="status">${s.paths.length.toLocaleString('en')} ${s.paths.length===1?'match':'matches'}</div><ul class="repo-files" id="repo-file-list">${repositoryFileRows(r,s.paths.slice(0,100))}</ul><div class="repo-footer"><span class="muted">Showing up to 100 matches. Review imports of UTF-8 files up to 12 KB.</span>${btn('Add to context','repo-to-context','',blocked?'disabled':'')}</div>`:'<p class="muted repo-explanation">Read the default branch’s file paths and identify documentation, configuration and dependency manifests. No file contents are downloaded.</p>'}</section>`;
}
function repositoryFileRows(r,paths){return paths.map(path=>`<li><a href="https://github.com/${escape(r.name)}/blob/${r.structure.commit}/${escape(path.split('/').map(encodeURIComponent).join('/'))}" target="_blank" rel="noopener noreferrer">${escape(path)}</a><span>${escape(repositoryFileKind(path))}</span>${btn('Import','repo-file-context','repo-import',`data-path="${escape(path)}" aria-label="Review import of ${escape(path)}" ${blocked||readingRepositories.has(current)?'disabled':''}`)}</li>`).join('');}
function filterRepositoryFiles(){
 const r=world()?.repository,q=$('#repo-file-filter'),kind=$('#repo-file-kind'),list=$('#repo-file-list');if(!r?.structure||!q||!kind||!list)return;
 const term=q.value.trim().toLowerCase();const paths=r.structure.paths.filter(p=>p.toLowerCase().includes(term)&&(kind.value==='All files'||repositoryFileKind(p)===kind.value));
 $('#repo-file-count').textContent=`${paths.length.toLocaleString('en')} ${paths.length===1?'match':'matches'}`;list.innerHTML=repositoryFileRows(r,paths.slice(0,100))||'<li class="muted">No matching files.</li>';
}
$('#content').addEventListener('input',e=>{if(e.target.id==='repo-file-filter')filterRepositoryFiles();});
$('#content').addEventListener('change',e=>{if(e.target.id==='repo-file-kind')filterRepositoryFiles();});
async function scanRepo(){
 const w=world(),r=w?.repository;if(!r||blocked||scanningRepositories.has(w.id))return;
 const sameRoute=()=>current===w.id&&tab==='repository';scanningRepositories.add(w.id);if(sameRoute())render();
 try{
  const structure=await fetchRepositoryStructure(r);const latest=state.worlds.find(x=>x.id===w.id)?.repository;
  if(!latest||latest.name!==r.name||latest.branch!==r.branch||latest.fetchedAt!==r.fetchedAt)throw Error('Repository changed during scan. Scan again.');
  await persist({type:'set-repository',worldId:w.id,fields:{...latest,structure}});notify('Repository structure scanned');
 }catch(e){notify(e.message);}finally{scanningRepositories.delete(w.id);if(sameRoute()){render();($('#repo-file-filter')||$('[data-action=scan-repo]'))?.focus({preventScroll:true});}}
}
async function readRepoFile(path){
 const w=world(),r=w?.repository;if(!r?.structure||blocked||readingRepositories.has(w.id))return;
 const sameRoute=()=>current===w.id&&tab==='repository';
 const setDisabled=value=>document.querySelectorAll('[data-action=repo-file-context]').forEach(b=>b.disabled=value||blocked);
 readingRepositories.add(w.id);setDisabled(true);notify('Reading file…');
 try{
  const file=await fetchRepositoryFile(r,path);
  const latest=state.worlds.find(x=>x.id===w.id)?.repository;
  if(!sameRoute()||latest?.name!==r.name||latest?.structure?.commit!==r.structure.commit||document.querySelector('dialog[open]')){notify('File import canceled.');return;}
  const body=repositoryFileContext(file);tab='context';render();edit('create-entry');
  $('#fields [name=title]').value=('File: '+path).slice(0,120);$('#fields [name=body]').value=body;
  notify('Review the file before saving');
 }catch(e){notify(e.message);}finally{readingRepositories.delete(w.id);if(sameRoute())setDisabled(false);}
}
function repoToContext(){
 const r=world()?.repository;if(!r?.structure||blocked)return;
 try{const body=repositoryStructureContext(r);tab='context';render();edit('create-entry');$('#fields [name=title]').value='Repository structure';$('#fields [name=body]').value=body;}catch(e){notify(e.message);}
}

function draftFolderNode(title){const w=world();if(!w||blocked)return;const suggestion=repositoryFolderSuggestions(w.repository,w.graph).find(s=>s.title===title);if(!suggestion)return;extraEdit('create-node');$('#extra-fields [name=title]').value=suggestion.title;$('#extra-fields [name=detail]').value=suggestion.detail;$('#extra-fields [name=kind]').value=suggestion.kind;}
function renderCanvas(w){const {nodes,edges}=w.graph;const suggestions=repositoryFolderSuggestions(w.repository,w.graph);const map=new Map(nodes.map(n=>[n.id,n]));return `<div class="section-title"><h2>Architecture</h2><div class="actions">${btn('Connect','new-edge','',nodes.length<2?'disabled':'')}${btn(icon('plus')+' Add node','new-node','primary')}</div></div><div class="canvas-scroll" tabindex="0" aria-label="Architecture canvas"><div class="canvas-board"><svg class="canvas-lines" viewBox="0 0 1000 600" aria-hidden="true"><defs><marker id="head-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z" fill="currentColor"/></marker></defs>${edges.map(e=>`<path data-edge="${e.id}" data-from="${e.from}" data-to="${e.to}" d="${edgePath(map.get(e.from),map.get(e.to))}" marker-end="url(#head-arrow)"/>`).join('')}</svg>${nodes.map(n=>`<div class="canvas-node" data-node="${n.id}" style="left:${n.x}px;top:${n.y}px"><button class="node-grip" aria-label="Move ${escape(n.title)} with arrow keys" title="Drag or use arrow keys">${icon('grip')}<span>${escape(n.kind)}</span></button><button class="node-title" data-action="edit-node" data-id="${n.id}">${escape(n.title)}</button><span class="node-detail">${escape(n.detail)}</span><button class="node-delete quiet delete" aria-label="Delete ${escape(n.title)}" data-action="delete-node" data-id="${n.id}">×</button></div>`).join('')}${!nodes.length?'<p class="canvas-empty muted">No nodes yet.</p>':''}</div></div>${suggestions.length?`<div class="section-gap"><h2>Folder suggestions</h2><p class="muted">From the scanned repository. Review each component; relationships are not inferred.</p><div class="folder-suggestions">${suggestions.map(s=>`<button class="button" data-action="folder-node" data-folder="${escape(s.title)}">${escape(s.title)}</button>`).join('')}</div></div>`:''}${edges.length?`<div class="section-gap"><h2>Connections</h2>${edges.map(e=>`<div class="detail"><span>${escape(map.get(e.from).title)} → ${escape(map.get(e.to).title)}${e.label?' · '+escape(e.label):''}</span><button class="quiet delete" data-action="delete-edge" data-id="${e.id}">Remove</button></div>`).join('')}</div>`:''}`;}
function edgePath(a,b){if(!a||!b)return '';const x=a.x+90,y=a.y+47,tx=b.x+90,ty=b.y+47;const dx=tx-x,dy=ty-y;if(!dx&&!dy)return '';const factor=Math.min(90/(Math.abs(dx)||.00001),47/(Math.abs(dy)||.00001));const sx=x+dx*factor,sy=y+dy*factor,ex=tx-dx*factor,ey=ty-dy*factor;return `M${sx} ${sy} L${ex} ${ey}`;}
let extraAction=null;
function extraEdit(type,id,defaults={},wid=current){if(blocked){notify(loadError);return;}const w=state.worlds.find(x=>x.id===wid);if(!w)return;extraAction={type,entryId:id,worldId:wid,defaults};let html='',title='';const opt=(items,selected)=>items.map(x=>`<option value="${escape(x)}" ${x===selected?'selected':''}>${escape(x)}</option>`).join('');if(type.endsWith('profile')){title=type==='edit-profile'?'Update profile':'New profile';html=field('name','Name',defaults.name,80,true);}else if(type.endsWith('node')){const n=w.graph.nodes.find(x=>x.id===id);title=n?'Edit node':'New node';html=field('title','Name',n?.title||'',80,true)+`<label class="field">Type<select name="kind">${opt(['Service','Interface','Data','External'],n?.kind)}</select></label>`+field('detail','Description',n?.detail||'',500,false,true);extraAction.defaults={x:n?.x??Math.min(820,40+(w.graph.nodes.length%4)*210),y:n?.y??Math.min(500,40+Math.floor(w.graph.nodes.length/4)*130)};}else if(type==='create-edge'){title='Connect nodes';const options=w.graph.nodes.map(n=>`<option value="${n.id}">${escape(n.title)}</option>`).join('');html=`<label class="field">From<select name="from">${options}</select></label><label class="field">To<select name="to">${options}</select></label>`+field('label','Label','',60);}else{title='Link repository';html=field('name','GitHub repository',w.repository?.name||'',150,true);}
$('#extra-title').textContent=title;$('#extra-fields').innerHTML=html;$('#extra-error').textContent='';$('#extra-submit').disabled=false;showLayer($('#extra-editor'));}
bindSave($('#extra-form'),async formElement=>{const a=extraAction;if(!a||$('#extra-submit').disabled||$('#extra-editor').classList.contains('closing'))return;const form=Object.fromEntries(new FormData(formElement));const button=$('#extra-submit');$('#extra-error').textContent='';button.disabled=true;try{let fields={...a.defaults,...form};if(a.type==='set-repository')fields=await fetchRepository(form.name);if(extraAction!==a||!$('#extra-editor').open||$('#extra-editor').classList.contains('closing'))return;await persist({...a,fields});closeLayer($('#extra-editor'),()=>{render();notify('Saved');});}catch(err){if(extraAction===a)formError('#extra-error',err);}finally{if(extraAction===a)button.disabled=false;}});
function confirmExtraDelete(type,id){pendingDelete={type,worldId:current,entryId:id,fields:null};$('#confirm-text').textContent=type==='delete-node'?'Delete this node and its connections?':type==='set-repository'?'Unlink this repository?':'Delete this item?';showLayer($('#confirmation'));}
async function refreshRepo(){const w=world();if(!w?.repository)return;const b=document.querySelector('[data-action="refresh-repo"]');b.disabled=true;try{const fields=await fetchRepository(w.repository.name);const latest=state.worlds.find(x=>x.id===w.id);if(latest?.repository?.name!==w.repository.name||latest.repository.fetchedAt!==w.repository.fetchedAt)return;if(fields.name===latest.repository.name&&fields.branch===latest.repository.branch&&latest.repository.structure)fields.structure=latest.repository.structure;await persist({type:'set-repository',worldId:w.id,fields});render();notify('Repository updated');}catch(e){notify(e.message);}finally{b.disabled=false;}}
let restoreCandidate=null;
$('#restore-file').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>5*1024*1024)throw Error('Backup exceeds 5 MB.');restoreCandidate=parseState(await f.text());$('#restore-info').textContent=`Replace your current ${state.worlds.length} worlds with ${restoreCandidate.worlds.length} from this backup? Export your current workspace first if needed.`;showLayer($('#restore-dialog'));}catch(err){notify('Import failed: '+err.message);}});
async function restoreWorkspace(){if(!restoreCandidate||saving)return;if(storageUnavailable){notify(loadError);return;}saving=true;try{await writeWorkspace(restoreCandidate);state=restoreCandidate;restoreCandidate=null;blocked=false;loadError='';closeLayer($('#restore-dialog'),()=>{go();notify('Workspace imported');});}catch(err){$('#restore-info').textContent=err.message;notify('Import failed.');}finally{saving=false;}}
let canvasDrag=null;const clamp=(x,max)=>Math.round(Math.max(0,Math.min(max,x)));
function previewNode(el,x,y){el.style.left=x+'px';el.style.top=y+'px';const w=world();const map=new Map(w.graph.nodes.map(n=>[n.id,n.id===el.dataset.node?{...n,x,y}:n]));for(const p of document.querySelectorAll('.canvas-lines [data-edge]'))p.setAttribute('d',edgePath(map.get(p.dataset.from),map.get(p.dataset.to)));}
$('#content').addEventListener('pointerdown',e=>{const grip=e.target.closest('.node-grip');if(!grip||e.button!==0||blocked||canvasDrag||saving)return;const el=grip.closest('.canvas-node'),n=world().graph.nodes.find(n=>n.id===el.dataset.node);canvasDrag={el,n,worldId:current,pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:n.x,y:n.y};grip.setPointerCapture(e.pointerId);el.classList.add('node-dragging');});
$('#content').addEventListener('pointermove',e=>{const d=canvasDrag;if(!d||d.pointer!==e.pointerId)return;d.x=clamp(d.n.x+e.clientX-d.startX,820);d.y=clamp(d.n.y+e.clientY-d.startY,500);previewNode(d.el,d.x,d.y);});
async function finishCanvas(e,cancel=false){const d=canvasDrag;if(!d||(e?.pointerId!==undefined&&e.pointerId!==d.pointer))return;canvasDrag=null;d.el.classList.remove('node-dragging');if(cancel||current!==d.worldId){if(d.el.isConnected)previewNode(d.el,d.n.x,d.n.y);return;}try{await persist({type:'edit-node',worldId:d.worldId,entryId:d.n.id,fields:{x:d.x,y:d.y}});playMotion(d.el,[{transform:'scale(1.025)'},{transform:'scale(1)'}],motionDuration('settle'));}catch(err){previewNode(d.el,d.n.x,d.n.y);notify(err.message);}}
$('#content').addEventListener('pointerup',e=>finishCanvas(e));$('#content').addEventListener('pointercancel',e=>finishCanvas(e,true));$('#content').addEventListener('lostpointercapture',e=>finishCanvas(e,true));document.addEventListener('keydown',async e=>{if(e.key==='Escape'&&canvasDrag)finishCanvas(null,true);const grip=e.target.closest?.('.node-grip');const delta={ArrowUp:[0,-12],ArrowDown:[0,12],ArrowLeft:[-12,0],ArrowRight:[12,0]}[e.key];if(!grip||!delta||saving)return;e.preventDefault();const el=grip.closest('.canvas-node'),n=world().graph.nodes.find(n=>n.id===el.dataset.node),x=clamp(n.x+delta[0],820),y=clamp(n.y+delta[1],500);try{await persist({type:'edit-node',worldId:current,entryId:n.id,fields:{x,y}});previewNode(el,x,y);}catch(err){notify(err.message);}});
await initStorage();
render();
$('#intro').inert=false;
$('#intro').removeAttribute('aria-busy');
