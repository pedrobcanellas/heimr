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
  if(action.type==='create-demo'){next.worlds.unshift(newDemoWorld());return next;}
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

// Curated public example. Keep example-workspace.json in sync (tested).
const DEMO_WORKSPACE = {
  "version": 1,
  "worlds": [
    {
      "id": "demo-heimr",
      "name": "Heimr — Example",
      "summary": "Explore the real design of Heimr 2.0 beta: a local-first workspace for software knowledge, decisions, architecture and AI session continuity. This is a curated, editable example, not a live snapshot of the repository.",
      "stack": "JavaScript, HTML, CSS, IndexedDB, Node.js, Playwright",
      "status": "In progress",
      "createdAt": "2026-12-15T00:00:00.000Z",
      "updatedAt": "2026-12-15T00:00:00.000Z",
      "context": [
        {
          "id": "demo-ctx-product",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Product and boundaries",
          "body": "Heimr keeps project knowledge in Worlds. Users record context, technical decisions and session memory; assemble a reviewed context packet; and copy or download it for another tool. No account, runtime dependencies, automatic AI requests or cloud sync. Public repository: https://github.com/pedrobcanellas/heimr"
        },
        {
          "id": "demo-ctx-modules",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Source modules",
          "body": "src/app.mjs controls the interface; src/model.mjs validates and changes the workspace; src/workspace.mjs manages profiles, repository metadata and architecture; src/context.mjs composes selected exports; src/storage.mjs implements transactional IndexedDB; src/motion.mjs controls transitions and reordering; src/styles.css defines the visual system."
        },
        {
          "id": "demo-ctx-interface",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Interface standards",
          "body": "Keep the neutral design, readable typography and restrained blue accent. Use clear navigation, deliberate transitions, keyboard access and reduced motion. Avoid labels that do not help the task. Preserve light and dark themes."
        },
        {
          "id": "demo-ctx-repo",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Repository workflow",
          "body": "Link a public GitHub repository, scan a bounded list of paths at a pinned revision, filter files, then explicitly review and import selected UTF-8 files. Imported notes remain local. Folder suggestions are candidates, not inferred architecture or dependencies."
        },
        {
          "id": "demo-ctx-context",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Context export workflow",
          "body": "Select overview, context, decisions, memory and optional architecture/repository metadata. Preview Markdown or JSON before copying or downloading. Search filters do not remove selected content. Character and byte counts are exact; budgets are advisory, not token counts."
        }
      ],
      "decisions": [
        {
          "id": "demo-dec-local",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Keep storage local-first",
          "body": "Prefer IndexedDB transactions with stale-write protection. Keep the legacy LocalStorage snapshot for recovery, and use limited or temporary storage only with visible restrictions. No silent fallback after a known migration. Export backups before browser or origin changes."
        },
        {
          "id": "demo-dec-ai",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Require explicit AI transfer",
          "body": "Do not send project information automatically to external AI services. The user chooses what is exported and transfers it manually. Do not store credentials or secrets; browser data is not encrypted by Heimr."
        },
        {
          "id": "demo-dec-build",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Keep the static deployment",
          "body": "Serve native browser modules and generate a standalone HTML build for preview. GitHub Actions verifies tests and generated HTML before the manual Pages publication. No server-side runtime is required."
        },
        {
          "id": "demo-dec-architecture",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Keep architecture user-maintained",
          "body": "Nodes and connections are intentionally edited by the user. Folder suggestions can speed up entry, but they are not evidence of dependencies. Architecture export uses packet-local references."
        }
      ],
      "memory": [
        {
          "id": "demo-mem-release",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "2.0 beta release",
          "body": "## Completed / progress\nContext Builder, structured handoff and optional architecture export integrated into the main branch. GitHub Actions confirmed publication run #4 for commit a5635a40.\n\n## Verification\n47 unit tests and 12 browser suites passed in candidate CI; post-merge and deployment workflows succeeded.\n\n## Open issues\nLive public GitHub API checks, production walkthrough and commercial name clearance remain manual checks.\n\n## Next steps\nValidate real user flows and improve the first-use experience."
        },
        {
          "id": "demo-mem-backup",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Storage verification",
          "body": "Native IndexedDB migration, reload and two-tab conflict checks passed in CI. Invalid backups were rejected without replacing saved data. Real device and browser eviction behavior still needs broader testing."
        },
        {
          "id": "demo-mem-roadmap",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "title": "Next development cycle",
          "body": "Proposed priorities: improve onboarding, collect actionable feedback, and assess local context recommendations. Direct AI-provider APIs and automatic dependency analysis are not part of 2.0."
        }
      ],
      "profiles": [
        {
          "id": "demo-profile-ui",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "name": "Frontend review",
          "includeOverview": true,
          "includeArchitecture": false,
          "includeRepository": false,
          "contextIds": [
            "demo-ctx-interface",
            "demo-ctx-modules"
          ],
          "decisionIds": [
            "demo-dec-build"
          ],
          "memoryIds": [],
          "task": "Review interface behavior, keyboard access and responsive layout without changing the visual identity.",
          "format": "markdown"
        },
        {
          "id": "demo-profile-storage",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "name": "Storage review",
          "includeOverview": true,
          "includeArchitecture": true,
          "includeRepository": false,
          "contextIds": [
            "demo-ctx-modules"
          ],
          "decisionIds": [
            "demo-dec-local",
            "demo-dec-ai"
          ],
          "memoryIds": [
            "demo-mem-backup"
          ],
          "task": "Review persistence, stale-write handling and backup compatibility.",
          "format": "markdown"
        },
        {
          "id": "demo-profile-handoff",
          "createdAt": "2026-12-15T00:00:00.000Z",
          "updatedAt": "2026-12-15T00:00:00.000Z",
          "name": "Continue development",
          "includeOverview": true,
          "includeArchitecture": true,
          "includeRepository": false,
          "contextIds": [
            "demo-ctx-product",
            "demo-ctx-context"
          ],
          "decisionIds": [
            "demo-dec-ai",
            "demo-dec-architecture"
          ],
          "memoryIds": [
            "demo-mem-release",
            "demo-mem-roadmap"
          ],
          "task": "Continue from the verified release record. Identify one small improvement and propose tests before implementing.",
          "format": "markdown"
        }
      ],
      "repository": null,
      "graph": {
        "nodes": [
          {
            "id": "demo-node-ui",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "title": "Workspace UI",
            "kind": "Interface",
            "detail": "src/app.mjs — user actions, navigation and preview.",
            "x": 35,
            "y": 205
          },
          {
            "id": "demo-node-model",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "title": "Domain model",
            "kind": "Service",
            "detail": "src/model.mjs + workspace.mjs — validation and immutable changes.",
            "x": 305,
            "y": 40
          },
          {
            "id": "demo-node-context",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "title": "Context engine",
            "kind": "Service",
            "detail": "src/context.mjs — selected Markdown or JSON packet.",
            "x": 305,
            "y": 360
          },
          {
            "id": "demo-node-storage",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "title": "Browser storage",
            "kind": "Data",
            "detail": "src/storage.mjs — IndexedDB transactions and migration.",
            "x": 590,
            "y": 40
          },
          {
            "id": "demo-node-github",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "title": "GitHub API",
            "kind": "External",
            "detail": "Public repository metadata, paths and explicit file retrieval.",
            "x": 590,
            "y": 205
          },
          {
            "id": "demo-node-ai",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "title": "External AI tools",
            "kind": "External",
            "detail": "Manual transfer of reviewed context; no automatic requests.",
            "x": 590,
            "y": 360
          }
        ],
        "edges": [
          {
            "id": "demo-edge-model",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "from": "demo-node-ui",
            "to": "demo-node-model",
            "label": "Apply action"
          },
          {
            "id": "demo-edge-storage",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "from": "demo-node-ui",
            "to": "demo-node-storage",
            "label": "Persist state"
          },
          {
            "id": "demo-edge-context",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "from": "demo-node-ui",
            "to": "demo-node-context",
            "label": "Compose packet"
          },
          {
            "id": "demo-edge-github",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "from": "demo-node-ui",
            "to": "demo-node-github",
            "label": "Explicit fetch"
          },
          {
            "id": "demo-edge-ai",
            "createdAt": "2026-12-15T00:00:00.000Z",
            "updatedAt": "2026-12-15T00:00:00.000Z",
            "from": "demo-node-context",
            "to": "demo-node-ai",
            "label": "Manual transfer"
          }
        ]
      }
    }
  ]
};
function newDemoWorld(){
  const w=parseState(JSON.stringify(DEMO_WORKSPACE)).worlds[0];
  const all=[w,...w.context,...w.decisions,...w.memory,...w.profiles,...w.graph.nodes,...w.graph.edges];
  const refs=new Map(all.map(item=>[item.id,id()]));
  const now=date();
  for(const item of all){item.id=refs.get(item.id);item.createdAt=now;item.updatedAt=now;}
  for(const p of w.profiles)for(const key of ['contextIds','decisionIds','memoryIds'])p[key]=p[key].map(old=>refs.get(old));
  for(const e of w.graph.edges){e.from=refs.get(e.from);e.to=refs.get(e.to);}
  return w;
}
export function exampleWorkspace(){return structuredClone(DEMO_WORKSPACE);}
