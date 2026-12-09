// 특수 카드 포지션 수비(ps) 맞추기 (2026-12-09 SJ: 올스타 카드 수비 +3이 포지션 수비에 빠져 있던 것 → 전체 점검)
// 같은 선수·같은 연도·같은 구단 일반 카드의 ps + (특수 카드 수비 - 일반 카드 수비). 상한 120. GG·MV·DF는 원래 맞아서 결과가 같음
// 사용: node tools/ps_fix.js data/cards.json   (special.js·mvp.js·defaward.js·rn_ch.js 뒤, pq_real.js 앞)
const fs=require('fs'),f=process.argv[2],D=JSON.parse(fs.readFileSync(f,'utf8')),reg={};
for(const c of D.cards)if(!c.v)reg[c.y+'|'+c.n+'|'+c.k+'|'+c.t]=c;
let n=0,cs=0;const by={};
for(const c of D.cards){if(!c.v||c.k!=='B')continue;const o=reg[c.y+'|'+c.n+'|'+c.k+'|'+c.t];if(!o||!o.ps)continue;const dd=c.r[5]-o.r[5];
  const ps=Object.fromEntries(Object.entries(o.ps).map(([p,v])=>[p,v==null?v:Math.min(120,v+dd)]));
  let ch=false;for(const p in ps)if(!c.ps||c.ps[p]!==ps[p])ch=true;if(c.ps)for(const p in c.ps)if(!(p in ps))ch=true;
  if(ch){c.ps=ps;cs++;by[c.v]=(by[c.v]||0)+1}n++}
fs.writeFileSync(f,JSON.stringify(D));console.log('checked',n,'fixed',cs,JSON.stringify(by));
