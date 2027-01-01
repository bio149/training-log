import {equipmentStep} from './progression.js';
// Derive the proposal from completed normal sets; never mutate the original plan.
export function adjustedWeight(e,plan,rows){
 const sets=rows.filter(x=>x.kind==='normal'), index=sets.length, target=plan?.[index];
 if(!target||e.plan?.method!=='double'||e.plan.autoReduction==='off')return null;
 let misses=0;
 for(let j=0;j<index;j++){
  const s=sets[j],p=plan[j];
  if(p&&s.completedAt!=null&&Number.isInteger(s.reps)&&s.reps<p.min&&(e.plan.autoReduction!=='next'||j===index-1))misses++;
 }
 let weight=target.weight;
 for(let j=0;j<misses;j++)weight=equipmentStep(weight,-1,e);
 return weight<target.weight?weight:null;
}
