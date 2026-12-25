// ===== 친구 리그 (Firebase: Google 로그인 + Firestore) =====
// window.FB 는 Firebase 배포본의 module 스크립트가 채워 넣는다. 없으면 안내만 보여 준다.
const ON={user:null,leagues:[],cur:null,teams:{},games:[],sum:{},loadedL:null,msg:'',busy:false,sync:'',lastPush:0};
const fb=()=>window.FB;
// ===== 클라우드 저장(v2, 2026-11-25) =====
// users/{uid}            : 작은 요약 문서. v·ts·name·cards(보유 종류 수)와 콘솔에서 바로 고칠 수 있는 pt·tix·exShard·tq·sq
// users/{uid}/save/owned : {c:{카드id:장수}} 보유 카드(맵, 콘솔 편집 가능)
// users/{uid}/save/team  : {j:팀·라인업 JSON}
// users/{uid}/save/rest  : {j:나머지(스킬 블록·덱·유학·시즌 등) JSON}
// 저장: 바뀐 하위 문서만 한 번에(batch) 씀. 불러오기: 평소엔 요약 문서 1개만 읽고, 다른 기기에서 더 최근에 저장했을 때만 하위 문서 3개를 읽음
// 콘솔에서 pt 등 요약 필드를 고치면 다음 접속 때 자동 반영. 보유 카드·나머지를 콘솔에서 고쳤다면 요약 문서 ts를 더 큰 수로 바꿔 주면 반영됨
const TOPK=['pt','tix','exShard','tq','sq'],LOCALK=new Set(['photos','photoTs','phPull','cl','uid','work']) /* 업무 모드는 기기별(SJ 2026-11-30: 동기화 때 다른 기기 값으로 되돌아감) */;
const canon=v=>v&&typeof v==='object'?(Array.isArray(v)?'['+v.map(canon).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}'):JSON.stringify(v===undefined?null:v);
const topOf=o=>{const t={};for(const k of TOPK)if(o[k]!=null)t[k]=o[k];return t};
function packSave(){syncTeam();const o=JSON.parse(JSON.stringify(S,function(k,v){return this===S&&(TRANS.has(k)||LOCALK.has(k))?undefined:v}));
  const owned=o.owned||{},team=o.team||{};delete o.owned;delete o.team;const top=topOf(o);for(const k of TOPK)delete o[k];delete o.ts; // ts는 요약 문서에만
  let blk=null;if(JSON.stringify(o.blocks||[]).length>BLK_BIG){const bl=o.blocks||[];delete o.blocks;const bk=Array.from({length:BLK_N},()=>[]);bl.forEach((b,i)=>bk[blkB(b&&b.u)].push([i,b]));blk=bk.map(x=>JSON.stringify(x))} // 블록이 적으면 예전처럼 rest 안에(예전 버전 기기와 호환)
  return {top,owned,os:canon(owned),team:JSON.stringify(team),rest:JSON.stringify(o),blk}}
// 스킬 블록은 u 해시로 16묶음(save/blk_0..15)에 나눠 저장: 바뀐 묶음만 올림(SJ 2026-11-30 원칙: 과도한 패킷 금지 · 블록 3만 개 = 2.4MB)
const BLK_N=16,BLK_BIG=400000,blkB=u=>{u=String(u||'');let h=0;for(let i=0;i<u.length;i++)h=(h*31+u.charCodeAt(i))|0;return Math.abs(h)%BLK_N};
async function blkGet(F,ref){const D=await Promise.all(Array.from({length:BLK_N},(_,i)=>F.getDoc(ref('save','blk_'+i)))),js=D.map(d=>d.exists()?d.data().j:'[]'),A=[];for(const j of js)for(const x of JSON.parse(j||'[]'))A.push(x);A.sort((a,b)=>a[0]-b[0]);return {blocks:A.map(x=>x[1]),js}}
const stripS=()=>{const o={...S};for(const k of LOCALK)delete o[k];return o}; // 예전 형식(json 한 덩어리) 저장용
// 나머지 저장(rest)이 Firestore 문서 한도(1MB)를 넘으면 조각으로 나눠 save/rest(j·n) + save/rest_1..n-1에 저장(SJ 2026-11-30: 블록 3만 개 → 저장 실패 invalid-argument)
const REST_CH=300000,restSplit=str=>{const A=[];for(let i=0;i<str.length;i+=REST_CH)A.push(str.slice(i,i+REST_CH));return A.length?A:['']};
async function restGet(F,ref,r){if(!r||!r.exists())return null;const d=r.data(),n=d.n|0;if(n<=1)return d.j;const P=await Promise.all(Array.from({length:n-1},(_,i)=>F.getDoc(ref('save','rest_'+(i+1)))));return d.j+P.map(x=>x.exists()?x.data().j:'').join('')}
// 동기화 한 줄 세우기(SJ 2026-12-04 제보: 팩을 안 샀는데 포인트가 −81,000, −83,000씩 줄고 직전 팩 공개 연출이 다시 뜸).
// 원인: 올리기(cloudPush)와 받기(cloudPull)가 동시에 돌 수 있었음. 예) 창을 잠깐 숨겼다 보이면 숨길 때 올리기가 시작되고 보일 때 받기가 시작됨.
// 받기가 올리기 전의 클라우드·기준점을 읽은 채로 합치면 이 기기 변경분이 두 번 빠지거나(합치기) 클라우드 옛 값으로 되돌아감(콘솔 값 반영 판정).
// → 받기·올리기는 SYNCQ에서 하나씩만 돎. 올리기 안의 '먼저 받기'는 이미 줄 안이라 cloudPull0을 바로 부름
let SYNCQ=Promise.resolve();const syncLock=f=>{const p=SYNCQ.then(f,f);SYNCQ=p.catch(()=>{});return p};
let pushT=null;ON.last=ON.last||null; // 이 기기가 마지막으로 올린 하위 문서 내용(같으면 다시 안 씀)
// 동기화 수정(SJ 2026-11-26: PC에 있던 김광현 EX가 폰 접속 후 사라짐). 원인: 로그인 직후 클라우드를 읽기 전에 이 기기가 먼저 저장하거나(출석 보상 등),
// 이 기기 저장 시각이 더 늦으면 클라우드(다른 기기 진행분)를 통째로 덮어씀. → ① 클라우드를 한 번 읽어 맞추기 전에는 올리지 않음(ON.synced)
// ② 마지막으로 맞춘 시점의 보유량(기준점, 기기별 localStorage)을 기억해 두고, 양쪽이 다 바뀌었으면 '기준점 대비 증감'을 합침(mergeSave)
function cloudPush(now){const F=fb();if(!F||!ON.user||ON.synced!==ON.user.uid)return;if(!now&&pushT)return;clearTimeout(pushT); // 쓰기 한도(SJ 2026-11-30 일일 한도 초과): 저장마다 2.5초 뒤 올리던 것을 30초에 한 번으로 묶고, 창을 숨길 때 바로 올림
  pushT=setTimeout(()=>{pushT=null;syncLock(pushRun)},now?0:30000)}
async function pushRun(){const F=fb();if(!F||!ON.user)return;try{if(ON.synced!==ON.user.uid)return;const uid=ON.user.uid,ref=(...p)=>F.doc(F.db,'users',uid,...p);
    // 덮어쓰기 방지(SJ 2026-11-30: 오래 열어 둔 창이 옛 상태로 클라우드를 덮어 EX 여러 장이 사라짐): 올리기 전에 요약 문서 ts를 보고, 이 기기가 마지막으로 맞춘 뒤 다른 기기가 저장했으면 올리지 않고 먼저 받아 합침
    // 2026-12-04: 확인과 쓰기를 트랜잭션 하나로(확인한 뒤 쓰기 전에 다른 기기가 저장하면 그걸 덮어쓰던 틈을 막음). 트랜잭션이 없으면 예전처럼 확인 후 일괄 쓰기
    const B0=getBase(uid),stale=t=>t.exists()&&(!B0||(t.data().ts||0)>B0.ts);
    const toPull=async()=>{ON.synced=null;ON.sync='다른 기기 저장 확인 · 합치는 중';await cloudPull0();if(S)softRender()};
    if(!F.runTransaction&&stale(await F.getDoc(ref()))){await toPull();return}
    S.uid=uid;const ts=S.ts||Date.now(),snap=cbSnap(S),P=packSave(),L=ON.last||{};let n=0;
    if(F.writeBatch){try{const W=[];const set=(r,v)=>W.push([r,v]);
      if(L.os!==P.os){set(ref('save','owned'),{c:P.owned});n++}
      if(L.team!==P.team){set(ref('save','team'),{j:P.team});n++}
      if(L.rest!==P.rest||(P.blk&&!L.blk)){const C=restSplit(P.rest);set(ref('save','rest'),P.blk?{j:C[0],n:C.length,bk:BLK_N}:{j:C[0],n:C.length});for(let i=1;i<C.length;i++)set(ref('save','rest_'+i),{j:C[i]});n++}
      if(P.blk)for(let i=0;i<BLK_N;i++)if(!L.blk||L.blk[i]!==P.blk[i]){set(ref('save','blk_'+i),{j:P.blk[i]});n++}
      set(ref(),{v:2,ts,name:ON.user.displayName||'',cards:Object.keys(P.owned).length,...P.top});
      if(F.runTransaction){const st=await F.runTransaction(F.db,async tx=>{if(stale(await tx.get(ref())))return 1;for(const [r,v] of W)tx.set(r,v);return 0});if(st){await toPull();return}}
      else{const b=F.writeBatch(F.db);for(const [r,v] of W)b.set(r,v);await b.commit()}
      ON.last={os:P.os,team:P.team,rest:P.rest,blk:P.blk};S.cl=canon(P.top);setBase(uid,ts,snap);n=-1}
     catch(e){if(e.code!=='permission-denied')throw e;ON.v1=1}} // 규칙을 아직 안 바꿨으면 예전 형식으로
    if(n!==-1){await F.setDoc(ref(),{json:JSON.stringify(stripS()),ts,name:ON.user.displayName||''});setBase(uid,ts,snap)}
    try{await photoSync()}catch(e){ON.sync='사진 연동 실패: '+e.code}ON.sync=ON.sync&&ON.sync.startsWith('사진')?ON.sync:'클라우드 저장됨 '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})+(ON.v1?' (예전 형식: 보안 규칙 게시 필요)':'');if(view()==='online')render()}catch(e){ON.sync='클라우드 저장 실패: '+e.code}}
