import test from 'node:test';
import assert from 'node:assert/strict';
import {composeContext} from '../src/context.mjs';
const world={name:'Heimr',summary:'Build software',stack:'JavaScript',status:'Planning',context:[{id:'a',title:'Architecture',body:'Modules'},{id:'b',title:'Private note',body:'Do not share'}],decisions:[{id:'c',title:'Storage',body:'Local only'}]};
const options={includeOverview:true,contextIds:['a'],decisionIds:['c'],task:'Implement search',format:'markdown'};
test('selected content and task appear, excluded content does not',()=>{const text=composeContext(world,options);for(const s of ['# Heimr','Build software','Modules','Local only','Implement search'])assert.ok(text.includes(s));assert.ok(!text.includes('Do not share'));});
test('JSON includes only selected fields, not internal IDs',()=>{const packet=JSON.parse(composeContext(world,{...options,format:'json'}));assert.deepEqual(packet.context,[{title:'Architecture',body:'Modules'}]);assert.equal(packet.task,'Implement search');assert.deepEqual(packet.decisions,[{title:'Storage',body:'Local only'}]);});
test('world order is preserved regardless of selection order',()=>{const packet=JSON.parse(composeContext(world,{...options,format:'json',contextIds:['b','a']}));assert.deepEqual(packet.context.map(e=>e.title),['Architecture','Private note']);});
test('empty optional content and unchecked overview are omitted',()=>{const opts={...options,includeOverview:false,contextIds:[],decisionIds:[],task:'  ',format:'json'};assert.deepEqual(JSON.parse(composeContext(world,opts)),{world:'Heimr'});});
test('reject invalid or foreign selection and options',()=>{for(const bad of [{contextIds:['x']},{contextIds:['a','a']},{decisionIds:['a']},{format:'xml'},{task:'a'.repeat(4001)},{includeOverview:'true'}])assert.throws(()=>composeContext(world,{...options,...bad}));});
test('composition never mutates the world',()=>{const before=structuredClone(world);composeContext(world,options);assert.deepEqual(world,before);});
test('heading control characters are escaped and raw body preserved',()=>{const value=composeContext({...world,name:'Name #\nSecond',context:[{id:'a',title:'Title *',body:'```js\nconst a=1;\n```'}]},{...options,decisionIds:[]});assert.ok(value.startsWith('# Name \\# Second'));assert.ok(value.includes('### Title \\*'));assert.ok(value.includes('```js\nconst a=1;\n```'));});

import {contextEntryMatches,contextSize} from '../src/context.mjs';
test('context search matches titles and bodies, without changing entries',()=>{
 const entry={title:'Build pipeline',body:'Uses IndexedDB'};
 const before=structuredClone(entry);
 assert.equal(contextEntryMatches(entry,' PIPELINE '),true);
 assert.equal(contextEntryMatches(entry,'indexeddb'),true);
 assert.equal(contextEntryMatches(entry,'unrelated'),false);
 assert.equal(contextEntryMatches(entry,' '),true);
 assert.deepEqual(entry,before);
});
test('context budget uses exact Unicode character and UTF-8 byte counts',()=>{
 assert.deepEqual(contextSize('Aé🙂',2),{characters:3,bytes:7,overBy:1});
 assert.deepEqual(contextSize('Aé🙂',0),{characters:3,bytes:7,overBy:0});
 assert.deepEqual(contextSize('',4000),{characters:0,bytes:0,overBy:0});
 for(const budget of [-1,NaN,1.2,'4000'])assert.throws(()=>contextSize('a',budget));
});
test('advisory budget does not truncate selected context',()=>{
 const output=composeContext(world,options);
 assert.ok(contextSize(output,1).overBy>0);
 assert.ok(output.includes('Modules'));
 assert.equal(composeContext(world,options),output);
});

import {handoffBody} from '../src/context.mjs';
import {repositoryFolderSuggestions} from '../src/workspace.mjs';
test('handoff requires progress and next steps, excludes empty optional fields',()=>{
 const fields={progress:'Built UI',blockers:'',next:'Test UI',verification:'Unit checks passed'};
 assert.equal(handoffBody(fields),'## Completed / progress\nBuilt UI\n\n## Next steps\nTest UI\n\n## Verification\nUnit checks passed');
 assert.throws(()=>handoffBody({...fields,next:' '}));assert.throws(()=>handoffBody({...fields,progress:'x'.repeat(4501)}));
});
test('architecture and repository export are explicit and use packet-local references',()=>{
 const w={...world,graph:{nodes:[{id:'private1',title:'UI',kind:'Interface',detail:''},{id:'private2',title:'API',kind:'Service',detail:''}],edges:[{from:'private1',to:'private2',label:'HTTP'}]},repository:{name:'owner/repo',branch:'main',language:'JS',structure:{commit:'a'.repeat(40),scannedAt:'2026-01-01',partial:false,paths:['src/app.js']}}};
 const base=JSON.parse(composeContext(w,{...options,format:'json'}));assert.equal(base.architecture,undefined);assert.equal(base.repository,undefined);
 const out=JSON.parse(composeContext(w,{...options,format:'json',includeArchitecture:true,includeRepository:true}));
 assert.deepEqual(out.architecture.connections,[{from:'n1',to:'n2',label:'HTTP'}]);assert.equal(out.repository.recordedPaths,1);assert.equal(out.repository.revision,'a'.repeat(40));assert.ok(!JSON.stringify(out).includes('private1'));
 assert.match(composeContext(w,{...options,includeArchitecture:true}),/Architecture \(user-maintained\)/);
 assert.throws(()=>composeContext(w,{...options,includeArchitecture:'true'}));
});
test('folder suggestions are bounded, exclude hidden and existing nodes, and infer no connections',()=>{
 const repository={structure:{paths:['src/a.js','src/b.js','docs/readme.md','.github/ci.yml','README.md','tests/a.js']}};
 const result=repositoryFolderSuggestions(repository,{nodes:[{title:'docs'}]});
 assert.deepEqual(result.map(x=>x.title),['src','tests']);assert.match(result[0].detail,/2 recorded files/);assert.equal(result[0].connections,undefined);
 assert.deepEqual(repositoryFolderSuggestions(null,{}),[]);
});
