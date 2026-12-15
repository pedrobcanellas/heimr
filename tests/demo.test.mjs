import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EMPTY,change,parseState,exampleWorkspace} from '../src/model.mjs';
import {composeContext} from '../src/context.mjs';
test('curated example matches downloadable fixture and validates',()=>{
 const fixture=JSON.parse(readFileSync(new URL('../example-workspace.json',import.meta.url),'utf8'));
 assert.deepEqual(exampleWorkspace(),fixture);
 assert.deepEqual(parseState(JSON.stringify(fixture)),fixture);
 const altered=exampleWorkspace();altered.worlds[0].name='Changed';
 assert.equal(exampleWorkspace().worlds[0].name,'Heimr — Example');
});
test('adding the example preserves existing worlds and remaps every reference',()=>{
 const existing=change(EMPTY(),{type:'create-world',fields:{name:'My project',summary:'Private context',stack:'JS',status:'Planning'}});
 const first=change(existing,{type:'create-demo'});
 const second=change(first,{type:'create-demo'});
 assert.deepEqual(second.worlds[2],existing.worlds[0]);
 assert.equal(existing.worlds.length,1);assert.equal(first.worlds.length,2);
 assert.notEqual(first.worlds[0].id,second.worlds[0].id);
 assert.deepEqual(parseState(JSON.stringify(second)),second);
 const w=second.worlds[0],p=w.profiles[2];
 const packet=JSON.parse(composeContext(w,{...p,format:'json'}));
 assert.equal(packet.memory.length,2);assert.equal(packet.architecture.nodes.length,6);
 assert.ok(packet.architecture.connections.every(e=>packet.architecture.nodes.some(n=>n.ref===e.from)&&packet.architecture.nodes.some(n=>n.ref===e.to)));
 assert.equal(JSON.stringify(packet).includes('Private context'),false);
});
