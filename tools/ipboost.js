// 이닝 소화 보너스(2026-11-30 SJ 최종: 체력에만, 코스트 그대로): 팀 경기 수 대비 투구 이닝 비율 70%↑ 선발 체력 +2, 85%↑ +4, 100%(규정이닝)↑ +6
// c.ipb에 단계(0~3)를 남겨 재실행해도 한 번만. 사용: node tools/ipboost.js data/cards.json data/kbo_raw_1982_2026.json
const fs=require('fs'),f=process.argv[2]||'data/cards.json',D=JSON.parse(fs.readFileSync(process.argv[3]||'data/kbo_raw_1982_2026.json')),J=JSON.parse(fs.readFileSync(f));
const TG={};for(const y in D)for(const t in D[y]){let w=0;for(const r of D[y][t].P||[])w+=(+r[6]||0)+(+r[7]||0);TG[y+'|'+t]=w}
const ip=v=>{const f=Math.round((v%1)*10);return Math.floor(v)+(f>=6?2:f>=2?1:0)/3};let n=0,cnt=[0,0,0,0];
for(const c of J.cards){if(c.k!=='P'||c.p!=='SP'||!c.s||c.ipb!=null)continue;const g=TG[c.y+'|'+c.t];if(!g){c.ipb=0;continue}
  const sh=ip(c.s[6])/g,b=sh>=1?3:sh>=.85?2:sh>=.7?1:0;c.ipb=b;cnt[b]++;if(!b)continue;c.r[4]=Math.min(120,c.r[4]+2*b);c.o+=Math.round(.15*2*b);n++}
fs.writeFileSync(f,JSON.stringify(J));console.log('이닝 보너스(체력) 적용',n,'(+2/+4/+6)',cnt.slice(1).join('/'));
