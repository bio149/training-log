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

// Keep legacy seconds untouched until the user changes either picker.
export function intervalParts(value){
 const n=Number(value);return Number.isFinite(n)&&n>0?{minutes:Math.floor(n/60),seconds:n%60}:{minutes:3,seconds:0};
}
export function intervalSelection(minutes,seconds){
 const m=Math.max(0,Math.min(10,Math.trunc(Number(minutes)||0)));
 const s=m===10?0:Math.max(0,Math.min(55,Math.round((Number(seconds)||0)/5)*5));
 return m*60+s;
}
export function intervalPicker(value){
 const {minutes,seconds}=intervalParts(value);
 const options=(values,selected,unit)=>[...new Set([...values,selected])].sort((a,b)=>a-b).map(n=>`<option value="${n}"${n===selected?' selected':''}>${n} ${unit}</option>`).join('');
 return `<div data-interval-picker><input type="hidden" name="rest" value="${minutes*60+seconds}"><div class="interval-picker-row"><label>インターバル（分）<select data-interval-min>${options(Array.from({length:11},(_,i)=>i),minutes,'分')}</select></label><label>秒<select data-interval-sec${minutes===10&&seconds===0?' disabled':''}>${options(Array.from({length:12},(_,i)=>i*5),seconds,'秒')}</select></label></div></div>`;
}
export function changeIntervalPicker(target){
 if(!target.matches('[data-interval-min],[data-interval-sec]'))return;
 const root=target.closest('[data-interval-picker]'),m=root.querySelector('[data-interval-min]'),s=root.querySelector('[data-interval-sec]');
 const value=intervalSelection(m.value,s.value),p={minutes:Math.floor(value/60),seconds:value%60};
 m.value=String(p.minutes);s.value=String(p.seconds);s.disabled=p.minutes===10;root.querySelector('[name="rest"]').value=String(value);
 for(const el of [m,s])for(const opt of [...el.options])if(el===m?Number(opt.value)>10:Number(opt.value)%5!==0)opt.remove();
}
