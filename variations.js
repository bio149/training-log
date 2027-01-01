// Optional metadata only. Original visits and sets remain the source of truth.
export const variationScope=i=>JSON.stringify([i.exerciseId,i.snapshot?.gym??'',i.snapshot?.machine??'']);
export function createVariation(data,item,id,name,settings={}){
 if(typeof id!=='string'||!id||typeof name!=='string'||!name.trim())throw Error('Variation ID/name');
 const rows=data.settings?.variations??[];if(rows.some(v=>v.id===id))throw Error('Duplicate variation');
 const v={id,name:name.trim(),scope:variationScope(item),settings:structuredClone(settings)};
 (data.settings??={}).variations=[...rows,v];return v;
}
export function assignVariation(data,itemId,setIds,variationId){
 const matches=data.sessions.filter(s=>s.status==='done').flatMap(s=>s.items).filter(i=>i.id===itemId);
 if(matches.length!==1)throw Error('Historical visit not unique');const item=matches[0];
 const v=data.settings?.variations?.find(v=>v.id===variationId);if(!v||v.scope!==variationScope(item))throw Error('Variation scope');
 const selected=new Set(setIds);if(!selected.size||[...selected].some(id=>!item.sets.some(s=>s.id===id&&s.completedAt!=null&&['normal','warmup'].includes(s.kind))))throw Error('Invalid set selection');
 const ids=item.sets.filter(s=>selected.has(s.id)||selected.has(s.parentId)).map(s=>s.id);
 const links=(data.settings.variationLinks??[]).filter(l=>!(l.itemId===itemId&&ids.includes(l.setId)));
 data.settings.variationLinks=[...links,...ids.map(setId=>({itemId,setId,variationId}))];
}
export function variationSets(data,item,variationId){
 const links=new Map((data.settings?.variationLinks??[]).filter(l=>l.itemId===item.id).map(l=>[l.setId,l.variationId]));
 return (item.sets??[]).filter(s=>(links.get(s.id)??s.variationId??null)===(variationId??null));
}
export function variationHistory(data,item,variationId){
 return data.sessions.filter(s=>s.status==='done').flatMap(s=>s.items.filter(i=>i.id!==item.id&&i.endedAt&&!i.skipped&&variationScope(i)===variationScope(item)).map(i=>({...variationAnalysisItem(data,i,variationId),date:s.date,deload:s.deload??i.deload}))).filter(i=>i.sets.some(s=>s.completedAt!=null)).sort((a,b)=>b.endedAt-a.endedAt);
}
export function variationsFor(data,item){return (data.settings?.variations??[]).filter(v=>v.scope===variationScope(item));}
export function renameVariation(data,item,variationId,name){const v=variationsFor(data,item).find(v=>v.id===variationId);if(!v||typeof name!=='string'||!name.trim())throw Error('Variation name');v.name=name.trim();return v;}
export function variationSelection(data,item,selected){const rows=variationsFor(data,item);return rows.find(v=>v.id===selected)??rows[0]??null;}
export function variationForAddition(item,kind,parent,selected){
 if(['drop','restpause'].includes(kind)){
  const id=parent?.variationId??null;
  if(id!==(selected??null))return {error:'親セットのバリエーションに切り替えてください'};
  return {id};
 }
 return {id:selected??null};
}
// Menu choices reference shared IDs, never copies of variation masters.
export function menuVariationPlan(data,exercise,entries){
 const allowed=variationsFor(data,{exerciseId:exercise.id,snapshot:exercise});
 const seen=new Set();return entries.map(({id,sets})=>{if(!allowed.some(v=>v.id===id)||seen.has(id)||!Number.isInteger(sets)||sets<1||sets>99)throw Error('バリエーション・予定セット数を確認してください');const plan=allowed.find(v=>v.id===id)?.settings?.plan??exercise.plan;if(plan&&(plan.grouped||plan.independent||plan.ranges||plan.cycle?.phaseRanges)&&sets!==plan.count)throw Error("重量進行設定と予定セット数を一致させてください");seen.add(id);return {id,sets};});
}
export function updateVariationSettings(data,item,id,patch){
 const v=variationsFor(data,item).find(v=>v.id===id);if(!v)throw Error('Variation scope');
 const {setup,form,rangeMin,rangeMax,rest}=patch;
 if(typeof setup!=='string'||typeof form!=='string'||!Number.isInteger(rangeMin)||!Number.isInteger(rangeMax)||rangeMin<1||rangeMax<rangeMin||!Number.isInteger(rest)||rest<1)throw Error('設定値を確認してください');
 for(const key of ['setup','form']) updateVariationNote(data,item,id,key,patch[key],Date.now());
 v.settings={...v.settings,rangeMin,rangeMax,rest};return v;
}

