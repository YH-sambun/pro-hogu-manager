// 한국시리즈 MVP 카드(KM): data/ksmvp_raw.txt(1982~)마다 1장. 2026-12-09 SJ '큰 경기형'
// 기본 카드(이름+연도+팀+투타가 같은 일반 카드)를 복사해 정신력 +5, 나머지 +2(상한 120, 야수는 포지션 수비도 +2)
// 코스트는 그대로, OVR은 공식 차이만 더함. 스킬 ×1.25, 포스트시즌 경기에서 전 능력 +3(체력 제외, 엔진 simTeam)
// 사용: node tools/ksmvp.js data/cards.json data/ksmvp_raw.txt   (다시 돌려도 KM을 지우고 다시 만듦. special.js를 다시 돌렸다면 그 뒤에 실행)
const fs=require('fs'),[,,f='data/cards.json',rf='data/ksmvp_raw.txt']=process.argv,D=JSON.parse(fs.readFileSync(f));
const BB=[2,2,2,2,2,2,5],PB=[2,2,2,2,2,5];
const W=(k,p,r)=>k==='B'?(r[0]*.28+r[1]*.27+r[2]*.13+r[4]*.1+r[5]*.14+r[6]*.05)/.97:(p==='SP'?(r[0]*.15+r[1]*.2+r[2]*.2+r[3]*.25+r[4]*.15+r[5]*.05):(r[0]*.2+r[1]*.25+r[2]*.2+r[3]*.25+r[5]*.1));
// 2026-12-09 SJ 'C안 조절': 능력치를 그해 한국시리즈 성적으로 조정(data/ksmvp_stats.txt). 표본이 작아 타수·이닝에 비례해 시즌 쪽으로 당기고(타자 W=타수/(타수+25), 투수 W=타자수/(타자수+50)), 능력치별 -5~+10으로 제한. 보너스(+2/+5)는 그 위에
const sf=process.argv[4]||require('path').join(__dirname,'../data/ksmvp_stats.txt'),KS={};
for(const l of fs.readFileSync(sf,'utf8').split('\n')){if(!l.trim()||l[0]==='#')continue;const [y,k,...v]=l.trim().split(';');KS[y]={k,v:v.map(Number)}}
const CL=v=>Math.round(Math.max(-5,Math.min(10,v)));
function ksAdj(c,y){const S=KS[y];if(!S||S.k!==c.k)return {d:c.r.map(()=>0)};const d=c.r.map(()=>0);
  if(c.k==='B'){const [ab,h,hr,rbi,run]=S.v,x=c.x||[],sab=x[1]||1,savg=x[1]?x[2]/x[1]:c.s[0],shr=x[1]?x[5]/x[1]:0,W=ab/(ab+25),avg=h/Math.max(1,ab);
    d[0]=CL(W*(avg-savg)/.025*8);d[1]=CL(W*(3*hr/Math.max(1,ab)-3*shr)/.04*9);d[6]=CL(W*(avg-savg)/.025*3);
    if(avg<savg)d[6]=Math.min(10,4+Math.max(0,-d[0])+Math.max(0,-d[1])); /* SJ 2026-12-09: 시리즈 타율은 부진했지만 결정적 장면으로 MVP → 깎인 만큼 정신력으로 몰아줌(+4 기본, 최대 +10) */
    return {d,ks:[ab,h,hr,rbi,run]}}
  const [g,w,sv,outs,er]=S.v,ip=outs/3,bf=outs*1.4,W=bf/(bf+50),era=er*9/Math.max(.1,ip),dE=(c.s[0]||0)-era;
  d[1]=CL(W*dE/.6*3);d[3]=CL(W*dE/.6*2);d[5]=CL(W*dE/.6*3);return {d,ks:[g,w,sv,+(Math.floor(outs/3)+(outs%3)/10).toFixed(1),er]}}
D.cards=D.cards.filter(c=>c.v!=='KM');const nm=c=>c.n.replace(/#\d+$/,''),add=[],miss=[];
for(const line of fs.readFileSync(rf,'utf8').split('\n')){if(!line.trim()||line.startsWith('#'))continue;const [y,n,tm,k]=line.trim().split(';');
  const L=D.cards.filter(c=>!c.v&&!c.tx&&c.y===+y&&nm(c)===n&&c.t===tm&&c.k===k).sort((a,b)=>b.o-a.o);
  if(!L.length){miss.push(y+' '+n+' '+tm);continue}const c=L[0],B=c.k==='B'?BB:PB,A=ksAdj(c,y),r=c.r.map((x,j)=>Math.max(1,Math.min(120,x+B[j]+A.d[j])));
  const dO=Math.round(W(c.k,c.p,r))-Math.round(W(c.k,c.p,c.r)); /* 코스트(SJ 2026-12-09): 별도 카드로 보고 기본 보너스(+2)를 넘는 OVR 상승 2.3당 +1, 상한 10 */
  add.push({...c,v:'KM',r,...(A.ks?{ks:A.ks,ksd:A.d}:{}),o:c.o+dO,c:Math.min(10,c.c+Math.max(0,Math.round((dO-2)/2.3))),...(c.ps&&c.k==='B'?{ps:Object.fromEntries(Object.entries(c.ps).map(([q,x])=>[q,x==null?x:Math.min(120,x+2+(A.d[5]||0))]))}:{})})}
D.cards.push(...add);fs.writeFileSync(f+'.tmp',JSON.stringify(D));fs.renameSync(f+'.tmp',f);
console.log('KM',add.length,'못 찾음',miss.length,miss.join(' '));
