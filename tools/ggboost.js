// 골든글러브 보너스(2026-11-30 SJ): 타자 교타·장타·수비 +2, 투수 구위·변화·제구 +2 (스킬 ×1.25는 그대로). c.gb=1로 표시해 재실행해도 한 번만 적용
// 사용: node tools/ggboost.js data/cards.json   (special.js → adv.js → eraratio.js 다음에 실행)
const fs=require('fs'),f=process.argv[2]||'data/cards.json',D=JSON.parse(fs.readFileSync(f));let n=0;
for(const c of D.cards){if(c.v!=='GG'||c.gb)continue;const idx=c.k==='B'?[0,1,5]:[1,2,3];for(const i of idx)c.r[i]=Math.min(120,c.r[i]+2);
  if(c.k==='B'&&c.ps)for(const p in c.ps)if(c.ps[p]!=null)c.ps[p]=Math.min(120,c.ps[p]+2);c.o+=1;c.gb=1;n++}
fs.writeFileSync(f,JSON.stringify(D));console.log('GG 보너스 적용',n);
