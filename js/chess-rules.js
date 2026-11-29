(function(g){
'use strict';
const on=i=>i>=0&&i<128&&!(i&0x88), side=p=>!p||p==='.'?0:p===p.toUpperCase()?1:-1;
const sq=i=>'abcdefgh'[i&7]+(8-(i>>4)), index=s=>(8-Number(s[1]))*16+'abcdefgh'.indexOf(s[0]);
const key=m=>sq(m[0])+sq(m[1])+m[2];
const dirs={n:[-33,-31,-18,-14,14,18,31,33],b:[-17,-15,15,17],r:[-16,-1,1,16],q:[-17,-16,-15,-1,1,15,16,17],k:[-17,-16,-15,-1,1,15,16,17]};
function parse(fen){const f=fen.split(/\s+/),rows=f[0].split('/'),b=Array(128).fill('.');if(rows.length!==8||!['w','b'].includes(f[1])||f[2]!=='-'||f[3]!=='-')throw Error('Unsupported puzzle position');rows.forEach((row,r)=>{let c=0;for(const p of row){if(/^[1-8]$/.test(p))c+=Number(p);else{if(!/^[KQRBNPkqrbnp]$/.test(p)||c>=8)throw Error('Invalid board');b[r*16+c++]=p}}if(c!==8)throw Error('Invalid board rank')});if(b.filter(p=>p==='K').length!==1||b.filter(p=>p==='k').length!==1)throw Error('Missing king');return {b,t:f[1]==='w'?1:-1}}
function attacked(s,target,by){for(let f=0;f<128;f++){if(!on(f)||side(s.b[f])!==by)continue;const p=s.b[f].toLowerCase();if(p==='p'){if(target===f-16*by-1||target===f-16*by+1)return true;continue}for(const d of dirs[p])for(let t=f+d;on(t);t+=d){if(t===target)return true;if(s.b[t]!=='.'||p==='n'||p==='k')break}}return false}
const checked=(s,c=s.t)=>attacked(s,s.b.indexOf(c===1?'K':'k'),-c);
function apply(s,m){const [f,t,p]=m,b=s.b.slice();b[t]=p?(s.t===1?p.toUpperCase():p):b[f];b[f]='.';return {b,t:-s.t}}
function pseudo(s){const out=[];for(let f=0;f<128;f++){if(!on(f)||side(s.b[f])!==s.t)continue;const p=s.b[f].toLowerCase();const add=t=>{if(s.b[t].toLowerCase()==='k')return;if(p==='p'&&[0,7].includes(t>>4))for(const q of ['q','r','b','n'])out.push([f,t,q]);else out.push([f,t,''])};if(p==='p'){const t=f-16*s.t;if(on(t)&&s.b[t]==='.'){add(t);const u=t-16*s.t;if(f>>4===(s.t===1?6:1)&&s.b[u]==='.')add(u)}for(const d of [-1,1])if(on(t+d)&&side(s.b[t+d])===-s.t)add(t+d)}else for(const d of dirs[p])for(let t=f+d;on(t);t+=d){if(side(s.b[t])===s.t)break;add(t);if(s.b[t]!=='.'||p==='n'||p==='k')break}}return out}
const legal=s=>pseudo(s).filter(m=>!checked(apply(s,m),s.t));
const mate=s=>checked(s)&&legal(s).length===0;
g.ChessPuzzleRules={parse,checked,legal,apply,mate,key,sq,index,side};
})(globalThis);