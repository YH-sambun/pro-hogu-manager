// 기여도 순 코스트(2026-12-09 SJ): 역할(타자·선발·불펜) 안에서 '시즌 기여도' 순으로 코스트를 다시 매김. 역할별 코스트 장수는 그대로(팩·분해 등 경제 유지)
//  기여도 = 실제 팀 1만 5천 경기 시뮬에서 카드별 시즌 득실점(대체 선수 대비: 타자 600타석당 20점, 선발 9이닝당 1.1점, 불펜 0.5점)을
//  OVR·실제 비율(c.pq/c.bq 로그)·체력 등으로 회귀한 식(아래 CO). 특수 카드는 '새 일반 코스트 + (예전 특수 - 예전 일반)'(1~10)
//  사용: node tools/cost_value.js data/cards.json   (core2.js로 보이는 능력치·OVR을 계산하므로 uncap.js·pq_real.js 다음에 실행)
const fs=require('fs'),path=require('path'),cf=process.argv[2];const G=require(path.join(__dirname,'../src/core2.js'));const D=JSON.parse(fs.readFileSync(cf));G.loadCards(JSON.parse(JSON.stringify(D)));
const CO={"B": [-254.3021932033187, 5.641562398067198, -3.9953341533643325, 13.997641858134871, 2.7860109012977174, 49.645207443250904, -0.03279132082372173, -0.7563862705964843], "SP": [-78.8463281254065, 1.773320404030866, 30.87060757791109, -12.356712859426427, -20.550437016103512, -153.39015795506506, -0.0271156715221945], "RP": [3.269503426858027, 0.13106104331191096, 15.338471560683578, -12.236878191515547, -8.603157449874328, -53.23465075958018, -0.0697862843872654]};
const L=Math.log,q=(a,i)=>L(a?a[i]:1),feat=(c,r)=>r==='B'?[1,c.ovr,q(c.bq,0),q(c.bq,1),q(c.bq,2),q(c.bq,3),c.r.spd,c.r.def]:r==='SP'?[1,c.ovr,q(c.pq,0),q(c.pq,1),q(c.pq,2),q(c.pq,3),c.r.sta]:[1,c.ovr,q(c.pq,0),q(c.pq,1),q(c.pq,2),q(c.pq,3),c.r.men];
const role=c=>c.k==='B'?'B':c.p==='SP'?'SP':'RP',key=c=>c.y+'-'+c.t+'-'+c.n,byId={};for(const c of G.CARDS)byId[c.id]=c;
const REG=c=>c.k==='B'?(c.x?c.x[0]:0)>=150:((c.s&&c.s[6])||0)*4.3>=200;const reg=D.cards.filter(c=>!c.v&&c.l!=='국가대표'&&byId[key(c)]),NC={};
for(const r of ['B','SP','RP']){const L2=reg.filter(c=>role(c)===r).map(c=>({c,v:feat(byId[key(c)],r).reduce((s,x,i)=>s+x*CO[r][i],0)}));const cnt={};for(const x of L2)cnt[x.c.c]=(cnt[x.c.c]||0)+1;
  L2.sort((a,b)=>a.v-b.v||a.c.c-b.c.c);
  // 2026-12-16 SJ: 장수 고정은 '충분히 뛴 카드'(타자 150타석·투수 상대타자 200 이상, tools/pt_shrink.js 기준)끼리만. 그들의 코스트별 장수로 기여도 경계선을 정하고,
  //  출전이 적은 카드는 그 경계선에 그냥 대어 봄(그해 기여가 적으면 1코스트). 그래서 1코스트 장수는 늘고 주전급 코스트 분포는 그대로
  const R2=L2.filter(x=>REG(x.c)),c2={};for(const x of R2)c2[x.c.c]=(c2[x.c.c]||0)+1;const th=[];{let i=0;for(const k of Object.keys(c2).map(Number).sort((a,b)=>a-b)){i+=c2[k];th.push([k,R2[i-1].v])}}
  for(const x of L2){let k=th[th.length-1][0];for(const [kk,mx] of th)if(x.v<=mx){k=kk;break}NC[key(x.c)]=[x.c.c,k]}}
let ch=0;for(const c of D.cards){const x=NC[key(c)];if(!x)continue;if(!c.v){if(c.c!==x[1])ch++;c.c=x[1]}else c.c=c.v==='KM'?Math.max(1,Math.min(10,x[1]+(c.c-x[0]))):x[1]} // 2026-12-09 SJ: 같은 선수·같은 연도 특수 카드(EX·연습생 포함)는 일반 카드와 같은 코스트. 단 한국시리즈 MVP(KM)는 시리즈 성적으로 코스트를 따로 매겨서(tools/ksmvp.js) 일반 카드와의 차이를 유지
fs.writeFileSync(cf+'.tmp',JSON.stringify(D));fs.renameSync(cf+'.tmp',cf);console.log('코스트 바뀐 일반 카드',ch,'/',reg.length);
