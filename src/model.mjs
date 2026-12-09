import {blankExtras, normalizeExtras, validateExtras, updateExtras} from './workspace.mjs';
export const STATUSES = ['Planning', 'In progress', 'Completed', 'Archived'];
export const EMPTY = () => ({version: 1, worlds: []});
const clean = (v, max, required = false) => {
  if (typeof v !== 'string') throw new Error('Invalid text.');
  const s = v.trim();
  if ((required && !s) || s.length > max) throw new Error(`Enter ${required ? '1–' : 'up to '}${max} characters.`);
  return s;
};
const date = () => new Date().toISOString();
const id = () => globalThis.crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), b=>b.toString(16).padStart(2,'0')).join('');
function worldFields(fields) {
  if (!STATUSES.includes(fields.status)) throw new Error('Invalid status.');
  return {name: clean(fields.name, 80, true), summary: clean(fields.summary, 3000), stack: clean(fields.stack, 200), status: fields.status};
}
function entryFields(fields) {return {title: clean(fields.title, 120, true), body: clean(fields.body, 20000, true)};}
function kindCheck(kind) {if (!['context','decisions','memory'].includes(kind)) throw new Error('Invalid section.');}
export function change(state, action) {
  const next = structuredClone(state);
  const now = date();
  if (action.type === 'create-world') {
    next.worlds.unshift({id:id(), ...worldFields(action.fields), createdAt:now, updatedAt:now, context:[], decisions:[], memory:[], ...blankExtras()});
    return next;
  }
  const w = next.worlds.find(w=>w.id===action.worldId);
  if (!w) throw new Error('World not found.');
  if (action.type==='delete-world') {next.worlds=next.worlds.filter(x=>x.id!==w.id); return next;}
  if (action.type==='edit-world') Object.assign(w,worldFields(action.fields));
  else if (action.type==='reorder-entries') {
    kindCheck(action.kind);
    const entries=w[action.kind], ids=action.ids;
    const byId=new Map(entries.map(e=>[e.id,e]));
    if(!Array.isArray(ids)||ids.length!==entries.length||new Set(ids).size!==ids.length||ids.some(id=>!byId.has(id))) throw new Error('Invalid entry order.');
    w[action.kind]=ids.map(id=>byId.get(id));
  }
  else if (['create-entry','edit-entry','delete-entry'].includes(action.type)) {
    kindCheck(action.kind);
    if(action.type==='create-entry') w[action.kind].unshift({id:id(), ...entryFields(action.fields), createdAt:now, updatedAt:now});
    else {
      const entry=w[action.kind].find(e=>e.id===action.entryId);
      if(!entry) throw new Error('Entry not found.');
      if(action.type==='edit-entry') Object.assign(entry,entryFields(action.fields),{updatedAt:now});
      else {w[action.kind]=w[action.kind].filter(e=>e.id!==entry.id);normalizeExtras(w);for(const p of w.profiles){const key={context:'contextIds',decisions:'decisionIds',memory:'memoryIds'}[action.kind];p[key]=(p[key]??[]).filter(id=>id!==entry.id);}}
    }
  } else updateExtras(w,action);
  w.updatedAt=now;
  return next;
}
function validateId(x){if(typeof x!=='string'||! /^[a-zA-Z0-9-]{1,80}$/.test(x)) throw new Error('Invalid ID.');}
function validateDate(x){if(typeof x!=='string'|| !Number.isFinite(Date.parse(x)))throw new Error('Invalid date.');}
export function parseState(raw) {
  if(raw===null) return EMPTY();
  if(typeof raw!=='string')throw Error('Invalid workspace data.');
  const s=JSON.parse(raw);
  if(s?.version!==1||!Array.isArray(s.worlds)) throw new Error('Unsupported workspace format.');
  const ids=new Set();
  function unique(obj){validateId(obj.id);if(ids.has(obj.id))throw new Error('Duplicate ID.');ids.add(obj.id);validateDate(obj.createdAt);validateDate(obj.updatedAt);}
  for(const w of s.worlds){unique(w);Object.assign(w,worldFields(w));w.memory??=[];for(const k of ['context','decisions','memory']){if(!Array.isArray(w[k]))throw new Error('Invalid entries.');for(const e of w[k]){unique(e);Object.assign(e,entryFields(e));}}validateExtras(w,unique);}
  return s;
}
export function search(state, query) {
  const q=query.trim().toLowerCase();
  const matches=(...values)=>!q||values.some(v=>v.toLowerCase().includes(q));
  return state.worlds.flatMap(w=>[
    ...(matches(w.name,w.summary,w.stack)?[{worldId:w.id,kind:'overview',title:w.name,detail:'World'}]:[]),
    ...['context','decisions','memory'].flatMap(kind=>(w[kind]??[]).filter(e=>matches(e.title,e.body)).map(e=>({worldId:w.id,entryId:e.id,kind,title:e.title,detail:`${w.name} / ${({context:'Context',decisions:'Decisions',memory:'Memory'})[kind]}`})))
  ]);
}
export function exportWorld(w){return [`# ${w.name}`,w.summary,`Status: ${w.status}`,`Stack: ${w.stack||'Not specified'}`,'## Context',...w.context.flatMap(e=>[`### ${e.title}`,e.body]),'## Decisions',...w.decisions.flatMap(e=>[`### ${e.title}`,e.body]),...((w.memory??[]).length?['## Project memory',...w.memory.flatMap(e=>[`### ${e.title}`,e.body])]:[])].join('\n\n')+'\n';}
