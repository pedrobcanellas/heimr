// A context packet is a snapshot of explicitly selected project information.
export function composeContext(world, options) {
  const {includeOverview, contextIds, decisionIds, memoryIds=[], includeArchitecture=false, includeRepository=false, task='', format='markdown'}=options;
  if(typeof includeOverview!=='boolean'||typeof includeArchitecture!=='boolean'||typeof includeRepository!=='boolean'||typeof task!=='string'||task.length>4000||!['markdown','json'].includes(format)) throw new Error('Invalid export options.');
  function select(entries, ids){
    if(!Array.isArray(ids)||new Set(ids).size!==ids.length)throw new Error('Invalid selection.');
    const selected=new Set(ids), result=entries.filter(entry=>selected.has(entry.id));
    if(result.length!==selected.size)throw new Error('Unknown entry.');
    return result.map(({title,body})=>({title,body}));
  }
  const packet={world:world.name};
  if(includeOverview) packet.overview={summary:world.summary,stack:world.stack,status:world.status};
  const context=select(world.context,contextIds), decisions=select(world.decisions,decisionIds);
  if(context.length)packet.context=context;
  if(decisions.length)packet.decisions=decisions;
  const memory=select(world.memory??[],memoryIds);if(memory.length)packet.memory=memory;
  if(includeArchitecture){
    const graph=world.graph??{nodes:[],edges:[]};
    const refs=new Map(graph.nodes.map((n,i)=>[n.id,'n'+(i+1)]));
    packet.architecture={nodes:graph.nodes.map(n=>({ref:refs.get(n.id),title:n.title,kind:n.kind,detail:n.detail})),connections:graph.edges.filter(e=>refs.has(e.from)&&refs.has(e.to)).map(e=>({from:refs.get(e.from),to:refs.get(e.to),label:e.label}))};
  }
  if(includeRepository&&world.repository){
    const r=world.repository;
    packet.repository={name:r.name,url:'https://github.com/'+r.name,branch:r.branch,language:r.language,...(r.structure?{revision:r.structure.commit,scannedAt:r.structure.scannedAt,recordedPaths:r.structure.paths.length,partial:r.structure.partial}:{})};
  }
  if(task.trim())packet.task=task.trim();
  if(format==='json')return JSON.stringify(packet,null,2)+'\n';
  const heading=s=>s.replace(/[\r\n]+/g,' ').replace(/[\\`*_{}\[\]<>#!|]/g,'\\$&');
  const sections=[`# ${heading(packet.world)}`];
  if(packet.overview)sections.push(['## Overview',packet.overview.summary,`Status: ${packet.overview.status}`,`Stack: ${packet.overview.stack||'Not specified'}`].filter(Boolean).join('\n\n'));
  for(const [key,label] of [['context','Context'],['decisions','Decisions'],['memory','Project memory']])if(packet[key])sections.push([`## ${label}`,...packet[key].map(e=>`### ${heading(e.title)}\n\n${e.body}`)].join('\n\n'));
  if(packet.architecture){
    const a=packet.architecture;
    sections.push(['## Architecture (user-maintained)',...a.nodes.map(n=>'- '+n.ref+': '+heading(n.title)+' ('+heading(n.kind)+')'+(n.detail?' — '+n.detail:'')),...a.connections.map(e=>'- '+e.from+' → '+e.to+(e.label?' — '+heading(e.label):''))].join('\n'));
  }
  if(packet.repository){const r=packet.repository;sections.push(['## Repository',r.url,'Default branch: '+heading(r.branch),'Language: '+heading(r.language||'Not specified'),...(r.revision?['Scanned revision: '+r.revision,'Recorded paths: '+r.recordedPaths+(r.partial?' (partial)':''),'Scanned: '+r.scannedAt]:[])].join('\n'));}
  if(packet.task)sections.push(`## Current task\n\n${packet.task}`);
  return sections.join('\n\n')+'\n';
}

/** Search only local project entries; never alters the selection. */
export function contextEntryMatches(entry, query) {
  const term=query.trim().toLowerCase();
  return !term || entry.title.toLowerCase().includes(term) || entry.body.toLowerCase().includes(term);
}
/** Exact Unicode character and UTF-8 byte counts, not model-specific token counts. */
export function contextSize(text, budget=0) {
  if(typeof text!=='string'||!Number.isSafeInteger(budget)||budget<0)throw Error('Invalid context budget.');
  let characters=0;for(const _ of text)characters++;
  return {characters,bytes:new TextEncoder().encode(text).length,overBy:budget?Math.max(0,characters-budget):0};
}

/** Manual session handoff, no generated or inferred facts. */
export function handoffBody(fields){
  const keys=['progress','blockers','next','verification'];
  for(const k of keys)if(typeof fields[k]!=='string'||fields[k].length>4500)throw Error('Invalid handoff field.');
  if(!fields.progress.trim()||!fields.next.trim())throw Error('Describe progress and next steps.');
  return [['Completed / progress',fields.progress],['Open issues',fields.blockers],['Next steps',fields.next],['Verification',fields.verification]].filter(([,v])=>v.trim()).map(([label,v])=>'## '+label+'\n'+v.trim()).join('\n\n');
}
