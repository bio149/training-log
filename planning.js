export const phaseTypes=['Bulking','Cutting','Maintenance','Deload'];
export function validDate(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v}
export function validPhase(p,others=[]){return !!p&&typeof p.id==='string'&&p.id.length>0&&phaseTypes.includes(p.type)&&validDate(p.start)&&validDate(p.end)&&p.start<=p.end&&!others.some(x=>x.id!==p.id&&x.start<=p.end&&x.end>=p.start)}
export function phaseAt(phases,date){return (phases??[]).find(p=>p.start<=date&&date<=p.end)??null}
export function goalsAt(history,week,current,currentWeek){const row=(history??[]).filter(x=>x.week<=week).sort((a,b)=>b.week.localeCompare(a.week))[0];return row?.goals??(week===currentWeek?current:null)}
export function recordGoals(history,week,goals){return [...(history??[]).filter(x=>x.week!==week),{week,goals:structuredClone(goals)}].sort((a,b)=>a.week.localeCompare(b.week))}