// 직접 올린 사진(S.photos) 기기 간 연동: users/{uid}/photos/{cardId} = {d: dataURL, ts}. 본문 문서(1MB 한도)와 분리.
// S.photoTs[id]=올린 시각, S.phPull=마지막으로 클라우드 사진을 받은 시각. ON.ph=클라우드에 있다고 아는 사진(id→dataURL)
ON.ph=ON.ph||null;
async function photoSync(){const F=fb();if(!F||!ON.user||!ON.ph||!F.deleteDoc)return;S.photos=S.photos||{};S.photoTs=S.photoTs||{};const col=['users',ON.user.uid,'photos'];
  for(const id in S.photos){if(ON.ph[id]===S.photos[id])continue;const d=S.photos[id];if(d.length>190000){ON.sync='사진 용량 초과 · 연동 제외';continue}
    if(!S.photoTs[id])S.photoTs[id]=Date.now();
    await F.setDoc(F.doc(F.db,...col,id),{d,ts:S.photoTs[id]});ON.ph[id]=d}
  for(const id in ON.ph)if(!S.photos[id]){await F.deleteDoc(F.doc(F.db,...col,id));delete ON.ph[id];delete S.photoTs[id]}
  await phIdxPut();S.phPull=Date.now()} // 여기까지 올린 사진은 클라우드와 맞춰짐
// 2026-12-02 읽기 줄이기: 사진 목록 색인 users/{uid}/save/phidx = {m:{cardId:ts}}. 세션 첫 동기화만 사진 전체를 읽고(색인도 맞춤),
// 그 뒤 화면 복귀 때 동기화는 색인 1개만 읽고 바뀐 사진만 받음(사진 1장이 최대 200KB라 매번 전부 받으면 데이터가 큼)
async function photoPull(){const F=fb();S.photos=S.photos||{};S.photoTs=S.photoTs||{};const last=S.phPull||0,got={},iref=F.doc(F.db,'users',ON.user.uid,'save','phidx');
  let idx=null;if(ON.phFull===ON.user.uid){try{const d=await F.getDoc(iref);if(d.exists())idx=d.data().m||{}}catch(e){}}
  if(idx){const need=Object.keys(idx).filter(id=>!S.photos[id]||(S.photoTs[id]||0)<(idx[id]||0));
    const D=await Promise.all(need.map(id=>F.getDoc(F.doc(F.db,'users',ON.user.uid,'photos',id))));D.forEach(x=>{if(x.exists())got[x.id]=x.data()});
    for(const id in idx)if(!got[id]&&S.photos[id])got[id]={d:(S.photoTs[id]||0)===(idx[id]||0)?S.photos[id]:null,ts:idx[id]}}
  else{const qs=await F.getDocs(F.collection(F.db,'users',ON.user.uid,'photos'));qs.forEach(x=>{got[x.id]=x.data()});ON.phFull=ON.user.uid;ON.phIdx=null}
  for(const id in got){const c=got[id];if(!S.photos[id]||(S.photoTs[id]||0)<(c.ts||0)){S.photos[id]=c.d;S.photoTs[id]=c.ts||0}}
  // 클라우드에 없는 로컬 사진: 마지막 동기화 뒤에 올린 것만 남기고(올라갈 예정), 그 전 것은 다른 기기에서 지운 것으로 봄
  for(const id in S.photos)if(!got[id]&&last&&S.photoTs[id]&&S.photoTs[id]<=last){delete S.photos[id];delete S.photoTs[id]}
  ON.ph={};for(const id in got)if(S.photos[id]===got[id].d)ON.ph[id]=got[id].d;if(idx){const o={};for(const k of Object.keys(idx).sort())o[k]=idx[k];ON.phIdx=JSON.stringify(o)}S.phPull=Date.now()}
async function phIdxPut(){const F=fb();if(!F||!ON.user||!ON.ph)return;const m={};for(const id of Object.keys(ON.ph).sort())m[id]=(S.photoTs||{})[id]||0;const j=JSON.stringify(m);if(j===ON.phIdx)return;
  await F.setDoc(F.doc(F.db,'users',ON.user.uid,'save','phidx'),{m});ON.phIdx=j}
function adoptCloud(o,uid){if(typeof DKH!=='undefined')DKH={};const ph=S.photos,pt=S.photoTs,pp=S.phPull,wk=S.work;S=o;S.photos=ph;S.photoTs=pt;S.phPull=pp;S.uid=uid;if(wk)S.work=wk;else delete S.work;
  if(typeof migSpecial==='function')migSpecial(S);if(typeof dkPull==='function')dkPull(S);if(typeof clearQ==='function')clearQ(S);if(typeof guardOwned==='function')guardOwned(S);else for(const id in S.owned)if(!byId[id])delete S.owned[id];
  try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){};ON.sync='클라우드 저장 불러옴';G=null;packOut=null}
// 덱 합치기(SJ 2026-11-26: 집에서 짠 덱이 다른 컴퓨터에서 안 보임). 저장은 '더 최근 기기 전체'가 이기는 방식이라
// 다른 기기에서 먼저 저장하면 이쪽 덱이 사라질 수 있었음 → 덱은 id 기준으로 양쪽을 합침. 지운 덱은 deckGone(id 목록)으로 되살아나지 않게
function mergeDecks(a,b){const gone=new Set([...(a.deckGone||[]),...(b.deckGone||[])]),m=new Map();
  for(const d of [...(b.decks||[]),...(a.decks||[])])if(d&&d.id&&!gone.has(d.id)){const o=m.get(d.id);if(!o||(d.ts||0)>=(o.ts||0))m.set(d.id,d)}a.decks=[...m.values()];a.deckGone=[...gone].slice(-200)}
// 기준점: 이 기기가 클라우드와 마지막으로 맞춘 때(올렸거나 받았을 때)의 클라우드 ts와 보유량. 계정별로 이 기기 localStorage에만 둠
const CNTK=['owned','tq','sq','tix'],NUMK=['pt','exShard'],LSTK=['blocks','eq'],CBK=()=>KEY+'-cb';
// 라인업류(SJ 2026-11-29: 폰이 켜질 때 먼저 저장해 '더 최근'이 되어 PC에서 고친 라인업·덱을 옛 것으로 덮음) → 기준점 이후 실제로 바뀐 쪽을 택함
const HK=['team','mt','teamK','modeDeck','decks','rotMode','mgr','tsel'],hsh=v=>{const t=canon(v===undefined?null:v);let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))|0;return h+':'+t.length};
// 2026-12-09(SJ: 어제 다른 PC에서 채운 스킬이 이 PC에서 사라짐): 블록·장비는 개별 내용(장착 카드·위치·회전)까지, 그 밖의 값은 키마다 해시를 기준점에 남겨
// '기준점 이후 실제로 바뀐 쪽'을 택함. 예전엔 둘 다 있는 블록은 '더 최근에 저장한 기기' 것을 통째로 써서, 켜자마자 저장한 기기가 다른 기기의 장착을 되돌렸음
const MKEYS=new Set([...CNTK,...NUMK,...LSTK,'dex','dexDone','ntc','msFin','gp','eqN','gone','olog','ts','uid','decks','deckGone']),genK=s=>Object.keys(s||{}).filter(k=>!MKEYS.has(k)&&!LOCALK.has(k)&&!(typeof TRANS!=='undefined'&&TRANS.has(k)));
const cbSnap=s=>JSON.parse(JSON.stringify({...Object.fromEntries(CNTK.map(k=>[k,s[k]||{}])),...Object.fromEntries(NUMK.map(k=>[k,+s[k]||0])),...Object.fromEntries(LSTK.map(k=>[k,(s[k]||[]).map(x=>x&&x.u).filter(Boolean)])),
  ih:Object.fromEntries(LSTK.map(k=>[k,Object.fromEntries((s[k]||[]).filter(x=>x&&x.u).map(x=>[x.u,hsh(x)]))])),
  h:Object.fromEntries([...new Set([...HK,...genK(s)])].map(k=>[k,hsh(s[k])]))}));
