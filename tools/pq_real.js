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
// 2026-12-09 SJ: 카드 = 그 시즌 실제 성적(A안). 예전 세이버 안정화 표본(투수 70·170·1320·2000, 타자 60·120·170·820)은 '다음 시즌 예측'용이라 엘리트 투수가 평균 쪽으로 크게 당겨졌음
//  이제 삼진·볼넷·홈런은 표본이 아주 작을 때만 조금 당기고(20·40·60타석), BABIP는 수비·운 몫이 커서 일부만 당김(300타구)
const KP=(process.env.KP||'20,40,60,300').split(',').map(Number),KB=(process.env.KB||'20,40,40,250').split(',').map(Number);
const r3=v=>Math.round(v*1000)/1000;
// 2026-12-16 SJ: 카드 = '그해 리그 안에서 최종 성적의 위치'. 능력치(convert.js)와 같은 원칙으로, 실제 비율을 출전량만큼만 믿고 나머지는 대체 선수 수준으로 채움
//  타자 W=타석/(타석+200), 대체 수준 K×1.15·BB×0.85·HR×0.7·BABIP×0.9 / 투수 W=상대타자/(상대타자+300), 대체 수준 K×0.85·BB×1.15·HR×1.15·BABIP×1.05  (12/9 A안 '거의 안 당김'은 폐기)
const RPL={B:{w:200,n0:150,m:[1.15,.85,.7,.9]},P:{w:300,n0:200,m:[.85,1.15,1.15,1.05]}}; // n0: tools/pt_shrink.js와 같은 소표본 기준(그 미만은 출전 비율만큼 더 당김)
const rel=(s,L,K,typ)=>{const lr=L.v.map(z=>z/L.n),lb=L.hn/L.bip;if(!s.n||lr.some(z=>!z)||!lb)return null;const R=RPL[typ],W=s.n/(s.n+R.w)*Math.min(1,s.n/R.n0),bl=(o,m)=>W*o+(1-W)*m;
  return [...s.v.map((z,i)=>r3(bl(z/s.n/lr[i],R.m[i]))),r3(bl(s.bip?(s.hn/s.bip)/lb:1,R.m[3]))]};
let np=0,nb=0;
for(const c of J.cards){delete c.pq;delete c.bq;const nm=c.n.replace(/#\d+$/,''),Y=R[c.y],T=Y&&Y[c.t];if(!T)continue;
  if(c.k==='P'){const rows=(T.P||[]).filter(x=>x[0]===nm);if(!rows.length)continue;const x=rows.length>1?rows.sort((a,b)=>Math.abs(ip(a[12])-c.s[6])-Math.abs(ip(b[12])-c.s[6]))[0]:rows[0];const q=rel(pS(x),LP[c.y],KP,'P');if(q){c.pq=q;np++}}
  else{const rows=(T.H||[]).filter(x=>x[0]===nm);if(!rows.length)continue;const x=rows.length>1&&c.x?rows.sort((a,b)=>Math.abs(+a[4]-c.x[0])-Math.abs(+b[4]-c.x[0]))[0]:rows[0];const q=rel(bS(x),LB[c.y],KB,'B');if(q){c.bq=q;nb++}}}
// 2026-12-09 SJ 절충안: 타고투저 시즌엔 투수끼리 차이(리그 대비 비율의 퍼짐)가 줄어듦(1982~2026 상관 -0.49. 예: 2014 밴헤켄 FIP 비율 0.65, 2023 페디 0.57인데 그해 안에서 얼마나 압도했는지(z)는 둘 다 2.1)
//  그래서 시즌마다 지표별 퍼짐(로그 비율의 표준편차, 투수 100타자·타자 200타석 이상)을 구해 전체 평균 퍼짐과의 차이를 절반만 메움: log(배수) × (0.5 + 0.5×평균퍼짐/그해퍼짐), 0.8~1.25배 제한
{const SPR=(k,key,min)=>{const by={};for(const c of J.cards){const q=c[key];if(!q||c.v||(k==='P'?c.s[7]&&(c.pbf||0)<0:0))continue;const n=k==='P'?(c.s[6]||0)*4.3:(c.x&&c.x[0])||0;if(n<min)continue;(by[c.y]=by[c.y]||[]).push(q)}
   const sd=a=>{const m=a.reduce((s,x)=>s+x,0)/a.length;return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/a.length)},S={};for(const y in by)S[y]=[0,1,2,3].map(i=>sd(by[y].map(q=>Math.log(q[i]))));
   const ys=Object.keys(S),avg=[0,1,2,3].map(i=>ys.reduce((s,y)=>s+S[y][i],0)/ys.length),F={};for(const y of ys)F[y]=[0,1,2,3].map(i=>Math.max(.8,Math.min(1.25,.5+.5*avg[i]/S[y][i])));return F};
 const FP=SPR('P','pq',100),FB=SPR('B','bq',200);
 for(const c of J.cards){if(c.pq&&FP[c.y])c.pq=c.pq.map((v,i)=>r3(Math.exp(Math.log(v)*FP[c.y][i])));if(c.bq&&FB[c.y])c.bq=c.bq.map((v,i)=>r3(Math.exp(Math.log(v)*FB[c.y][i])))}
 console.log('시즌 퍼짐 보정(투수 K·BB·HR·BABIP) 2014',FP[2014]&&FP[2014].map(x=>x.toFixed(2)).join('/'),'2023',FP[2023]&&FP[2023].map(x=>x.toFixed(2)).join('/'),'1993',FP[1993]&&FP[1993].map(x=>x.toFixed(2)).join('/'))}
fs.writeFileSync(f,JSON.stringify(J));console.log('실제 비율: 투수',np,'타자',nb);
