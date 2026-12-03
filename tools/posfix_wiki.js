// 2000년 이전 타자 주 포지션 2차 보정(2026-12-03): 한국어 위키백과 인포박스 '수비 위치'(data/pos_wiki.txt) 근거.
// posfix.js(골글·2001 수비기록 근거)를 먼저 돌린 뒤 실행. 이미 c.pf가 있는 카드(1차 보정)는 건드리지 않음.
// 규칙: 이름+생년(±1) 일치하는 문서가 하나일 때만. 같은 내야/외야 안에서만. 현재 포지션이 문서 목록에 있으면 유지,
//       없으면 내야는 문서에 먼저 적힌 포지션, 외야는 문서 목록 중 그 카드 ps가 가장 높은 포지션을 주 포지션으로.
// 사용: node tools/posfix_wiki.js data/cards.json data/pos_wiki.txt [--dry]
const fs=require('fs'),f=process.argv[2]||'data/cards.json',src=fs.readFileSync(process.argv[3]||'data/pos_wiki.txt','utf8'),dry=process.argv.includes('--dry');
const J=JSON.parse(fs.readFileSync(f)),IF=['1B','2B','3B','SS'],OF=['LF','CF','RF'],cls=p=>IF.includes(p)?'IF':OF.includes(p)?'OF':p,nm=c=>c.n.replace(/#\d+$/,'');
const W={};for(const e of src.split('\n').filter(l=>l&&!l.startsWith('#')).join(';').split(';')){const [n,b,ps]=e.trim().split('|');if(!ps)continue;(W[n]=W[n]||[]).push([+b,ps.split(',')])}
const log=[],cross={};let n=0;
for(const c of J.cards){if(c.k!=='B'||c.y>2000||!c.ps||c.pf||!c.p)continue;const m=(W[nm(c)]||[]).filter(x=>Math.abs(x[0]-(+c.b||0))<=1);if(m.length!==1)continue;
  const L=m[0][1],old=c.p,inC=L.filter(p=>cls(p)===cls(old)&&c.ps[p]!=null);
  if(!inC.length){if(!L.some(p=>cls(p)===cls(old))&&!c.v)cross[nm(c)+' '+c.b]=(cross[nm(c)+' '+c.b]||[]).concat(c.y+':'+old+'→문서 '+L.join('/'));continue}
  if(inC.includes(old))continue;
  let P=inC[0];if(cls(old)==='OF')for(const p of inC)if(c.ps[p]>c.ps[P])P=p; // 내야는 문서 첫 표기(주 포지션), 외야는 ps 최고
  const a=c.ps[old],b=c.ps[P];c.ps[P]=Math.max(a,b);c.ps[old]=Math.min(a,b);c.pf=old;c.pfw=1;c.p=P;n++;
  if(!c.v)log.push(`${c.y} ${c.t} ${nm(c)}: ${old}→${P} (위키 ${L.join('/')})`)}
if(!dry)fs.writeFileSync(f,JSON.stringify(J));
console.log((dry?'[dry] ':'')+'바뀐 카드',n,'(기본 카드',log.length+')');console.log(log.join('\n'));
console.log('\n내야/외야/포수 구분 자체가 문서와 다른 선수(미변경):');for(const k in cross)console.log(k,cross[k].join(' '));
