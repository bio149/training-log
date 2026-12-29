// Progression uses completed, non-deload records only; historical snapshots are immutable.
export function planHistory(rows,e){return rows.filter(x=>!x.deload&&JSON.stringify(x.snapshot?.plan??null)===JSON.stringify(e.plan??null)&&JSON.stringify(x.snapshot?.stack??null)===JSON.stringify(e.stack??null)&&x.snapshot?.step===e.step&&x.snapshot?.rangeMin===e.rangeMin&&x.snapshot?.rangeMax===e.rangeMax)}
export function cycleStart(previous,week,base){const next=previous?.cycleNext;if(!next)return {base,start:base};if(next.lastWeek===week)return previous.cycleUsed??null;return next}
export function invalidateResult(i){i.endedAt=null;delete i.nextWeights;delete i.cycleNext;for(const p of i.variationProgress??[]){delete p.nextWeights;delete p.cycleNext}}

// A zero default is treated as unset when a positive historical working weight exists.
export function initialPlanWeight(e,compatible,history=[]){
 const weight=row=>row?.sets?.find(x=>x.kind==='normal'&&x.completedAt!=null&&Number.isFinite(x.weight)&&x.weight>0&&Number.isFinite(x.reps)&&(x.reps>0||x.failed))?.weight;
 return weight(compatible)??(e.plan?.start>0?e.plan.start:undefined)??history.filter(x=>!x.deload).map(weight).find(x=>x!=null)??0;
}
