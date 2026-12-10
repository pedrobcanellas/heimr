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
