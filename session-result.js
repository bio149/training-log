import {categoryCatalog,hierarchyCounts} from './categories.js';
import {metrics,valid} from './core.js';
import {sessionElapsed} from './session.js';
import {setTarget} from './targets.js';
import {historyVariationView} from './history-variations.js';
// Derived only from saved records; never mutate or persist a summary.
export function sessionResult(data,s){
 if(!s||s.status!=='done')return null;
 const out={date:s.date,elapsed:sessionElapsed(s,s.endedAt),count:s.items.length,completed:0,skipped:0,n:0,sp:0,er:0,total:0,rows:[],muscles:[]};
 const muscles=new Map();
 for(const i of s.items){if(i.skipped||i.status==='skip'){out.skipped++;continue}if(!i.endedAt)continue;out.completed++;
 const h=historyVariationView(data,i),m=h.metrics;
 for(const k of ['n','sp','er','total'])out[k]+=m[k];
 for(const z of h.sets){if(z.kind!=='normal'||!valid(z))continue;const t=setTarget(i,z),key=JSON.stringify([t.major||'未分類',t.minor]);muscles.set(key,(muscles.get(key)||0)+1)}
 out.rows.push({name:i.snapshot.name,metrics:m,weights:i.nextWeights??null,groups:h.hasVariations?h.groups.map(g=>({name:g.name,metrics:g.metrics,weights:i.variationProgress?.find(v=>v.id===g.id)?.nextWeights??null})):[]});
 }
 out.muscles=hierarchyCounts([...muscles].map(([key,n])=>{const [major,minor]=JSON.parse(key);return {major,minor,n}}),categoryCatalog(data)).map(r=>({name:r.path.join(' · '),n:r.n}));return out;
}
