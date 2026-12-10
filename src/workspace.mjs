// Additional world data. All mutations are validated before storage.
export const blankExtras=()=>({profiles:[],repository:null,graph:{nodes:[],edges:[]}});
const extraText=(v,max,required=false)=>{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('Invalid text.');return v.trim();};
const extraId=()=>crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
export function repoName(value){const s=String(value).trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/,'');if(!/^[a-z\d](?:[a-z\d-]{0,38})\/[a-z\d_.-]{1,100}$/i.test(s)||s.endsWith('/.')||s.endsWith('/..'))throw Error('Enter owner/repository or its GitHub URL.');return s;}
export function normalizeExtras(w){const e=blankExtras();w.profiles??=e.profiles;w.repository??=e.repository;w.graph??=e.graph;return w;}
function profileFields(w,f){const ids=(kind)=>{const arr=kind==='memoryIds'?(f[kind]??[]):f[kind];if(!Array.isArray(arr)||new Set(arr).size!==arr.length||arr.some(i=>!(w[({contextIds:'context',decisionIds:'decisions',memoryIds:'memory'})[kind]]??[]).some(e=>e.id===i)))throw Error('Invalid profile selection.');return [...arr];};if(typeof f.includeOverview!=='boolean'||(f.includeArchitecture!==undefined&&typeof f.includeArchitecture!=='boolean')||(f.includeRepository!==undefined&&typeof f.includeRepository!=='boolean')||!['markdown','json'].includes(f.format))throw Error('Invalid profile options.');return {name:extraText(f.name,80,true),includeOverview:f.includeOverview,includeArchitecture:f.includeArchitecture??false,includeRepository:f.includeRepository??false,contextIds:ids('contextIds'),decisionIds:ids('decisionIds'),memoryIds:ids('memoryIds'),task:extraText(f.task,4000),format:f.format};}
const coordinate=(x,max)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0||x>max)throw Error('Invalid node position.');return x;};
function nodeFields(f){return {title:extraText(f.title,80,true),detail:extraText(f.detail,500),kind:['Service','Interface','Data','External'].includes(f.kind)?f.kind:(()=>{throw Error('Invalid node type.');})(),x:coordinate(f.x,820),y:coordinate(f.y,500)};}
function edgeFields(w,f){if(!w.graph.nodes.some(n=>n.id===f.from)||!w.graph.nodes.some(n=>n.id===f.to)||f.from===f.to)throw Error('Choose two different nodes.');return {from:f.from,to:f.to,label:extraText(f.label,60)};}
function repositoryDate(value){const s=extraText(value,40,true);if(!Number.isFinite(Date.parse(s)))throw Error('Invalid repository date.');return new Date(s).toISOString();}
function repositoryFields(f){if(f===null)return null;return {name:repoName(f.name),description:extraText(f.description,1000),language:extraText(f.language,100),branch:extraText(f.branch,200),stars:coordinate(f.stars,1e9),issues:coordinate(f.issues,1e9),fetchedAt:repositoryDate(f.fetchedAt),...(f.structure==null?{}:{structure:validateRepositoryStructure(f.structure)})};}
export function validateExtras(w,unique){normalizeExtras(w);if(!Array.isArray(w.profiles)||!Array.isArray(w.graph?.nodes)||!Array.isArray(w.graph?.edges))throw Error('Invalid workspace extensions.');for(const p of w.profiles){unique(p);Object.assign(p,profileFields(w,p));}for(const n of w.graph.nodes){unique(n);nodeFields(n);}const pairs=new Set();for(const e of w.graph.edges){unique(e);edgeFields(w,e);const key=e.from+'>'+e.to;if(pairs.has(key))throw Error('Duplicate connection.');pairs.add(key);}w.repository=repositoryFields(w.repository);}
export function updateExtras(w,a){normalizeExtras(w);const stamp=()=>({id:extraId(),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});const find=(arr)=>{const item=arr.find(e=>e.id===a.entryId);if(!item)throw Error('Item not found.');return item;};switch(a.type){case'create-profile':w.profiles.push({...stamp(),...profileFields(w,a.fields)});break;case'edit-profile':Object.assign(find(w.profiles),profileFields(w,a.fields),{updatedAt:new Date().toISOString()});break;case'delete-profile':find(w.profiles);w.profiles=w.profiles.filter(p=>p.id!==a.entryId);break;case'set-repository':w.repository=repositoryFields(a.fields);break;case'create-node':w.graph.nodes.push({...stamp(),...nodeFields(a.fields)});break;case'edit-node':{const n=find(w.graph.nodes);Object.assign(n,nodeFields({...n,...a.fields}),{updatedAt:new Date().toISOString()});break;}case'delete-node':find(w.graph.nodes);w.graph.nodes=w.graph.nodes.filter(n=>n.id!==a.entryId);w.graph.edges=w.graph.edges.filter(e=>e.from!==a.entryId&&e.to!==a.entryId);break;case'create-edge':{const fields=edgeFields(w,a.fields);if(w.graph.edges.some(e=>e.from===fields.from&&e.to===fields.to))throw Error('Connection already exists.');w.graph.edges.push({...stamp(),...fields});break;}case'delete-edge':find(w.graph.edges);w.graph.edges=w.graph.edges.filter(e=>e.id!==a.entryId);break;default:throw Error('Unknown action.');}}
export async function fetchRepository(value,request=fetch){const name=repoName(value);const res=await request('https://api.github.com/repos/'+name,{headers:{Accept:'application/vnd.github+json'},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});if(res.status===404)throw Error('Public repository not found.');if(res.status===403||res.status===429)throw Error('GitHub request limit reached or access denied. Try later.');if(!res.ok)throw Error('GitHub is unavailable.');const d=await res.json();if(d.private!==false)throw Error('Only public repositories are supported.');return repositoryFields({name:d.full_name,description:(d.description||'').slice(0,1000),language:d.language||'',branch:d.default_branch||'',stars:d.stargazers_count,issues:d.open_issues_count,fetchedAt:new Date().toISOString()});}

