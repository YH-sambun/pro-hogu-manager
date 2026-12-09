// 빌드용(2026-12-09 폰 로딩 속도): core2.loadCards 결과(카드 파생값)를 미리 계산해 배포 파일로 저장 → 폰에서는 core2.loadPre가 계산 없이 채움
// usage: node tools/precards.js <src/core2.js> <원본 cards.json> <출력.json>
// 저장 후 같은 파일을 loadPre로 다시 읽어 loadCards 결과와 카드 하나하나(키 순서 포함)·byId·TEAMYEARS·배율이 똑같은지 확인하고, 다르면 실패(빌드 중단)
const fs=require('fs'),path=require('path');
const [,,corePath,src,out]=process.argv;
const core=require(path.resolve(corePath));
const raw=JSON.parse(fs.readFileSync(src,'utf8'));
const nos=raw.cards.map(c=>c.no==null?null:c.no),X=raw.cards.map(c=>c.x||null);
core.loadCards(raw);
const C=core.CARDS;
raw.cards.forEach((r,i)=>{if(r.no!=null&&C[i])C[i].no=r.no}); // 화면 시작 코드가 하던 것과 같음
const ser=o=>JSON.stringify(o,(k,v)=>v===undefined?'__U__':v);
const ref={C:C.map(ser),by:ser(Object.keys(core.byId).map(k=>[k,C.indexOf(core.byId[k])])),ty:ser(core.TEAMYEARS),sf:ser(core.SCALE_F),g:ser(core.preGlobals())};
// 키 순서: 카드별 순서를 모두 지키는 전체 순서('no'는 시작 코드가 맨 끝에 붙임)
const keys=[];{const first=new Map(),E=new Map(),ind=new Map();for(const c of C){const ks=Object.keys(c).filter(k=>k!=='no');ks.forEach(k=>{if(!first.has(k)){first.set(k,first.size);E.set(k,new Set());ind.set(k,0)}});for(let q=1;q<ks.length;q++){const a=ks[q-1],b=ks[q];if(!E.get(a).has(b)){E.get(a).add(b);ind.set(b,ind.get(b)+1)}}}
  const ready=[...first.keys()].filter(k=>!ind.get(k));while(ready.length){ready.sort((a,b)=>first.get(a)-first.get(b));const k=ready.shift();keys.push(k);for(const b of E.get(k)){ind.set(b,ind.get(b)-1);if(!ind.get(b))ready.push(b)}}
  if(keys.length!==first.size)throw new Error('키 순서를 정할 수 없음')}
const enc={r:'r',ri:'ri',psi:'psi',st:'st',xb:'xb',bo:'bo'},BK=['con','pow','eye','bun','spd','def','men'],PK=['vel','stu','brk','ctl','sta','men'];
const cols={},sp={},tab={},n=C.length,prim=v=>v===null||typeof v!=='object';
const exc=(k,f)=>{const x={};C.forEach((c,i)=>{if(c[k]!==f(c))x[i]=c[k]});return x};
for(const k of keys){const all=C.every(c=>k in c);
  if(!all){if(enc[k])throw new Error('enc sparse '+k);const m={};C.forEach((c,i)=>{if(k in c)m[i]=c[k]});sp[k]=m;continue}
  const e=enc[k],V=C.map(c=>c[k]);
  if(e==='r'){cols[k]=C.map(c=>(c.type==='B'?BK:PK).map(x=>c.r[x]));continue}
  if(e)continue;
  if(k==='id'){enc[k]='id';tab[k]={x:exc(k,c=>c.year+'-'+c.team+'-'+(c.on||c.name)+(c.v?'·'+c.v:''))};continue}
  if(k==='pk'){enc[k]='pk';tab[k]={x:exc(k,c=>(c.on||c.name)+'|'+(c.hs0||c.hs||c.type))};continue}
  if(V.every(prim)){const cnt=new Map();for(const v of V)cnt.set(v,(cnt.get(v)||0)+1);let d,dn=0;for(const [v,m] of cnt)if(m>dn){d=v;dn=m}
    if(dn>=n*.8){const x={};V.forEach((v,i)=>{if(v!==d)x[i]=v});enc[k]='def';tab[k]={d,x};continue}
    if(V.every(v=>v==null||typeof v==='string')&&cnt.size<n/3){const T=[...new Set(V.filter(v=>v!=null))],ix=new Map(T.map((v,i)=>[v,i]));enc[k]='dict';tab[k]=T;cols[k]=V.map(v=>v==null?v:ix.get(v));continue}
    cols[k]=V;continue}
  if(V.every(v=>v==null||typeof v==='object')){const T=[],ix={};const A=V.map(v=>{if(v==null)return v;const s=JSON.stringify(v);if(!(s in ix)){ix[s]=T.length;T.push(v)}return ix[s]});
    if(T.length<A.filter(v=>v!=null).length*.4){enc[k]='tab';tab[k]=T;cols[k]=A;continue}}
  cols[k]=V}
const o={v:raw.v,src:raw.src,pre:1,n:C.length,keys,enc,cols,sp,tab,aux:{x:X},no:nos,g:core.preGlobals()};
const txt=JSON.stringify(o);
// 확인
core.loadCards(JSON.parse(txt));
const C2=core.CARDS;let bad=0;
if(C2.length!==C.length)throw new Error('카드 수 다름');
for(let i=0;i<C2.length;i++)if(ser(C2[i])!==ref.C[i]){if(bad++<3)console.error('다름',i,ref.C[i].slice(0,200))}
if(ser(Object.keys(core.byId).map(k=>[k,C2.indexOf(core.byId[k])]))!==ref.by){bad++;console.error('byId 다름')}
if(ser(core.TEAMYEARS)!==ref.ty){bad++;console.error('TEAMYEARS 다름')}
if(ser(core.preGlobals())!==ref.g){bad++;console.error('LGX·배율 다름')}
if(ser(core.SCALE_F)!==ref.sf){bad++;console.error('SCALE_F 다름')}
if(bad){console.error('미리 계산 결과가 loadCards와 다름:',bad);process.exit(1)}
fs.writeFileSync(out,txt);
console.log('precards ok',C.length,'cards',txt.length,'bytes');
