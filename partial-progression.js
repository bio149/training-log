import {progressionGroups,equipmentStep,buildPlan,cyclePlan,roundWeight} from './progression.js';
// Only evaluate completed prefix sets; never manufacture repetitions or records.
export function partialIncreaseGroups(e,plan,sets){
 const p=e.plan??{};
 if(!['double','cycle','phased'].includes(p.method)||!sets.length||sets.length>=plan.length||sets.some((s,i)=>s.weight!==plan[i].weight||!Number.isInteger(s.reps)||s.reps<0))return [];
 const groups=progressionGroups(p,plan.length)??(p.independent?plan.map((_,i)=>[i]):[plan.map((_,i)=>i)]);
 return groups.map((indices,j)=>{
 const done=indices.filter(i=>i<sets.length),judge=p.independent?'all':p.groupJudges?.[j]??(p.method==='double'?p.doubleJudge:p.cycleOverrides?.[j]?.judge??p.cycle?.judge)??'all';
 const judged=judge==='first'?done.slice(0,1):done;
 return {indices,done,judge,eligible:done.length>0,passed:judged.length>0&&judged.every(i=>Number.isInteger(plan[i].min)&&Number.isInteger(plan[i].max)&&plan[i].min>0&&plan[i].max>=plan[i].min&&sets[i].reps>=(p.method==='double'?plan[i].max:plan[i].min))};
 });
}

// Preview/commit candidate, without changing the source sets or progression state.
export function partialDoubleNext(e,plan,sets,choices,context={}){
 const hold=plan.map(x=>x.weight),p=e.plan??{};
 if(p.method!=='double'||context.deload||context.sameWeek||context.skip||context.discard)return hold;
 const groups=partialIncreaseGroups(e,plan,sets);
 const selected=groups.map((g,j)=>g.eligible&&(choices?.[j]==='force'||(choices?.[j]==='conditional'&&g.passed)));
 if(!selected.some(Boolean))return hold;
 let weights=[...hold];
 if(!p.grouped&&!p.independent){const base=equipmentStep(hold[0],1,e);if(base===hold[0])return hold;weights=buildPlan(e,base).map(x=>x.weight);}
 else groups.forEach((g,j)=>{if(selected[j])g.indices.forEach(i=>weights[i]=equipmentStep(hold[i],1,e));});
 const sign=p.structure==='ascending'?1:p.structure==='descending'?-1:0;
 if(weights.some((w,i)=>!Number.isFinite(w)||w<hold[i])||(p.strict&&sign&&weights.some((w,i)=>i&&sign*(w-weights[i-1])<=0)))return hold;
 return weights;
}

// Explicit increase only: preserve phase, start, and unselected child states.
// null means no exception can be committed; caller retains ordinary result.
export function partialCycleNext(e,state,plan,sets,choices,context={}){
 const p=e.plan??{},week=context.week;
 if(!['cycle','phased'].includes(p.method)||!state||!week||state.lastWeek===week||context.sameWeek||context.deload||context.skip||context.discard||context.offPlan)return null;
 const groups=partialIncreaseGroups(e,plan,sets);
 if(!groups.length||!Number.isFinite(state.base))return null;
 const original=cyclePlan(e,state);
 if(original.length!==plan.length||original.some((x,i)=>x.weight!==plan[i].weight||x.min!==plan[i].min||x.max!==plan[i].max))return null;
 const next=structuredClone(state);
 let changed=false;
 for(const [j,g] of groups.entries()){
  if(!g.eligible||!(choices?.[j]==='force'||(choices?.[j]==='conditional'&&g.passed)))continue;
  const child=p.grouped?next.groupStates?.[j]:p.independent?next.children?.[j]:next;
  if(!child||!Number.isFinite(child.base)||child.lastWeek===week)continue;
  const c={...p.cycle,...((p.grouped||p.independent)?p.cycleOverrides?.[j]:{})};
  const base=child.base,advanced=c.increment>0?roundWeight(base+c.increment,e):equipmentStep(base,1,e);
  if(!Number.isFinite(advanced)||advanced<=base)continue;
  if(p.grouped)child.weights=g.indices.map(i=>roundWeight(plan[i].weight+advanced-base,e));
  Object.assign(child,{base:advanced,lastWeek:week,lastSuccess:base,reason:'advance'});
  changed=true;
 }
 if(!changed)return null;
 const proposed=cyclePlan(e,next),sign=p.structure==='ascending'?1:p.structure==='descending'?-1:0;
 if(proposed.some((x,i)=>!Number.isFinite(x.weight)||x.weight<plan[i].weight||x.min!==plan[i].min||x.max!==plan[i].max)||!proposed.some((x,i)=>x.weight>plan[i].weight)||(p.strict&&sign&&proposed.some((x,i)=>i&&sign*(x.weight-proposed[i-1].weight)<=0)))return null;
 return {...next,lastWeek:week,reason:'partial-advance'};
}

// Build a detached candidate for the completion UI; no write until confirmed.
export function partialCompletion(e,state,plan,sets,choices,context={}){
 if(!plan?.length||context.sameWeek||context.deload||context.skip||context.discard)return null;
 const groups=partialIncreaseGroups(e,plan,sets);
 if(!groups.length)return null;
 const cycle=['cycle','phased'].includes(e.plan?.method);
 const cycleNext=cycle?partialCycleNext(e,state,plan,sets,choices,context):null;
 const weights=cycle?(cycleNext?cyclePlan(e,cycleNext).map(x=>x.weight):null):partialDoubleNext(e,plan,sets,choices,context);
 if(!weights?.some((w,i)=>w>plan[i].weight))return null;
 return {weights,...(cycle?{cycleNext}:{nextWeights:weights}),choices:groups.map((g,j)=>g.indices.some(i=>weights[i]>plan[i].weight)?choices[j]:'hold')};
}