// 기준점은 메모리에도 둠(SJ 2026-11-30: 저장 공간이 차서 기준점 저장이 조용히 실패 → 동기화 때마다 같은 증가분을 다시 더해 확정권이 수십만 장으로 불어남)
function getBase(uid){if(ON.bm&&ON.bm.uid===uid)return ON.bm;try{const b=JSON.parse(localStorage.getItem(CBK())||'null');return b&&b.uid===uid?b:null}catch(e){return null}}
function setBase(uid,ts,snap){ON.bm={...snap,uid,ts};try{localStorage.setItem(CBK(),JSON.stringify(ON.bm))}catch(e){try{localStorage.removeItem(KEY+'-bak');localStorage.setItem(CBK(),JSON.stringify(ON.bm))}catch(e2){}}}
// 불어난 값 되돌리기: 이 기기 값이 클라우드(마지막으로 제대로 저장된 값)보다 터무니없이 크면 클라우드 값으로
function deflate(L,C,lg){let n=0;const big=(l,c,k)=>l>c*3+k;for(const k of ['tix','tq','sq']){const l=L[k]||{},c=(C&&C[k])||{};for(const id in l)if(big(l[id]|0,c[id]|0,30)){lg.push(k+':'+id+' '+l[id]+'→'+(c[id]|0));if(c[id])l[id]=c[id];else delete l[id];n++}}
  if(C&&C.owned&&L.owned)for(const id in L.owned)if(big(L.owned[id]|0,Math.max(1,C.owned[id]|0),20)){lg.push('owned:'+id+' '+L.owned[id]+'→'+Math.max(1,C.owned[id]|0));L.owned[id]=Math.max(1,C.owned[id]|0);n++}
  if(C&&C.pt!=null&&big(+L.pt||0,+C.pt||0,3e6)){lg.push('pt '+L.pt+'→'+C.pt);L.pt=C.pt;n++}if(C&&C.exShard!=null&&big(+L.exShard||0,+C.exShard||0,30)){L.exShard=C.exShard;n++}return n}
// L=이 기기, C=클라우드, B=기준점(없으면 null: 예전 버전에서 넘어온 첫 동기화 → 양쪽 중 큰 값/합집합으로 아무것도 잃지 않게)
// 카드·작전카드·확정권 장수와 포인트: 클라우드 값 + 이 기기에서 기준점 이후 늘고 준 만큼. 블록·장비: 양쪽에서 새로 생긴 것은 모두, 한쪽에서 지운 것은 지움
// 그 밖의 값(라인업·시즌·미션 진행 등)은 더 최근에 저장한 쪽. 도감·받은 공지 보상·끝낸 미션 챕터는 합집합, 경기 수(gp)는 큰 값
// 카드가 0장이 되는 건 합성·제출로 실제로 쓴 기록(gone)이 있을 때만(SJ 2026-11-30: 집 PC의 옛 보유 목록이 합쳐지며 EX가 또 사라짐). 기록 없이 한쪽에서만 없어진 카드는 남김
const goneOf=(a,b)=>{const g={},t0=Date.now()-30*864e5;for(const o of [a,b])for(const id in (o&&o.gone)||{})if(o.gone[id]>t0)g[id]=Math.max(g[id]||0,o.gone[id]);return g};
// 유학(SJ 2026-12-10): 두 기기가 모두 유학을 바꿨으면 통째로 한쪽을 고르지 않고 합침. 유학 목록은 (카드,시작 시각)별 합집합(더 진행된 쪽),
// 카드별 결과(abSt·abSum)는 합친 목록에서 그 카드의 가장 최근 결과, 이력(abHist)은 더 긴 쪽. 한쪽에만 있는 카드 결과는 남김
const ABK=['ab','abSt','abSum','abHist'];
// 연도별 리그 우승 기록·시즌 이력·국가대표 미션 완료(SJ 2026-12-14: 기기마다 클리어 여부가 바뀌는지): 지우는 일이 없는 기록이라 두 기기 값이 다르면 항상 합침
const UNK={enh:(l,c)=>{const r={...(c||{})};for(const k in l||{})if(!r[k]||l[k].length>r[k].length)r[k]=l[k];return r}, // 카드 강화(SJ 2026-12-25): 단계가 내려가는 일이 없으므로 카드마다 더 높은 쪽
 ylWon:(l,c)=>{const r={...(c||{})};for(const y in l||{})r[y]=Math.max(r[y]|0,l[y]|0);return r},
 ylHist:(l,c)=>{const mp=new Map();for(const x of [...(c||[]),...(l||[])])if(x)mp.set(x.t+'|'+x.year,x);return [...mp.values()].sort((a,b)=>(a.t||0)-(b.t||0)).slice(-40)},
 nat:(l,c)=>{const r={...(c||{})};for(const k in l||{})r[k]=r[k]?Math.min(r[k],l[k]):l[k];return r},
 // 미션 챕터 진행: 회차(cyc)가 높은 쪽, 같은 회차면 완료 표시는 합치고 제출 수(sub)·우승 수(lw)는 큰 값
 ms:(l,c)=>{const r={...(c||{})};for(const k in l||{}){const a=l[k]||{},b=r[k];if(!b||(a.cyc|0)>(b.cyc|0)){r[k]=a;continue}if((a.cyc|0)<(b.cyc|0))continue;const o={...b};for(const f in a)o[f]=f==='sub'||f==='lw'?Math.max(o[f]|0,a[f]|0):o[f]&&f!=='cyc'?Math.min(o[f],a[f]):a[f];r[k]=o}return r}};
function abUnion(m,L,C){const P=x=>x.got?3:x.res?2:1,mp=new Map();for(const x of [...(C.ab||[]),...(L.ab||[])]){if(!x)continue;const k=x.id+'|'+x.start,o=mp.get(k);if(!o||P(x)>P(o))mp.set(k,x)}
  m.ab=JSON.parse(JSON.stringify([...mp.values()].sort((a,b)=>(a.start||0)-(b.start||0))));
  const H={...(C.abHist||{})};for(const id in L.abHist||{})if(!H[id]||(L.abHist[id]||[]).length>(H[id]||[]).length)H[id]=L.abHist[id];m.abHist=JSON.parse(JSON.stringify(H));
  const St={...(C.abSt||{}),...(L.abSt||{})},Su={...(C.abSum||{}),...(L.abSum||{})},last={};for(const x of m.ab)if(x.res&&x.res.st&&(!last[x.id]||x.start>last[x.id].start))last[x.id]=x;
  for(const id in last){if(St[id]!==undefined||Su[id]!==undefined){St[id]={...last[id].res.st};Su[id]=Object.values(last[id].res.st).reduce((t,v)=>t+v,0)}}
  m.abSt=JSON.parse(JSON.stringify(St));m.abSum=Su}
