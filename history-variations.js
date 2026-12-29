import {variationsFor,variationSets} from './variations.js';
import {metrics,corrected} from './core.js';
export function historyVariationView(data,item){
 const groups=variationsFor(data,item).map(v=>({id:v.id,name:v.name,sets:variationSets(data,item,v.id),notes:item.variationNotes?.find(n=>n.id===v.id)})).filter(g=>g.sets.length);
 const unassigned=variationSets(data,item,null);
 if(unassigned.length)groups.push({id:null,name:'未分類',sets:unassigned});
 const labels=new Map(groups.flatMap(g=>g.sets.map(s=>[s.id,g])));
 const sets=item.sets.map(s=>({...s,variationId:labels.get(s.id)?.id??s.variationId??null}));
 return {groups:groups.map(g=>({...g,metrics:metrics(g.sets.map(s=>({...s,variationId:g.id})),item.snapshot.multiplier)})),sets:corrected(sets),labels,metrics:metrics(sets,item.snapshot.multiplier),hasVariations:groups.some(g=>g.id!==null)};
}
