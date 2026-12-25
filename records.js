// Reversible master visibility; never mutate historical snapshots.
export function setArchived(data,kind,id,value){if(data.activeSessionId||!['exercises','menus'].includes(kind))return false;const x=data[kind].find(x=>x.id===id);if(!x)return false;x.archived=Boolean(value);return true}
export function menuAvailable(menu,exercises){return !!menu&&!menu.archived&&menu.exerciseIds.length>0&&menu.exerciseIds.every(id=>exercises.some(e=>e.id===id&&!e.archived))}
// Restrict deletion to latest completed session: later cycle decisions may depend on earlier records.
export function removeLatest(data,id){if(data.activeSessionId)return null;const latest=data.sessions.filter(s=>s.status==='done').at(-1);if(!latest||latest.id!==id)return null;const index=data.sessions.indexOf(latest);data.sessions.splice(index,1);return {session:latest,index}}
export function undoRemoval(data,entry){if(!entry||data.activeSessionId||data.sessions.some(s=>s.id===entry.session.id))return false;data.sessions.splice(Math.min(entry.index,data.sessions.length),0,entry.session);return true}

// Filter completed sessions without modifying stored records. Pagination is by session.
export function historyPage(sessions,{query='',from='',to='',offset=0,limit=20}={}){
 const q=String(query).trim().toLocaleLowerCase();
 const rows=sessions.filter(s=>s.status==='done'&&(!from||s.date>=from)&&(!to||s.date<=to)&&(!q||s.items.some(i=>[i.snapshot?.name,i.snapshot?.gym,i.snapshot?.machine,i.snapshot?.major].some(v=>String(v??'').toLocaleLowerCase().includes(q))))).slice().sort((a,b)=>b.date.localeCompare(a.date)||(b.endedAt??0)-(a.endedAt??0));
 const size=Math.max(1,Math.min(100,Math.floor(limit)||20));const start=Math.min(Math.max(0,Math.floor(offset)||0),Math.max(0,Math.floor((rows.length-1)/size)*size));
 return {rows:rows.slice(start,start+size),total:rows.length,offset:start,limit:size};
}

// Local calendar dates, independent of UTC conversion and daylight saving.
export function shiftMonth(month,delta){const [y,m]=month.split('-').map(Number);const n=y*12+m-1+delta;return `${String(Math.floor(n/12)).padStart(4,'0')}-${String((n%12+12)%12+1).padStart(2,'0')}`}
export function historyCalendar(sessions,month){const [y,m]=month.split('-').map(Number);const first=new Date(y,m-1,1,12);const days=new Date(y,m,0,12).getDate();const counts=new Map();for(const s of sessions){if(s.status==='done'&&s.date.startsWith(month+'-'))counts.set(s.date,(counts.get(s.date)??0)+1)}return {leading:(first.getDay()+6)%7,days:Array.from({length:days},(_,i)=>{const date=month+'-'+String(i+1).padStart(2,'0');return {date,day:i+1,count:counts.get(date)??0}})}}
