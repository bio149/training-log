import {validatePlanExtensions,validateProgression} from './plan-settings.js';
import {validNoteChanges} from './notes.js';
// Validate optional schema-1 additions without rewriting legacy records.
export function validateVariations(d,fail){
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x), str=x=>typeof x==='string'&&!!x.trim(), pos=x=>Number.isSafeInteger(x)&&x>0, weight=x=>Number.isFinite(x)&&x>=0;
 const check=(ok,label)=>{if(!ok)fail('バリエーション '+label)};
 const rows=(x,label)=>{check(Array.isArray(x),label);return x};
 const masters=new Map();
 for(const v of rows(d.settings.variations??[],'登録')){check(obj(v)&&str(v.id)&&str(v.name)&&!masters.has(v.id)&&obj(v.settings),'登録');let scope;try{scope=JSON.parse(v.scope)}catch{}check(Array.isArray(scope)&&scope.length===3&&scope.every(x=>typeof x==='string'),'範囲');masters.set(v.id,v);const p=v.settings;for(const k of ['setup','form','major','minor'])if(p[k]!==undefined)check(typeof p[k]==='string',k);for(const k of ['rangeMin','rangeMax','rest'])if(p[k]!==undefined)check(pos(p[k]),k);if(p.rangeMin!==undefined&&p.rangeMax!==undefined)check(p.rangeMin<=p.rangeMax,'Rep Range');if(p.plan!==undefined)check(obj(p.plan)&&['double','cycle','phased','manual'].includes(p.plan.method),'進行方式');validatePlanExtensions(p.plan,fail);}
 const scope=i=>JSON.stringify([i.exerciseId,i.snapshot?.gym??'',i.snapshot?.machine??'']);
 const ref=(id,i)=>check(masters.has(id)&&(!i||masters.get(id).scope===scope(i)),'参照');
 const plan=(p,i)=>{const seen=new Set();for(const x of rows(p,'予定')){check(obj(x)&&pos(x.sets)&&x.sets<=99&&!seen.has(x.id),'予定');ref(x.id,i);seen.add(x.id)}};
 for(const m of d.menus)if(m.variationPlans!==undefined){check(Array.isArray(m.variationPlans)&&m.variationPlans.length===m.exerciseIds.length,'メニュー予定');m.variationPlans.forEach(p=>plan(p));}
 const items=new Map();for(const s of d.sessions)for(const i of s.items){if(!items.has(i.id))items.set(i.id,[]);items.get(i.id).push({s,i});if(i.selectedVariationId!=null)ref(i.selectedVariationId,i);if(i.variationPlan!==undefined)plan(i.variationPlan,i);
 for(const x of i.sets){if(x.variationId!=null)ref(x.variationId,i);if(x.target!==undefined){const t=x.target;check(obj(t)&&str(t.major)&&typeof t.minor==='string'&&pos(t.rest),'ターゲット');}if(x.parentId){const p=i.sets.find(p=>p.id===x.parentId);if(p)check((p.variationId??null)===(x.variationId??null),'親セット所属');}}
 for(const k of ['variationNotes','variationProgress']){const seen=new Set();for(const x of rows(i[k]??[],k)){check(obj(x)&&!seen.has(x.id)&&obj(x.snapshot),k);ref(x.id,i);seen.add(x.id);if(k==='variationNotes')check(typeof x.snapshot.setup==='string'&&typeof x.snapshot.form==='string'&&validNoteChanges(x.noteChanges),k);else{validatePlanExtensions(x.snapshot.plan,fail);validateProgression(x,fail);check(obj(x.snapshot.plan)&&Array.isArray(x.planned)&&x.planned.every(p=>obj(p)&&weight(p.weight)),k);if(x.nextWeights!==undefined)check(Array.isArray(x.nextWeights)&&x.nextWeights.length===x.planned.length&&x.nextWeights.every(weight),k);}}}}
 const seen=new Set();for(const l of rows(d.settings.variationLinks??[],'履歴リンク')){check(obj(l)&&str(l.itemId)&&str(l.setId),'履歴リンク');ref(l.variationId);const key=JSON.stringify([l.itemId,l.setId]);check(!seen.has(key),'重複リンク');seen.add(key);const found=items.get(l.itemId);if(!found)continue; // deletion/undo can leave inert links; retain them losslessly
 check(found.length===1&&found[0].s.status==='done','履歴リンク');ref(l.variationId,found[0].i);}
}
