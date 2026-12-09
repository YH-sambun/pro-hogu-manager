// 한국시리즈 MVP 카드(KM): data/ksmvp_raw.txt(1982~)마다 1장. 2026-12-09 SJ '큰 경기형'
// 기본 카드(이름+연도+팀+투타가 같은 일반 카드)를 복사해 정신력 +5, 나머지 +2(상한 120, 야수는 포지션 수비도 +2)
// 코스트는 그대로, OVR은 공식 차이만 더함. 스킬 ×1.25, 포스트시즌 경기에서 전 능력 +3(체력 제외, 엔진 simTeam)
// 사용: node tools/ksmvp.js data/cards.json data/ksmvp_raw.txt   (다시 돌려도 KM을 지우고 다시 만듦. special.js를 다시 돌렸다면 그 뒤에 실행)
const fs=require('fs'),[,,f='data/cards.json',rf='data/ksmvp_raw.txt']=process.argv,D=JSON.parse(fs.readFileSync(f));
const BB=[2,2,2,2,2,2,5],PB=[2,2,2,2,2,5];
const W=(k,p,r)=>k==='B'?(r[0]*.28+r[1]*.27+r[2]*.13+r[4]*.1+r[5]*.14+r[6]*.05)/.97:(p==='SP'?(r[0]*.15+r[1]*.2+r[2]*.2+r[3]*.25+r[4]*.15+r[5]*.05):(r[0]*.2+r[1]*.25+r[2]*.2+r[3]*.25+r[5]*.1));
D.cards=D.cards.filter(c=>c.v!=='KM');const nm=c=>c.n.replace(/#\d+$/,''),add=[],miss=[];
for(const line of fs.readFileSync(rf,'utf8').split('\n')){if(!line.trim()||line.startsWith('#'))continue;const [y,n,tm,k]=line.trim().split(';');
  const L=D.cards.filter(c=>!c.v&&!c.tx&&c.y===+y&&nm(c)===n&&c.t===tm&&c.k===k).sort((a,b)=>b.o-a.o);
  if(!L.length){miss.push(y+' '+n+' '+tm);continue}const c=L[0],B=c.k==='B'?BB:PB,r=c.r.map((x,j)=>Math.min(120,x+B[j]));
  add.push({...c,v:'KM',r,o:c.o+Math.round(W(c.k,c.p,r))-Math.round(W(c.k,c.p,c.r)),...(c.ps&&c.k==='B'?{ps:Object.fromEntries(Object.entries(c.ps).map(([q,x])=>[q,x==null?x:Math.min(120,x+2)]))}:{})})}
D.cards.push(...add);fs.writeFileSync(f+'.tmp',JSON.stringify(D));fs.renameSync(f+'.tmp',f);
console.log('KM',add.length,'못 찾음',miss.length,miss.join(' '));
