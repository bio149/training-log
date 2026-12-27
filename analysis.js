import {metrics,valid,corrected,estimateRM} from './core.js';
export function trend(history,key='max',limit=10){return history.filter(x=>{const m=metrics(x.sets,x.snapshot.multiplier);return key==='max'?m.max>0:m.n>0||m.sp>0}).slice().sort((a,b)=>a.endedAt-b.endedAt).slice(-limit).map(x=>({date:x.date,value:metrics(x.sets,x.snapshot.multiplier)[key]}));}
export function setEstimate(s){return s&&s.kind==='normal'&&valid(s)?estimateRM(s.weight,s.reps,s.correctedRpe??(s.failed?10:s.rpe)):null;}
export function setDelta(sets,previous,id){const normal=corrected(sets).filter(s=>s.kind==='normal'),idx=normal.findIndex(s=>s.id===id),a=normal[idx],b=corrected(previous??[]).filter(s=>s.kind==='normal')[idx];if(setEstimate(a)==null||setEstimate(b)==null)return null;return {weight:a.weight-b.weight,reps:a.reps-b.reps,max:setEstimate(a)-setEstimate(b)};}
export function targetReps(weight,reference){if(!(Number.isFinite(weight)&&Number.isFinite(reference)&&weight>0&&reference>0))return null;const raw=31*(reference/weight)-30;if(!Number.isSafeInteger(Math.floor(raw))||raw>=Number.MAX_SAFE_INTEGER-2)return null;let n=Math.max(1,Math.floor(raw+1e-9)+1);while(estimateRM(weight,n,10)<=reference)n++;return n;}
export function plotPoints(values,width=240,height=64){if(values.length<2)return [];const lo=Math.min(...values),hi=Math.max(...values);return values.map((v,i)=>[4+i*(width-8)/(values.length-1),hi===lo?height/2:4+(hi-v)*(height-8)/(hi-lo)]);}
// Use the most recent valid normal set in this exercise, otherwise the matching historical set.
export function repGuidance(sets,history,id){
 const normal=corrected(sets).filter(s=>s.kind==='normal'),idx=normal.findIndex(s=>s.id===id),s=normal[idx];
 if(!s||!Number.isFinite(s.weight)||s.weight<=0)return null;
 const previous=history[0], prior=corrected(previous?.sets??[]).filter(x=>x.kind==='normal');
 const ref=previous?metrics(previous.sets,previous.snapshot.multiplier).max:0;
 const pb=Math.max(0,...history.map(x=>metrics(x.sets,x.snapshot.multiplier).max));
 const source=normal.slice(0,idx).filter(x=>setEstimate(x)!=null).at(-1)??prior[idx];
 const estimate=setEstimate(source), predicted=estimate==null?null:Math.max(0,Math.floor(31*estimate/s.weight-40+s.rpe+1e-9));
 return {previous:targetReps(s.weight,ref),pb:targetReps(s.weight,pb),predicted,source:estimate==null?null:normal.includes(source)?'current':'history'};
}
// Current workout is a separate provisional point, never part of historical trend.
export function liveTrend(history,current,key='max',limit=10){
 const rows=trend(history,key,limit),m=current?metrics(current.sets,current.snapshot.multiplier):null;
 const live=m&&(key==='max'?m.max>0:m.n>0||m.sp>0)?m[key]:null;
 const values=rows.map(r=>r.value),all=live==null?values:[...values,live];
 return {rows,live,points:plotPoints(all),change:values.length>1?values.at(-1)-values[0]:0};
}

// Match previous working sets by normal-set ordinal, not raw row index.
export function previousHighlight(sets,previous){
 const normal=sets.filter(s=>s.kind==='normal');
 const idx=normal.findIndex(s=>!valid(s));
 const ordinal=idx<0?normal.length:idx;
 return ordinal<previous.filter(s=>s.kind==='normal').length?ordinal:-1;
}

// Only completed sessions and matching equipment contribute to comparison.
export function comparisonHistory(sessions,item){
 return sessions.filter(s=>s.status==='done').flatMap(s=>s.items.map(x=>({...x,date:s.date,deload:s.deload??false}))).filter(x=>x.id!==item.id&&x.exerciseId===item.exerciseId&&x.endedAt&&!x.skipped&&['gym','machine'].every(k=>(x.snapshot?.[k]??'')===(item.snapshot?.[k]??''))).sort((a,b)=>b.endedAt-a.endedAt);
}
export function deltaClass(value,reference){return !(value>0&&reference>0)?'muted':value-reference>0.000001?'accent':value-reference< -0.000001?'negative':'muted';}
