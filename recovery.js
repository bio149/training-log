import {validateBackup} from './core.js';
const prefix='training-log-pending:';
export function createRecovery(storage,owner){
 const key=prefix+owner;
 return {write(revision,data){try{storage.setItem(key,JSON.stringify({revision,data}));return true}catch{return false}},clear(){try{storage.removeItem(key)}catch{}}};
}
export function recoveryCandidates(storage,revision){
 const out=[];try{for(let n=0;n<storage.length;n++){const key=storage.key(n);if(!key?.startsWith(prefix))continue;try{const r=JSON.parse(storage.getItem(key));if(r.revision!==revision)continue;validateBackup({format:'training-log',schemaVersion:1,data:r.data});out.push({key,data:r.data})}catch{}}}catch{}return out;
}
export function removeRecovery(storage,key){try{if(key.startsWith(prefix))storage.removeItem(key)}catch{}}
