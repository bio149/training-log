import {targetGroups} from './targets.js';
import {corrected,valid,metrics} from './core.js';
// Historical links affect analysis identity, never frozen targets or raw records.
function groupedItems(s,links){return s.items.flatMap(i=>{const map=new Map(links.filter(l=>l.itemId===i.id).map(l=>[l.setId,l.variationId]));return targetGroups({...i,sets:i.sets.map(x=>({...x,variationId:map.get(x.id)??x.variationId}))});});}
export function weeklyAnalysis(sessions,from,to,{major=null,minor=null,exerciseId=null,sessionId=null,raw=false,links=[]}={}){
 const bins=[0,0,0,0,0],out={normal:0,special:0,warmup:0,failures:0,meanRpe:null,bins,days:0,total:0,er:0};let sum=0,count=0;const days=new Set();
 for(const s of sessions){if(s.date<from||s.date>to||s.status!=='done'||(sessionId&&s.id!==sessionId))continue;for(const i of groupedItems(s,links)){if(i.skipped||i.status==='skip'||(major&&i.snapshot.major!==major)||(minor!==null&&(i.snapshot.minor??'')!==minor)||(exerciseId&&i.exerciseId!==exerciseId))continue;const m=metrics(i.sets,i.snapshot.multiplier??1);out.total+=m.total;out.er+=m.er;for(const x of corrected(i.sets)){if(!valid(x))continue;if(x.kind==='warmup'){out.warmup++;continue}if(x.kind!=='normal'){out.special++;continue}out.normal++;days.add(s.date);if(x.failed)out.failures++;const r=x.failed?10:raw?x.rpe:x.correctedRpe;if(!Number.isFinite(r))continue;sum+=r;count++;bins[x.failed?4:r<=8?0:r<=9?1:r<10?2:3]++;}}}
 out.days=days.size;out.meanRpe=count?sum/count:null;out.failureRate=out.normal?out.failures/out.normal:null;return out;
}
export function shiftDate(date,days){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
// Compare only matching exercise IDs (device-specific histories), using weekly best e1RM.
export function performanceChange(sessions,from,to,{major=null,minor=null,exerciseId=null,raw=false,links=[]}={}){
 const collect=(a,b)=>{const map=new Map();for(const s of sessions){if(s.status!=='done'||s.date<a||s.date>b)continue;for(const i of groupedItems(s,links)){if(i.skipped||i.status==='skip'||(major&&i.snapshot.major!==major)||(minor!==null&&(i.snapshot.minor??'')!==minor)||(exerciseId&&i.exerciseId!==exerciseId))continue;const m=metrics(i.sets,i.snapshot.multiplier??1);if(!(m.max>0))continue;const row=map.get(JSON.stringify([i.exerciseId,i.snapshot.gym,i.snapshot.machine,i.sets[0]?.variationId??null,i.snapshot.major,i.snapshot.minor]))??{max:0,sum:0,n:0,name:i.snapshot.name??i.exerciseId};row.max=Math.max(row.max,m.max);for(const x of corrected(i.sets)){if(x.kind!=='normal'||!valid(x))continue;const r=x.failed?10:raw?x.rpe:x.correctedRpe;if(Number.isFinite(r)){row.sum+=r;row.n++}}map.set(JSON.stringify([i.exerciseId,i.snapshot.gym,i.snapshot.machine,i.sets[0]?.variationId??null,i.snapshot.major,i.snapshot.minor]),row)}}return map};
 const now=collect(from,to),prev=collect(shiftDate(from,-7),shiftDate(from,-1));const rows=[];
 for(const [id,a] of now){const b=prev.get(id);if(!b||!a.n||!b.n)continue;const change=(a.max/b.max-1)*100,rpe=a.sum/a.n-b.sum/b.n;const p=change>1?'up':change< -1?'down':'flat',r=rpe>0.25?'up':rpe< -0.25?'down':'flat';rows.push({id,name:a.name,change,rpe,p,r});}return rows;
}

// Descriptive guidance only: e1RM itself depends on RPE, so these are not independent measures.
export function performanceHint(p,r){
 const hints={up:{up:'努力度を高めた記録向上の可能性。',flat:'同程度の努力度で記録向上。',down:'余力を伴う記録向上の可能性。'},flat:{up:'停滞や疲労の可能性。休養・セット数も確認。',flat:'大きな変化なし。',down:'同程度の記録を低い努力度で達成した可能性。'},down:{up:'休養・ボリューム・実施条件の見直しを検討。',flat:'実施条件や記録のばらつきを確認。',down:'意図的な強度調整やDeloadの可能性。'}};
 return hints[p]?.[r]??null;
}

export function minorBreakdown(sessions,from,to,major,links=[]){const minors=new Set();for(const s of sessions){if(s.status!=="done"||s.date<from||s.date>to)continue;for(const i of groupedItems(s,links)){if(i.skipped||i.status==="skip"||i.snapshot.major!==major||!i.sets.some(valid))continue;minors.add(i.snapshot.minor??"");}}return [...minors].sort().map(minor=>({minor,...weeklyAnalysis(sessions,from,to,{major,minor,links})}));}
