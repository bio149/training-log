import {metrics,valid,corrected,estimateRM,loadWeight} from './core.js';
export function trend(history,key='max',limit=10){return history.filter(x=>{const m=metrics(x.sets,x.snapshot.multiplier);return key==='max'?m.max>0:m.n>0||m.sp>0}).slice().sort((a,b)=>a.endedAt-b.endedAt).slice(-limit).map(x=>({id:x.id,date:x.date,value:metrics(x.sets,x.snapshot.multiplier)[key],noteChanges:x.noteChanges??[]}));}
export function setEstimate(s){return s&&s.kind==='normal'&&valid(s)?estimateRM(loadWeight(s),s.reps,s.correctedRpe??(s.failed?10:s.rpe)):null;}
export function setDelta(sets,previous,id){const normal=corrected(sets).filter(s=>s.kind==='normal'),idx=normal.findIndex(s=>s.id===id),a=normal[idx],b=corrected(previous??[]).filter(s=>s.kind==='normal')[idx];if(setEstimate(a)==null||setEstimate(b)==null)return null;return {weight:a.weight-b.weight,reps:a.reps-b.reps,max:setEstimate(a)-setEstimate(b)};}
export function targetReps(weight,reference){if(!(Number.isFinite(weight)&&Number.isFinite(reference)&&weight>0&&reference>0))return null;const raw=31*(reference/weight)-30;if(!Number.isSafeInteger(Math.floor(raw))||raw>=Number.MAX_SAFE_INTEGER-2)return null;let n=Math.max(1,Math.floor(raw+1e-9)+1);while(estimateRM(weight,n,10)<=reference)n++;return n;}
export function plotPoints(values,width=240,height=64){if(values.length<2)return [];const lo=Math.min(...values),hi=Math.max(...values);return values.map((v,i)=>[4+i*(width-8)/(values.length-1),hi===lo?height/2:4+(hi-v)*(height-8)/(hi-lo)]);}
// Use the most recent valid normal set in this exercise, otherwise the matching historical set.
export function repGuidance(sets,history,id){
 const normal=corrected(sets).filter(s=>s.kind==='normal'),idx=normal.findIndex(s=>s.id===id),s=normal[idx];
 if(!s||!Number.isFinite(s.weight)||loadWeight(s)<=0)return null;
 const previous=history[0], prior=corrected(previous?.sets??[]).filter(x=>x.kind==='normal');
 const ref=previous?metrics(previous.sets,previous.snapshot.multiplier).max:0;
 const pb=Math.max(0,...history.map(x=>metrics(x.sets,x.snapshot.multiplier).max));
 const source=normal.slice(0,idx).filter(x=>setEstimate(x)!=null).at(-1)??prior[idx];
 const estimate=setEstimate(source), predicted=estimate==null?null:Math.max(0,Math.floor(31*estimate/loadWeight(s)-40+s.rpe+1e-9));
 return {previous:targetReps(loadWeight(s),ref),pb:targetReps(loadWeight(s),pb),predicted,source:estimate==null?null:normal.includes(source)?'current':'history'};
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

// Mark only recorded changes, not inferred differences between snapshots.
export function trendNoteGroups(rows,current,live){
 const groups=rows.map((r,index)=>({index,date:r.date,changes:r.noteChanges??[],current:false}));
 if(current?.noteChanges?.length)groups.push({index:live==null?null:rows.length,date:current.date??'',changes:current.noteChanges,current:true});
 return groups.filter(g=>g.changes.length);
}

// Compare adjacent unchanged conditions, at most three completed visits per side.
// A visit with a change after any recorded set is conservatively excluded.
export function noteComparison(history,current,target,limit=3){
 const rows=[...history,...(current?[current]:[])].sort((a,b)=>(a.endedAt??Infinity)-(b.endedAt??Infinity));
 if(!target?.id)return null;const index=rows.findIndex(x=>x.id===target.id);if(index<0)return null;
 const changes=x=>x.noteChanges??[];
 const mixed=x=>changes(x).some(n=>n.setCount>0);
 const conditions=x=>['setup','form'].map(k=>x.snapshot?.[k]??'');
 const initial=x=>conditions(x).map((v,j)=>changes(x).find(n=>n.key===['setup','form'][j])?.before??v);
 const same=(a,b)=>a.every((v,j)=>v===b[j]);
 const eligible=x=>x.endedAt&&!x.skipped&&x.sets.some(s=>s.kind==='normal'&&valid(s));
 const before=[],after=[];const old=initial(target),next=conditions(target);
 if(same(old,next))return null;
 for(let j=index-1;j>=0&&before.length<limit;j--){const x=rows[j];if(x.noteConditionsKnown===false||mixed(x)||!same(conditions(x),old))break;if(eligible(x))before.unshift(x);if(changes(x).length)break;}
 for(let j=index;j<rows.length&&after.length<limit;j++){const x=rows[j];if(x.noteConditionsKnown===false||j>index&&(changes(x).length||!same(conditions(x),next)))break;if(!mixed(x)&&eligible(x))after.push(x);}
 const summarize=xs=>{const ms=xs.map(x=>metrics(x.sets,x.snapshot.multiplier));const rs=xs.flatMap(x=>corrected(x.sets).filter(s=>s.kind==='normal'&&valid(s)).map(s=>s.correctedRpe)).filter(Number.isFinite);const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;return {count:xs.length,max:avg(ms.map(m=>m.max).filter(v=>v>0)),rpe:avg(rs),er:avg(ms.map(m=>m.er)),total:avg(ms.map(m=>m.total))};};
 return {before:summarize(before),after:summarize(after),mixed:mixed(target)};
}

// Explicit comparison periods are independent of ordinary memo edits and progression state.
export function comparisonPeriodKey(item){return JSON.stringify([item.exerciseId,item.snapshot?.gym??'',item.snapshot?.machine??'']);}
export function periodHistory(history,since){if(!Number.isFinite(since))return history;return history.filter(x=>{const times=x.sets.filter(s=>s.completedAt!=null).map(s=>s.completedAt);return times.length>0&&times.every(t=>Number.isFinite(t)&&t>=since);});}
export function canStartComparisonPeriod(item){return !!item&&!item.endedAt&&!item.sets.some(s=>s.completedAt!=null);}
export function pbReference(history,mode,since){const rows=mode==='period'?periodHistory(history,since):history;return Math.max(0,...rows.map(x=>metrics(x.sets,x.snapshot.multiplier).max));}

// Full note timeline remains independent of the graph window and PB period.
export function allNoteGroups(history,current){
 return [...(current?.noteChanges?.length?[{id:current.id,date:current.date??'',changes:current.noteChanges,current:true}]:[]),...history.filter(x=>x.noteChanges?.length).slice().sort((a,b)=>b.endedAt-a.endedAt).map(x=>({id:x.id,date:x.date,changes:x.noteChanges,current:false}))];
}
