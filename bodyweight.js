// Calendar arithmetic in UTC prevents DST from changing week boundaries.
const day=86400000;
export function weekKey(date){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10)}
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const stamp=s=>Date.parse(s+'T00:00:00Z');
export function weightStats(records,asOf){
 const rows=records.filter(r=>r.date<=asOf&&Number.isFinite(r.weight)&&r.weight>0).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const groups=new Map();for(const r of rows){const k=weekKey(r.date);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r.weight)}
 const weeks=[...groups].map(([date,a])=>({date,mean:mean(a),count:a.length}));
 for(const w of weeks){const a=weeks.filter(x=>stamp(x.date)<=stamp(w.date)&&stamp(x.date)>stamp(w.date)-28*day);w.moving=a.length===4?mean(a.map(x=>x.mean)):null;}
 const key=weekKey(asOf), current=weeks.find(w=>w.date===key),previous=weeks.find(w=>stamp(w.date)===stamp(key)-7*day);
 const anchor=current?.date??weeks.at(-1)?.date??key;
 const recent=weeks.filter(w=>stamp(w.date)>stamp(anchor)-28*day);let slope=null;
 if(recent.length===4){const y=recent.map(w=>w.mean),m=mean(y);slope=y.reduce((s,v,i)=>s+(i-1.5)*(v-m),0)/5;}
 return {rows,weeks,latest:rows.at(-1)??null,current:current??null,previous:previous??null,delta:current&&previous?current.mean-previous.mean:null,slope};
}
export function selectedWeightRows(records,dates){return records.filter(r=>dates.has(r.date))}
export function removeWeightRows(records,dates){return records.filter(r=>!dates.has(r.date))}