// Analysis projection only: do not mutate raw records or progression state.
export function variationAnalysisItem(data,item,variationId){if(!variationId)return item;const n=item.variationNotes?.find(n=>n.id===variationId);return {...item,snapshot:{...item.snapshot,setup:n?.snapshot.setup??null,form:n?.snapshot.form??null},noteConditionsKnown:!!n,noteChanges:n?.noteChanges??[],sets:variationSets(data,item,variationId).map(s=>({...s,variationId}))};}
export function variationPeriodKey(item,variationId){return variationId?JSON.stringify([...JSON.parse(variationScope(item)),variationId]):variationScope(item);}

// Per-visit plans are frozen on first use; only completed visits supply progression state.
import {buildPlan,cyclePlan,cycleNext,nextDouble} from './progression.js';
import {repeatExceptionCarry,weeklyDouble,doubleStart,doubleCarry,planHistory,cycleStart,initialPlanWeight} from './guard.js';
import {valid} from './core.js';
import {partialCompletion} from './partial-progression.js';
export function variationPartialCandidate(data,item,state,week,deload,choices){
 const sameWeek=data.sessions.some(s=>(s.items.includes(item)||state.snapshot.plan?.method!=='double'||weeklyDouble(state.snapshot))&&s.date&&s.date>=week&&s.date<new Date(Date.parse(week)+7*86400000).toISOString().slice(0,10)&&s.items.some(h=>h.id!==item.id&&h.endedAt&&!h.skipped&&variationScope(h)===variationScope(item)&&h.sets.some(x=>x.variationId===state.id&&x.kind==='normal'&&valid(x))));
 return partialCompletion(state.snapshot,state.cycleUsed,state.planned,item.sets.filter(x=>x.variationId===state.id&&x.kind==='normal'&&valid(x)),choices,{week,deload,sameWeek:sameWeek||state.importedCycleNext?.lastWeek===week});
}

