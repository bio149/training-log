import {weekStart} from './core.js';
import {buildPlan,cyclePlan,progressionGroups} from './progression.js';
function planSignature(p){if(!p)return JSON.stringify(null);const {rangeIds,updateFrequency,autoReduction,...rest}=p;return JSON.stringify(rest)}
// Progression uses completed, non-deload records only; historical snapshots are immutable.
export function planHistory(rows,e){return rows.filter(x=>!x.deload&&planSignature(x.snapshot?.plan)===planSignature(e.plan)&&JSON.stringify(x.snapshot?.stack??null)===JSON.stringify(e.stack??null)&&x.snapshot?.step===e.step&&x.snapshot?.rangeMin===e.rangeMin&&x.snapshot?.rangeMax===e.rangeMax)}
// Weekly DP repeats the first visit's plan and carries its decision forward.
export function weeklyDouble(e){return e.plan?.method==='double'&&e.plan.updateFrequency==='week'}
export function sameWeekDouble(e,previous,week){return weeklyDouble(e)&&!!previous?.date&&weekStart(new Date(previous.date+'T12:00:00'))===week&&Array.isArray(previous.planned)&&previous.planned.length===e.plan.count&&Array.isArray(previous.nextWeights)&&previous.nextWeights.length===e.plan.count}
export function doubleCarry(e,previous,week){return sameWeekDouble(e,previous,week)?previous.nextWeights.slice():null}
export function doubleStart(e,previous,week){return sameWeekDouble(e,previous,week)?previous.planned.map(x=>x.weight):previous?.nextWeights}
export function cycleStart(previous,week,base){const next=previous?.cycleNext;if(!next)return {base,start:base};if(next.lastWeek===week)return previous.cycleUsed??null;return next}
export function invalidateResult(i){i.endedAt=null;delete i.partialIncrease;delete i.nextWeights;delete i.cycleNext;for(const p of i.variationProgress??[]){delete p.partialIncrease;delete p.nextWeights;delete p.cycleNext}}

// A zero default is treated as unset when a positive historical working weight exists.
export function initialPlanWeight(e,compatible,history=[]){
 const weight=row=>row?.sets?.find(x=>x.kind==='normal'&&x.completedAt!=null&&Number.isFinite(x.weight)&&x.weight>0&&Number.isFinite(x.reps)&&(x.reps>0||x.failed))?.weight;
 return weight(compatible)??(e.plan?.start>0?e.plan.start:undefined)??history.filter(x=>!x.deload).map(weight).find(x=>x!=null)??0;
}

// Explicit migration seed, scoped to the exact new plan and equipment.
export function migrationKey(e){return JSON.stringify([e.gym??'',e.machine??'',e.step,e.stack??null,e.rangeMin,e.rangeMax,JSON.parse(planSignature(e.plan))]);}
export function migrationCandidate(e,history){
 const p=e.plan??{};if(!p.grouped||!(p.groupIds?.length===p.count||['top','ascendingStraight'].includes(p.structure))||!['double','cycle','phased'].includes(p.method))return null;
 const row=history.find(x=>!x.deload);if(!row)return null;
 const sets=row.sets.filter(x=>x.kind==='normal');if(sets.length!==p.count||sets.some(x=>x.variationId||x.completedAt==null||!Number.isFinite(x.weight)||x.weight<=0||!Number.isInteger(x.reps)||x.reps<0))return null;
 return {key:migrationKey(e),source:row.id,at:row.endedAt,weights:sets.map(x=>x.weight)};
}
export function migrationSeed(e,history){const m=e.migrationSeed;if(!m||m.key!==migrationKey(e)||!Array.isArray(m.weights)||m.weights.length!==e.plan.count||m.weights.some(w=>!Number.isFinite(w)||w<=0))return null;const latest=history.find(x=>!x.deload);const sets=latest?.sets?.filter(x=>x.kind==='normal');return latest?.id===m.source&&sets?.length===m.weights.length&&sets.every((x,i)=>x.completedAt!=null&&x.weight===m.weights[i]&&Number.isInteger(x.reps)&&x.reps>=0&&!x.variationId)?m.weights.slice():null;}

// Shared initialization for preview and first set; preview uses a detached item.
export function initializePlan(i,history,week,deload=false){if(!i.snapshot.plan||i.planned)return;const e=i.snapshot,p=planHistory(history,e)[0];const base=initialPlanWeight(e,p,history);const seed=!deload?migrationSeed(e,history):null;const prior=seed?null:p;const cyc=['cycle','phased'].includes(e.plan.method);if(cyc){i.cycleUsed=seed?{base:seed[0],start:seed[0],groupStates:progressionGroups(e.plan,seed.length).map(g=>({base:seed[g[0]],start:seed[g[0]],weights:g.map(j=>seed[j])}))}:cycleStart(prior,week,base);if(i.cycleUsed)i.planned=cyclePlan(e,i.cycleUsed);else i.planned=buildPlan(e,p?.sets.find(x=>x.kind==='normal')?.weight??base)}else{i.planned=buildPlan(e,base);if(seed)i.planned=i.planned.map((x,j)=>({...x,weight:seed[j]}));const weights=doubleStart(e,prior,week);if(weights?.length===i.planned.length)i.planned=i.planned.map((x,j)=>({...x,weight:weights[j]>0||base===0?weights[j]:x.weight}))}}

// Preserve an explicit exception decision across compatible repeats in this session.
// Do not mark the repeat as having independently approved an exception.
export function repeatExceptionCarry(session,item,state=item){
 if(!session||session.deload)return false;
 const e=state.snapshot, variation=state!==item;
 const rows=session.items.filter(h=>h.id!==item.id&&h.endedAt&&!h.skipped&&h.exerciseId===item.exerciseId&&['gym','machine'].every(k=>(h.snapshot?.[k]??'')===(item.snapshot?.[k]??''))).flatMap(h=>{
 const p=variation?h.variationProgress?.find(v=>v.id===state.id):!h.variationProgress?.length?h:null;
 return p?.partialIncrease?[{...p,endedAt:h.endedAt}]:[];
 }).sort((a,b)=>b.endedAt-a.endedAt);
 const prior=planHistory(rows,e)[0];if(!prior||!state.planned?.length||prior.planned?.length!==state.planned.length||!prior.planned.every((x,j)=>x.weight===state.planned[j].weight&&x.min===state.planned[j].min&&x.max===state.planned[j].max))return false;
 if(['cycle','phased'].includes(e.plan.method)&&prior.cycleNext){state.cycleNext=structuredClone(prior.cycleNext);return true;}
 if(e.plan.method==='double'&&prior.nextWeights?.length===state.planned.length){state.nextWeights=prior.nextWeights.slice();return true;}
 return false;
}
