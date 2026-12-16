// 2026-12-16 SJ: 카드 = '그해 리그 안에서 최종 성적의 위치'. 출전이 아주 적은 선수(예: 2020 강태율 18타석)는 그해 기여가 거의 없으므로
//  타자 타석 < PA0(150), 투수 상대타자 < BF0(200)이면 공격·투구 능력치 중 '그해 소표본 선수 기준선'보다 높은 부분을 출전 비율(n/PA0)만큼만 남김.
//  기준선 T = 그해 같은 종류(타자/투수) 중 출전이 적은 선수(타자 10~60타석, 투수 20~80상대타자)의 능력치 하위 5% 값. 기준선보다 낮은 능력치(실제로 못한 기록)는 그대로.
//  타자: 교타·파워·선구·번트·주력·수비(r[0..5], 포지션 수비 c.ps도 수비와 같은 양) / 투수: r[0..3]과 정신력 r[5]. 타자 정신력·투수 체력은 그대로. r0도 같이 옮기고 OVR(c.o)은 다시 계산.
//  다시 돌려도 같은 결과: 옮긴 양을 c.pts에 저장하고 돌릴 때 먼저 되돌림.
//  사용: node tools/pt_shrink.js data/cards.json   (일반 카드만. 특수 카드는 special.js 등에서 일반 카드 기준으로 다시 만들어짐 → 아래에서 같은 이름·연도 특수 카드에도 같은 양을 적용)
const fs=require('fs'),f=process.argv[2]||'data/cards.json',J=JSON.parse(fs.readFileSync(f));
const PA0=+(process.env.PA0||150),BF0=+(process.env.BF0||200);
const W=(k,p,r)=>k==='B'?(r[0]*.28+r[1]*.27+r[2]*.13+r[4]*.1+r[5]*.14+r[6]*.05)/.97:(p==='SP'?(r[0]*.15+r[1]*.2+r[2]*.2+r[3]*.25+r[4]*.15+r[5]*.05):(r[0]*.2+r[1]*.25+r[2]*.2+r[3]*.25+r[5]*.1));
const vol=c=>c.k==='B'?(c.x?c.x[0]:null):(c.s&&c.s[6]!=null?c.s[6]*4.3:null),IDX={B:[0,1,2,3,4,5],P:[0,1,2,3,5]};
const QT=+(process.env.QT||.05),med=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?a[Math.floor(a.length*QT)]:null};
const shift=(c,d,sg)=>{const w0=W(c.k,c.p,c.r);d.forEach((v,i)=>{if(!v)return;c.r[i]+=sg*v;if(c.r0)c.r0[i]+=sg*v});if(c.k==='B'&&d[5]&&c.ps)for(const q in c.ps)if(typeof c.ps[q]==='number')c.ps[q]+=sg*d[5];c.o+=Math.round(W(c.k,c.p,c.r))-Math.round(w0)};
// 1) 되돌리기
for(const c of J.cards)if(c.pts){shift(c,c.pts,1);delete c.pts}
// 2) 그해 기준선
const T={};{const g={};for(const c of J.cards){if(c.v)continue;const n=vol(c);if(n==null)continue;const lo=c.k==='B'?[10,60]:[20,80];if(n<lo[0]||n>=lo[1])continue;const k=c.y+c.k;(g[k]=g[k]||[]).push(c.r)}
  for(const k in g)T[k]=IDX[k.slice(-1)].map(i=>med(g[k].map(r=>r[i])))}
// 3) 일반 카드 당김
const D={};let n=0;
for(const c of J.cards){if(c.v)continue;const v=vol(c),t=T[c.y+c.k];if(v==null||!t)continue;const n0=c.k==='B'?PA0:BF0;if(v>=n0)continue;const fr=Math.max(0,v)/n0,d=c.r.map(()=>0);
  IDX[c.k].forEach((i,j)=>{if(c.r[i]>t[j])d[i]=-Math.round((c.r[i]-t[j])*(1-fr))});if(d.some(x=>x)){shift(c,d,1);c.pts=d.map(x=>-x);D[c.y+'|'+c.t+'|'+c.n]=d;n++}}
// 4) 같은 선수·연도 특수 카드에도 같은 양
let ns=0;for(const c of J.cards){if(!c.v)continue;const d=D[c.y+'|'+c.t+'|'+c.n];if(!d)continue;shift(c,d,1);c.pts=d.map(x=>-x);ns++}
fs.writeFileSync(f+'.tmp',JSON.stringify(J));fs.renameSync(f+'.tmp',f);console.log('소표본 당김 일반',n,'특수',ns,'기준선 2020 타자',T['2020B'],'투수',T['2020P']);
