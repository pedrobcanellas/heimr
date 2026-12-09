import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY,change,parseState,search} from '../src/model.mjs';
import {composeContext} from '../src/context.mjs';
const initial=()=>change(EMPTY(),{type:'create-world',fields:{name:'Project',summary:'',stack:'',status:'Planning'}});
const mutate=(s,type,fields,extra={})=>change(s,{type,worldId:s.worlds[0].id,fields,...extra});
const record=(s,title='Session')=>mutate(s,'create-entry',{title,body:'Completed login; next: tests'},{kind:'memory'});
const opts={includeOverview:false,contextIds:[],decisionIds:[],format:'json',task:''};
test('old backups migrate; memory is isolated, searchable and survives round trip',()=>{
 const old=initial();delete old.worlds[0].memory;const s=parseState(JSON.stringify(old));assert.deepEqual(s.worlds[0].memory,[]);
 const next=record(s);assert.equal(s.worlds[0].memory.length,0);assert.equal(next.worlds[0].context.length,0);assert.equal(next.worlds[0].decisions.length,0);
 assert.deepEqual(parseState(JSON.stringify(next)),next);assert.equal(search(next,'next: tests')[0].kind,'memory');
});
test('memory export is opt-in and validates selections',()=>{
 const w=record(initial()).worlds[0],id=w.memory[0].id;
 assert.equal(JSON.parse(composeContext(w,opts)).memory,undefined);
 assert.deepEqual(JSON.parse(composeContext(w,{...opts,memoryIds:[id]})).memory,[{title:'Session',body:'Completed login; next: tests'}]);
 assert.match(composeContext(w,{...opts,memoryIds:[id],format:'markdown'}),/## Project memory/);
 assert.throws(()=>composeContext(w,{...opts,memoryIds:['foreign']}));
});
test('saved profiles retain memory selection and clean deleted entries',()=>{
 let s=record(initial());const id=s.worlds[0].memory[0].id;
 s=mutate(s,'create-profile',{...opts,name:'Handoff',memoryIds:[id]});assert.deepEqual(parseState(JSON.stringify(s)).worlds[0].profiles[0].memoryIds,[id]);
 assert.throws(()=>mutate(s,'create-profile',{...opts,name:'Invalid',memoryIds:['missing']}));
 s=mutate(s,'edit-entry',{title:'Updated',body:'New status'},{kind:'memory',entryId:id});assert.equal(s.worlds[0].memory[0].title,'Updated');
 s=mutate(s,'delete-entry',{}, {kind:'memory',entryId:id});assert.deepEqual(s.worlds[0].profiles[0].memoryIds,[]);
});
test('reject malformed and duplicate memory entries',()=>{
 const s=record(initial());s.worlds[0].memory.push(s.worlds[0].memory[0]);assert.throws(()=>parseState(JSON.stringify(s)));
 assert.throws(()=>mutate(initial(),'create-entry',{title:'',body:'text'},{kind:'memory'}));
});
