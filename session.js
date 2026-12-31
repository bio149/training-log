import {weekStart} from './core.js';
export function makeSession(menu,exercises,id,date,now){return {id:id(),date,startedAt:now,trainingStartedAt:null,status:'active',menuId:menu?.id??null,items:(menu?.exerciseIds??[]).map((k,j)=>({e:exercises.find(e=>e.id===k&&!e.archived),j})).filter(x=>x.e).map(({e,j})=>({id:id(),exerciseId:e.id,snapshot:structuredClone(e),sets:[],startedAt:null,endedAt:null,...(menu?.variationPlans?.[j]?.length?{variationPlan:structuredClone(menu.variationPlans[j]),selectedVariationId:menu.variationPlans[j][0].id}:{})}))}}
export function nextItem(s,i){return s.items.slice(s.items.indexOf(i)+1).find(x=>!x.endedAt&&!x.skipped)??null}
export function streak(sessions,menuId,date=new Date()){const weeks=new Set(sessions.filter(s=>s.menuId===menuId&&s.status==='done'&&s.items.some(i=>i.endedAt&&!i.skipped&&i.sets.some(x=>x.completedAt!=null&&x.kind==='normal'))).map(s=>weekStart(new Date(s.date+'T12:00:00'))));const d=new Date(date);if(!weeks.has(weekStart(d)))d.setDate(d.getDate()-7);let n=0;while(weeks.has(weekStart(d))){n++;d.setDate(d.getDate()-7)}return n}

// Wall-clock timestamps remain immutable; subtract overlapping explicit pauses.
export function activeElapsed(s,start,end){if(start==null||end==null)return 0;let total=Math.max(0,end-start);for(const p of s.pauses??[]){total-=Math.max(0,Math.min(end,p.end??end)-Math.max(start,p.start))}return Math.max(0,total)}
export function pauseSession(s,now,itemId){if(s.status!=='active'||s.pausedAt!=null)return false;s.pauses??=[];s.pauses.push({start:now,end:null});s.pausedAt=now;s.pausedItemId=itemId??null;return true}
export function resumeSession(s,now){if(s.pausedAt==null)return false;const p=s.pauses?.at(-1);if(!p||p.end!=null||now<p.start)return false;p.end=now;s.pausedAt=null;return true}

// Old sessions retain their original timing semantics.
export function beginTraining(s,now){if(s.trainingStartedAt===null)s.trainingStartedAt=now;}
export function sessionElapsed(s,now){const start=s.trainingStartedAt===undefined?s.startedAt:s.trainingStartedAt;return start==null?null:activeElapsed(s,start,s.endedAt??s.pausedAt??now);}
export function finalExercise(s,i){return s.items.includes(i)&&!i.endedAt&&!i.skipped&&s.items.every(x=>x===i||x.endedAt||x.skipped);}
