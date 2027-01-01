import {progressionGroups} from './progression.js';
export function parsePlan(v){
 const count=Number(v.planCount), start=Number(v.startWeight), delta=Number(v.delta), reset=Number(v.reset), increment=Number(v.increment||0);
 const ranges=s=>s.split(',').map(x=>x.trim().split('-').map(Number));
 const validRanges=r=>r.every(x=>x.length===2&&Number.isInteger(x[0])&&Number.isInteger(x[1])&&x[0]>0&&x[1]>=x[0]);
 const phases=ranges(v.phases), per=v.setRanges?.trim()?ranges(v.setRanges):undefined, weights=v.individualWeights.trim()?v.individualWeights.split(',').map(x=>x.trim()===''?NaN:Number(x)):[];
 const topSet=Number(v.topSet||2);
 if(v.structure==='ascendingStraight'&&(!Number.isInteger(topSet)||topSet<1||topSet>count||v.independent==='on'))throw Error('Top set位置を確認してください。独立進行は次版で対応します。');
 const rangeIds=v.rangeIds?.trim()?v.rangeIds.split(',').map(Number):undefined;
 if(rangeIds&&((!per&&!(v.method==='phased'&&v.phaseRanges?.trim()))||rangeIds.length!==count||rangeIds.some(x=>!Number.isInteger(x)||x<1||x>30)))throw Error('Range Group指定を確認してください');
 const groupIds=v.groupIds?.trim()?v.groupIds.split(',').map(Number):undefined;
 if(groupIds&&(groupIds.length!==count||groupIds.some(x=>!Number.isInteger(x)||x<1||x>30)))throw Error('グループ指定を確認してください');
 const grouped=v.grouped==='on'&&(!!groupIds||['top','ascendingStraight'].includes(v.structure));if(grouped&&(v.independent==='on'||v.structure==='individual'))throw Error('グループ進行とセット別進行は同時に指定できません');
 const independent=v.independent==='on'||v.structure==='individual', cyc=['cycle','phased'].includes(v.method), resetMode=v.resetMode||'percent';
 if(!Number.isInteger(count)||count<1||count>30||![start,delta,reset,increment].every(x=>Number.isFinite(x)&&x>=0)||!validRanges(phases)||(per&&(!validRanges(per)||per.length!==count))||(v.structure==='individual'&&(weights.length!==count||weights.some(x=>!Number.isFinite(x)||x<0)))||(v.method==='phased'&&per)||(resetMode==='percent'&&!(reset>0&&reset<100))||(resetMode==='kg'&&reset<=0))throw Error('重量計画の入力値を確認してください（Phase別の個別Rangeは未対応）');
 const phaseRanges=v.method==='phased'&&v.phaseRanges?.trim()?JSON.parse(v.phaseRanges):undefined;
 if(phaseRanges&&(!Array.isArray(phaseRanges)||phaseRanges.length!==phases.length||phaseRanges.some(row=>!Array.isArray(row)||row.length!==count||!row.every(r=>Array.isArray(r)&&validRanges([r])))))throw Error('Phase別Rep Rangeを確認してください');
 const overrides=v.cycleOverrides?.trim()?v.cycleOverrides.trim().split(";").map(row=>{if(!row.trim())return {};const [inc,mode,val,basis,advance,phase,...extra]=row.trim().split("/").map(x=>x.trim());const n=Number(inc),r=Number(val),ph=phase?ranges(phase):undefined;if(extra.length||!inc||!val||!Number.isFinite(n)||n<0||!Number.isFinite(r)||r<0||!["percent","kg","fixed","startPlus"].includes(mode)||! ["failed","success"].includes(basis)||!["hold","increase"].includes(advance)||(mode==="percent"&&!(r>0&&r<100))||(mode==="kg"&&r<=0)||(ph&&(!validRanges(ph)||v.method!=="phased")))throw Error("セット別Cycle設定を確認してください");return {increment:n,resetMode:mode,resetValue:r,resetBasis:basis,phaseAdvance:advance,...(ph?{phases:ph}:{})}}):undefined;
 if(phaseRanges&&overrides?.some(o=>o.phases))throw Error('Phase別セットRangeと個別Phase一覧は同時に指定できません');
 if(overrides&&(!(independent||grouped)||!cyc||overrides.length!==(grouped?(groupIds?new Set(groupIds).size:v.structure==='top'?Math.min(2,count):topSet===1?1:2):count)))throw Error("セット別Cycle設定は独立Cycleで予定セット数と同じ行数を指定してください");
 const groupJudges=v.groupJudges?.trim()?v.groupJudges.split(','):undefined;
 if(groupJudges&&(!grouped||groupJudges.length!==(groupIds?new Set(groupIds).size:v.structure==='top'?Math.min(2,count):topSet===1?1:2)||groupJudges.some(x=>!['common','all','first'].includes(x))))throw Error('グループ判定を確認してください');
 return {count,start,...(['off','next'].includes(v.autoReduction)?{autoReduction:v.autoReduction}:{}),...(v.method==='double'&&v.updateFrequency==='week'?{updateFrequency:'week'}:{}),...(rangeIds?{rangeIds}:{}),...(groupJudges?{groupJudges:groupJudges.map(x=>x==='common'?null:x)}:{}),...(grouped?{grouped:true,...(groupIds?{groupIds}:{})}:{}),...(overrides?{cycleOverrides:overrides}:{}),...(v.doubleJudge==='first'?{doubleJudge:'first'}:{}),structure:v.structure,...(v.structure==='ascendingStraight'?{topSet}:{}),method:v.method,delta,weights,unit:v.deltaUnit||'kg',independent,strict:v.strict==='on',ranges:per,cycle:{...(phaseRanges?{phaseRanges}:{}),phases:v.method==='phased'?phases:undefined,resetValue:reset,resetMode,resetBasis:v.resetBasis||'failed',judge:v.judge||'all',phaseAdvance:v.phaseAdvance||'hold',increment}};
}

