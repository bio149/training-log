import {setTarget} from './targets.js';
import {valid,anyPartial} from './core.js';
import {activeElapsed} from './session.js';
const normalCompleted=x=>(x.kind==null||x.kind==='normal')&&valid(x);
export function timerState(session,item,rest,now){
 const end=item.endedAt??session.pausedAt??now;
 const last=item.sets.filter(normalCompleted).reduce((a,b)=>!a||b.completedAt>=a.completedAt?b:a,null);
 const interval=last?activeElapsed(session,last.completedAt,end):null;
 const target=Number(last?.target?.rest??rest)*1000;
 const reached=interval!==null&&Number.isFinite(target)&&target>0&&interval>=target;
 return {targetSeconds:target/1000,elapsed:item.startedAt==null?null:activeElapsed(session,item.startedAt,end),interval,reached,alertKey:reached&&item.endedAt==null&&session.pausedAt==null?`${item.id}:${last.id}:${last.completedAt}`:null};
}

// Legacy backups omit this preference. Invalid values use the original default.
export function floatingOpacity(value){return typeof value==='number'&&Number.isFinite(value)&&value>=20&&value<=100?value:55;}
export function floatingVisible(interval,bottom){return interval!=null&&Number.isFinite(bottom)&&bottom<0;}

// Derive intervals from valid completion timestamps, not display order.
export function recalculateIntervals(session,item){
 const ordered=item.sets.filter(normalCompleted).sort((a,b)=>a.completedAt-b.completedAt);
 for(const x of item.sets)delete x.intervalMs;
 for(let j=1;j<ordered.length;j++)ordered[j].intervalMs=activeElapsed(session,ordered[j-1].completedAt,ordered[j].completedAt);
}
export function completeSet(session,item,x,now){
 if(x.completedAt==null&&Number.isInteger(x.reps)&&x.reps>=0&&(x.reps>0||x.failed||anyPartial(x))&&Number.isFinite(x.weight)&&x.weight>=0)x.completedAt=now;
 recalculateIntervals(session,item);
}

export function formatElapsed(ms){const n=Math.max(0,Math.floor(ms/1000)),m=String(Math.floor(n/60)%60).padStart(2,'0'),s=String(n%60).padStart(2,'0');return n>=3600?`${Math.floor(n/3600)}:${m}:${s}`:`${Math.floor(n/60)}:${s}`;}

// Advisory only: never alter timestamps or automatically pause.
export function longIdle(t){return (t.interval??t.elapsed??0)>=3600000;}

// Special rows can be prepared before their parent is completed.
export function setAddition(sets,kind){
 const special=['drop','restpause'].includes(kind),last=sets.at(-1);
 if(!special)return {parent:null,error:sets.some(x=>!valid(x))?'先にRepを確定してください':null};
 const parent=last?.kind==='normal'?last:sets.find(x=>x.id===last?.parentId&&x.kind==='normal');
 return {parent,error:!parent?'親セットを先に追加してください':null};
}
export function setLabels(sets){
 let normal=0,warm=0;const counts=new Map();
 return sets.map(x=>{if(x.kind==='normal')return String(++normal);if(x.kind==='warmup')return 'W'+(++warm);const prefix=x.kind==='drop'?'D':'RP',key=x.parentId+':'+prefix,n=(counts.get(key)??0)+1;counts.set(key,n);return prefix+n;});
}
