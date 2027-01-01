import {nextDouble,cycleNext,cyclePlan,progressionGroups} from './progression.js';
import {valid} from './core.js';
// Read-only projection. The actual progression engine remains authoritative.
export function nextWeightView(e,plan,sets,state,context={}){
 if(!plan?.length)return null;
 const p=e.plan??{},cycle=['cycle','phased'].includes(p.method),groups=progressionGroups(p,plan.length)??(p.independent?plan.map((_,i)=>[i]):[plan.map((_,i)=>i)]);
 const normal=sets.filter(s=>s.kind==='normal'),done=normal.filter(valid),off=done.some((s,i)=>!plan[i]||s.weight!==plan[i].weight),complete=done.length===plan.length&&!off;
 const rows=groups.map((indices,j)=>{const judge=p.independent?'all':p.groupJudges?.[j]||(cycle?p.cycle?.judge:p.doubleJudge)||'all';return {indices,judge,targets:indices.map((i,k)=>({i,required:cycle?plan[i].min:plan[i].max,minimum:plan[i].min,judged:judge!=='first'||k===0,reps:done[i]?.reps??null}))}});
 let reason=context.deload?'deload':context.weeklyCarry?'same-week':context.week&&(context.prior?.lastWeek===context.week||state?.lastWeek===context.week)&&cycle?'same-week':p.method==='manual'?'manual':off?'off-plan':!complete?'incomplete':cycle&&!state?'no-state':'ready';
 // Hypothetical outcomes use the same engine, not a second progression formula.
 let scenarios=null;
 if(!['deload','same-week','manual','off-plan','no-state'].includes(reason)&&(!cycle||state)){
  const project=(pass,indices=null)=>{const sample=plan.map((x,i)=>({weight:x.weight,reps:(indices?indices.includes(i)===pass:pass)?(cycle?x.min:x.max):Math.max(0,x.min-1)}));if(cycle){const r=cycleNext(state,sample,plan,e,{week:context.week});return {reason:r.reason,plan:cyclePlan(e,r),result:r};}return {reason:pass?'advance':'decrease',plan:nextDouble(sample,plan,e).map((weight,i)=>({...plan[i],weight}))};};
  scenarios={pass:project(true),fail:project(false),mixed:groups.length>1?groups.map(indices=>({indices,pass:project(true,indices),fail:project(false,indices)})):[]};
 }
 let next=null,result=null;
 if(reason==='same-week'&&context.weeklyCarry)next=plan.map((x,i)=>({...x,weight:context.weeklyCarry[i]}));
 if(cycle&&reason==='same-week'&&context.prior?.lastWeek===context.week){result=structuredClone(context.prior);next=cyclePlan(e,result);}
 if(reason==='ready'){if(cycle){result=cycleNext(state,done,plan,e,{week:context.week});next=cyclePlan(e,result);reason=result.reason;}else next=nextDouble(done,plan,e).map((weight,i)=>({...plan[i],weight}));}
 return {rows,reason,next,result,cycle,scenarios};
}
