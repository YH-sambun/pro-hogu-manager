// 99 상한 복원(2026-12-04 SJ): convert.js·adv.js·eraratio.js가 일반 카드를 99에서 잘라(특수 카드는 120) 실제 기록상 더 높은 능력치가 사라졌음
// 원자료로 '상한 그대로'와 '상한 120'을 둘 다 다시 계산해서, 잘린 양을 일반 카드 c.uo(능력치 순서 배열)에 저장. 보이는 능력치 재조정(core2.js loadCards)이 c.r+c.uo를 실제 값으로 씀
// 사용: node tools/uncap.js data/cards.json data/kbo_raw_1982_2026.json   (여러 번 돌려도 같은 결과: c.uo를 새로 씀)
const fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process'),[,,cf,rp]=process.argv,T=path.resolve(__dirname);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'uncap-'));
for(const d of ['a','b']){fs.mkdirSync(path.join(tmp,d));for(const f of ['convert.js','adv.js','eraratio.js']){let s=fs.readFileSync(path.join(T,f),'utf8');
  if(d==='b'){s=s.split('cl(v,25,99)').join('cl(v,25,120)').split('cl(40+9*ipg,45,99)').join('cl(40+9*ipg,45,120)').split('c.v?120:99').join('120')}fs.writeFileSync(path.join(tmp,d,f),s)}
  const o=path.join(tmp,d,'cards.json'),R=path.resolve(rp);cp.execFileSync('node',[path.join(tmp,d,'convert.js'),R,o]);cp.execFileSync('node',[path.join(tmp,d,'adv.js'),o,R]);cp.execFileSync('node',[path.join(tmp,d,'eraratio.js'),o,R])}
const key=c=>c.y+'|'+c.t+'|'+c.n+'|'+c.k,ld=d=>{const m={};for(const c of JSON.parse(fs.readFileSync(path.join(tmp,d,'cards.json'))).cards)m[key(c)]=c;return m},A=ld('a'),B=ld('b');
const D=JSON.parse(fs.readFileSync(cf));let n=0;
for(const c of D.cards){delete c.uo;if(c.v)continue;const a=A[key(c)],b=B[key(c)];if(!a||!b)continue;const d=b.r.map((v,i)=>v-a.r[i]);if(d.some(x=>x>0)){c.uo=d.map(x=>Math.max(0,x));n++}}
fs.writeFileSync(cf+'.tmp',JSON.stringify(D));fs.renameSync(cf+'.tmp',cf);fs.rmSync(tmp,{recursive:true});console.log('상한 복원 카드',n);
