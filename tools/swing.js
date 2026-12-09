// 스윙맨 표시(2026-12-09 SJ): 그 시즌 선발·불펜을 오간 투수는 중계로 써도 선발 적성 페널티 없음
//  c.sw=2: 불펜 적성인데 그 시즌 선발로 3번 이상 나온 투수(오프너·대체 선발, 예: 2018 SK 김태훈 61경기 4선발) → 선발로 내도 불펜식 피로
//  KBO 수비 기록(투수 행: [이름,'투수',경기,선발])에서 선발 비율 20~80% + 10경기 이상이면 c.sw=1. 사용: node tools/swing.js data/cards.json data/kbo_raw_1982_2026.json
const fs=require('fs'),[,,cf,rp]=process.argv,D=JSON.parse(fs.readFileSync(cf)),R=JSON.parse(fs.readFileSync(rp));const num=v=>+String(v||0).replace(/,/g,'')||0;let n=0;
for(const c of D.cards){delete c.sw;if(c.k!=='P')continue;const T=R[c.y]&&R[c.y][c.t];if(!T)continue;const nm=c.n.replace(/#\d+$/,''),r=(T.D||[]).find(x=>x[0]===nm&&x[1]==='투수');if(!r)continue;const g=num(r[2]),gs=num(r[3]);if(g>=10&&gs/g>=.2&&gs/g<=.8){c.sw=1;n++}else if(c.p==='RP'&&gs>=3){c.sw=2;n++}}
fs.writeFileSync(cf+'.tmp',JSON.stringify(D));fs.renameSync(cf+'.tmp',cf);console.log('스윙맨 카드',n);
