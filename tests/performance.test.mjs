import test from 'node:test';
import assert from 'node:assert/strict';
import {parseState,search,change} from '../src/model.mjs';
const stamp='2026-01-01T00:00:00Z';
function fixture(){return {version:1,worlds:Array.from({length:100},(_,i)=>({id:`world-${i}`,name:`Project ${i}`,summary:'A software project',stack:'JavaScript',status:'Planning',createdAt:stamp,updatedAt:stamp,context:Array.from({length:30},(_,j)=>({id:`context-${i}-${j}`,title:`Context ${j}`,body:`Technical document ${i} ${j}`,createdAt:stamp,updatedAt:stamp})),decisions:[]}))};}
test('large synthetic workspace parses, searches and edits without losing entries',()=>{const raw=JSON.stringify(fixture());const t=performance.now();const state=parseState(raw);assert.equal(search(state,'Technical document').length,3000);assert.equal(search(state,'Technical document 99 29').length,1);const next=change(state,{type:'edit-world',worldId:'world-99',fields:{name:'Changed',summary:'',stack:'',status:'In progress'}});assert.equal(next.worlds[99].context.length,30);assert.equal(state.worlds[99].name,'Project 99');console.log(`Synthetic workload: ${Math.round(performance.now()-t)} ms; ${raw.length} characters`);});
