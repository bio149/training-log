// Frozen per-set targets. Legacy records retain the visit's original target.
export function setTarget(item,set){const parent=set.parentId?item.sets.find(x=>x.id===set.parentId):null;return parent?.target??set.target??{major:item.snapshot?.major,minor:item.snapshot?.minor,rest:item.snapshot?.rest};}
export function variationTarget(item,v){const p=v?.settings??{},e=item.snapshot;return {major:p.major??e.major,minor:p.minor??e.minor,rest:p.rest??e.rest};}
export function targetGroups(item){const groups=new Map();for(const set of item.sets){const t=setTarget(item,set),key=JSON.stringify([t.major,t.minor,set.variationId??null]);if(!groups.has(key))groups.set(key,{...item,snapshot:{...item.snapshot,...t},sets:[]});groups.get(key).sets.push(set);}return [...groups.values()];}