export function variationPlanSnapshot(item,v){
 const e=structuredClone(item.snapshot),p=v.settings??{};
 e.rangeMin=p.rangeMin??e.rangeMin;e.rangeMax=p.rangeMax??e.rangeMax;
 for(const key of ['rest','major','minor','setup','form'])e[key]=p[key]??e[key];
 e.plan=structuredClone(p.plan??e.plan??{method:'double',structure:'straight',count:3});
 e.plan.count=item.variationPlan?.find(x=>x.id===v.id)?.sets??e.plan.count??3;
 return e;
}
// Progression ownership follows the original visit, not retrospective analysis links.
export function variationPlanHistory(data,item,v,e){
 const rows=data.sessions.filter(s=>s.status==='done').flatMap(s=>s.items.filter(h=>h.id!==item.id&&h.endedAt&&!h.skipped&&variationScope(h)===variationScope(item)).flatMap(h=>{const state=h.variationProgress?.find(x=>x.id===v.id);return state&&(state.cycleNext||state.nextWeights)?[{...h,sets:h.sets.filter(x=>x.variationId===v.id),snapshot:state.snapshot,date:s.date,planned:state.planned,nextWeights:state.nextWeights,cycleUsed:state.cycleUsed,cycleNext:state.cycleNext,deload:s.deload??h.deload}]:[];})).sort((a,b)=>b.endedAt-a.endedAt);
 return planHistory(rows,e);
}
// Explicit import into the current visit only, before any plan or set exists.
export function legacyCycleCandidates(data,item,v){
 const e=variationPlanSnapshot(item,v);if(!['cycle','phased'].includes(e.plan.method))return [];
 return planHistory(data.sessions.filter(s=>s.status==='done'&&!s.deload).flatMap(s=>s.items.filter(h=>h.id!==item.id&&h.endedAt&&!h.skipped&&variationScope(h)===variationScope(item)&&h.cycleNext&&h.cycleUsed&&!h.variationProgress?.length).map(h=>({...h,date:s.date}))),e).sort((a,b)=>b.endedAt-a.endedAt);
}
export function importLegacyCycle(data,item,v,sourceId,week){
 if(item.variationProgress?.some(x=>x.id===v.id)||variationSets(data,item,v.id).length||variationPlanHistory(data,item,v,variationPlanSnapshot(item,v)).length)throw Error('既存の進行状態があります');
 const h=legacyCycleCandidates(data,item,v).find(x=>x.id===sourceId);if(!h)throw Error('互換性のある旧Cycleがありません');
 const snapshot=variationPlanSnapshot(item,v),cycleUsed=structuredClone(cycleStart(h,week,0));if(!cycleUsed)throw Error('進行状態がありません');
 const state={id:v.id,snapshot,cycleUsed,planned:cyclePlan(snapshot,cycleUsed)};
 // Preserve the already-consumed week when importing during that week.
 if(h.cycleNext.lastWeek===week)state.importedCycleNext=structuredClone(h.cycleNext);
 prepareVariationNotes(data,item,v.id);(item.variationProgress??=[]).push(state);return state;
}
export function prepareVariationPlan(data,item,v,week){
 prepareVariationNotes(data,item,v.id);
 item.variationProgress??=[];let state=item.variationProgress.find(x=>x.id===v.id);if(state)return state;
 const snapshot=variationPlanSnapshot(item,v),history=variationHistory(data,item,v.id),p=variationPlanHistory(data,item,v,snapshot)[0],base=initialPlanWeight(snapshot,p,history);
 state={id:v.id,snapshot};
 if(['cycle','phased'].includes(snapshot.plan.method)){state.cycleUsed=cycleStart(p,week,base);state.planned=state.cycleUsed?cyclePlan(snapshot,state.cycleUsed):buildPlan(snapshot,base);}
 else{state.planned=buildPlan(snapshot,base);const weights=doubleStart(snapshot,p,week);if(weights?.length===state.planned.length)state.planned=state.planned.map((x,j)=>({...x,weight:weights[j]>0||base===0?weights[j]:x.weight}));}
 item.variationProgress.push(state);return state;
}
export function finishVariationPlans(data,item,week,deload,choicesById={}){for(const state of item.variationProgress??[]){delete state.partialIncrease;delete state.nextWeights;delete state.cycleNext;if(deload)continue;const v={id:state.id},e=state.snapshot,p=variationPlanHistory(data,item,v,e)[0],sets=item.sets.filter(x=>x.variationId===v.id&&x.kind==='normal'&&valid(x));if(!sets.length)continue;if(['cycle','phased'].includes(e.plan.method)){if(state.importedCycleNext?.lastWeek===week)state.cycleNext=structuredClone(state.importedCycleNext);else if(p?.cycleNext?.lastWeek===week)state.cycleNext=structuredClone(p.cycleNext);else if(state.cycleUsed)state.cycleNext=cycleNext(state.cycleUsed,sets,state.planned,e,{week});}else state.nextWeights=doubleCarry(e,p,week)??nextDouble(sets,state.planned,e);const result=variationPartialCandidate(data,item,state,week,deload,choicesById[state.id]);if(result){if(result.cycleNext)state.cycleNext=result.cycleNext;else state.nextWeights=result.nextWeights;state.partialIncrease={choices:result.choices,weights:result.weights};}else repeatExceptionCarry(data.sessions.find(s=>s.items.includes(item)),item,state);}}

import {updateNote} from './notes.js';
export function prepareVariationNotes(data,item,id){
 const v=variationsFor(data,item).find(v=>v.id===id);if(!v)throw Error('Variation scope');
 item.variationNotes??=[];let n=item.variationNotes.find(n=>n.id===id);
 if(!n){n={id,snapshot:{setup:v.settings?.setup??item.snapshot.setup??'',form:v.settings?.form??item.snapshot.form??''},noteChanges:[]};item.variationNotes.push(n);}return n;
}
export function updateVariationNote(data,item,id,key,value,now){
 const n=prepareVariationNotes(data,item,id),v=variationsFor(data,item).find(v=>v.id===id);
 return updateNote(v.settings,{snapshot:n.snapshot,noteChanges:n.noteChanges,sets:variationSets(data,item,id)},key,value,now);
}

// Current settings and frozen visit plan are intentionally distinct.
export function variationPlanDisplay(item,v){
 const current=variationPlanSnapshot(item,v),state=item.variationProgress?.find(x=>x.id===v.id);
 return {rangeMin:current.rangeMin,rangeMax:current.rangeMax,method:current.plan.method??'double',phases:current.plan.method==='phased'?current.plan.cycle?.phases??[]:[],frozen:!!state,changed:!!state&&(JSON.stringify(state.snapshot.plan)!==JSON.stringify(current.plan)||state.snapshot.rangeMin!==current.rangeMin||state.snapshot.rangeMax!==current.rangeMax)};
}
