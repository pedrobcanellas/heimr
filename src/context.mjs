// A context packet is a snapshot of explicitly selected project information.
export function composeContext(world, options) {
  const {includeOverview, contextIds, decisionIds, memoryIds=[], task='', format='markdown'}=options;
  if(typeof includeOverview!=='boolean'||typeof task!=='string'||task.length>4000||!['markdown','json'].includes(format)) throw new Error('Invalid export options.');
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
  if(task.trim())packet.task=task.trim();
  if(format==='json')return JSON.stringify(packet,null,2)+'\n';
  const heading=s=>s.replace(/[\r\n]+/g,' ').replace(/[\\`*_{}\[\]<>#!|]/g,'\\$&');
  const sections=[`# ${heading(packet.world)}`];
  if(packet.overview)sections.push(['## Overview',packet.overview.summary,`Status: ${packet.overview.status}`,`Stack: ${packet.overview.stack||'Not specified'}`].filter(Boolean).join('\n\n'));
  for(const [key,label] of [['context','Context'],['decisions','Decisions'],['memory','Project memory']])if(packet[key])sections.push([`## ${label}`,...packet[key].map(e=>`### ${heading(e.title)}\n\n${e.body}`)].join('\n\n'));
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
