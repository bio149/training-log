// In-memory only: no workout data or persistent notification flags are changed.
export function createIntervalAudio(makeContext, visible, report=()=>{}, now=Date.now){
 let ctx=null,pending=null,generation=0,attemptAt=-Infinity,played=new Set(),busy=null,pendingAt=0;
 const log=(event)=>report({at:now(),event,state:ctx?.state??'none'});
 function cancel(){generation++;if(pending){try{pending.stop()}catch{}pending=null;}busy=null;}
 function unlock(){if(!visible())return;try{if(!ctx||ctx.state==='closed'){ctx=makeContext();ctx.onstatechange=()=>log('statechange');}if(ctx.state!=='running'&&!busy){const c=ctx;const request=Promise.resolve(c.resume()).then(()=>log('resume resolved'),()=>log('resume rejected')).finally(()=>{if(busy===request)busy=null});busy=request;}}catch{log('context unavailable')}}
 function play(key,stillCurrent){if(pending&&now()-pendingAt>=2000){cancel();log('tone timeout');}if(!visible()||!key||played.has(key)||pending||now()-attemptAt<750)return false;attemptAt=now();unlock();if(ctx?.state!=='running')return false;try{const c=ctx,o=c.createOscillator(),g=c.createGain(),token=generation;o.frequency.value=880;g.gain.value=.132;o.connect(g);g.connect(c.destination);pending=o;pendingAt=now();o.onended=()=>{o.disconnect();g.disconnect();if(token!==generation)return;pending=null;if(c.state==='running'&&visible()&&stillCurrent()){played.add(key);if(played.size>256)played.delete(played.values().next().value);log('tone ended')}else log('tone interrupted')};o.start();o.stop(c.currentTime+.22);log('tone scheduled');return true}catch{pending=null;log('tone failed');return false}}
 let current=null;
 return {unlock,update(key){if(key!==current){cancel();current=key;attemptAt=-Infinity;}return play(key,()=>current===key)},hide(){cancel();log('hidden')},resume(){log('visible');unlock()},test(){return play('test:'+now(),()=>true)},state:()=>ctx?.state??'none'};
}