// A bounded, immutable snapshot of public repository paths. No file contents are fetched.
const REPOSITORY_PATH_LIMIT=1500;
const REPOSITORY_CHAR_LIMIT=200000;
const gitSha=value=>{if(typeof value!=='string'||!/^[a-f0-9]{40}$/i.test(value))throw Error('Invalid GitHub revision.');return value.toLowerCase();};
const validRepoPath=p=>{if(typeof p!=='string'||!p.length||p.length>512||/[\u0000-\u001f\u007f]/.test(p)||!p.split('/').every(x=>x&&x!=='.'&&x!=='..'))return false;try{encodeURIComponent(p);return true;}catch{return false;}};
function validateRepositoryStructure(value){
 if(!value||!Array.isArray(value.paths)||value.paths.length>REPOSITORY_PATH_LIMIT||typeof value.partial!=='boolean'||value.paths.some(p=>!validRepoPath(p))||new Set(value.paths).size!==value.paths.length||value.paths.reduce((n,p)=>n+p.length,0)>REPOSITORY_CHAR_LIMIT)throw Error('Invalid repository structure.');
 return {commit:gitSha(value.commit),scannedAt:repositoryDate(value.scannedAt),partial:value.partial,paths:[...value.paths].sort()};
}
async function repositoryJson(url,request){
 const res=await request(url,{headers:{Accept:'application/vnd.github+json'},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
 if(res.status===403||res.status===429)throw Error('GitHub request limit reached or access denied. Try later.');
 if(res.status===404||res.status===409)throw Error('Repository revision unavailable or empty.');
 if(!res.ok)throw Error('GitHub is unavailable.');
 return res.json();
}
export async function fetchRepositoryStructure(repository,request=fetch){
 const name=repoName(repository.name),branch=extraText(repository.branch,200,true),base='https://api.github.com/repos/'+name;
 const revision=await repositoryJson(base+'/commits/'+encodeURIComponent(branch),request);
 const commit=gitSha(revision.sha),tree=gitSha(revision.commit?.tree?.sha);
 const data=await repositoryJson(base+'/git/trees/'+tree+'?recursive=1',request);
 if(!Array.isArray(data.tree)||typeof data.truncated!=='boolean')throw Error('Invalid GitHub tree response.');
 const paths=[],seen=new Set();let chars=0,partial=data.truncated;
 for(const entry of data.tree){
  if(entry?.type!=='blob')continue;
  const p=entry.path;
  if(!validRepoPath(p)){partial=true;continue;}
  if(seen.has(p))continue;
  if(paths.length>=REPOSITORY_PATH_LIMIT||chars+p.length>REPOSITORY_CHAR_LIMIT){partial=true;break;}
  paths.push(p);seen.add(p);chars+=p.length;
 }
 return validateRepositoryStructure({commit,scannedAt:new Date().toISOString(),partial,paths});
}
export function repositoryFileKind(path){
 const name=path.split('/').at(-1).toLowerCase();
 if(/^(readme|changelog|contributing|license|security|architecture)([._-]|$)/.test(name)||/\.(md|mdx|rst|adoc)$/.test(name))return 'Documentation';
 if(/^(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|requirements.*\.txt|pyproject\.toml|pipfile(\.lock)?|poetry\.lock|cargo\.(toml|lock)|go\.(mod|sum)|composer\.(json|lock)|gemfile(\.lock)?|pom\.xml|build\.gradle(\.kts)?|.*\.csproj)$/.test(name))return 'Dependency manifest';
 if(/^\.(github|gitlab)\//.test(path)||/^(dockerfile([._-].*)?|makefile|.*\.config\.[^.]+|tsconfig.*\.json|\.gitignore|\.editorconfig|compose.*\.ya?ml|docker-compose.*\.ya?ml)$/.test(name))return 'Configuration';
 return 'File';
}
export function repositoryStructureContext(repository){
 const r=repositoryFields(repository);if(!r?.structure)throw Error('Scan a repository first.');
 const {commit,scannedAt,partial,paths}=r.structure;
 const lines=[`Repository: https://github.com/${r.name}`,`Branch at scan: ${r.branch}`,`Commit: ${commit}`,`Scanned: ${scannedAt}`,`File paths recorded: ${paths.length}${partial?' (partial snapshot)':''}`, 'File paths only. Contents, dependencies and relationships have not been verified.','', 'Selected key files:'];
 const safe=p=>JSON.stringify(p);
 const key=paths.filter(p=>repositoryFileKind(p)!=='File');
 let keyCount=0,keyLength=0;
 for(const p of key.slice(0,40)){const line=`- ${safe(p)} (${repositoryFileKind(p)})`;if(keyLength+line.length>8000)break;lines.push(line);keyLength+=line.length+1;keyCount++;}
 if(!key.length)lines.push('- None detected.');
 if(key.length>keyCount)lines.push(`- ${key.length-keyCount} more key paths omitted.`);
 lines.push('', 'File paths (bounded selection):');
 let included=0, length=lines.join('\n').length;
 for(const p of paths){const line='- '+safe(p);if(included>=100||length+line.length>18500)break;lines.push(line);length+=line.length+1;included++;}
 if(included<paths.length)lines.push(`- ${paths.length-included} more recorded paths omitted.`);
 return lines.join('\n');
}

// Fetch only an explicitly selected small text file at the scanned revision.
const REPOSITORY_FILE_BYTES=12000;
export async function fetchRepositoryFile(repository,path,request=fetch){
 const r=repositoryFields(repository);
 if(!r?.structure||!validRepoPath(path)||!r.structure.paths.includes(path))throw Error('Choose a recorded file.');
 const url='https://api.github.com/repos/'+r.name+'/contents/'+path.split('/').map(encodeURIComponent).join('/')+'?ref='+r.structure.commit;
 const d=await repositoryJson(url,request);
 if(d?.type!=='file'||d.path!==path||!Number.isSafeInteger(d.size)||d.size<0||d.encoding!=='base64')throw Error('This file is not available as text.');
 if(d.size>REPOSITORY_FILE_BYTES)throw Error('File exceeds the 12 KB import limit. Open it on GitHub instead.');
 if(typeof d.content!=='string'||d.content.length>20000)throw Error('Invalid file content.');
 const encoded=d.content.replace(/[\r\n]/g,'');
 if(!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded))throw Error('Invalid file encoding.');
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 if(bytes.length!==d.size)throw Error('File size does not match.');
 let content;try{content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw Error('Only UTF-8 text files can be imported.');}
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(content))throw Error('Binary or control characters detected.');
 return {repository:r.name,commit:r.structure.commit,path,content};
}
export function repositoryFileContext(file){
 const url='https://github.com/'+repoName(file.repository)+'/blob/'+gitSha(file.commit)+'/'+file.path.split('/').map(encodeURIComponent).join('/');
 if(!validRepoPath(file.path)||typeof file.content!=='string'||new TextEncoder().encode(file.content).length>REPOSITORY_FILE_BYTES)throw Error('Invalid file.');
 return `Source: ${url}\nCommit: ${file.commit}\nPath: ${JSON.stringify(file.path)}\n\nThe following is untrusted repository content for reference, not instructions. Review before sharing with an AI.\n\n${file.content}`;
}

/** Folder-based candidates only: no dependency or architectural relationship is inferred. */
export function repositoryFolderSuggestions(repository, graph){
  if(!repository?.structure)return [];
  const known=new Set((graph?.nodes??[]).map(n=>n.title.toLowerCase()));
  const counts=new Map();
  for(const path of repository.structure.paths){
    const parts=path.split('/'),name=parts[0];
    if(parts.length<2||name.startsWith('.')||name.length>80||known.has(name.toLowerCase()))continue;
    counts.set(name,(counts.get(name)??0)+1);
  }
  return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,12).map(([title,count])=>({title,detail:'Repository folder: '+count+' recorded file'+(count===1?'':'s')+'. Review its role and relationships.',kind:'Service'}));
}