// Validate new optional fields without changing legacy plans.
export function validatePlanExtensions(p,fail){
 if(!p)return;if(p.updateFrequency!==undefined&&!(p.method==='double'&&['week','visit'].includes(p.updateFrequency)))fail('重量更新頻度');const n=p.count;const ids=a=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isInteger(x)&&x>=1&&x<=30);
 for(const k of ['groupIds','rangeIds'])if(p[k]!==undefined&&!ids(p[k]))fail(k);
 const groupCount=p.groupIds?new Set(p.groupIds).size:p.structure==='top'?Math.min(2,n):p.structure==='ascendingStraight'?(p.topSet===1?1:2):1;
 if(p.groupIds!==undefined&&(!p.grouped||p.independent))fail('重量進行グループ');
 if(p.groupJudges!==undefined&&(!p.grouped||!Array.isArray(p.groupJudges)||p.groupJudges.length!==groupCount||!p.groupJudges.every(x=>x===null||x==='all'||x==='first')))fail('グループ判定');
 const m=p.cycle?.phaseRanges;if(m!==undefined){const r=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger)&&x[0]>0&&x[1]>=x[0];if(p.method!=='phased'||!Array.isArray(p.cycle.phases)||!Array.isArray(m)||m.length!==p.cycle.phases.length||!m.length||!m.every(row=>Array.isArray(row)&&row.length===n&&row.every(r))||p.cycleOverrides?.some(o=>o?.phases))fail('Phase別Rep Range');}
}
// Optional historical progression data: reject malformed numeric state without rewriting records.
export function validateProgression(record,fail){
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x), weight=x=>Number.isFinite(x)&&x>=0;
 const check=(ok,label)=>{if(!ok)fail(label)};
 const state=(s,depth=0)=>{check(obj(s)&&depth<=1,'Cycle状態');for(const k of ['base','start','lastSuccess'])if(s[k]!==undefined&&!(k==='lastSuccess'&&s[k]===null))check(weight(s[k]),'Cycle重量');for(const k of ['phase','cycle'])if(s[k]!==undefined)check(Number.isSafeInteger(s[k])&&s[k]>=(k==='cycle'?1:0),'Cycle番号');if(s.weights!==undefined)check(Array.isArray(s.weights)&&s.weights.every(weight),'Cycleグループ重量');for(const k of ['children','groupStates'])if(s[k]!==undefined){check(depth===0&&Array.isArray(s[k]),'Cycleグループ');s[k].forEach(x=>state(x,depth+1));}};
 if(record.planned!==undefined)check(Array.isArray(record.planned)&&record.planned.every(p=>obj(p)&&weight(p.weight)),'PLAN重量');
 if(record.nextWeights!==undefined)check(Array.isArray(record.nextWeights)&&record.nextWeights.every(weight)&&(!Array.isArray(record.planned)||record.nextWeights.length===record.planned.length),'次回重量');
 const p=record.snapshot?.plan;
 const phaseCheck=(s,phases)=>{if(p?.method==='phased'&&Array.isArray(phases)&&s.phase!==undefined)check(s.phase<phases.length,'Phase番号');};
 for(const k of ['cycleUsed','cycleNext'])if(record[k]!=null){const s=record[k];state(s);if(!p)continue;
 const n=p.count,groups=Number.isInteger(n)&&n>0&&n<=99?progressionGroups(p,n):null;
 if(s.groupStates!==undefined){check(!!groups&&s.groupStates.length===groups.length&&!s.children,'Cycleグループ構成');s.groupStates.forEach((c,j)=>{if(c.weights!==undefined)check(c.weights.length===groups[j].length,'Cycleグループ重量数');phaseCheck(c,p.cycleOverrides?.[j]?.phases??p.cycle?.phases);});}
 if(s.children!==undefined){check(p.independent&&!p.grouped&&s.children.length===n,'Cycleセット構成');s.children.forEach((c,j)=>phaseCheck(c,p.cycleOverrides?.[j]?.phases??p.cycle?.phases));}
 if(!groups&&!p.independent)phaseCheck(s,p.cycle?.phases);
 }
}