function mergeSave(L,C,B){const lw=(L.ts||0)>(C.ts||0),N=lw?L:C,O=lw?C:L,m=JSON.parse(JSON.stringify(N)),G=goneOf(L,C);m.gone=G;
  const d=(l,c,b)=>Math.max(0,B?c+l-b:Math.max(l,c));
  for(const k of CNTK){const l=L[k]||{},c=C[k]||{},b=B&&B[k]||{},r={};
    for(const id of new Set([...Object.keys(l),...Object.keys(c)])){let v=d(l[id]|0,c[id]|0,b[id]|0);if(k==='owned'&&v<=0&&((l[id]|0)>0||(c[id]|0)>0)){if(G[id]||(L.gone||{})[id]||(C.gone||{})[id])(m.olog=m.olog||[]).push({t:Date.now(),l:['spent:'+id]});else{v=Math.max(l[id]|0,c[id]|0);(m.olog=m.olog||[]).push({t:Date.now(),l:['keep:'+id+' l'+(l[id]|0)+' c'+(c[id]|0)+' b'+(b[id]|0)]})}}if(v>0)r[id]=v}m[k]=r} // 라인업 등록 카드는 합치다 0이 되지 않게, 0이 된 카드는 기록(SJ 2026-11-30)
  for(const k of NUMK)m[k]=d(+L[k]||0,+C[k]||0,B?+B[k]||0:0);
  for(const k of ['dex','dexDone','ntc','msFin'])if(O[k]||N[k])m[k]={...(O[k]||{}),...(N[k]||{})}; // 받은 공지 보상·끝낸 미션 챕터도 합집합(두 번 받기 방지)
  m.gp={...(O.gp||{})};for(const id in N.gp||{})m.gp[id]=Math.max(m.gp[id]|0,N.gp[id]|0);
  m.eqN=Math.max(L.eqN|0,C.eqN|0);
  for(const k of LSTK){const bs=B?new Set(B[k]||[]):null,lm=new Map((L[k]||[]).filter(x=>x&&x.u).map(x=>[x.u,x])),cm=new Map((C[k]||[]).filter(x=>x&&x.u).map(x=>[x.u,x])),nm=lw?lm:cm,om=lw?cm:lm,r=[];
    for(const u of new Set([...nm.keys(),...om.keys()])){const inL=lm.has(u),inC=cm.has(u),inB=bs?bs.has(u):false;
      if(bs&&!((inL&&inC)||(!inB&&(inL||inC))))continue; // 기준점에 있던 것을 한쪽에서 지웠으면 지움
      let a=nm.get(u),b=om.get(u);
      if(a&&b&&inB){const ih=B&&B.ih&&B.ih[k]&&B.ih[k][u];if(ih){const la=lm.get(u),ca=cm.get(u),lh=hsh(la),ch=hsh(ca);if(lh===ih&&ch!==ih)a=ca;else if(ch===ih&&lh!==ih)a=la}
        else if(k==='blocks'&&!a.on&&b.on)a=b} // 한쪽에서만 바꿨으면(장착·이동) 그쪽. 예전 기준점(개별 내용 없음)이면 장착된 쪽을 살림(사라진 스킬 되살리기)
      if(a&&b&&!inB&&canon(a)!==canon(b)){r.push(a);r.push({...b,u:k==='eq'?'e'+(++m.eqN):u+'m'});continue} // 두 기기가 같은 번호로 각자 만든 장비 → 둘 다 남김
      r.push(JSON.parse(JSON.stringify(a||b)))}
    m[k]=r}
  for(const x of [...(m.blocks||[]),...(m.eq||[])])if(x.on&&!m.owned[x.on]){x.on=null;if('at' in x)x.at=null} // 사라진 카드에 붙어 있던 블록·장비는 떼어 둠
  if(typeof canPlace==='function'&&typeof byId!=='undefined'){const ok=[];for(const x of m.blocks||[]){if(!x.on||!x.at)continue;const c=byId[x.on];let fit=false;try{fit=!!c&&canPlace(c,(m.gp||{})[x.on]|0,ok,x,x.at[0],x.at[1])}catch(e){fit=true}if(fit)ok.push(x);else{x.on=null;x.at=null}}} // 두 기기가 같은 칸에 다른 블록을 끼웠으면 겹치는 쪽은 보관함으로
  {const bh=B&&B.h;let abBoth=0;for(const k of new Set([...HK,...genK(L),...genK(C)])){const lh=hsh(L[k]),ch=hsh(C[k]);if(lh===ch)continue;let pick=null;if(UNK[k]){m[k]=JSON.parse(JSON.stringify(UNK[k](L[k],C[k])));continue}
    if(bh){const bk=bh[k]!==undefined?bh[k]:hsh(undefined);if(lh===bk&&ch!==bk)pick=C;else if(ch===bk&&lh!==bk)pick=L} /* 2026-12-10 SJ(폰 로그인 후 유학 정보 사라짐): 기준점에 없던 키(그때는 아직 없던 값, 예: 처음 보낸 유학)는 '없음'이 기준. 예전엔 비교를 건너뛰어 더 최근에 저장한 기기의 '없음'이 다른 기기에서 새로 생긴 값을 덮었음 */else if(HK.includes(k))pick=C; // 라인업류는 기준점 정보가 없으면 클라우드 쪽, 그 밖은 더 최근 쪽 그대로
    if(!pick&&ABK.includes(k)){abBoth=1;continue}
    if(pick){if(pick[k]===undefined)delete m[k];else m[k]=JSON.parse(JSON.stringify(pick[k]))}}
   if(abBoth)abUnion(m,L,C)
   if(m.decks===(C.decks)||canon(m.decks)===canon(C.decks)){mergeDecks(m,L)}else mergeDecks(m,O)}
  return m}
const backupLocal=()=>{try{const o={...S};delete o.photos;delete o.photoTs;localStorage.setItem(KEY+'-bak',JSON.stringify(o,function(k,v){return this===o&&TRANS.has(k)?undefined:v}))}catch(e){}}; // 덮어쓰기 전 이 기기 저장 사본(만일을 위해)
// 유학 기록 되살리기(SJ 2026-12-10: 폰 로그인 뒤 유학 정보가 사라짐 · 동기화가 '없음'으로 덮은 경우). 유학은 키 자체를 지우는 일이 없으므로,
// 지금 저장에 키가 아예 없는데 같은 계정의 동기화 직전 사본(-bak)에 있으면 그대로 되살리고 다시 올림
const abSrc=uid=>{const o=[];try{if(S&&S.uid===uid)o.push(JSON.parse(JSON.stringify({ab:S.ab,abSt:S.abSt,abSum:S.abSum,abHist:S.abHist})));const b=JSON.parse(localStorage.getItem(KEY+'-bak')||'null');if(b&&b.uid===uid)o.push({ab:b.ab,abSt:b.abSt,abSum:b.abSum,abHist:b.abHist})}catch(e){}return o.filter(x=>(x.ab||[]).length)}; // 받기 직전 이 기기 유학 기록과 예전 사본
function abRescue(pre){if(!S||!pre.length)return 0;const has=new Set((S.ab||[]).map(x=>x&&x.id+'|'+x.start));let n=0;
  for(const p of pre)if((p.ab||[]).some(x=>x&&!has.has(x.id+'|'+x.start))){const m={};abUnion(m,p,{ab:S.ab||[],abSt:S.abSt||{},abSum:S.abSum||{},abHist:S.abHist||{}});for(const k of ABK)S[k]=m[k];for(const x of S.ab)has.add(x.id+'|'+x.start);n++}
  if(n){ON.sync='사라졌던 유학 기록을 되살림';S.olog=[...(S.olog||[]),{t:Date.now(),l:['abRescue']}].slice(-30)}return n}
function cloudPull(){return syncLock(cloudPull0)}
async function cloudPull0(){if(!ON.user||!S)return;const abPre=abSrc(ON.user.uid);const F=fb(),u=ON.user,ref=(...p)=>F.doc(F.db,'users',u.uid,...p);let push=0;try{
  const d=await F.getDoc(ref());
  if(d.exists()){const c=d.data(),mine=S.uid===u.uid,B=mine?getBase(u.uid):null,bts=B?B.ts:0;let 
      cNew=!mine||(c.ts||0)>bts, // 이 기기가 마지막으로 맞춘 뒤 다른 기기가 클라우드에 저장함(기준점 없으면 늘 참)
      lNew=mine&&(S.ts||0)>bts;  // 이 기기도 그 뒤에 저장함
    if(c.v===2&&cNew){const [o,t,r]=await Promise.all([F.getDoc(ref('save','owned')),F.getDoc(ref('save','team')),F.getDoc(ref('save','rest'))]);
      const rj=await restGet(F,ref,r);let x=rj?JSON.parse(rj):{},bj=null;if(r.exists()&&r.data().bk){const g=await blkGet(F,ref);x.blocks=g.blocks;bj=g.js}x.team=t.exists()?JSON.parse(t.data().j):S.team;x.owned=o.exists()?(o.data().c||{}):{};Object.assign(x,topOf(c));x.ts=c.ts||0;
      const cloudSnap=cbSnap(x);
      if(!lNew&&mine&&(S.ts||0)>bts)lNew=true; // 받는 동안 이 기기에서 바뀐 것(팩 열기 등)도 합침(2026-12-04)
      if(lNew){backupLocal();const cx=JSON.parse(JSON.stringify({owned:x.owned,tix:x.tix,tq:x.tq,sq:x.sq,pt:x.pt,exShard:x.exShard}));x=mergeSave(S,x,B);{const lg=[];if(deflate(x,cx,lg)){x.olog=[...(x.olog||[]),{t:Date.now(),l:['deflate',...lg.slice(0,40)]}].slice(-30);ON.sync='불어난 확정권·카드 수를 클라우드 값으로 되돌림'}}x.ts=Math.max(Date.now(),(c.ts||0)+1,(S.ts||0)+1); // 양쪽 다 바뀜 → 합쳐서 다시 올림
        for(const k of TRANS)if(k in x)delete x[k];for(const k of ['pkOut','reveal'])if(S[k])x[k]=S[k]; // 화면 상태는 복사본 대신 원래 것을 그대로(복사본이면 팩 공개 연출이 다시 뜸)
        adoptCloud(x,u.uid);setBase(u.uid,c.ts||0,cloudSnap);S.cl=canon(topOf(c));ON.last=null;ON.sync='다른 기기 저장과 합침';push=1}
      else{if(S.decks&&S.decks.length&&(!S.uid||mine))mergeDecks(x,S);if(mine)backupLocal();
        if(mine){const G=goneOf(S,x),lg=[];for(const id in S.owned||{})if((S.owned[id]|0)>0&&!((x.owned[id]|0)>0)&&!G[id]&&!(B&&B.owned&&!((B.owned[id]|0)>0))){x.owned[id]=S.owned[id];lg.push('keep:'+id)}x.gone=G;if(lg.length){x.olog=[...(x.olog||[]),{t:Date.now(),l:lg.slice(0,60)}].slice(-30);push=1}} // 클라우드에서 기록 없이 사라진 카드는 이 기기 것을 남기고 다시 올림
        adoptCloud(x,u.uid);setBase(u.uid,c.ts||0,cloudSnap);S.cl=canon(topOf(c));ON.last=push?null:{os:canon(x.owned),team:r.exists()&&t.exists()?t.data().j:null,rest:rj||null,blk:bj}}}
    else if(c.v!==2&&c.json&&cNew){if(mine)backupLocal();let x=JSON.parse(c.json);if(lNew)x=mergeSave(S,x,B);adoptCloud(x,u.uid);S.ts=Date.now();ON.last=null;push=1} // 예전 형식 → 새 형식으로 다시 저장
    else{ // 클라우드는 이 기기가 마지막으로 맞춘 그대로: 이 기기 저장을 올림. 콘솔에서 요약 필드(pt 등)를 고쳤으면 반영 후 저장
      if(c.v===2){try{const r=await F.getDoc(ref('save','rest')),rj=await restGet(F,ref,r);if(rj){const n0=(S.decks||[]).length;mergeDecks(S,JSON.parse(rj));if(S.decks.length!==n0)ON.sync='다른 기기에서 짠 덱 합침'}}catch(e){}}
      if(c.v===2){const ct=canon(topOf(c));if(S.cl&&ct!==S.cl){Object.assign(S,topOf(c));S.cl=ct;ON.sync='콘솔에서 바꾼 값 반영'}}
      if(c.v===2){const lg=[],tc=topOf(c);let ow=null;if(Object.values(S.owned||{}).some(v=>v>40)){try{const o=await F.getDoc(ref('save','owned'));if(o.exists())ow=o.data().c||null}catch(e){}}if(deflate(S,{...tc,owned:ow},lg)){S.olog=[...(S.olog||[]),{t:Date.now(),l:['deflate',...lg.slice(0,40)]}].slice(-30);ON.sync='불어난 확정권·카드 수를 클라우드 값으로 되돌림'}}
      push=1}}
  else{S.uid=u.uid;push=1}
  if(abRescue(abPre))push=1;
  ON.synced=u.uid;if(push){S.ts=Math.max(S.ts||0,Date.now());try{localStorage.setItem(KEY,JSON.stringify(S,function(k,v){return this===S&&TRANS.has(k)?undefined:v}))}catch(e){}cloudPush(true)}}
  catch(e){ON.sync='클라우드 불러오기 실패: '+e.code+' · 다시 시도하려면 [지금 클라우드 저장]'}
  try{await photoPull();cloudPush(true)}catch(e){ON.sync='사진 불러오기 실패: '+e.code}}
