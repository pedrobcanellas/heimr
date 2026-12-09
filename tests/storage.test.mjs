import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeDatabase,saveDatabase,openDatabase,CONFLICT} from '../src/storage.mjs';
// Minimal transaction double: serialized readwrite transactions, commit only on
// completion, rollback on abort. Native browser coverage is in indexeddb-browser.py.
function databaseDouble(initial){let data=initial,tail=Promise.resolve();return {
 get value(){return data;},transaction(){let done;const prev=tail;tail=new Promise(r=>done=r);let aborted=false,staged,hasWrite=false;
 const tx={abort(){aborted=true;},objectStore(){return {get(){const request={};prev.then(()=>{request.result=data;request.onsuccess();if(aborted)tx.onabort();else{if(hasWrite)data=staged;tx.oncomplete();}done();});return request;},put(value){staged=value;hasWrite=true;}};}};return tx;}};}
test('migration initializes only an absent record',async()=>{const db=databaseDouble();assert.equal(await initializeDatabase(db,'old'),'old');assert.equal(await initializeDatabase(db,'different'),'old');assert.equal(db.value,'old');});
test('an initialized empty workspace is not migrated twice',async()=>{const db=databaseDouble();assert.equal(await initializeDatabase(db,null),null);assert.equal(await initializeDatabase(db,'older'),null);});
test('transaction conflict rejects stale concurrent write',async()=>{const db=databaseDouble('initial');const [a,b]=await Promise.allSettled([saveDatabase(db,'initial','first'),saveDatabase(db,'initial','second')]);assert.equal(a.status,'fulfilled');assert.equal(b.status,'rejected');assert.equal(b.reason.message,CONFLICT);assert.equal(db.value,'first');});
test('unexpected database record is not overwritten',async()=>{const db=databaseDouble({invalid:true});await assert.rejects(initializeDatabase(db,'legacy'),/Unsupported/);assert.deepEqual(db.value,{invalid:true});});
test('blocked database open rejects promptly',async()=>{await assert.rejects(openDatabase({open(){throw Error('Denied');}}),/Denied/);});
