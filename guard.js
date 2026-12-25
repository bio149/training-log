// Progression uses completed, non-deload records only; historical snapshots are immutable.
export function planHistory(rows,e){return rows.filter(x=>!x.deload&&JSON.stringify(x.snapshot?.plan??null)===JSON.stringify(e.plan??null)&&JSON.stringify(x.snapshot?.stack??null)===JSON.stringify(e.stack??null)&&x.snapshot?.step===e.step&&x.snapshot?.rangeMin===e.rangeMin&&x.snapshot?.rangeMax===e.rangeMax)}
export function cycleStart(previous,week,base){const next=previous?.cycleNext;if(!next)return {base,start:base};if(next.lastWeek===week)return previous.cycleUsed??null;return next}
export function invalidateResult(i){i.endedAt=null;delete i.nextWeights;delete i.cycleNext}