async function loadLeagues(){const F=fb();try{const q=F.query(F.collection(F.db,'leagues'),F.where('members','array-contains',ON.user.uid));
  ON.leagues=(await F.getDocs(q)).docs.map(d=>({id:d.id,...d.data()}));if(ON.cur&&!ON.leagues.find(l=>l.id===ON.cur))ON.cur=null;if(!ON.cur&&ON.leagues[0])ON.cur=ON.leagues[0].id;ON.loadedL=null}catch(e){ON.msg='리그 목록 오류: '+e.code}}
// SJ 2026-12-02: 친구 리그 읽기 줄이기. 멤버마다 요약 문서 leagues/{lid}/sum/{uid} 1개(라인업 요약·상대별 전적·선수 기록 누적)
// → 리그 열 때 요약 N개 + 최근 경기 10개만 읽음(화면엔 최대 8개). 상대 라인업 전체(teams/{uid})는 도전할 때 그 1개만 읽음. 리그는 친구 리그 화면을 열 때 처음 불러옴
const PSF=['ab','h','hr','rbi','bb','sb','outs','er','so','w','sv','e','a','run','bk','g','pg','gs','ph','pbb','phr','l'];
function accPs(P,k,r){const o=P[k];if(!o){P[k]={...r,pos:{...(r.pos||{})}};return}
  for(const f of PSF)if(r[f]!=null)o[f]=(o[f]||0)+r[f];
  for(const p in r.pos||{})o.pos[p]=(o.pos[p]||0)+r.pos[p];
  if(r.rb)o.rb=[...(o.rb||[]),...r.rb].slice(-5);if(r.rp)o.rp=[...(o.rp||[]),...r.rp].slice(-5);
  if(r.g!=null){const run=(r.hs||0)===r.g?(o.hs||0)+r.hs:(r.hs||0);o.hs=run;o.hsx=Math.max(o.hsx||0,r.hsx||0,run)}}
// 경기 문서 1개를 도전한 쪽(a) 요약에 더함. Z={vs:{},ps:{},n}
function sumAdd(Z,d){const v=Z.vs[d.h]||(Z.vs[d.h]={sw:0,sl:0,sd:0,rs:0,ra:0,gw:0,gl:0,gd:0});const sc=d.sc||[0,0];
  v.rs+=sc[0];v.ra+=sc[1];if(d.res<0)v.sd++;else if(d.res===0)v.sw++;else v.sl++;
  for(const x of (d.gl&&d.gl.length?d.gl:[{sc}])){if(x.sc[0]>x.sc[1])v.gw++;else if(x.sc[1]>x.sc[0])v.gl++;else v.gd++}
  if(d.pj){let R;try{R=typeof d.pj==='string'?JSON.parse(d.pj):d.pj}catch(e){R=null}if(R)for(const r of R){const {t,...q}=r;accPs(Z.ps,(t===0?d.a:d.h)+'|'+r.id,q)}}
  Z.n=(Z.n||0)+1}
function sumOfTeam(t){return t?{reg:1,name:t.name,owner:t.owner,ovr:t.ovr,cost:t.cost,fx:t.fx||'',lu:luOf(t.json)}:{}}
function luOf(js){try{const T=JSON.parse(js);return JSON.stringify({lineup:T.lineup,bench:T.bench,rot:T.rot,pen:T.pen,fxsel:T.fxsel||[]})}catch(e){return ''}}
function sumIn(d){const x={...d};let ps={};try{ps=x.pj?JSON.parse(x.pj):{}}catch(e){}delete x.pj;x.vs=x.vs||{};x.ps=ps;return x}
function sumOut(Z){const {ps,...x}=Z;return {...x,pj:JSON.stringify(ps||{}),upd:fb().serverTimestamp()}}
function setTeams(){ON.teams={};for(const u in ON.sum){const z=ON.sum[u];if(z.reg)ON.teams[u]=z}}
// 예전 방식(요약 없는 멤버): 그 멤버의 팀 문서 + 그 멤버가 도전한 경기만 읽어 요약을 만듦. 내 요약이면 저장해서 다음부터는 안 읽음
async function legacySum(F,lid,u){const [t,gs]=await Promise.all([F.getDoc(F.doc(F.db,'leagues',lid,'teams',u)),F.getDocs(F.query(F.collection(F.db,'leagues',lid,'games'),F.where('a','==',u),F.limit(500)))]);
  const Z={...sumOfTeam(t.exists()?t.data():null),vs:{},ps:{},n:0};gs.docs.map(d=>d.data()).sort((x,y)=>((x.at&&x.at.seconds)||0)-((y.at&&y.at.seconds)||0)).forEach(d=>sumAdd(Z,d));return Z}
async function loadLeague(){const F=fb(),lid=ON.cur,L=ON.leagues.find(l=>l.id===lid);if(!lid||!L)return;ON.loadingL=lid;ON.sumOff=0;try{
  const gq=F.getDocs(F.query(F.collection(F.db,'leagues',lid,'games'),F.orderBy('at','desc'),F.limit(10)));let sm=null;
  try{sm=await F.getDocs(F.collection(F.db,'leagues',lid,'sum'))}catch(e){if(e.code!=='permission-denied')throw e} // 보안 규칙 게시 전이면 예전 방식
  ON.sum={};if(sm)sm.forEach(d=>{ON.sum[d.id]=sumIn(d.data())});
  if(!sm){const ts=await F.getDocs(F.collection(F.db,'leagues',lid,'teams')),all=await F.getDocs(F.query(F.collection(F.db,'leagues',lid,'games'),F.orderBy('at','desc'),F.limit(200)));
    for(const u of L.members)ON.sum[u]={vs:{},ps:{},n:0};ts.forEach(d=>{if(ON.sum[d.id])Object.assign(ON.sum[d.id],sumOfTeam(d.data()))});
    all.docs.map(d=>d.data()).reverse().forEach(d=>{if(ON.sum[d.a])sumAdd(ON.sum[d.a],d)});ON.sumOff=1}
  else for(const u of L.members)if(!ON.sum[u]){ON.sum[u]=await legacySum(F,lid,u);if(u===ON.user.uid)try{await F.setDoc(F.doc(F.db,'leagues',lid,'sum',u),sumOut(ON.sum[u]))}catch(e){}}
  setTeams();ON.games=(await gq).docs.map(d=>d.data());ON.loadedL=lid;ONRL=null}
  finally{ON.loadingL=null}}
