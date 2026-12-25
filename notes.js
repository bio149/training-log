// Keep the master default separate from the conditions actually recorded.
export function updateNote(master,item,key,value,now){
 if(!['setup','form'].includes(key)||typeof value!=='string'||!Number.isFinite(now))throw Error('メモ設定が不正です');
 const before=item.snapshot[key]??'';
 if(before===value&&(master[key]??'')===value)return false;
 if(before!==value){item.noteChanges??=[];item.noteChanges.push({key,before,after:value,at:now,setCount:item.sets.filter(s=>s.completedAt!=null).length});item.snapshot[key]=value;}
 master[key]=value;return true;
}
export function validNoteChanges(rows){return Array.isArray(rows)&&rows.every(r=>r&&['setup','form'].includes(r.key)&&typeof r.before==='string'&&typeof r.after==='string'&&Number.isFinite(r.at)&&Number.isInteger(r.setCount)&&r.setCount>=0);}
