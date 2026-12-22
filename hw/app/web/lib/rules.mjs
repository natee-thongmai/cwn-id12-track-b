export const LIMITS = Object.freeze({BATCH_MIN:1,BATCH_MAX:30,FILE_MAX_BYTES:5242880,URGENT_MAX:5,URGENT_STREAK_MAX:4,MAX_ATTEMPTS:3,ATTEMPT_TIMEOUT_MS:60000,PENDING_CAP:200,RETRY_AFTER_MIN_S:60,REASON_MIN:10,OK_RATE_RED_X10:800,UPSTREAM_STALE_MS:30000,MAX_TOKENS:512,R1_TOTAL_MIN:500000,R2_TOLERANCE_PCT:1});
const result = code => ({ok:code===null,code});
export function moneyToInt(v) { if (v == null || typeof v === 'boolean' || !['string','number'].includes(typeof v)) return null; const s=String(v).replace(/[^0-9]/g,''); return s ? Number(s) : null; }
export function extractJsonBody(text) { const s=text.trim(); const m=/^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(s); const body=m?m[1]:s; return {body,offset:text.indexOf(body)}; }
export function parseJsonObject(text) { try { const o=JSON.parse(extractJsonBody(text).body); return o!==null && typeof o==='object' && !Array.isArray(o) ? o : null; } catch { return null; } }
export const isTruncated=(n,reason)=>n>=512||reason==='length';
export function findTotalSpan(text) { if (!parseJsonObject(text)) return null; const {body,offset}=extractJsonBody(text); let i=0, span=null; const ws=()=>{while(/\s/.test(body[i]??'') && i<body.length)i++}; function string(){const start=i++; while(i<body.length){if(body[i]==='\\'){i+=2;continue} if(body[i++]==='"')break}return [start,i]}; function value(depth){ws();const start=i; if(body[i]==='"'){string();return [start,i,true]} if(body[i]==='{'||body[i]==='['){const obj=body[i++]==='{'; ws(); while(i<body.length && body[i]!== (obj?'}':']')) {if(obj){ws();const [a,b]=string();const key=JSON.parse(body.slice(a,b));ws();i++;const v=value(depth+1);if(depth===1&&key==='total')span=v; } else value(depth+1);ws();if(body[i]===',')i++;else break;}i++;return [start,i,false]} while(i<body.length&&!/[\s,}\]]/.test(body[i]))i++;return [start,i,false]}; value(1); if(!span)return null; let [a,b,quoted]=span;if(quoted){a++;b--}return [Buffer.byteLength(text.slice(0,offset+a)),Buffer.byteLength(text.slice(0,offset+b))]; }
export function selectTotalLogprobs(text,tokens){const span=findTotalSpan(text);if(!span||span[0]===span[1])return [];let pos=0;return tokens.filter(t=>{const start=pos;pos+=(t.bytes??Buffer.from(t.token)).length;return start<span[1]&&pos>span[0]}).map(({token,logprob})=>({token,logprob}));}
export const confPct=logs=>Math.max(0,Math.min(100,Math.floor(Math.exp(logs.reduce((a,x)=>a+x.logprob,0))*100)));
export function parseModelText(text,logs=[],n=0){if(isTruncated(n,null))return null; let o;try{const {body}=extractJsonBody(text);o=JSON.parse(body,(k,v,c)=>typeof v==='number'&&c?.source ? {__numeric_source:c.source} : v)}catch{return null} if(!o||typeof o!=='object'||Array.isArray(o)||o.__numeric_source)return null;const money=v=>v&&typeof v==='object'&&Object.hasOwn(v,'__numeric_source')?moneyToInt(v.__numeric_source):moneyToInt(v);const items=Array.isArray(o.items)?o.items:[];return {total:money(o.total),n_items:items.length,sum_items:items.reduce((s,x)=>s+(x&&typeof x==='object'&&!Array.isArray(x)?money(x.price)??0:0),0),conf_pct:confPct(logs)};}
export const answerFromRaw=raw=>parseModelText(raw.text,raw.logprobs,raw.completion_tokens);
export function truthFromCord(s){const g=JSON.parse(s).gt_parse;const first=x=>Array.isArray(x)?x[0]:x;const menu=Array.isArray(g.menu)?g.menu:g.menu?[g.menu]:[];return {total:moneyToInt(first(first(g.total)?.total_price)),n_items:menu.length,sum_items:menu.reduce((s,x)=>s+(moneyToInt(first(x?.price))??0),0),conf_pct:100};}
export const r1=a=>a.total!=null&&a.total>=500000?'WARN':null;
export const r2=a=>a.total!=null&&Math.abs(a.sum_items-a.total)*100>a.total?'WARN':null;
export const r3=a=>a.n_items===0?'ALERT':null;
export const r4=a=>a.total==null||a.total<=0?'INVALID':null;
export const g7Pick=ss=>['INVALID','ALERT','WARN','OK'].find(x=>ss.includes(x))??'OK';
export const decideStatus=a=>a==null?'ERROR':g7Pick([r1(a),r2(a),r3(a),r4(a)]);
export const g1BatchSize=n=>result(n<1?'G1_EMPTY':n>30?'G1_TOO_MANY':null);
export const g2Item=(name,bytes)=>result(!/\.(jpe?g|png)$/i.test(name)?'G2_TYPE':bytes===0?'G2_EMPTY':bytes>5242880?'G2_SIZE':null);
export const g3Urgent=(n,urgent)=>result(urgent&&n>5?'G3_URGENT_LIMIT':null);
export const g4Next=(u,n,s)=>u&&(!n||s<4)?{pick:'urgent',urgent_streak:s+1}:n?{pick:'normal',urgent_streak:0}:{pick:null,urgent_streak:s};
export function g4Sequence(queue,s=0){const q=queue.slice(),out=[];while(q.length){const p=g4Next(q.some(x=>x.urgent),q.some(x=>!x.urgent),s);s=p.urgent_streak;const i=q.findIndex(x=>x.urgent===(p.pick==='urgent'));out.push(q.splice(i,1)[0].id)}return out;}
export const g5AfterAttempt=(attempt,ok)=>ok?'SUCCESS':attempt<3?'RETRY':'ERROR';
export const g6Check=(p,n,u)=>u||p+n<=200?{ok:true,http:201,retry_after:null}:{ok:false,http:429,retry_after:Math.max(60,Math.ceil((p+n-200)/8)*60)};
export const codePointLength=s=>[...s.trim()].length;
export const g8Reason=(reason,role)=>result(role!=='reviewer'?'G8_FORBIDDEN':codePointLength(reason)<10?'G8_REASON_SHORT':null);
export function g9OkRate(ok,warn,alert){const d=ok+warn+alert;if(!d)return {x10:null,text:'NA'};const x10=Math.floor((ok*2000+d)/(2*d));return {x10,text:`${Math.floor(x10/10)}.${x10%10}`};}
export const g10Alert=x=>x!==null&&x<800?'red':'none';
export const g11Header=()=> 'date,unit,total,ok,warn,alert,invalid,error,ok_rate';
export const g11Row=row=>g11Header().split(',').map(k=>{const s=String(row[k]??'');return /[",\r\n]/.test(s)?`"${s.replaceAll('"','""')}"`:s}).join(',');
export const g12Can=(role,action)=>({staff:['submit','view_results'],reviewer:['view_results','view_all_units','override','view_report'],admin:['view_telemetry']}[role]??[]).includes(action);
export const bangkokDate=iso=>new Date(new Date(iso).getTime()+7*3600000).toISOString().slice(0,10);
export function attemptUpstreamOutcomes(upstream,ok){if(!upstream||upstream==='-')return [];const a=upstream.split(/,|\s+:\s+/).map(x=>x.trim()).filter(Boolean);return a.map((x,i)=>({upstream:x,ok:i===a.length-1?ok:false}));}
export function upstreamStates(now,us){const recent=us.some(x=>x.last_ok_ms!=null&&now-x.last_ok_ms<=30000);return Object.fromEntries(us.map(x=>[x.upstream,x.last_attempt_ok===false||(recent&&(x.last_ok_ms==null||now-x.last_ok_ms>30000))?'down':'up']));}
