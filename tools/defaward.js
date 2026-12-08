// 수비상 카드(DF): KBO 수비상 수상자(2023~, data/def_raw.txt)마다 1장. 2026-12-09 SJ
// 기본 카드(이름+연도+팀이 같은 일반 카드)를 복사해 야수 교타+2·주력+1·수비+5(포지션 수비도 +5), 투수 제구+3·멘탈+2. 상한 120
// 코스트는 그대로, OVR은 공식 차이만 더함. 스킬 ×1.25, 투수는 견제 효과(엔진 DFP)
// 사용: node tools/defaward.js data/cards.json data/def_raw.txt   (다시 돌려도 DF를 지우고 다시 만듦. special.js를 다시 돌렸다면 그 뒤에 실행)
const fs=require('fs'),[,,f='data/cards.json',rf='data/def_raw.txt']=process.argv,D=JSON.parse(fs.readFileSync(f));
const BB=[2,0,0,0,1,5,0],PB=[0,0,0,3,0,2];
const W=(k,p,r)=>k==='B'?(r[0]*.28+r[1]*.27+r[2]*.13+r[4]*.1+r[5]*.14+r[6]*.05)/.97:(p==='SP'?(r[0]*.15+r[1]*.2+r[2]*.2+r[3]*.25+r[4]*.15+r[5]*.05):(r[0]*.2+r[1]*.25+r[2]*.2+r[3]*.25+r[5]*.1));
D.cards=D.cards.filter(c=>c.v!=='DF');const nm=c=>c.n.replace(/#\d+$/,''),add=[],miss=[];
for(const line of fs.readFileSync(rf,'utf8').split('\n')){if(!line.trim()||line.startsWith('#'))continue;const [y,...ps]=line.trim().split(';');
  for(const p of ps){const [pos,v]=p.split('='),t=v.split(' ');for(let i=0;i+1<t.length;i+=2){const n=t[i],tm=t[i+1];
    const L=D.cards.filter(c=>!c.v&&!c.tx&&c.y===+y&&nm(c)===n&&c.t===tm&&(pos==='P'?c.k==='P':c.k==='B')).sort((a,b)=>b.o-a.o);
    if(!L.length){miss.push(y+' '+n+' '+tm);continue}const c=L[0],B=c.k==='B'?BB:PB,r=c.r.map((x,j)=>Math.min(120,x+B[j]));
    add.push({...c,v:'DF',gg:pos,r,o:c.o+Math.round(W(c.k,c.p,r))-Math.round(W(c.k,c.p,c.r)),...(c.ps&&c.k==='B'?{ps:Object.fromEntries(Object.entries(c.ps).map(([q,x])=>[q,x==null?x:Math.min(120,x+5)]))}:{})})}}}
D.cards.push(...add);fs.writeFileSync(f+'.tmp',JSON.stringify(D));fs.renameSync(f+'.tmp',f);
console.log('DF',add.length,'못 찾음',miss.length,miss.join(' '));
