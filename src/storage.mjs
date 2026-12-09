// A single record is read and compared inside the same read/write transaction.
// The legacy snapshot is retained on migration, never deleted by this module.
export const DB_NAME='heimr.workspace';
const STORE='workspace', RECORD='current';
export const CONFLICT='Workspace changed in another tab. Reload Heimr before saving again. Export your current workspace if you need a copy.';
export function openDatabase(factory){
 return new Promise((resolve,reject)=>{
  let request, settled=false;
  const fail=err=>{if(!settled){settled=true;clearTimeout(timer);reject(err);}};
  const timer=setTimeout(()=>fail(Error('Database open timed out.')),2500);
  try{request=factory.open(DB_NAME,1);}catch(e){fail(e);return;}
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);};
  request.onerror=()=>fail(request.error||Error('Database unavailable.'));
  request.onblocked=()=>fail(Error('Database upgrade blocked.'));
  request.onsuccess=()=>{const db=request.result;if(settled){db.close();return;}settled=true;clearTimeout(timer);db.onversionchange=()=>db.close();resolve(db);};
 });
}
function transaction(db,operation){return new Promise((resolve,reject)=>{
 let tx,result,reason;
 try{tx=db.transaction(STORE,'readwrite');const store=tx.objectStore(STORE);const read=store.get(RECORD);
  read.onsuccess=()=>{try{result=operation(read.result,store);}catch(e){reason=e;tx.abort();}};
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(reason||tx.error||Error('Database transaction canceled.'));tx.onerror=()=>{};
 }catch(e){reject(e);}
});}
export function initializeDatabase(db,legacy){return transaction(db,(existing,store)=>{
 if(existing!==undefined){if(typeof existing!=='string'&&existing!==null)throw Error('Unsupported database record.');return existing;}
 store.put(legacy,RECORD);return legacy;
});}
export function saveDatabase(db,expected,serialized){return transaction(db,(existing,store)=>{
 if(existing!==expected)throw Error(CONFLICT);
 store.put(serialized,RECORD);return serialized;
});}
