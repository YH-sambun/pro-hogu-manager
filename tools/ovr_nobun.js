// 2026-12-03 SJ: 타자 OVR에서 번트 제외. 기존 c.o(각종 보정 포함)에 공식 차이만 더함(코스트는 그대로). c.ob=1로 한 번만
// 사용: node tools/ovr_nobun.js data/cards.json
const fs=require('fs'),f=process.argv[2]||'data/cards.json',J=JSON.parse(fs.readFileSync(f));let n=0,up=0,dn=0;
for(const c of J.cards){if(c.k!=='B'||c.ob||!c.r)continue;const r=c.r,W=r[0]*.28+r[1]*.27+r[2]*.13+r[4]*.1+r[5]*.14+r[6]*.05+r[3]*.03,N=(W-r[3]*.03)/.97,d=Math.round(N)-Math.round(W);c.o+=d;c.ob=1;n++;if(d>0)up++;if(d<0)dn++}
fs.writeFileSync(f,JSON.stringify(J));console.log('타자 카드',n,'오름',up,'내림',dn);
