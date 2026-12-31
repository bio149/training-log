import {valid} from './core.js';
export function setProgress(item,variationId,count){const completed=item.sets.filter(s=>s.kind==='normal'&&valid(s)&&(!variationId||s.variationId===variationId));const done=completed.length;const target=Number.isInteger(count)&&count>0?count:3;return {done,target,reached:done>=target};}
export function wakeMode(value){return ['session','interval','off'].includes(value)?value:'session';}
export function wantsWake(mode,session,interval,visible){return !!(visible&&session?.status==='active'&&session.pausedAt==null&&mode!=='off'&&(mode==='session'||interval));}
export function createWakeController(request,desired,report=()=>{}){let lock=null,pending=false;return {async sync(){if(!desired()){if(lock){const old=lock;lock=null;try{await old.release()}catch{}}report('off');return}if(lock&&!lock.released){report('on');return}if(pending)return;pending=true;try{const next=await request();if(!desired()){await next.release();report('off');return}lock=next;next.addEventListener('release',()=>{if(lock===next){lock=null;report('released')}});report(next.released?'released':'on')}catch{report('unavailable')}finally{pending=false}}};}

export function latestProgressSet(item,variationId){return item.sets.filter(s=>s.kind==='normal'&&valid(s)&&(!variationId||s.variationId===variationId)).at(-1)?.id??null;}
