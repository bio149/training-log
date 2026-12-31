// Exact legacy alias only. Never merge distinct variation identities or PB periods.
export function normalizeMachines(source){
 const next=structuredClone(source);let changed=false;
 const key=(raw,index)=>{try{const a=JSON.parse(raw);if(Array.isArray(a)&&['Machine','Cable'].includes(a[index])){a[index]='Selectorized';return JSON.stringify(a)}}catch{}return raw};
 const equipment=e=>{if(!e)return;if(['Machine','Cable'].includes(e.machine)){e.machine='Selectorized';changed=true}if(e.migrationSeed?.key){const k=key(e.migrationSeed.key,1);if(k!==e.migrationSeed.key){e.migrationSeed.key=k;changed=true}}};
 for(const e of next.exercises??[])equipment(e);
 for(const s of next.sessions??[])for(const i of s.items??[]){equipment(i.snapshot);for(const v of i.variationProgress??[])equipment(v.snapshot)}
 const settings=next.settings??{};
 const scopes=new Map();for(const v of settings.variations??[]){const k=key(v.scope,2);const identity=JSON.stringify([k,v.name]);if(scopes.has(identity)&&scopes.get(identity)!==v.scope)throw Error('Machine統一：同名Variationが重複しています。自動統合しません。');scopes.set(identity,v.scope);if(k!==v.scope){v.scope=k;changed=true}}
 if(settings.comparisonPeriods){const periods=Object.create(null);for(const [raw,value] of Object.entries(settings.comparisonPeriods)){const k=key(raw,2);if(Object.hasOwn(periods,k)&&periods[k]!==value)throw Error('Machine統一：PB比較期間が重複しています。自動統合しません。');periods[k]=value;if(k!==raw)changed=true}settings.comparisonPeriods=periods}
 return changed?next:source;
}