function ensureLeague(){const L=ON.cur&&ON.leagues.find(l=>l.id===ON.cur);if(!L||ON.loadedL===L.id||ON.loadingL)return;loadLeague().catch(e=>{ON.msg='리그 불러오기 오류: '+(e.code||e.message)}).then(()=>{if(view()==='online')render()})}
// 앱으로 돌아올 때 다시 받기(SJ 2026-11-29: 폰을 켜 둔 채 PC에서 덱을 고치면 폰이 옛 내용으로 덮어씀). 경기 중이면 건너뜀
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden){if(pushT&&ON.user&&ON.synced===ON.user.uid)cloudPush(true);return}if(!ON.user||ON.synced!==ON.user.uid||typeof G!=='undefined'&&G)return;if(Date.now()-(ON.lastPull||0)<60000)return;ON.lastPull=Date.now();clearTimeout(pushT);pushT=null;cloudPull().then(()=>{if(S)softRender()})});
async function afterLogin(){if(!S||!ON.user||ON.pulled===ON.user.uid)return;ON.pulled=ON.user.uid;await cloudPull();await loadLeagues();softRender()}
function fbBoot(){const F=fb();if(!F)return;if(fbBoot.done){afterLogin();return}fbBoot.done=1;
  F.onAuthStateChanged(F.auth,async u=>{ON.user=u;ON.pulled=null;ON.synced=null;ON.ready=1;if(S)softRender();if(u)await afterLogin();else{ON.leagues=[];ON.cur=null;if(S)softRender()}})}
