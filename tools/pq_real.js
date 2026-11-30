// 2026-11-30 SJ: 세이버 지표 보정용 실제 비율. 카드별로 그 시즌 리그 평균 대비 배수를 저장
//  투수 c.pq=[K%, BB%, HR%, BABIP]  타자 c.bq=[K%, BB%, HR%, BABIP]   (K·BB·HR은 타석(타자 상대) 기준)
// 표본이 작으면 리그 평균 쪽으로 당김. 안정화 표본(Russell Carleton 연구 기준):
//  투수 K 70·BB 170·HR 1320타자, BABIP 2000타구 / 타자 K 60·BB 120·HR 170타석, BABIP 820타구
// 엔진(core2.js SAB·PQM·BQM)이 이 배수로 확률을 맞춤. 사용: node tools/pq_real.js data/cards.json data/kbo_raw_1982_2026.json
const fs=require('fs'),f=process.argv[2],J=JSON.parse(fs.readFileSync(f)),R=JSON.parse(fs.readFileSync(process.argv[3]));
const ip=s=>{s=String(s);const m=s.match(/(\d+)\s*(\d)\/3/);return m?+m[1]+m[2]/3:parseFloat(s)||0};
// 투수 열: 0이름 11TBF 12IP 13H 14HR 15BB 16HBP 17SO / 타자 열: 0이름 4PA 5AB 6H 9HR 13BB 14HBP 15SO
const pS=x=>{const bf=+x[11],h=+x[13],hr=+x[14],bb=+x[15],hbp=+x[16],k=+x[17];return {n:bf,v:[k,bb,hr],bip:Math.max(0,bf-bb-hbp-k-hr),hn:h-hr}};
const bS=x=>{const pa=+x[4],ab=+x[5],h=+x[6],hr=+x[9],bb=+x[13],k=+x[15];return {n:pa,v:[k,bb,hr],bip:Math.max(0,ab-k-hr),hn:h-hr}};
const LP={},LB={};for(const y in R){const p={n:0,v:[0,0,0],bip:0,hn:0},b={n:0,v:[0,0,0],bip:0,hn:0};for(const tm in R[y]){for(const x of R[y][tm].P||[]){const s=pS(x);p.n+=s.n;s.v.forEach((z,i)=>p.v[i]+=z);p.bip+=s.bip;p.hn+=s.hn}for(const x of R[y][tm].H||[]){const s=bS(x);b.n+=s.n;s.v.forEach((z,i)=>b.v[i]+=z);b.bip+=s.bip;b.hn+=s.hn}}LP[y]=p;LB[y]=b}
const r3=v=>Math.round(v*1000)/1000;
const rel=(s,L,K)=>{const lr=L.v.map(z=>z/L.n),lb=L.hn/L.bip;if(!s.n||lr.some(z=>!z)||!lb)return null;return [...s.v.map((z,i)=>r3((z+K[i]*lr[i])/(s.n+K[i])/lr[i])),r3((s.hn+K[3]*lb)/(s.bip+K[3])/lb)]};
let np=0,nb=0;
for(const c of J.cards){delete c.pq;delete c.bq;const nm=c.n.replace(/#\d+$/,''),Y=R[c.y],T=Y&&Y[c.t];if(!T)continue;
  if(c.k==='P'){const rows=(T.P||[]).filter(x=>x[0]===nm);if(!rows.length)continue;const x=rows.length>1?rows.sort((a,b)=>Math.abs(ip(a[12])-c.s[6])-Math.abs(ip(b[12])-c.s[6]))[0]:rows[0];const q=rel(pS(x),LP[c.y],[70,170,1320,2000]);if(q){c.pq=q;np++}}
  else{const rows=(T.H||[]).filter(x=>x[0]===nm);if(!rows.length)continue;const x=rows.length>1&&c.x?rows.sort((a,b)=>Math.abs(+a[4]-c.x[0])-Math.abs(+b[4]-c.x[0]))[0]:rows[0];const q=rel(bS(x),LB[c.y],[60,120,170,820]);if(q){c.bq=q;nb++}}}
fs.writeFileSync(f,JSON.stringify(J));console.log('실제 비율: 투수',np,'타자',nb);
