// 2000년 이전 타자 주 포지션 보정(2026-12-03): 원본 기록이 내야/외야까지만 있어 convert.js가 타격 성향으로 세부 포지션을 추정했음.
// 근거 순서: ① 그해 골든글러브 수상 포지션 ② ±2년 같은 팀 골든글러브 ③ 같은 선수(이름+생년)의 이듬해(2001) 카드 주 포지션(실제 수비 기록). 같은 내야/외야 안에서만 바꿈.
// 사용: node tools/posfix.js data/cards.json data/gg_raw.txt   (c.pf에 원래 포지션을 남겨 재실행해도 한 번만)
const fs=require('fs'),f=process.argv[2]||'data/cards.json',J=JSON.parse(fs.readFileSync(f)),gg=fs.readFileSync(process.argv[3]||'data/gg_raw.txt','utf8');
const nm=c=>c.n.replace(/#\d+$/,''),IF=['1B','2B','3B','SS'],OF=['LF','CF','RF'],cls=p=>IF.includes(p)?'IF':OF.includes(p)?'OF':p;
const G={};for(const line of gg.trim().split('\n')){const [y,...ps]=line.split(';');for(const p of ps){const [pos,v]=p.split('=');if(!IF.includes(pos))continue;const tk=v.split(' ');for(let i=0;i+1<tk.length;i+=2)(G[tk[i]]=G[tk[i]]||[]).push([+y,pos,tk[i+1]])}}
const late={};for(const c of J.cards)if(!c.v&&c.k==='B'&&c.y>=2001&&c.p)(late[nm(c)+'|'+(c.b||'')]=late[nm(c)+'|'+(c.b||'')]||[]).push([c.y,c.p]);
const ev=c=>{const n=nm(c),g=(G[n]||[]).filter(x=>x[2]===c.t); /* 동명이인 방지: 같은 팀 수상만 */const same=g.find(x=>x[0]===c.y);if(same)return [same[1],'골글 '+c.y];
  const near=g.filter(x=>Math.abs(x[0]-c.y)<=2).sort((a,b)=>Math.abs(a[0]-c.y)-Math.abs(b[0]-c.y))[0];if(near)return [near[1],'골글 '+near[0]];
  const L=(late[n+'|'+(c.b||'')]||[]).filter(x=>x[0]-c.y<=1).sort((a,b)=>a[0]-b[0])[0];if(L)return [L[1],'수비기록 '+L[0]];return null};
const log=[];let n=0;
for(const c of J.cards){if(c.k!=='B'||c.y>=2001||!c.ps||c.pf)continue;const e=ev(c);if(!e)continue;const [P,why]=e;const old=c.p;
  if(P===old||cls(P)!==cls(old)||c.ps[P]==null||c.ps[old]==null)continue;const a=c.ps[old],b=c.ps[P];c.ps[P]=Math.max(a,b);c.ps[old]=Math.min(a,b);c.pf=old;c.p=P;n++;
  if(!c.v)log.push(`${c.y} ${c.t} ${nm(c)}: ${old}→${P} (${why})`)}
fs.writeFileSync(f,JSON.stringify(J));console.log('바뀐 카드',n,'(기본 카드',log.length+')');console.log(log.join('\n'));
