import {finishVariationPlans} from './variations.js';
import {valid,sideReps,weekStart,anyPartial} from './core.js';
import {stackMatch} from './stack.js';
import {doubleCarry,planHistory} from './guard.js';
import {nextDouble,cycleNext} from './progression.js';
import {recalculateIntervals} from './timer.js';
// Historical corrections preserve already-used progression decisions when later visits exist.
export function canEditHistory(data,sessionId,itemId){
 return !data.activeSessionId && !!data.sessions.find(s=>s.status==='done'&&s.id===sessionId)?.items.find(i=>i.id===itemId&&i.endedAt);
}
export function hasLaterHistory(data,sessionId,itemId){
 const rows=data.sessions.filter(s=>s.status==='done'),index=rows.findIndex(s=>s.id===sessionId),item=rows[index]?.items.find(i=>i.id===itemId);
 if(!item)return false;
 return rows.some(s=>s.items.some(i=>i.id!==itemId&&i.exerciseId===item.exerciseId&&i.endedAt&&(i.endedAt>=item.endedAt||rows.indexOf(s)>index)));
}
export function editHistorySet(data,sessionId,itemId,setId,patch){
 if(data.activeSessionId)throw Error('セッション終了後に編集してください');
 const s=data.sessions.find(s=>s.status==='done'&&s.id===sessionId);
 if(!canEditHistory(data,sessionId,itemId))throw Error('編集可能な確定済み記録がありません');
 const i=s.items.find(i=>i.id===itemId), old=i?.sets.find(x=>x.id===setId);
 if(!old||!valid(old))throw Error('確定済みセットがありません');
 const x={...old};
 const number=(k,min,max,step=1)=>{const v=patch[k];if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||v/step%1!==0)throw Error('入力値を確認してください');return v};
 if(typeof patch.weight!=='number'||!Number.isFinite(patch.weight)||patch.weight<0)throw Error('重量を確認してください');
 x.weight=patch.weight;
 if(i.snapshot.stack)x.stackState=stackMatch(i.snapshot.stack,x.weight);
 if(x.kind==='normal')x.rpe=number('rpe',0,10,.5);
 for(const k of (x.split?['leftPartial','rightPartial']:['partial']))if(patch[k]!==undefined)x[k]=number(k,0,Number.MAX_SAFE_INTEGER);if(x.split){x.left=number('left',0,Infinity);x.right=number('right',0,Infinity);x.leftFailed=!!patch.leftFailed;x.rightFailed=!!patch.rightFailed;sideReps(x)}else{x.reps=number('reps',0,Infinity);x.failed=!!patch.failed;if(x.failed)x.rpe=10}
 if(anyPartial(x))x.rpe=10;if(!valid(x))throw Error('0 RepはFまたはPが必要です');
 const next={...i,sets:i.sets.map(z=>z.id===setId?x:{...z})};
 if(hasLaterHistory(data,sessionId,itemId)){s.items=s.items.map(z=>z.id===itemId?next:z);return next;}
 delete next.nextWeights;delete next.cycleNext;
 if(next.planned&&!s.deload){const e=next.snapshot,ss=next.sets.filter(z=>z.kind==='normal'&&valid(z));if(['cycle','phased'].includes(e.plan?.method)){const week=weekStart(new Date(s.date+'T12:00:00'));const p=planHistory(data.sessions.filter(z=>z.status==='done'&&data.sessions.indexOf(z)<data.sessions.indexOf(s)).flatMap(z=>z.items.map(y=>({...y,deload:z.deload}))).filter(y=>y.exerciseId===i.exerciseId&&y.endedAt).sort((a,b)=>b.endedAt-a.endedAt),e)[0];if(p?.cycleNext?.lastWeek===week)next.cycleNext=p.cycleNext;else if(next.cycleUsed)next.cycleNext=cycleNext(next.cycleUsed,ss,next.planned,e,{week});}else {const prior=planHistory(data.sessions.filter(z=>z.status==='done'&&z!==s).flatMap(z=>z.items.map(y=>({...y,date:z.date,deload:z.deload}))).filter(y=>y.exerciseId===i.exerciseId&&y.endedAt&&y.endedAt<i.endedAt&&!y.skipped).sort((a,b)=>b.endedAt-a.endedAt),e)[0];next.nextWeights=doubleCarry(e,prior,weekStart(new Date(s.date+'T12:00:00')))??nextDouble(ss,next.planned,e)}}
 if(next.variationProgress?.length){next.variationProgress=structuredClone(next.variationProgress);finishVariationPlans(data,next,weekStart(new Date(s.date+'T12:00:00')),s.deload);}
 recalculateIntervals(s,next);s.items=s.items.map(z=>z.id===itemId?next:z);return next;
}
