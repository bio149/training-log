// Device-local reminder: a download request is not proof that a file was saved.
export const BACKUP_KEY='training-log-last-backup-request';
export function backupReminder(value,now=Date.now()){
 const stamp=typeof value==='string'&&value.trim()?Number(value):NaN;
 if(!Number.isFinite(stamp)||stamp<=0||stamp>now)return {last:null,due:true};
 return {last:stamp,due:now-stamp>=30*86400000};
}
export function readBackupReminder(storage,now=Date.now()){
 try{return backupReminder(storage.getItem(BACKUP_KEY),now)}catch{return backupReminder(null,now)}
}
export function markBackupRequest(storage,now=Date.now()){
 try{storage.setItem(BACKUP_KEY,String(now));return true}catch{return false}
}

// Local timestamp plus milliseconds prevents same-day filename collisions.
export function backupFilename(now=new Date()){
 const pad=(n,w=2)=>String(n).padStart(w,"0");
 return `training-log-${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}-${pad(now.getMilliseconds(),3)}.json`;
}
