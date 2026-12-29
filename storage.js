// Both snapshots are committed together; never publish replacement before commit.
export function replaceSnapshot(db,current,next){
 const before=structuredClone(current), after=structuredClone(next);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('snapshots','readwrite');
  tx.oncomplete=()=>resolve();
  tx.onabort=()=>reject(tx.error??Error('保存が中断されました'));
  tx.onerror=()=>reject(tx.error??Error('保存に失敗しました'));
  try{const store=tx.objectStore('snapshots');store.put(before,'before-restore');store.put(after,'main');}
  catch(e){try{tx.abort()}catch{}reject(e)}
 });
}
// Only the newest queued snapshot can determine the visible status.
export function createSaveStatus(show){
 let latest=0,state='ready';
 const publish=value=>{state=value;show(value)};
 return {hasUnsaved(){return state==='pending'||state==='error'},canRetry(){return state==='error'},ready(){if(!latest)publish('ready')},begin(){const token=++latest;publish('pending');return token},end(token,ok){if(token===latest)publish(ok?'saved':'error')}};
}
// Compare and write in the same serialized IndexedDB transaction.
export function commitRevision(db,expected,next,before,backupKey='before-restore'){
 const snap=structuredClone(next), backup=before===undefined?undefined:structuredClone(before);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('snapshots','readwrite'),store=tx.objectStore('snapshots');let failure;
  tx.oncomplete=()=>resolve(expected+1);
  tx.onabort=()=>reject(failure??tx.error??Error('保存中断'));
  tx.onerror=()=>reject(failure??tx.error??Error('保存失敗'));
  const r=store.get('revision');
  r.onsuccess=()=>{try{
   if((r.result??0)!==expected)throw Error('別の画面でデータが更新されました。この画面のバックアップを取得してから再起動してください。');
   if(backup!==undefined)store.put(backup,backupKey);
   store.put(snap,'main');store.put(expected+1,'revision');
  }catch(e){failure=e;tx.abort()}};
 });
}
