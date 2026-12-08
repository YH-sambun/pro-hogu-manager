// MVP 카드(MV): KBO 정규시즌 MVP(src/core2.js의 MVP 목록, 1982~)마다 1장. 2026-12-08 SJ
// 기본 카드(이름+연도가 같은 일반 카드 중 OVR 최고 1장, core2 loadCards의 MVP 규칙과 같음)를 복사해 능력치 +4(상한 120), OVR +3. 스킬 블록 ×1.25(엔진)
// 로딩 때 MVP 시즌 보너스(+3, 코스트 +1)는 기존처럼 따로 붙음. 팩에서 일반 확률로 나오고 스타 이벤트 팩 특별 카드에 포함
// 사용: node tools/mvp.js data/cards.json   (재실행해도 MV를 지우고 다시 만듦. special.js를 다시 돌렸다면 그 뒤에 실행)
const fs=require('fs'),f=process.argv[2]||'data/cards.json',D=JSON.parse(fs.readFileSync(f));
const core=fs.readFileSync(__dirname+'/../src/core2.js','utf8');const MVP=core.match(/const MVP=new Set\('([^']+)'/)[1].split(' ');
D.cards=D.cards.filter(c=>c.v!=='MV');const nm=c=>c.n.replace(/#\d+$/,''),add=[],miss=[];
for(const k of MVP){const n=k.slice(0,-4),y=+k.slice(-4);const L=D.cards.filter(c=>!c.v&&!c.tx&&c.y===y&&nm(c)===n).sort((a,b)=>b.o-a.o);
  if(!L.length){miss.push(k);continue}const c=L[0];
  add.push({...c,v:'MV',r:c.r.map(v=>Math.min(120,v+4)),o:c.o+3,...(c.ps?{ps:Object.fromEntries(Object.entries(c.ps).map(([p,v])=>[p,v==null?v:Math.min(120,v+4)]))}:{})})}
D.cards.push(...add);fs.writeFileSync(f+'.tmp',JSON.stringify(D));fs.renameSync(f+'.tmp',f);
console.log('MV',add.length,'못 찾음',miss.length,miss.join(' '));
