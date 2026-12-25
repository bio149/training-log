// Pure planning engine; no database writes. Existing exercise records remain compatible.
export function availableWeights(e){const a=e.stack;if(!a)return null;const bases=a.values??Array.from({length:Math.min(1000,Math.floor((a.max-a.min)/a.step)+1)},(_,i)=>a.min+i*a.step);const addons=(a.addons??[]).slice(0,2);return [...new Set(bases.flatMap(b=>Array.from({length:2**addons.length},(_,mask)=>Math.round((b+addons.reduce((n,v,j)=>n+((mask>>j)&1?v:0),0))*100)/100)))].sort((a,b)=>a-b)}
export function equipmentStep(w,dir,e){if(!dir)return w;const list=availableWeights(e);if(list)return (dir>0?list.find(x=>x>w):list.findLast(x=>x<w))??w;if(e.machine==='Dumbbell'){if(dir>0)return w<10?Math.min(10,Math.floor(w)+1):10+2*(Math.floor((w-10)/2)+1);return Math.max(0,w<=10?Math.ceil(w)-1:10+2*(Math.ceil((w-10)/2)-1))}const s=Number(e.step)||2.5;return Math.max(0,Math.round((w+dir*s)*100)/100)}
export function roundWeight(w,e){const list=availableWeights(e);if(list?.length)return list.reduce((a,b)=>Math.abs(b-w)<Math.abs(a-w)?b:a);if(e.machine==='Dumbbell')return w<=10?Math.max(0,Math.round(w)):10+2*Math.round((w-10)/2);const s=Number(e.step)||2.5;return Math.max(0,Math.round(Math.round(w/s)*s*100)/100)}
export function buildPlan(e,base){const p=e.plan??{},n=p.count??3;return Array.from({length:n},(_,i)=>{let w=base;const delta=p.unit==='percent'?base*(p.delta??5)/100:(p.delta??5);if(p.structure==='ascending')w+=i*delta;if(p.structure==='descending')w-=i*delta;if(p.structure==='top'&&i)w-=delta;if(p.structure==='individual'||p.unit==='independent')w=p.weights?.[i]??base;const r=p.ranges?.[i]??[e.rangeMin,e.rangeMax];return {weight:roundWeight(w,e),min:r[0],max:r[1]}})}
export function doubleDecision(sets,plan,judge='all'){if(!plan.length||sets.length!==plan.length||sets.some((s,i)=>!Number.isInteger(s.reps)||s.reps<0||s.weight!==plan[i].weight||!Number.isInteger(plan[i].min)||!Number.isInteger(plan[i].max)||!(plan[i].min>0)||plan[i].max<plan[i].min))return 0;const chosen=judge==='first'?[0]:plan.map((_,i)=>i);if(judge==='first'?sets[0].reps<plan[0].min:sets.at(-1).reps<plan.at(-1).min)return -1;return chosen.every(i=>sets[i].reps>=plan[i].max)?1:0}
export function nextDouble(sets,plan,e){const p=e.plan??{},hold=()=>plan.map(x=>x.weight);if(p.method==='manual')return hold();const sign=p.structure==='ascending'?1:p.structure==='descending'?-1:0;const safe=weights=>p.strict&&sign&&weights.some((w,i)=>i&&sign*(w-weights[i-1])<=0)?hold():weights;if(p.independent){if(sets.length!==plan.length||sets.some((s,i)=>!Number.isInteger(s.reps)||s.reps<0||s.weight!==plan[i].weight||!Number.isInteger(plan[i].min)||!Number.isInteger(plan[i].max)||plan[i].min<=0||plan[i].max<plan[i].min))return hold();return safe(plan.map((x,i)=>equipmentStep(x.weight,doubleDecision([sets[i]],[x]),e)))}const d=doubleDecision(sets,plan,p.doubleJudge);if(!d)return hold();const first=equipmentStep(plan[0].weight,d,e);if(first===plan[0].weight)return hold();return safe(buildPlan(e,first).map(x=>x.weight))}

// Pure cycle transition. Caller commits only after a completed session.
export function cycleNext(state, sets, plan, e, context={}) {
 const p=e.plan??{}, c=p.cycle??{}, phases=c.phases??[[e.rangeMin,e.rangeMax]];
 const hold=reason=>({...state,reason});
 if(context.skip||context.deload||context.discard||context.offPlan||!context.week||state.lastWeek===context.week)return hold('hold');
 if(!plan.length||sets.length!==plan.length||sets.some((s,i)=>!Number.isInteger(s.reps)||s.reps<0||s.weight!==plan[i].weight||!(plan[i].min>0)))return hold('incomplete');
 if(p.independent){
  const children=state.children??plan.map(x=>({base:x.weight,start:x.weight}));
  if(children.length!==plan.length)return hold('incomplete');
  const proposed=children.map((child,i)=>cycleNext(child,[sets[i]],[plan[i]],{...e,plan:{...p,independent:false,cycle:{...c,...p.cycleOverrides?.[i],judge:"all"}}},context));
  const sign=p.structure==='ascending'?1:p.structure==='descending'?-1:0;
  if(proposed.some(x=>x.reason==='invalid-reset')||(p.strict&&sign&&proposed.some((x,i)=>i&&sign*(x.base-proposed[i-1].base)<=0)))return {...state,children,lastWeek:context.week,reason:'hold'};
  return {...state,children:proposed,lastWeek:context.week,reason:'independent'};
 }
 const phase=state.phase??0, base=state.base??plan[0].weight;
 const passed=(c.judge==='first'?sets.slice(0,1):sets).every((s,i)=>s.reps>=plan[i].min);
 const advance=()=>c.increment>0?roundWeight(base+c.increment,e):equipmentStep(base,1,e);
 const next={...state,lastWeek:context.week,phase,base};
 if(passed)return {...next,base:advance(),lastSuccess:base,reason:'advance'};
 if(p.method==='phased'&&phase+1<phases.length)return {...next,phase:phase+1,base:c.phaseAdvance==='increase'?advance():base,reason:'phase'};
 const basis=c.resetBasis==='success'?(state.lastSuccess??base):base;
 let reset=c.resetMode==='fixed'?c.resetValue:c.resetMode==='kg'?basis-c.resetValue:c.resetMode==='startPlus'?((state.start??base)+(c.increment??e.step??2.5)):basis*(1-(c.resetValue??10)/100);
 if(!Number.isFinite(reset)||reset<0)return hold('invalid-reset');
 reset=roundWeight(reset,e);
 return {...next,phase:0,base:reset,start:reset,lastSuccess:null,cycle:(state.cycle??1)+1,reason:'reset'};
}
export function cyclePlan(e,state){const p=e.plan??{},phase=p.cycle?.phases?.[state.phase??0];if(p.independent){const initial=buildPlan(e,state.base);return initial.map((x,i)=>{const child=state.children?.[i];const r=p.method==='phased'?(p.cycleOverrides?.[i]?.phases??p.cycle?.phases)?.[child?.phase??0]:null;return {...x,weight:child?.base??x.weight,min:r?.[0]??x.min,max:r?.[1]??x.max}})}return buildPlan(phase?{...e,rangeMin:phase[0],rangeMax:phase[1],plan:{...p,ranges:undefined}}:e,state.base)}