addEventListener('fb-ready',fbBoot);
const code6=()=>Array.from({length:6},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join('');
const myName=()=>(ON.user&&(ON.user.displayName||ON.user.email||'').split('@')[0])||'나';
// ===== 미리 받기(2026-11-25) =====
// 카드 데이터(cards.json, 버전별)와 기본 선수 사진을 브라우저 캐시(Cache API 'phm-img')에 미리 받아 둠. 이후 접속 때는 다시 내려받지 않음(sw.js가 캐시에서 응답).
// 직접 올린 사진(S.photos, data: URL)은 캐시와 무관하고 항상 기본 사진보다 우선이라 업데이트로 덮어쓰이지 않음
ON.pre=ON.pre||null;
const preURLs=()=>[...new Set(CARDS.map(c=>c.img&&(typeof c.img==='string'?c.img:c.img.f)).filter(Boolean))];
async function preload(){if(!('caches' in window)){ON.pre={err:'이 브라우저는 미리 받기 미지원'};return}
  const c=await caches.open('phm-img'),L=preURLs(),P=ON.pre={done:0,skip:0,total:L.length,fail:0,run:1};let i=0;const tick=()=>{if(view()==='online')render()};
  const one=async u=>{try{if(await c.match(u)){P.skip++;return}const cross=/^https?:/.test(u)&&!u.startsWith(location.origin);const r=await fetch(u,cross?{mode:'no-cors'}:{});if(r.ok||r.type==='opaque')await c.put(u,r);else P.fail++}catch(e){P.fail++}finally{P.done++;if(P.done%40===0)tick()}};
  await Promise.all(Array.from({length:6},async()=>{while(i<L.length)await one(L[i++])}));P.run=0;try{localStorage.setItem(KEY+'-pre',String(Date.now()))}catch(e){}tick()}
function preHTML(){const P=ON.pre,t=+(localStorage.getItem(KEY+'-pre')||0);
  return `<div class="btns" style="margin-top:8px"><button class="ghost" data-a="o-pre" ${P&&P.run?'disabled':''}>사진 미리 받기</button><span class="mini">${P&&P.err?esc(P.err):P&&P.run?`받는 중 ${P.done}/${P.total}`:P?`완료 · 새로 ${P.done-P.skip-P.fail}장, 이미 있음 ${P.skip}장${P.fail?`, 실패 ${P.fail}장`:''}`:t?`마지막으로 받은 때 ${new Date(t).toLocaleDateString('ko-KR')}`:'기본 선수 사진을 한 번에 받아 두면 이후 접속 때는 다시 받지 않음(와이파이 권장)'}</span></div>`}
async function oAct(a,b){if(a==='o-pick'){S.onOpp=b.dataset.u;render();return}const F=fb(),u=ON.user;ON.msg='';
  try{
  if(a==='o-login'){await F.signInWithPopup(F.auth,new F.GoogleAuthProvider());return}
  if(a==='o-logout'){await F.signOut(F.auth);return}
  if(a==='o-save'){if(ON.synced!==u.uid){ON.pulled=null;await afterLogin();return}ON.lastPull=Date.now();clearTimeout(pushT);pushT=null;ON.sync='받는 중…';render();await cloudPull();render();return} // SJ 2026-11-29: 지금 동기화 = 클라우드 받아 합친 뒤 올림
  if(a==='o-pre'){preload();return}
  if(a==='o-sel'||a==='o-ref'){if(b.dataset.l)ON.cur=b.dataset.l;await loadLeagues();if(ON.cur)await loadLeague()}
  else if(a==='o-create'){const nm=($('#oln').value||'').trim().slice(0,20);if(!nm){ON.msg='리그 이름 필요';return}
    let code=code6();for(let i=0;i<5&&(await F.getDoc(F.doc(F.db,'leagues',code))).exists();i++)code=code6();
    await F.setDoc(F.doc(F.db,'leagues',code),{name:nm,code,owner:u.uid,members:[u.uid],memberNames:{[u.uid]:S.team.name+' ('+myName()+')'},created:F.serverTimestamp()});
    ON.cur=code;await loadLeagues();await loadLeague();ON.msg=`리그 생성 완료. 친구에게 코드 ${code} 공유.`}
  else if(a==='o-join'){const code=($('#olc').value||'').trim().toUpperCase();const ref=F.doc(F.db,'leagues',code),d=await F.getDoc(ref);
    if(!d.exists()){ON.msg='없는 리그 코드';return}
    if(!d.data().members.includes(u.uid))await F.updateDoc(ref,{members:F.arrayUnion(u.uid),['memberNames.'+u.uid]:S.team.name+' ('+myName()+')'});
    ON.cur=code;await loadLeagues();await loadLeague();ON.msg=`${d.data().name} 리그 참가 완료. 라인업을 등록하면 친구들이 도전 가능.`}
  else if(a==='o-reg'){useMode('on');const e=validate();if(e.length){ON.msg='라인업 오류: '+e[0];return}
    const T=clean(S.team),ids=new Set(regCards(T).map(c=>c.id)),blocks=S.blocks.filter(x=>x.on&&ids.has(x.on));
    const td={name:S.team.name,owner:myName(),json:JSON.stringify({name:S.team.name,lineup:T.lineup,bench:T.bench,rot:T.rot,pen:T.pen,rotMode:S.rotMode||'strict',blocks,abSt:S.abSt||{},mgr:S.team.mgr||'',fxsel:S.team.fxsel||[],eq:eqMap(),tsel:(S.tq||{})[S.team.tsel]>0?S.team.tsel:null,sup:(S.team.sup||[]).filter(x=>x.left>0)}),ovr:teamOvr(T),cost:regCards(T).reduce((s,c)=>s+c.cost,0),fx:teamColor(regCards(T)).fx.map(f=>f.n).join(', ')},TD={...td,updated:F.serverTimestamp()};
    await F.setDoc(F.doc(F.db,'leagues',ON.cur,'teams',u.uid),TD);
    const zs=sumOfTeam(td);if(!ON.sumOff)await F.setDoc(F.doc(F.db,'leagues',ON.cur,'sum',u.uid),{...zs,upd:F.serverTimestamp()},{merge:true});
    if(ON.loadedL===ON.cur){ON.sum[u.uid]={vs:{},ps:{},n:0,...(ON.sum[u.uid]||{}),...zs};setTeams();ONRL=null}else await loadLeague();ON.msg='현재 라인업 리그 등록 완료.'}
  else if(a==='o-play'||a==='o-quick'){useMode('on');const h=b.dataset.u;if(!ON.teams[h])return;const e=validate();if(e.length){ON.msg='라인업 오류: '+e[0];return}
    const td=await F.getDoc(F.doc(F.db,'leagues',ON.cur,'teams',h));if(!td.exists()){ON.msg='상대 라인업이 없음';return}const t=td.data(),T=JSON.parse(t.json);T.color='#3d7fd1';
    const sv=(x,y)=>{const v=((ON.sum[x]||{}).vs||{})[y];return v?v.sw+v.sl+v.sd:0},prev=sv(ON.user.uid,h)+sv(h,ON.user.uid);let st=0;for(const x of ON.games.filter(x=>x.a===ON.user.uid||x.h===ON.user.uid)){const me=x.a===ON.user.uid?0:1;if(x.res===1-me){if(st<=0)st--;else break}else break}
    // 5판 3선승(SJ 2026-11-26): 단판이면 1선발만 좋으면 돼서 선발진 깊이가 의미 없음 → 양쪽 다 1선발부터 로테이션 순서대로. 무승부 경기는 승수에 안 들어가고 최대 7경기, 그래도 안 끝나면 시리즈 무승부
    const U=userT('on');U.ctx={rematch:prev>0,streak:st};const TC={};for(const id of [...T.lineup.map(x=>x.id),...(T.bench||[]),...(T.rot||[]),...(T.pen||[])].filter(Boolean)){const u=Math.random();TC[id]=Math.max(condMin(id),u<.08?1:u<.25?2:u<.6?3:u<.88?4:5)} // 2026-11-27(SJ): 도전 상대도 컨디션 무작위(내 쪽과 같은 분포, 시리즈 동안 유지)
    const sw=[0,0],gl=[],rs=[0,0],F0={},F1={},FL={ps:{}};let last=null; // 시리즈 피로: 경기마다 누적, 경기 사이 하루 휴식(선발 운용 '유연'일 때 에이스 재등판 판단에 씀)
    for(let i=0;i<OBO_MAX&&sw[0]<3&&sw[1]<3;i++){U.rotIdx=i;T.rotIdx=i;const g=mkGame(simTeam(U,S.cond,F0),simTeam(T,TC,F1));g.me=0;g.ctrl=null;g.pair=[0,1];simAll(g);fatAdd(F0,g,0);fatAdd(F1,g,1);fatRest(F0);fatRest(F1);if(i===5){fatRest(F0);fatRest(F1)} /* 2026-11-27: 화~일 6경기 뒤 월요일 휴식 */
      if(g.res>=0)sw[g.res]++;rs[0]+=g.sc[0];rs[1]+=g.sc[1];try{accStats(FL,[0,1],g)}catch(e){};gl.push({sc:g.sc,sp:[g.px[0][0]&&g.px[0][0].c.name,g.px[1][0]&&g.px[1][0].c.name]});last=g}
    G=last;G.friendly={lid:ON.cur,h,hn:t.name+' ('+t.owner+')',sw,gl,rs,pj:JSON.stringify(Object.values(FL.ps))};if(a==='o-quick'){await oFinish();return}G.hl=1;location.hash='game'}
  }catch(e){ON.msg='오류: '+(e.code||e.message)}finally{render()}}
const OBO_MAX=7;
async function oFinish(){const F=fb(),g=G,f=g.friendly,sr=f.sw?(f.sw[0]>f.sw[1]?0:f.sw[1]>f.sw[0]?1:-1):g.res;
  const res=sr<0?'d':sr===0?'w':'l',pay={w:300,d:150,l:100}[res];S.pt=(S.pt||0)+pay;
  // 대전 경기: 작전 카드 1장 소모, 서포트 남은 경기 1 감소
  const ts=S.team.tsel;if(ts&&S.tq[ts]>0){S.tq[ts]--;if(!S.tq[ts])S.team.tsel=null}
  S.team.sup=(S.team.sup||[]).map(x=>({...x,left:x.left-1})).filter(x=>x.left>0);
  for(const c of regCards(S.team))S.gp[c.id]=(S.gp[c.id]||0)+1;
  try{const me=ON.user.uid,GD={by:me,a:me,h:f.h,an:S.team.name+' ('+myName()+')',hn:f.hn,sc:f.rs||g.sc,res:sr,sw:f.sw||null,gl:(f.gl||[]).map(x=>({sc:x.sc})),pj:f.pj||null};
    await F.addDoc(F.collection(F.db,'leagues',f.lid,'games'),{...GD,at:F.serverTimestamp()});
    const here=ON.loadedL===f.lid;if(here)ON.games=[{...GD,at:{seconds:Date.now()/1000}},...ON.games].slice(0,10);
    if(!ON.sumOff)try{const sref=F.doc(F.db,'leagues',f.lid,'sum',me),cur=await F.getDoc(sref);let Z;
        if(cur.exists()){Z=sumIn(cur.data());sumAdd(Z,GD)}else Z=await legacySum(F,f.lid,me); // 요약이 아직 없으면 방금 경기까지 포함해 예전 기록으로 만듦
        await F.setDoc(sref,sumOut(Z));if(here)ON.sum[me]=Z}catch(e){if(here){ON.sum[me]=ON.sum[me]||{vs:{},ps:{},n:0};sumAdd(ON.sum[me],GD)}}
    else if(here){ON.sum[me]=ON.sum[me]||{vs:{},ps:{},n:0};sumAdd(ON.sum[me],GD)}
    {      setTeams();ONRL=null}
    S.toast=`친선전 시리즈 ${res==='w'?'승리':res==='l'?'패배':'무승부'} ${f.sw?f.sw[0]+':'+f.sw[1]:g.sc[0]+':'+g.sc[1]}${f.gl?' ('+f.gl.map(x=>x.sc.join('-')).join(', ')+')':''} · ${pay} 코인 · 리그 기록 반영`}
  catch(e){S.toast='결과 저장 실패: '+(e.code||e.message)}
  G=null;save();location.hash='online';render()}
function oTable(){const st={};const L=ON.leagues.find(l=>l.id===ON.cur);for(const u of L.members)st[u]={u,w:0,l:0,d:0,rs:0,ra:0};
  for(const a in ON.sum||{})for(const h in ON.sum[a].vs||{}){const v=ON.sum[a].vs[h],A=st[a],H=st[h];
    if(A){A.w+=v.sw;A.l+=v.sl;A.d+=v.sd;A.rs+=v.rs;A.ra+=v.ra}if(H){H.w+=v.sl;H.l+=v.sw;H.d+=v.sd;H.rs+=v.ra;H.ra+=v.rs}}
  return Object.values(st).map(x=>({...x,pct:x.w+x.l?x.w/(x.w+x.l):0})).sort((a,b)=>b.pct-a.pct||b.w-a.w)}
// SJ 2026-11-28: 친구 리그도 주간·연도별 리그와 같은 구조(감독실·라인업·일정·기록실·리그 정보 탭)
// 친구 리그 기록실(SJ 2026-11-29): 경기 문서(pj: 시리즈 선수 기록)를 모아 주간·연도별 리그와 같은 기록실 L 모양으로
let ONRL=null;
function onRecL(L0){const me=ON.user&&ON.user.uid;if(!me||!L0)return null;if(ONRL&&ONRL.src===ON.sum&&ONRL.lid===L0.id)return ONRL.L;
 const us=[me,...(L0.members||[]).filter(u=>u!==me)],ix={};us.forEach((u,i)=>ix[u]=i);const COL=['#e07a45','#4f8fd8','#c8233a','#4fbf7d','#9b6bd6','#d9a441','#3bb3b3','#d06aa0','#8a8f98','#6b8e23'];
 const L={fr:1,teams:us.map((u,i)=>{const t=(ON.teams||{})[u];return {name:t?t.name+' ('+t.owner+')':(L0.memberNames||{})[u]||'?',color:COL[i%COL.length]}}),st:us.map(()=>({w:0,l:0,d:0,rs:0,ra:0})),ps:{}};
 for(const a in ON.sum||{}){const ta=ix[a];if(ta==null)continue;const Z=ON.sum[a];
  for(const h in Z.vs||{}){const tb=ix[h],v=Z.vs[h];if(tb==null)continue;const A=L.st[ta],B=L.st[tb];A.w+=v.gw;A.l+=v.gl;A.d+=v.gd;B.w+=v.gl;B.l+=v.gw;B.d+=v.gd;A.rs+=v.rs;A.ra+=v.ra;B.rs+=v.ra;B.ra+=v.rs}
  for(const k in Z.ps||{}){const i=k.indexOf('|'),t=ix[k.slice(0,i)];if(t==null)continue;const r=Z.ps[k];accPs(L.ps,t+'|'+r.id,{...r,t})}}
 ONRL={src:ON.sum,lid:L0.id,L};return L}
function vOnline(){useMode('on');
  const F=fb(),me=ON.user&&ON.user.uid,L=F&&ON.user?ON.leagues.find(l=>l.id===ON.cur):null,T=[['ofc','감독실'],['lu','라인업'],['sc','일정'],['st','기록실'],['lg','리그 정보']];
  const o=T.find(t=>t[0]===S.lgTab_on)||T[0],tb=`<div class="lgtabs2" role="tablist">${T.map(([k,n])=>`<button role="tab" aria-selected="${k===o[0]}" class="${k===o[0]?'on':''}" data-a="lgtab" data-g="on" data-k="${k}">${n}</button>`).join('')}</div>`;
  const tbl=L?oTable():[],rk=tbl.findIndex(x=>x.u===me)+1,my=tbl.find(x=>x.u===me)||{},f3=v=>v.toFixed(3).replace(/^0/,'');
  const pill=!F?'미리보기':!ON.user?'로그인 필요':L?`${esc(L.name)} · ${rk||'-'}위 · ${my.w||0}승 ${my.l||0}패`:'참가 리그 없음';
  const head=`<section class="ofc"><div class="ofhead"><h2>친구 리그</h2><span class="pill">${pill}</span>${tb}</div>${ON.msg?`<div class="toast">${esc(ON.msg)}</div>`:''}</section>`;
  if(o[0]==='lu')return head+vLineup();
  const gate=!F?`<section class="band"><p>친구 리그는 배포본에서만 열림. 미리보기에서는 라인업만 편집 가능.</p>${preHTML()}</section>`
    :!ON.user?`<section class="band"><p>Google 로그인 후 친구와 리그를 만들고 서로의 라인업에 도전.</p>${S.work?'<button class="big" data-a="o-login">Google로 로그인</button>':''}${preHTML()}</section>`:'';
  const info=`<section class="band"><div class="tools"><h3 style="margin:0">계정</h3><span class="mini">${esc(myName())} · ${esc(ON.sync||'')}</span><button data-a="o-save">지금 클라우드 저장</button><button data-a="o-logout" class="ghost">로그아웃</button></div>${preHTML()}
   <div class="cols" style="margin-top:10px"><div><h3>리그 만들기</h3><div class="btns"><input id="oln" maxlength="20" placeholder="리그 이름" aria-label="리그 이름"><button data-a="o-create">만들기</button></div></div>
   <div><h3>코드로 참가</h3><div class="btns"><input id="olc" maxlength="6" placeholder="6자리 코드" aria-label="리그 코드"><button data-a="o-join">참가</button></div></div></div>
   ${ON.leagues.length?`<h3 style="margin-top:12px">참가 중인 리그</h3><div class="btns">${ON.leagues.map(l=>`<button data-a="o-sel" data-l="${esc(l.id)}" class="${l.id===ON.cur?'big':'ghost'}">${esc(l.name)}</button>`).join('')}</div>`:'<p class="mini">참가한 리그 없음</p>'}
   ${L?`<p class="mini" style="margin-top:10px">${esc(L.name)} · 참가 코드 <b>${esc(L.code)}</b> · ${L.members.length}명 · 도전한 쪽 원정 · 컨디션은 내 팀만 · 승 300 · 무 150 · 패 100 코인</p>`:''}</section>`;
  const wait=(t,r)=>S.work||o[0]!=='ofc'?'':stage({a:t})+abar(homeLeft(),[['disabled','결과만 보기'],r]);
  if(gate)return head+wait('친구 리그',F?['data-hk="1" data-a="o-login"','로그인']:['disabled','경기하기'])+(o[0]==='lg'||o[0]==='ofc'?gate:`<section class="band"><p class="note">로그인 후 사용</p></section>`);
  if(o[0]==='lg')return head+info;
  const noL=`<section class="band"><p class="note">참가한 리그 없음 · <button class="ghost" data-a="lgtab" data-g="on" data-k="lg">리그 정보</button>에서 만들기·참가</p></section>`;
  if(!L)return head+wait('참가 전',['data-hk="1" data-a="lgtab" data-g="on" data-k="lg"','리그 참가'])+noL;
  if(ON.loadedL!==L.id){ensureLeague();return head+`<section class="band"><p class="note">${esc(L.name)} 리그 불러오는 중…</p></section>`}
  const tname2=u=>{const t=ON.teams[u];return esc(t?t.name+' ('+t.owner+')':(L.memberNames||{})[u]||'?')};
  const chal=u=>`<button data-a="o-play" data-u="${esc(u)}" title="5판 3선승 · 마지막 경기 하이라이트">하이라이트</button><button class="ghost" data-a="o-quick" data-u="${esc(u)}" title="5판 3선승 결과만">결과만</button>`;
  const games=n=>ON.games.slice(0,n).map(g=>`<div class="${g.a===me||g.h===me?'me':''}"><span>${esc(g.an)}</span><b>${g.sw?`${g.sw[0]} : ${g.sw[1]} <small>(시리즈)</small>`:`${g.sc[0]} : ${g.sc[1]}`}</b><span>${esc(g.hn)}</span></div>`).join('')||'<p class="note">아직 경기 없음</p>';
  const full=`<section class="band"><div class="tools"><h3 style="margin:0">순위 · 도전</h3><button class="ghost" data-a="o-ref">새로고침</button></div><div class="scroll"><table class="tbl"><thead><tr><th>순위</th><th class="l">구단</th><th>승</th><th>패</th><th>무</th><th>승률</th><th>득점</th><th>실점</th><th class="l">등록 라인업</th><th></th></tr></thead><tbody>
   ${tbl.map((x,k)=>{const t=ON.teams[x.u];return `<tr class="${x.u===me?'me':''}"><td>${k+1}</td><td class="l">${tname2(x.u)}</td><td>${x.w}</td><td>${x.l}</td><td>${x.d}</td><td>${f3(x.pct)}</td><td>${x.rs}</td><td>${x.ra}</td><td class="l">${t?`평균 ${t.ovr} · 코스트 ${t.cost}${t.fx?' · '+esc(t.fx):''}`:'<span class="mini">미등록</span>'}</td><td>${t&&x.u!==me?`<div class="btns">${chal(x.u)}</div>`:''}</td></tr>`}).join('')}</tbody></table></div></section>`;
  if(o[0]==='sc')return head+full;
  if(o[0]==='st'){const RL=onRecL(L);return head+recordsHTML(RL&&Object.keys(RL.ps).length?RL:null,()=>`<section class="band"><h3>최근 경기</h3><div class="res">${games(8)}</div></section>`+myTeamHTML(null,'on'))+(RL&&Object.keys(RL.ps).length?'':'<p class="note" style="margin:8px 4px">선수 기록은 이번 업데이트 이후 치른 친선전부터 쌓임</p>')}
  const mt=ON.teams[me],opp=tbl.filter(x=>x.u!==me&&ON.teams[x.u]);
  const cu=opp.find(x=>x.u===S.onOpp)||opp[0],ck=cu?tbl.indexOf(cu)+1:0,rt=(k,x)=>`${k||'-'}위 <i></i>${x.w||0}승 ${x.l||0}패`,onn=u=>esc((ON.teams[u]||{}).name||'?');
  const stg=S.work?'':stage({a:esc(S.team.name),as:rt(rk,my),b:cu?onn(cu.u):'상대 없음',bs:cu?rt(ck,cu):'',t:`${esc(L.name)} · 5판 3선승`})+abar(homeLeft('data-a="lgtab" data-g="on" data-k="sc"'),[[cu?`data-hk="2" data-a="o-quick" data-u="${esc(cu.u)}"`:'disabled','결과만 보기'],[cu?`data-hk="1" data-a="o-play" data-u="${esc(cu.u)}"`:'disabled','경기하기']]);
  const pick=u=>S.work?chal(u):`<button class="${cu&&cu.u===u?'':'ghost'}" data-a="o-pick" data-u="${esc(u)}" aria-pressed="${!!(cu&&cu.u===u)}">상대로</button>`;
  return head+stg+`<section class="ofc"><div class="ofg">
   <div class="ofp"><h3>내 팀</h3><table class="oft"><tr><td>순위</td><td><b>${rk||'-'}위</b> <small>${my.w||0}승 ${my.l||0}패${my.d?' '+my.d+'무':''}</small></td></tr><tr><td>등록 라인업</td><td>${mt?`평균 ${mt.ovr} · 코스트 ${mt.cost}`:'미등록'}${mt&&mt.lu&&(()=>{try{return validateT(JSON.parse(mt.lu)).length}catch(e){return 0}})()?' <b style="color:#ff8a7a">· 규칙이 바뀌어 재등록 필요</b>':''}</td></tr><tr><td>득실</td><td>${my.rs||0} / ${my.ra||0}</td></tr></table><div class="tools" style="margin-top:8px"><button class="playb" data-a="o-reg">내 라인업 등록/갱신</button></div></div>
   <div class="ofp"><h3>도전 상대 <small>5판 3선승</small></h3>${opp.length?`<table class="oft">${opp.slice(0,S.work?5:20).map(x=>`<tr><td>${tname2(x.u)} <small>${x.w}승 ${x.l}패</small></td><td><div class="btns">${pick(x.u)}</div></td></tr>`).join('')}</table>`:'<p class="note">라인업 등록한 상대 없음</p>'}</div>
   <div class="ofp"><h3>최근 경기</h3><div class="res">${games(5)}</div></div>
   <div class="ofp"><h3>순위</h3><table class="tbl ofst"><thead><tr><th></th><th class="l">구단</th><th>승</th><th>패</th><th>승률</th></tr></thead><tbody>${tbl.map((x,k)=>`<tr class="${x.u===me?'me':''}"><td>${k+1}</td><td class="l">${tname2(x.u)}</td><td>${x.w}</td><td>${x.l}</td><td>${f3(x.pct)}</td></tr>`).join('')}</tbody></table></div>
   <div class="ofp"><h3>리그 정보</h3><p style="margin:0">${esc(L.name)} · 참가 코드 <b>${esc(L.code)}</b> · ${L.members.length}명</p><p class="mini">도전한 쪽 원정 · 컨디션은 내 팀만 · 승 300 · 무 150 · 패 100 코인</p></div>
  </div></section>`}
