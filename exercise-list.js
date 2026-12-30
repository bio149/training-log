export function exerciseGroups(exercises,{query='',gym='',includeArchived=[],order=[]}={}){
 const q=query.trim().toLocaleLowerCase(), groups=new Map();
 for(const e of exercises){if(e.archived&&!includeArchived.includes(e.id))continue;if(gym&&e.gym!==gym)continue;if(q&&![e.name,e.gym,e.machine,e.major,e.minor].join(' ').toLocaleLowerCase().includes(q))continue;
 const major=e.major||'Uncategorized';if(!groups.has(major))groups.set(major,[]);groups.get(major).push(e);}
 return [...groups].sort(([a],[b])=>categoryCompare(a,b,order)).map(([major,rows])=>({major,rows:rows.sort((a,b)=>String(a.minor??'').localeCompare(String(b.minor??''))||String(a.name).localeCompare(String(b.name)))}));
}

export function categoryCompare(a,b,order=[]){const x=order.indexOf(a),y=order.indexOf(b);return (x<0?Infinity:x)===(y<0?Infinity:y)?a.localeCompare(b):x<0?1:y<0?-1:x-y;}
export function moveCategory(order,categories,name,delta){const all=[...new Set([...order,...categories])];const i=all.indexOf(name),j=i+delta;if(i<0||j<0||j>=all.length||![-1,1].includes(delta))return all;[all[i],all[j]]=[all[j],all[i]];return all;}
