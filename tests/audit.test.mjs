import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY, change, parseState} from '../src/model.mjs';
const initial=()=>change(EMPTY(),{type:'create-world',fields:{name:'Audit',summary:'',stack:'',status:'Planning'}});
const repo={name:'owner/repo',description:'',language:'JS',branch:'main',stars:1,issues:0,fetchedAt:'2026-01-01T00:00:00Z'};
test('invalid repository timestamps are rejected on write and import',()=>{
 const s=initial(), worldId=s.worlds[0].id;
 assert.throws(()=>change(s,{type:'set-repository',worldId,fields:{...repo,fetchedAt:'invalid'}}),/Invalid repository date/);
 s.worlds[0].repository={...repo,fetchedAt:'invalid'};
 assert.throws(()=>parseState(JSON.stringify(s)),/Invalid repository date/);
});
test('repository backup URLs and timestamps are canonicalized',()=>{
 const s=initial();s.worlds[0].repository={...repo,name:'https://github.com/owner/repo.git'};
 const w=parseState(JSON.stringify(s)).worlds[0];assert.equal(w.repository.name,'owner/repo');assert.equal(w.repository.fetchedAt,'2026-01-01T00:00:00.000Z');
});
test('imported text is normalized and blank required fields rejected',()=>{
 const s=initial();s.worlds[0].name=' Audit ';assert.equal(parseState(JSON.stringify(s)).worlds[0].name,'Audit');s.worlds[0].name=' ';assert.throws(()=>parseState(JSON.stringify(s)));
});
