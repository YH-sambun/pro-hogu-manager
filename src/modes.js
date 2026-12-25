// ===== 게임 모드: 주간 승급 리그 · 연도별 리그 =====
// 주간 리그(2026-11-26 SJ: 3일 주기): KST 0시 기준 3일마다 한 시즌. 1~2일차 정규시즌 27경기, 3일차 상위 4팀 포스트시즌(준결승·결승 3전 2선승). 포스트시즌 우승하면 다음 시즌 한 단계 승급(10단계).
// 연도별 리그: 그해 실제 구단들 사이에 내 구단이 들어가 정규시즌(팀당 3번씩) + 포스트시즌. 한국시리즈 우승이 목표.
const TIERS=[
  {n:'주전자',m:[44,49],c:[1,2]},{n:'동호회',m:[46,51],c:[2,3]},{n:'대학',m:[48,54]},{n:'실업',m:[50,57]},{n:'퓨처스',m:[53,60]},{n:'프로',m:[57,64]}, // 2026-12-04 능력치 재조정에 맞춰 OVR 구간 환산(예전 50~57·53~60·56~63·59~66·62~70·66~75, 일반 카드 백분위 대응)
  {n:'올스타',r:[0,.4],c:[1,2]},{n:'챔피언',r:[.3,.7],c:[2,3,4]},{n:'레전드',r:[.4,.8],c:[2,3]},{n:'명예의 전당',r:[.5,.85],c:[3,4]}];
const TIER_DESC=['여러 시대 하위권 선수로 꾸린 혼성팀 · 컨디션 나쁨','혼성팀 · 주전급 일부 · 컨디션 보통 이하','혼성팀 · 주전급','혼성팀 · 주전급 다수','혼성팀 · 주전과 스타','혼성팀 · 스타 다수',
  '실제 연도·구단 팀(하위권) · 컨디션 나쁨 · 작전 카드','실제 연도·구단 팀(중위권) · 컨디션 보통 · 작전·서포트 카드','실제 연도·구단 팀(중상위권) · 작전·서포트 카드·스킬 블록 2개씩','실제 연도·구단 강팀 · 컨디션 좋음 · 작전·서포트 카드·스킬 블록 4개씩'];
const MIX_REG=['서울','부산','대구','광주','대전','인천','수원','울산','창원','청주','전주','포항','춘천','제주','목포','안동'],
  MIX_NICK=['번개','파도','독수리','범','늑대','불꽃','별','곰','매','고래','천둥','바람','들소','여우','해오름','달빛'],
  MIX_COL=['#4f7cac','#a1553f','#5f8f5a','#8a6bb0','#b08a3c','#3f8f8f','#a64d79','#6b7a8f','#c0703a','#4a6a3a'];
const tierName=t=>TIERS[t-1].n+' 리그';
// --- 보상: 양은 econ.js(ECON, 포인트와 뽑기 경제 스레드)가 정한다. ECON이 없으면 예전 코인 보상 ---
const EC=()=>typeof ECON!=='undefined'?ECON:null;
// cap=true: 반복 보상(연도 리그 경기·재우승·2~3위, 단판 반복)은 하루 상한(ECON.capped)을 거친다
function give(rw,coins,cap){const E=EC();if(E){if(cap&&E.capped)rw=E.capped(S,rw);E.grant(S,rw);const t=E.rwText(rw);return rw.capped?(t?t+' · ':'')+'오늘 반복 보상 상한 도달':t}S.coins=(S.coins||0)+coins;return coins?coins.toLocaleString()+' 코인':''}
// --- 주(KST 월요일 0시) ---
const H9=9*36e5;
function wkStart(t){const d=new Date((t||Date.now())+H9),day=(d.getUTCDay()+6)%7;return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-day)-H9}
const md=t=>{const d=new Date(t+H9);return `${d.getUTCMonth()+1}/${d.getUTCDate()}`};
const wkLabel=w=>`${md(w)}~${md(w+2*864e5)} (정규 ${md(w)}~${md(w+864e5)} · 포스트시즌 ${md(w+2*864e5)})`;
// 3일 주기: 2026-11-23(월) KST 0시부터 3일 단위. 2026-12-25 이후 새로 시작한 사람은 시작한 날이 1일차(S.cyOff = 0~2일 밀기) → 첫 시즌이 늘 1경기부터. 예전 저장에는 cyOff가 없어 그대로
const CY_D=3,CY0=Date.UTC(2026,10,23)-H9,cyStart=t=>{t=t||Date.now();const b=CY0+((S&&S.cyOff)|0)*864e5;return b+Math.floor((t-b)/(CY_D*864e5))*CY_D*864e5},poOpen=s=>Date.now()>=s.wk+2*864e5;
// --- 공통: 리그 표·대진 ---
const teamOf=(i,L)=>i===0?userT(L||S.season):(L||S.season).teams[i];
const tname=(i,L)=>i===0?S.team.name:(L||S.season).teams[i].name;
function lgStand(L){return L.st.map((x,i)=>({i,...x,g:x.w+x.l+x.d,pct:x.w+x.l?x.w/(x.w+x.l):0})).sort((a,b)=>b.pct-a.pct||b.w-a.w||(b.rs-b.ra)-(a.rs-a.ra))}
function standings(){return lgStand(S.season)}
function lgRec(L,a,h,g){const st=L.st;st[a].rs+=g.sc[0];st[a].ra+=g.sc[1];st[h].rs+=g.sc[1];st[h].ra+=g.sc[0];if(g.res<0){st[a].d++;st[h].d++}else{st[g.res?h:a].w++;st[g.res?a:h].l++}}
function record(a,h,g){lgRec(S.season,a,h,g)}
const condMap=T=>{const m={};for(const id of [...T.lineup.map(x=>x.id),...(T.bench||[]),...T.rot,...T.pen])m[id]=T.cv;return m};
const fatOf=(L,i)=>{L.fat=L.fat||{};return L.fat[i]=L.fat[i]||{}};
// 투수 피로도: 경기가 끝나면 두 팀 투수에 쌓고(fatAdd), 라운드(하루)가 끝나면 모든 팀이 회복(fatRest)
function fatGame(L,pr,g){fatAdd(fatOf(L,pr[0]),g,0);fatAdd(fatOf(L,pr[1]),g,1)}
function fatDay(L){for(const k in L.fat||{})fatRest(L.fat[k])}
// 요일(SJ 2026-11-27): 실제 리그처럼 화~일 6경기 뒤 월요일은 휴식일(경기 없이 피로만 하루 더 회복). L.day = 지금까지 치른 경기일 수
const WDAY='화수목금토일',wdayOf=L=>WDAY[((L&&L.day)||0)%6]+'요일';
function dayEnd(L){fatDay(L);L.day=(L.day||0)+1;if(L.day%6===0)fatDay(L)}
// 리그 중 선발 교체 대책(SJ 2026-11-26): 시즌 중 새로 선발 로테이션에 들어온 투수는 피로도 75로 합류(약 3~4경기 등판 대기). 덱을 바꿔 쉰 에이스만 돌려 쓰는 걸 막음
const ROT_JOIN=75;
function rotJoin(L,T){const F=fatOf(L,0),R=(T.rot||[]).filter(Boolean);if(L.rot0)for(const id of R)if(!L.rot0.includes(id))F[id]=Math.max(F[id]||0,ROT_JOIN);L.rot0=R.slice()}
function fatPrev(L,i,T){const F=fatOf(L,i);if(i!==0||!L.rot0)return F;const G={...F};for(const id of (T.rot||[]).filter(Boolean))if(!L.rot0.includes(id))G[id]=Math.max(G[id]||0,ROT_JOIN);return G} // 미리보기용(저장 안 함)
// 2026-12-01 SJ: 연도별 리그는 그 해 실제 리그 환경(core2.js ERA_ENV)으로 경기. 팀에 envY를 달면 mkGame이 읽음
function simT(L,i){const r=simT0(L,i);if(L&&S.yl&&L===S.yl&&L.year)r.envY=L.year;return r}
// 포스트시즌 선발 운용 표시(2026-12-09 SJ): POF[팀]={po:1,elim:탈락 위기}
let POF=null;
function simT0(L,i){const pf=POF&&POF[i]||null;if(i===0){const F0=fixT(userT(L),L===S.yl?'yl':'lg'),T=pf?{...F0.T,...pf}:F0.T;if(F0.fixed){L.fixN=(L.fixN||0)+1;PM+=' · 규칙 위반으로 보정 라인업 출전'}rotJoin(L,T);return simTeam(T,S.cond,fatOf(L,0))}const T=L.teams[i],U0=T.kb?{...T,blocks:aiBlocks(T)}:T,U=pf?{...U0,...pf}:U0;return simTeam(U,T.cv?condMap(T):undefined,fatOf(L,i))}
const sched3=n=>{const base=rr(n%2?n+1:n);return [...base,...base.map(r=>r.map(p=>[p[1],p[0]])),...base]};
const newSt=n=>Array.from({length:n},()=>({w:0,l:0,d:0,rs:0,ra:0}));
function curPair(L){
  if(L.po){if(!poOpen(L))return null;const x=lgPoSer(L);if(!x)return null;const k=x.w[0]+x.w[1]+(x.d||0);return k%2===0?[x.b,x.a]:[x.a,x.b]}
  if(L.regDone)return null;
  if(L.post){const c=L.post.cur;if(!c||(c.lo!==0&&c.hi!==0))return null;const k=c.w[0]+c.w[1]+(c.d||0);return [0,1,4,5,6].includes(k)?[c.lo,c.hi]:[c.hi,c.lo]}
  if(L.round>=L.sched.length)return null;return L.sched[L.round].find(p=>p.includes(0)&&p[0]<L.teams.length&&p[1]<L.teams.length)||null}
// 한 라운드 진행. g가 있으면 내 경기는 그 결과(직접 지휘)를 쓰고, 없으면 내 경기도 시뮬레이션한다.
function lgPlay(L,g){let res=null;const out=[];
  for(const p of L.sched[L.round]){if(p[0]>=L.teams.length||p[1]>=L.teams.length)continue;
    const mine=p.includes(0),gg=mine&&g?g:simAll(mkGame(simT(L,p[0]),simT(L,p[1])));
    if(mine){const me=p.indexOf(0);res=gg.res<0?'d':gg.res===me?'w':'l';L.hl=hlOf(gg,p);recGame(L,gg,p);predDo(L,gg,me)}
    lgRec(L,p[0],p[1],gg);accStats(L,p,gg);fatGame(L,p,gg);out.push({a:p[0],h:p[1],sc:gg.sc,me:mine})}
  L.last=out.sort((x,y)=>y.me-x.me);L.teams.forEach((t,i)=>{if(i)t.rotIdx=(t.rotIdx||0)+1});dayEnd(L);L.round++;return res}
// 리그 경기(주간·연도)에서는 작전 카드 1장 소모, 서포트 카드 남은 경기 1 감소. 단판 도전은 이 함수를 부르지 않는다(서포트 미적용·작전 무소모).
function useCards(){const T=S.team,ts=T.tsel;if(ts&&(S.tq||{})[ts]>0){S.tq[ts]--;if(!S.tq[ts])T.tsel=null}T.sup=(T.sup||[]).map(x=>({...x,left:x.left-1})).filter(x=>x.left>0)}
// --- 경기 예측: 목표 7개 중 1개를 직접 고름(L.pk, 다음 경기에도 유지). 달성하면 보너스(ECON.predSettle). 연도 리그는 하루 상한 적용 ---
let PM='';
function predList(L){const E=EC();if(!E||!E.PRED)return null;const m=L.year?1:E.tierMul(L.tier||1);return E.PRED.map(x=>[x[0],x[1],Math.round(x[3]*m/10)*10])}
function predGet(L){const A=predList(L);if(!A)return null;const o=A.find(x=>x[0]===(L.pk||'r'))||A[0];return [o]}
function predDo(L,gg,me){const E=EC();if(!E||!E.predSettle||L.noPred)return;const o=predGet(L);if(!o)return;
  const bx=Object.values(gg.bx[me]),box={r:gg.sc[me],ra:gg.sc[1-me],h:gg.hits[me],hr:bx.reduce((s,b)=>s+b.hr,0),sb:bx.reduce((s,b)=>s+b.sb,0),k:gg.px[me].reduce((s,p)=>s+p.k,0)};
  const r=E.predSettle(o,box,gg.res===me);L.predLast={o,hit:r.hit};if(r.pt){let rw={pt:r.pt};if(L.year&&E.predCapped)rw=E.predCapped(S,rw); // 연도 리그 예측은 경기 보상과 별도인 예측 전용 하루 상한
  if(rw.capped&&!rw.pt){PM+=` · 예측 달성 ${r.hit.join('·')} (오늘 예측 보상 상한)`;return}const t=give(rw,0,false)+(rw.capped?' (예측 상한 도달)':'');PM+=` · 예측 달성 ${r.hit.join('·')}${t?' '+t:''}`}}
const predHTML=L=>{const A=predList(L);if(!A)return '';const k=(predGet(L)[0]||[])[0];return `<div class="btns pred" aria-label="경기 예측 고르기"><small>경기 예측</small>${A.map(x=>`<button data-a="m-pred" data-k="${x[0]}" class="${x[0]===k?'big':'ghost'}" aria-pressed="${x[0]===k}" >${esc(x[1].replace(' 이상','+'))} ${x[2]}P</button>`).join('')}</div>`};
function userReward(res,mode,tier){if(!res)return '';const E=EC(),r=E?(mode==='yl'&&E.yearGame?E.yearGame(res):E.leagueGame(mode==='yl'?1:tier,res)):null,pay=give(r,{w:400,d:200,l:150}[res],mode==='yl');
  if(E){E.mission(S,'g3');if(res==='w')E.mission(S,'w1')/* SJ 2026-12-03: 주간 경기 다 쓴 날도 깰 수 있게 연도별 리그 승도 인정 */}
  for(const c of regCards(S.team))S.gp[c.id]=(S.gp[c.id]||0)+1;S.team.rotIdx++;
  useCards();
  let msg=`${res==='w'?'승리':res==='l'?'패배':'무승부'}${pay?' · '+pay:''}`+PM;PM='';if(res==='w'&&Math.random()<.5){const b=gainBlock();msg+=` · 스킬 블록(${b.g}) 획득`}return msg}
// --- 리그 개인 기록·타이틀 (정규시즌만) ---
const TITLE_N={avg:'타율',hr:'홈런',rbi:'타점',sb:'도루',w:'다승',era:'평균자책',so:'탈삼진',sv:'세이브'};
function accStats(L,pr,g){const P=L.ps=L.ps||{},rec=(t,c)=>P[t+'|'+c.id]=P[t+'|'+c.id]||{t,id:c.id,ab:0,h:0,hr:0,rbi:0,bb:0,sb:0,outs:0,er:0,so:0,w:0,sv:0};
  for(const s of [0,1]){const t=pr[s];for(const k in g.bx[s]){const b=g.bx[s][k],r=rec(t,b.c);r.pos=r.pos||{};r.pos[b.pos]=(r.pos[b.pos]||0)+1;r.ab+=b.ab;r.h+=b.h;r.hr+=b.hr;r.rbi+=b.rbi;r.bb+=b.bb;r.sb+=b.sb;r.e=(r.e||0)+(b.e||0);r.a=(r.a||0)+(b.a||0);r.cs=(r.cs||0)+(b.cs||0);r.csx=(r.csx||0)+(b.csx||0);r.sba=(r.sba||0)+(b.sba||0);r.po=(r.po||0)+(b.po||0);r.d2=(r.d2||0)+(b.d2||0);r.d3=(r.d3||0)+(b.d3||0);r.oa=(r.oa||0)+(b.oa||0);if(b.pos&&b.pos!=='DH'){const F=r.fp=r.fp||{},x=F[b.pos]=F[b.pos]||[0,0,0];x[0]+=b.po||0;x[1]+=(b.a||0)+(b.csx||0);x[2]+=b.e||0} /* 포지션별 [자살,보살(포수 저지 포함),실책] → 수비율 */ /* 2026-12-10 SJ: 도루실패(주자)·도루저지/허용(포수). 포수 저지는 보살과 따로 */
      // 기록실 확장(SJ 2026-11-29): 득점·삼진·출장·연속 안타·최근 5경기
      r.run=(r.run||0)+(b.r||0);r.bk=(r.bk||0)+(b.k||0);r.g=(r.g||0)+1;if(b.ab+b.bb>0){if(b.h>0){r.hs=(r.hs||0)+1;if(r.hs>(r.hsx||0))r.hsx=r.hs}else if(b.ab>0)r.hs=0}
      r.rb=[...(r.rb||[]),[b.ab,b.h,b.hr,b.rbi,b.bb]].slice(-5)}
    for(const x of g.px[s]){const r=rec(t,x.c);r.outs+=x.outs;r.er+=x.er??x.r;r.so+=x.k;
      r.pg=(r.pg||0)+1;if(x.starter)r.gs=(r.gs||0)+1;r.ph=(r.ph||0)+(x.h||0);r.pbb=(r.pbb||0)+(x.bb||0);r.phr=(r.phr||0)+(x.hr||0);
      r.rp=[...(r.rp||[]),[x.outs,x.r,x.k,(x.h||0)+(x.bb||0)]].slice(-5)}}
  if(g.res>=0){const lp=g.px[1-g.res].slice().sort((a,b)=>b.r-a.r||(b.starter?1:0)-(a.starter?1:0))[0];if(lp){const r=rec(pr[1-g.res],lp.c);r.l=(r.l||0)+1}}
  if(g.res<0)return;const ws=g.res,wp=g.px[ws],lead=g.sc[ws]-g.sc[1-ws];if(!wp.length)return;
  const st=wp[0],pr0=g.wrec&&g.wrec[ws]||st,win=pr0===st&&st.outs<15?(wp.slice(1).sort((a,b)=>b.outs-a.outs)[0]||st):pr0;rec(pr[ws],win.c).w++; // 2026-11-28 SJ: 승리 투수 = 리드를 마지막으로 잡을 때 투수(선발은 5이닝 이상), 아니면 가장 오래 던진 구원
  const last=wp[wp.length-1],e=last.ent!=null?last.ent:lead;if(last!==win&&e>=1&&((e<=3&&last.outs>=3)||last.outs>=9))rec(pr[ws],last.c).sv++}
function titles(L){const P=Object.values(L.ps||{}),gp=L.st.map(x=>x.w+x.l+x.d),out={};
  const lead=(f,ok,low)=>{const Q=P.filter(ok);if(!Q.length)return null;const v=Q.map(f),best=low?Math.min(...v):Math.max(...v);if(!low&&best<=0)return null;return {v:best,who:Q.filter((_,i)=>v[i]===best)}};
  out.avg=lead(r=>r.ab?r.h/r.ab:0,r=>r.ab+r.bb>=gp[r.t]*3.1);out.hr=lead(r=>r.hr,()=>1);out.rbi=lead(r=>r.rbi,()=>1);out.sb=lead(r=>r.sb,()=>1);
  out.w=lead(r=>r.w,()=>1);out.era=lead(r=>r.er*27/r.outs,r=>r.outs>=gp[r.t]*3&&r.outs>0,1);out.so=lead(r=>r.so,()=>1);out.sv=lead(r=>r.sv,()=>1);
  const val=r=>(r.h+r.bb+r.hr*2+r.rbi*.5+r.sb*.5-r.ab*.3)+(r.outs/3*.6+r.so*.2-r.er+r.w*2+r.sv*1.5),Q=P.filter(r=>r.ab+r.bb+r.outs>0);
  let m=Q[0];for(const r of Q)if(val(r)>val(m))m=r;out.mvp=m?{v:0,who:[m]}:null;
  // 골든글러브(포지션별 1명, 외야 3명): KBO처럼 타격 위주. 수비상(df, 야수 포지션별 1명): 수비값·보살·실책 위주(출장 많을수록 유리)·올스타(포지션별 2명, 외야 6명). 타자는 가장 많이 나선 포지션, 그 포지션 경기수가 팀 경기 절반 이상
  const bv=r=>r.h+r.bb+r.hr*2+r.rbi*.5+r.sb*.5-r.ab*.3,pv=r=>r.outs/3*.6+r.so*.2-r.er+r.w*2+r.sv*1.5;
  const mainPos=r=>{let b=null;for(const k in r.pos||{})if(!b||r.pos[k]>r.pos[b])b=k;return b&&['LF','CF','RF'].includes(b)?'OF':b};
  const G=[],A=[],D=[];for(const [ps,n] of [['C',1],['1B',1],['2B',1],['3B',1],['SS',1],['OF',3],['DH',1]]){
    const dv=r=>{const c=byId[baseId(r.id)];if(!c||ps==='DH')return 90;const k=ps==='OF'?['LF','CF','RF']:[ps];return Math.max(...k.map(p=>c.ps&&c.ps[p]!=null?c.ps[p]:c.r.def))},gv=r=>(r.h+r.bb)*.1+(dv(r)-90)*gp[r.t]/10+((r.oa||0)+(r.csx||0))*3-(r.e||0)*3;
    const Q2=P.filter(r=>r.ab&&mainPos(r)===ps&&Object.entries(r.pos||{}).filter(([k])=>(ps==='OF'?['LF','CF','RF'].includes(k):k===ps)).reduce((s,[,v])=>s+v,0)>=gp[r.t]*.5);const Qb=[...Q2].sort((a,b)=>bv(b)-bv(a));Q2.sort((a,b)=>gv(b)-gv(a));
    G.push(...Qb.slice(0,n).map(r=>({r,ps})));if(ps!=='DH')D.push(...Q2.slice(0,n).map(r=>({r,ps})));A.push(...Qb.slice(0,n*2).map(r=>({r,ps})))}
  const QP=P.filter(r=>r.outs>=gp[r.t]*3).sort((a,b)=>pv(b)-pv(a));G.push(...QP.slice(0,1).map(r=>({r,ps:'P'})));A.push(...QP.slice(0,2).map(r=>({r,ps:'P'})));
  out.gg=G;out.as=A;out.df=D;return out}
function titleClose(L,mode,tier){const T=L.titles=titles(L),mine=Object.keys(TITLE_N).filter(k=>T[k]&&T[k].who.some(r=>r.t===0)),mvp=!!(T.mvp&&T.mvp.who[0].t===0),
    gg=T.gg.filter(x=>x.r.t===0).length,df=(T.df||[]).filter(x=>x.r.t===0).length,as=L.asSel?0:T.as.filter(x=>x.r.t===0).length;
  if(!mine.length&&!mvp&&!gg&&!as&&!df)return '';const E=EC(),md=mode==='yl'?'year':'league',m=mode==='yl'?1:1+.25*(tier-1);
  const aw=E&&E.seasonAwards?E.seasonAwards(md,tier,{titles:mine,mvp,gg,as,df},mode==='yl'&&!!(S.ylWon||{})[L.year]):{pt:0,lines:[...mine.map(k=>[TITLE_N[k]+' 1위',300*m]),...(mvp?[['MVP',1000*m]]:[]),...(gg?[[`골든글러브 ${gg}명`,gg*200*m]]:[]),...(as?[[`올스타 ${as}명`,as*80*m]]:[]),...(df?[[`수비상 ${df}명`,df*150*m]]:[])]};
  L.awLines=aw.lines;const g=give({pt:aw.pt},E?0:Math.round(aw.lines.reduce((s,x)=>s+x[1],0)),false);
  return ` · 시즌 시상 ${aw.lines.map(x=>x[0]).join('·')}${g?' '+g:''}`}
// 연도별 리그 전반기 종료(정규시즌 절반) 때 올스타 선정: 포지션별 상위 2명(외야 6명). 내 선수 수만큼 보너스
function midAS(L){if(!L.year||L.asSel||L.round<Math.floor(L.sched.length/2))return '';const A=titles(L).as;L.asSel=A.map(x=>({ps:x.ps,id:x.r.id,t:x.r.t}));
  const n=A.filter(x=>x.r.t===0).length;if(!n)return ' · 올스타 선정 발표(내 선수 없음)';const E=EC(),rewin=!!(S.ylWon||{})[L.year];
  const aw=E&&E.seasonAwards?E.seasonAwards('year',0,{as:n},rewin):{pt:n*80,lines:[[`올스타 ${n}명`,n*80]]};L.asLines=aw.lines;
  const g=give({pt:aw.pt},E?0:aw.pt,false);return ` · 올스타 ${n}명 선정${g?' '+g:''}`}
function asHTML(L){if(!L.asSel)return '';return `<section class="band"><h3>올스타 <small>전반기 성적으로 선정 · 포지션별 2명</small></h3><p class="mini">${L.asSel.map(x=>`<span style="${x.t===0?'color:#e07a45;font-weight:700':''}">${x.ps} ${esc((byId[baseId(x.id)]||{}).name||'?')} <small>${esc(tname(x.t,L))}</small></span>`).join(' · ')}</p>${L.asLines?`<p><b>내 구단 올스타 보너스</b> ${L.asLines.map(x=>`${esc(x[0])} +${Math.round(x[1]).toLocaleString()}`).join(' · ')}</p>`:''}</section>`}
function titleHTML(L){const T=L.titles;if(!T)return '';const fmt=(k,v)=>k==='avg'?v.toFixed(3).replace(/^0/,''):k==='era'?v.toFixed(2):v;
  const nm=r=>`${esc((byId[baseId(r.id)]||{}).name||'?')} <small>${esc(tname(r.t,L))}</small>`;
  const aw=k=>T[k].map(x=>`<span class="${x.r.t===0?'me':''}" style="${x.r.t===0?'color:#e07a45;font-weight:700':''}">${x.ps} ${esc((byId[baseId(x.r.id)]||{}).name||'?')}</span>`).join(' · ');
  return `<section class="band"><h3>개인 타이틀 <small>정규시즌 · 타율 규정타석 경기수×3.1 · 평균자책 규정이닝 경기수×1</small></h3><div class="scroll"><table class="tbl"><tbody>
  ${[...Object.keys(TITLE_N),'mvp'].filter(k=>T[k]).map(k=>`<tr class="${T[k].who.some(r=>r.t===0)?'me':''}"><td class="l">${k==='mvp'?'MVP':TITLE_N[k]}</td><td class="l">${(w=>{const me=w.filter(r=>r.t===0),ot=w.filter(r=>r.t!==0),sh=[...me,...ot].slice(0,Math.max(3,me.length));return sh.map(nm).join(', ')+(w.length>sh.length?` 외 ${w.length-sh.length}명`:'')})(T[k].who)}</td><td>${k==='mvp'?'':fmt(k,T[k].v)}</td></tr>`).join('')}</tbody></table></div>
  ${T.gg?`<p class="mini"><b>골든글러브</b> ${aw('gg')}</p>${T.df?`<p class="mini"><b>수비상</b> ${aw('df')}</p>`:''}${L.asSel?'':`<p class="mini"><b>올스타</b> ${aw('as')}</p>`}`:''}
  ${L.awLines&&L.awLines.length?`<p><b>내 구단 시상 보너스</b> ${L.awLines.map(x=>`${esc(x[0])} +${Math.round(x[1]).toLocaleString()}`).join(' · ')}</p>`:''}</section>`}
// --- 주간 리그 상대 ---
let RANKED=null,YOVR=null;
function ranked(){if(RANKED)return RANKED;YOVR={};const L=Object.keys(TEAMYEARS).filter(k=>TEAMYEARS[k].length>=20).map(k=>{const o=teamOvr(teamYear(k));YOVR[k]=o;return [k,o]});
  return RANKED=L.sort((a,b)=>a[1]-b[1]).map(x=>x[0])}
const MIXPOOL={};
function mixTeam(t,name,color){const [lo,hi]=TIERS[t-1].m,P=MIXPOOL[t]||(MIXPOOL[t]=CARDS.filter(c=>!c.v&&c.ovr>=lo&&c.ovr<=hi));
  for(let tries=0;tries<20;tries++){const used=new Set(),ids=[];
    const take=(f,n)=>{let L=P.filter(f);if(!L.length)L=CARDS.filter(c=>!c.v&&f(c));if(!L.length)return;if(!L.length)return;for(let i=0;i<n;i++){let c,k=0;do c=pick(L);while(used.has(c.pk)&&k++<50);if(!used.has(c.pk)){ids.push(c.id);used.add(c.pk)}}};
    for(const p of ['C','1B','2B','3B','SS','LF','CF','RF'])take(c=>c.type==='B'&&c.ps&&c.ps[p]!=null,2);take(c=>c.type==='B',6);take(c=>c.pos==='SP',6);take(c=>c.pos==='RP',9);
    const T={name,full:name,color,mix:1,...bestLineup(ids),rotIdx:0};if(T.lineup.length===9&&T.rot.length>=5&&T.pen.length)return T}
  return null}
function lgTeams(t){const T=TIERS[t-1],out=[];
  if(T.m){const reg=[...MIX_REG].sort(()=>Math.random()-.5),nick=[...MIX_NICK].sort(()=>Math.random()-.5);
    for(let i=0;out.length<9;i++){const x=mixTeam(t,reg[i%reg.length]+' '+nick[i%nick.length],MIX_COL[i%MIX_COL.length]);if(x){if(T.c)x.cv=pick(T.c);out.push(x)}}}
  else{const R=ranked(),pool=R.slice(Math.floor(T.r[0]*R.length),Math.ceil(T.r[1]*R.length)),ks=[];while(ks.length<9){const k=pick(pool);if(!ks.includes(k))ks.push(k)}
    for(const k of ks)out.push({...teamYear(k),cv:pick(T.c)})}
  for(const x of out)aiKit(x,t);return out}
// 상위 단계 AI 무장(SJ 2026-11-26): 단계가 오를수록 하나씩 추가. 7 작전 카드(특수·황금) · 8 +서포트 카드(강화판 2장) · 9 +스킬 블록 2개씩 · 10 +스킬 블록 4개씩(C급). B·A급이면 같은 무장을 한 최강 덱도 10단계 우승 10% 안팎이라 C로
// 시뮬(2026-11-26, 코스트 150 최강 덱 + A급 블록 4개씩·장비·서포트·황금 작전): 포스트시즌 우승률 7단계 100% · 8단계 75% · 9단계 62% · 10단계 31~37%
const AI_KIT={7:{tc:1},8:{tc:1,sup:1},9:{tc:1,sup:1,blk:'C',nb:2},10:{tc:1,sup:1,blk:'C',nb:4}};
function aiKit(T,t){const k=AI_KIT[t];if(!k)return T;const ids=[...T.lineup.map(x=>x.id),...(T.rot||[]),...(T.pen||[])].filter(Boolean),cs=ids.map(id=>byId[id]).filter(Boolean);
  if(k.tc)T.tsel=pick(TCARDS.filter(x=>x[3]!=='일반'))[0];
  if(k.sup){const top=cs.slice().sort((a,b)=>b.ovr-a.ovr);T.sup=[];for(const c of top){const sp=SUPS.filter(x=>x[0].endsWith('+')&&(x[2]==='all'||x[2]===c.type));if(T.sup.length>=SUP_MAX)break;T.sup.push({id:pick(sp)[0],cid:c.id,left:999})}}
  if(k.blk){T.kb=k.blk;T.nb=k.nb} // 블록은 저장하지 않고(세이브·Firestore 용량) 경기 때 만들어 메모리에만 둠
  return T}
const AI_BLK=new WeakMap();
function aiBlocks(T){if(!T.kb)return T.blocks;let b=AI_BLK.get(T);if(!b){b=[];for(const id of [...T.lineup.map(x=>x.id),...(T.rot||[]),...(T.pen||[])].filter(Boolean)){const c=byId[id];if(c)for(let i=0;i<(T.nb||4);i++){const x=mkBlock(c.type,T.kb);x.on=c.id;b.push(x)}}AI_BLK.set(T,b)}return b}
function newSeason(tier){const prev=S.season;tier=tier||(prev&&prev.tier)||1;
  const teams=[{user:true},...lgTeams(tier)];
  S.season={n:prev?prev.n+1:1,tier,wk:cyStart(),teams,sched:sched3(10),round:0,st:newSt(10),over:false,last:[]};S.last=[];S.lgBest=Math.max(S.lgBest||1,tier);save()}
// 정규시즌 마감: 순위 보너스(leagueEnd)·시즌 시상은 그대로 여기서. 그다음 상위 4팀 포스트시즌 대진(3일차 0시에 열림)
function lgClose(s){if(s.regDone)return '';s.regDone=1;const R=lgStand(s).map(x=>x.i),rk=R.indexOf(0)+1,first=rk===1&&!(S.lgFirst||{})[s.tier];s.rank=rk;
  const E=EC(),bonus=give(E?E.leagueEnd(s.tier,rk,first):null,[0,6000,4000,3000,2000,1500][rk]||800);if(rk===1)S.lgFirst={...(S.lgFirst||{}),[s.tier]:1};
  s.po={st:'준결승',R:R.slice(0,4),ser:[{a:R[0],b:R[3],w:[0,0],d:0},{a:R[1],b:R[2],w:[0,0],d:0}],log:[]};
  return ` · ${tierName(s.tier)} 정규시즌 ${rk}위${bonus?' · 보너스 '+bonus:''}`+titleClose(s,'lg',s.tier)+(rk<=4?` · 포스트시즌 진출 (${md(s.wk+2*864e5)} 0시 시작)`:' · 포스트시즌 진출 실패')}
const PO_NEED=2,PO_MAX=5;
const lgPoSer=s=>s.po&&s.po.ser.find(x=>!x.done&&(x.a===0||x.b===0));
// 포스트시즌 한 경기. x=시리즈, g=내가 직접 본 경기(없으면 시뮬). 무승부는 승수에 안 들어가고 5경기 안에 안 끝나면 상위 시드 진출
function lgPoGame(s,x,g){const k=x.w[0]+x.w[1]+(x.d||0),pr=k%2===0?[x.b,x.a]:[x.a,x.b],mine=pr.includes(0);
  POF={[x.a]:{po:1,elim:x.w[1]===PO_NEED-1},[x.b]:{po:1,elim:x.w[0]===PO_NEED-1}};let gg;try{gg=g||simAll(mkGame(simT(s,pr[0]),simT(s,pr[1])))}finally{POF=null}s.teams.forEach((t,i)=>{if(i&&pr.includes(i))t.rotIdx=(t.rotIdx||0)+1});fatGame(s,pr,gg);
  /* 2026-12-09 SJ: 포스트시즌 휴식일. 3전 2선승은 2차전 뒤 하루 쉼, 시리즈가 끝나면 이동일 1일 + 덜 치른 경기 수만큼 더 쉼 */const poRest=n=>{for(let j=0;j<n;j++)for(const t of [x.a,x.b])fatRest(fatOf(s,t))};poRest(1);if(k+1===2)poRest(1);
  s.last=[{a:pr[0],h:pr[1],sc:gg.sc,me:mine}];if(mine){s.hl=hlOf(gg,pr);recGame(s,gg,pr,s.po.st);predDo(s,gg,pr.indexOf(0))}
  let res=null;if(gg.res<0){x.d=(x.d||0)+1;res=mine?'d':null}else{const win=pr[gg.res];x.w[win===x.a?0:1]++;res=mine?(win===0?'w':'l'):null}
  if(x.w[0]>=PO_NEED||x.w[1]>=PO_NEED||x.w[0]+x.w[1]+x.d>=PO_MAX){x.done=1;x.win=x.w[1]>x.w[0]?x.b:x.a;poRest(1+Math.max(0,2*PO_NEED-1-(k+1)));
    s.po.log.push(`${s.po.st}: ${tname(x.win,s)} ${Math.max(...x.w)}승 ${Math.min(...x.w)}패${x.d?' '+x.d+'무':''}로 ${tname(x.win===x.a?x.b:x.a,s)}에 승리`)}
  return res}
// 내 경기가 아닌 시리즈는 한 번에 처리하고 다음 단계로. all=true면 내 시리즈도 결과만(주기 끝)
function lgPoTick(s,all){let msg='';for(let k=0;k<4&&s.po&&!s.over;k++){
  for(const x of s.po.ser)if(!x.done&&(all||(x.a!==0&&x.b!==0)))while(!x.done)lgPoGame(s,x,null);
  if(!s.po.ser.every(x=>x.done))break;
  if(s.po.st==='준결승'){const [w1,w2]=s.po.ser.map(x=>x.win),R=s.po.R,a=R.indexOf(w1)<=R.indexOf(w2)?w1:w2,b=a===w1?w2:w1;
    if(s.po.ser.some(x=>(x.a===0||x.b===0)&&x.win!==0))msg+=' · 준결승 탈락';if(a===0||b===0)msg+=' · 결승 진출';
    s.po={...s.po,st:'결승',ser:[{a,b,w:[0,0],d:0}]};continue}
  const x=s.po.ser[0];s.over=true;s.champ=x.win;
  {const E=EC(),inF=x.a===0||x.b===0,inP=s.po.R&&s.po.R.indexOf(0)>=0&&s.po.R.indexOf(0)<4,place=x.win===0?1:inF?2:inP?3:0; // 포스트시즌 보상(경제: ECON.leaguePost)
   if(place&&E&&E.leaguePost){if(!S.lgChamp)S.lgChamp={...(S.lgFirst||{})};const first=place===1&&!S.lgChamp[s.tier];if(place===1)S.lgChamp={...S.lgChamp,[s.tier]:1};const g=give(E.leaguePost(s.tier,place,first),0);if(g)msg+=` · ${['','우승','준우승','4강'][place]} 보상 ${g}`}}
  if(x.win===0){msg+=` · ${tierName(s.tier)} 포스트시즌 우승!${s.tier<10?` 다음 시즌 ${tierName(s.tier+1)}로 승급`:''}`;
    const E=EC();if(E&&E.missionLeague){const T=userT(s),cs=[...(T.lineup||[]).map(x=>x.id),...(T.bench||[]),...(T.rot||[]),...(T.pen||[])].filter(Boolean).map(id=>byId[baseId(id)]).filter(Boolean);
      const out=E.missionLeague(S,s.tier,cs)||[];if(out.length)msg+=' · 미션 달성: '+out.map(o=>`${o.ch} ${o.what}${o.rw&&E.rwText?' ('+E.rwText(o.rw)+')':''}`).join(', ')}}
  else{if(x.a===0||x.b===0)msg+=' · 결승 패배';msg+=` · 우승은 ${tname(x.win,s)}`}}
  return msg}
// 시간이 지나면: 2일차 24시에 정규 마감(남은 경기 결과만·보상 없음), 3일차 포스트시즌 진행, 주기가 끝나면 남은 경기 결과만 처리 후 새 시즌
function weekTick(){const s=S&&S.season;if(!s)return false;if(!s.tier){s.tier=1;s.wk=cyStart();return false}
  let msg='';const sim=f=>{s.noPred=1;const f0=s.fixN||0;f();delete s.noPred;PM='';const n=(s.fixN||0)-f0;if(n)msg+=` · 규칙 위반으로 보정 라인업 ${n}경기 출전`};
  if(!s.regDone&&Date.now()>=s.wk+2*864e5){sim(()=>{while(s.round<s.sched.length)lgPlay(s,null)});msg+=lgClose(s)}
  if(s.wk>=cyStart()){if(s.regDone&&!s.over&&poOpen(s))msg+=lgPoTick(s);if(msg){S.toast=msg.replace(/^ · /,'');save()}return false}
  if(!s.over)sim(()=>{msg+=lgPoTick(s,true)});
  S.lgHist=[...(S.lgHist||[]),{wk:s.wk,tier:s.tier,rank:s.rank,won:s.champ===0}].slice(-30);
  const nt=s.champ===0&&s.tier<10?s.tier+1:s.tier;newSeason(nt);
  S.toast=`지난 시즌 ${tierName(s.tier)} 정규 ${s.rank}위${s.champ===0?' · 포스트시즌 우승':''} 마감${msg?' ('+msg.replace(/^ · /,'')+')':''} · 이번 시즌은 ${tierName(nt)}`;return true}
function startGame(auto,mode){mode=mode||'lg';useMode(mode==='yl'?'yl':'lg');const e=validate();if(e.length){S.msg='⚠ 경기 전에 수정 필요: '+e.slice(0,4).join(' / ')+(e.length>4?' 외':'');location.hash='lineup';render();return}
  if(mode==='lg'&&weekTick()){render();return}
  const L=mode==='yl'?S.yl:S.season;if(!L||L.over||L.done)return;
  const pr=curPair(L);
  if(!pr){if(mode==='yl'){ylBye(L);return}return}
  G=mkGame(simT(L,pr[0]),simT(L,pr[1]));G.pair=pr;G.me=pr.indexOf(0);G.ctrl=null;G.mode=mode;
  simAll(G);if(auto)endGame();else{G.hl=1;location.hash='game';render()}}
const go=h=>{if(location.hash!=='#'+h)location.hash=h;else render()};
function endGame(){if(G.mode==='yl')ylFinish();else finishRound()}
function finishRound(){const s=S.season;let msg;tutDone('g');
  if(s.po){const x=lgPoSer(s),res=x?lgPoGame(s,x,G):null;msg=userReward(res,'lg',s.tier)+lgPoTick(s)}
  else{const res=lgPlay(s,G);msg=userReward(res,'lg',s.tier);if(s.round>=s.sched.length)msg+=lgClose(s)+(poOpen(s)?lgPoTick(s):'')}
  S.last=s.last;S.toast=msg;rollCond();G=null;save();go('season')}
// --- 연도별 리그 ---
const YL_YEARS=()=>[...new Set(Object.keys(TEAMYEARS).filter(k=>TEAMYEARS[k].length>=20).map(k=>+k.split(' ')[0]))].sort((a,b)=>a-b);
const yearKeys=y=>Object.keys(TEAMYEARS).filter(k=>k.split(' ')[0]===String(y)&&TEAMYEARS[k].length>=20);
// 연도별 리그는 실제 시간으로 진행: 팀당 약 144경기. 참가 즉시 1라운드, 이후 매일 08:00~23:00(KST) 15분마다 1라운드(포스트시즌은 1경기씩).
// 접속하지 않은 동안의 라운드는 다음 접속 때 한꺼번에 처리.
const YL_GAMES=144,YL_FROM=8*60,YL_TO=23*60,YL_STEP=15,YL_PER=Math.floor((YL_TO-YL_FROM)/YL_STEP)+1,HLK=['r','hr','c','e'];
// t까지 지난 진행 시각(슬롯) 수
function ylSlots(t){const k=t+H9,d=Math.floor(k/864e5),m=Math.floor((k-d*864e5)/6e4);return d*YL_PER+Math.max(0,Math.min(YL_PER,Math.floor((m-YL_FROM)/YL_STEP)+1))}
function ylNextAt(t){const k=t+H9,d=Math.floor(k/864e5),m=(k-d*864e5)/6e4;let nm=m<YL_FROM?YL_FROM:YL_FROM+(Math.floor((m-YL_FROM)/YL_STEP)+1)*YL_STEP,dd=d;if(nm>YL_TO){dd++;nm=YL_FROM}return dd*864e5+nm*6e4-H9}
function schedYL(n){const m=n%2?n+1:n,base=rr(m),reps=Math.max(1,Math.round(YL_GAMES/(n-1))),out=[];for(let r=0;r<reps;r++)out.push(...(r%2?base.map(x=>x.map(p=>[p[1],p[0]])):base));return out}
// 내 경기 기록 보관(최근 20경기): 라인스코어·박스스코어·하이라이트
// 박스스코어 한 팀 표(SJ 2026-12-25): 방금 경기 창과 지난 경기 기록이 같은 표를 씀. 2루타·3루타·도루는 있을 때만 표 아래 한 줄. 예전 저장 경기에 없는 값은 '-'
const bxB=b=>[b.c.name,b.pos,b.ab,b.h,b.hr,b.rbi,b.r,b.bb,b.k,b.sb,b.a||0,b.e||0,b.d2||0,b.d3||0],bxP=p=>[p.c.name,p.outs,p.h,p.r,p.bb,p.k,p.np||0,p.hr||0,p.er??p.r];
function bxTbl(team,B,P){const nt=[['2루타',12],['3루타',13],['도루',9]].map(([n,i])=>[n,B.filter(b=>b[i]>0).map(b=>esc(b[0])+(b[i]>1?' '+b[i]:'')).join(', ')]).filter(x=>x[1]),d=v=>v??'-';
  return `<table class="tbl bxt1"><thead><tr><th class="l">${esc(team)}</th><th>타수</th><th>안타</th><th>홈런</th><th>타점</th><th>득점</th><th>볼넷</th><th>삼진</th><th>보살</th><th>실책</th></tr></thead><tbody>${B.map(b=>`<tr><td class="l">${esc(b[0])} <small>${PK[b[1]]||b[1]}</small></td>${[2,3,4,5,6,7,8,10,11].map(i=>`<td>${b[i]}</td>`).join('')}</tr>`).join('')}</tbody></table>${nt.length?`<dl class="bxn">${nt.map(([n,t])=>`<div><dt>${n}</dt><dd>${t}</dd></div>`).join('')}</dl>`:''}
   <table class="tbl bxt1"><thead><tr><th class="l">투수</th><th>이닝</th><th>투구</th><th>피안타</th><th>피홈런</th><th>볼넷</th><th>삼진</th><th>실점</th><th>자책</th></tr></thead><tbody>${P.map(p=>`<tr><td class="l">${esc(p[0])}</td><td>${Math.floor(p[1]/3)}.${p[1]%3}</td><td>${d(p[6])}</td><td>${p[2]}</td><td>${d(p[7])}</td><td>${p[4]}</td><td>${p[5]}</td><td>${p[3]}</td><td>${d(p[8])}</td></tr>`).join('')}</tbody></table>`}
function recGame(L,g,pr,tag){const B=s=>Object.values(g.bx[s]).map(b=>[b.c.name,b.pos,b.ab,b.h,b.hr,b.rbi,b.r,b.bb,b.k,b.sb,b.a||0,b.e||0,...(b.d2||b.d3?[b.d2||0,b.d3||0]:[])]),P=s=>g.px[s].map(bxP);
  L.gl=[...(L.gl||[]),{n:tag||L.round+1,a:pr[0],h:pr[1],sc:g.sc,ln:g.line,ht:g.hits,bx:[B(0),B(1)],px:[P(0),P(1)],hl:hlOf(g,pr).log}].slice(-10)} /* 저장 용량: 최근 10경기만 보관(2026-11-30) */
function gamesHTML(L){const G0=(L.gl||[]).slice().reverse();if(!G0.length)return '';const G=G0.slice(0,S.glLim||5); /* 최근 5경기만, 나머지는 더 보기(SJ 2026-11-30) */return `<section class="band"><h3>내 경기 기록</h3>${G.map(x=>{const me=x.a===0?0:1,w=x.sc[me]>x.sc[1-me]?'승':x.sc[me]<x.sc[1-me]?'패':'무',n=Math.max(9,x.ln[0].length);
   return `<details class="gl"><summary class="glr"><b class="wl ${w==='승'?'w':w==='패'?'l':'d'}">${w}</b><span class="gn">${typeof x.n==='number'?x.n+'경기':esc(x.n)}</span><span class="ta${me===0?' me':''}">${esc(tname(x.a,L))}</span><span class="gs"><i class="${x.sc[0]>x.sc[1]?'hi':''}">${x.sc[0]}</i><em>:</em><i class="${x.sc[1]>x.sc[0]?'hi':''}">${x.sc[1]}</i></span><span class="th${me===1?' me':''}">${esc(tname(x.h,L))}</span><small class="ha">${me?'홈':'원정'}</small></summary>
   <div class="scroll"><table class="tbl ls"><thead><tr><th class="l"></th>${Array.from({length:n},(_,i)=>`<th>${i+1}</th>`).join('')}<th>R</th><th>H</th></tr></thead><tbody>${[0,1].map(s=>`<tr><td class="l">${esc(tname(s?x.h:x.a,L))}</td>${Array.from({length:n},(_,i)=>`<td>${x.ln[s][i]??''}</td>`).join('')}<td><b>${x.sc[s]}</b></td><td>${x.ht[s]}</td></tr>`).join('')}</tbody></table></div>
   ${(bt=>bxTabs(esc(tname(x.a,L)),esc(tname(x.h,L)),bt(0),bt(1),me===1))(s=>`<div class="scroll">${bxTbl(tname(s?x.h:x.a,L),x.bx[s],x.px[s])}</div>`)}
   ${x.hl.length?`<ol class="glog">${x.hl.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`:''}</details>`}).join('')}${G0.length>G.length?`<div class="tools" style="justify-content:center"><button class="ghost" data-a="glmore">더 보기 (${G0.length-G.length})</button></div>`:''}</section>`}
// 내 선수 시즌 누적 기록(정규시즌, L.ps)
function statsHTML(L){const P=Object.values(L.ps||{}).filter(r=>r.t===0);if(!P.length)return '';const nm=r=>esc((byId[baseId(r.id)]||{}).name||'?'),f3=v=>v.toFixed(3).replace(/^0/,'');
  const LR=ldrRank(L),rkS=(k,r)=>{const x=LR[k]&&LR[k].ix.get(r);return x?`<small class="lrk${x.rk<=3?' t3':''}">${x.rk}위</small>`:''};
  const Bt=P.filter(r=>r.ab+r.bb>0).sort((a,b)=>(b.ab+b.bb)-(a.ab+a.bb)),Pt=P.filter(r=>r.outs>0).sort((a,b)=>b.outs-a.outs);
  return `<section class="band"><details><summary><b>내 선수 시즌 기록</b> <small class="note">옆 숫자는 리그 순위</small></summary><div class="scroll"><table class="tbl"><thead><tr><th class="l">타자</th><th>타율</th><th>출루율</th><th>타수</th><th>안타</th><th>홈런</th><th>타점</th><th>도루</th><th>볼넷</th><th>보살</th><th>실책</th></tr></thead><tbody>
  ${Bt.map(r=>`<tr><td class="l">${nm(r)}</td><td>${r.ab?f3(r.h/r.ab):'-'}${rkS('avg',r)}</td><td>${f3((r.h+r.bb)/Math.max(1,r.ab+r.bb))}${rkS('obp',r)}</td><td>${r.ab}</td><td>${r.h}${rkS('h',r)}</td><td>${r.hr}${rkS('hr',r)}</td><td>${r.rbi}${rkS('rbi',r)}</td><td>${r.sb}${rkS('sb',r)}</td><td>${r.bb}</td><td>${r.a||0}</td><td>${r.e||0}</td></tr>`).join('')}</tbody></table>
  <table class="tbl"><thead><tr><th class="l">투수</th><th>평균자책</th><th>이닝</th><th>승</th><th>세이브</th><th>탈삼진</th><th>실점</th></tr></thead><tbody>
  ${Pt.map(r=>`<tr><td class="l">${nm(r)}</td><td>${(r.er*27/r.outs).toFixed(2)}${rkS('era',r)}</td><td>${Math.floor(r.outs/3)}.${r.outs%3}</td><td>${r.w}${rkS('w',r)}</td><td>${r.sv}${rkS('sv',r)}</td><td>${r.so}${rkS('so',r)}</td><td>${r.er}</td></tr>`).join('')}</tbody></table></div></details></section>`}
const hlOf=(g,pr)=>({a:pr[0],h:pr[1],sc:g.sc,log:(gameMVP(g)?['경기 MVP · '+gameMVP(g)]:[]).concat(g.log.filter(x=>HLK.includes(x.k)||/보살|실책|저지/.test(x.txt)).map(x=>`${x.inn}회${x.half?'말':'초'} ${x.txt}`).slice(-14))});
function ylStep(L){let res=null,msg='';
  if(!L.post){res=lgPlay(L,null);msg+=midAS(L);if(L.round>=L.sched.length){const inP=ylStartPost(L);msg+=` · 정규시즌 ${L.rank}위${L.titleMsg||''}${inP?' · 포스트시즌 진출':' · 포스트시즌 진출 실패'}`+ylAdvance(L)}}
  else{res=seriesGame(L,null);msg+=ylAdvance(L)}
  const r=res?userReward(res,'yl'):'';if(res)rollCond();return {res,msg,r}}
function ylTick(){const L=S&&S.yl;if(!L||L.done)return;if(!L.t0){L.t0=Date.now();L.steps=0}
  const due=ylSlots(Date.now())-ylSlots(L.t0)+1+(L.man||0);if((L.steps||0)>=due)return;const c={w:0,l:0,d:0},ev=[];let n=0;
  while((L.steps||0)<due&&!L.done&&n<500){const x=ylStep(L);L.steps=(L.steps||0)+1;n++;if(x.res)c[x.res]++;if(x.msg)ev.push(x.msg.replace(/^ · /,''));if(x.res&&n===1&&due-L.steps===0)ev.unshift(x.r)}
  const g=c.w+c.l+c.d;S.toast=`${L.year} 리그 ${n}라운드 진행${g?` · 내 경기 ${c.w}승 ${c.l}패${c.d?' '+c.d+'무':''}`:''}${ev.length?' · '+ev.join(' · '):''}`;save()}
function ylNew(y){const teams=[{user:true},...yearKeys(y).map(teamYear)];
  S.yl={year:y,teams,sched:schedYL(teams.length),round:0,st:newSt(teams.length),last:[],post:null,done:false,log:[],t0:Date.now(),steps:0};ylTick()}
function ylBye(L){L.man=(L.man||0)+1;L.steps=(L.steps||0)+1;if(L.post){S.toast=(seriesGame(L,null),ylAdvance(L)).replace(/^ · /,'')||'진행 완료';save();render();return}lgPlay(L,null);let msg='휴식 라운드 완료'+midAS(L);if(L.round>=L.sched.length){ylStartPost(L);msg+=(L.titleMsg||'')+ylAdvance(L)}S.toast=msg;save();render()}
function ylStartPost(L){const R=lgStand(L).map(x=>x.i);L.rank=R.indexOf(0)+1;L.titleMsg=titleClose(L,'yl',1);
  if(L.teams.length>=8)L.post={cur:{nm:'준플레이오프',lo:R[3],hi:R[2],need:2,w:[0,0]},q:[{nm:'플레이오프',hi:R[1],need:3},{nm:'한국시리즈',hi:R[0],need:4}]};
  else L.post={cur:{nm:'한국시리즈',lo:R[1],hi:R[0],need:4,w:[0,0]},q:[]};
  const inP=[L.post.cur.lo,L.post.cur.hi,...L.post.q.map(x=>x.hi)].includes(0);
  return inP}
function seriesGame(L,g){const c=L.post,s=c.cur,k=s.w[0]+s.w[1]+(s.d||0),pr=[0,1,4,5,6].includes(k)?[s.lo,s.hi]:[s.hi,s.lo];
  POF={[s.lo]:{po:1,elim:s.w[1]===s.need-1},[s.hi]:{po:1,elim:s.w[0]===s.need-1}};let gg;try{gg=g||simAll(mkGame(simT(L,pr[0]),simT(L,pr[1])))}finally{POF=null}L.teams.forEach((t,i)=>{if(i&&pr.includes(i))t.rotIdx=(t.rotIdx||0)+1});fatGame(L,pr,gg);
  /* 2026-12-09 SJ: 포스트시즌 휴식일(실제 KBO 일정). 3전제 2차전 뒤, 5전제 2·4차전 뒤, 7전제 2·5차전 뒤 하루 쉼. 시리즈가 끝나면 이동일 1일 + 덜 치른 경기 수만큼 더 쉼(기다리는 팀도 같이 회복) */
  const n=k+1,off={2:[2],3:[2,4],4:[2,5]}[s.need]||[2];fatDay(L);if(off.includes(n))fatDay(L);
  L.last=[{a:pr[0],h:pr[1],sc:gg.sc,me:pr.includes(0)}];if(pr.includes(0)){L.hl=hlOf(gg,pr);recGame(L,gg,pr,L.post.cur.nm);predDo(L,gg,pr.indexOf(0))}
  if(gg.res<0){s.d=(s.d||0)+1;return pr.includes(0)?'d':null}const win=pr[gg.res];s.w[win===s.lo?0:1]++;if(s.w[0]>=s.need||s.w[1]>=s.need)for(let j=0;j<1+Math.max(0,2*s.need-1-n);j++)fatDay(L);return pr.includes(0)?(win===0?'w':'l'):null}
function ylAdvance(L){let msg='';
  for(let guard=0;guard<60&&!L.done;guard++){const s=L.post.cur;
    if(s.w[0]>=s.need||s.w[1]>=s.need){const wi=s.w[0]>=s.need?s.lo:s.hi,lo=wi===s.lo?s.hi:s.lo,wn=Math.max(...s.w),ln=Math.min(...s.w);
      L.log.push(`${s.nm}: ${tname(wi,L)} ${wn}승 ${ln}패${s.d?' '+s.d+'무':''}로 ${tname(lo,L)}에 승리`);
      if(lo===0){msg+=` · ${s.nm} 탈락`;L.place=s.nm==='한국시리즈'?2:Math.max(3,L.rank)}
      if(L.post.q.length){const nx=L.post.q.shift();L.post.cur={...nx,lo:wi,w:[0,0]};if(wi===0)msg+=` · ${nx.nm} 진출`}
      else{L.done=true;L.champ=wi;
        const E=EC();if(wi===0){const first=!(S.ylWon||{})[L.year];S.ylWon={...(S.ylWon||{}),[L.year]:((S.ylWon||{})[L.year]||0)+1};L.place=1;msg+=` · ${L.year} 한국시리즈 우승! ${give(E?E.yearLeague(1,first):null,10000,!first)}`;if(E&&E.missionLeague){const T=userT(L),cs=[...(T.lineup||[]).map(x=>x.id),...(T.bench||[]),...(T.rot||[]),...(T.pen||[])].filter(Boolean).map(id=>byId[baseId(id)]).filter(Boolean);const out=E.missionLeague(S,1,cs)||[];if(out.length)msg+=' · 미션 달성: '+out.map(o=>`${o.ch} ${o.what}`).join(', ')}}
        else{const pl=L.place||Math.max(3,L.rank);L.place=pl;const g=E?give(E.yearLeague(pl,false),0,true):'';msg+=` · ${L.year} 우승은 ${tname(wi,L)}${g?' · '+g:''}`}
        S.ylHist=[...(S.ylHist||[]),{year:L.year,rank:L.rank,champ:wi===0?S.team.name:tname(wi,L),won:wi===0,t:Date.now()}].slice(-40)}
      continue}
    if(s.lo===0||s.hi===0)break;seriesGame(L,null)}
  return msg}
function ylFinish(){const L=S.yl;let res,msg;L.man=(L.man||0)+1;L.steps=(L.steps||0)+1;
  if(L.post){res=seriesGame(L,G);msg=userReward(res,'yl')+ylAdvance(L)}
  else{res=lgPlay(L,G);msg=userReward(res,'yl')+midAS(L);if(L.round>=L.sched.length){const inP=ylStartPost(L);msg+=` · 정규시즌 ${L.rank}위${L.titleMsg||''}${inP?' · 포스트시즌 진출':' · 포스트시즌 진출 실패'}`+ylAdvance(L)}}
  S.toast=msg;rollCond();G=null;save();go('years')}
// 다음 휴식일까지 자동(SJ 2026-11-26): 내 경기가 없는 라운드·포스트시즌 진입·시즌 종료 직전에 멈춤. 반복 보상은 ECON 일일 상한 그대로
const YL_RUN_MAX=10;
function ylToRest(){useMode('yl');if(validate().length){location.hash='lineup';render();return}let n=0,w=0,l=0,t=0;const msgs=[];
  while(n<YL_RUN_MAX){const L=S.yl;if(!L||L.done||L.post)break;const pr=curPair(L);if(!pr)break;
    G=mkGame(simT(L,pr[0]),simT(L,pr[1]));G.pair=pr;G.me=pr.indexOf(0);G.ctrl=null;G.mode='yl';simAll(G);ylFinish();n++;msgs.push(S.toast||'');
    const h=S.yl&&S.yl.hl;if(h){const my=h.a===0?h.sc[0]:h.sc[1],op=h.a===0?h.sc[1]:h.sc[0];if(my>op)w++;else if(my<op)l++;else t++}}
  if(n){S.toast=`${n}경기 자동 진행 · ${w}승 ${l}패${t?` ${t}무`:''}`+(msgs.some(m=>/상한/.test(m))?' · 오늘 반복 보상 상한 도달':'')+(S.yl&&S.yl.post?' · 포스트시즌 진출':'');save()}render()}
// --- 화면 ---
function tableHTML(L,title){L=L||S.season;const R=lgStand(L),top=R[0],me=R.findIndex(x=>x.i===0)+1;
  if(!S.showStand)return `<div class="standbar"><button data-a="m-stand" aria-expanded="false">${title||'순위표'} 보기 · 현재 ${me}위</button></div>`;
  return `<section class="band"><div class="tools"><h3 style="margin:0;margin-right:auto">${title||'순위표'}</h3><button class="ghost" data-a="m-stand" aria-expanded="true">접기</button></div><div class="scroll"><table class="tbl"><thead><tr><th>순위</th><th class="l">구단</th><th>경기</th><th>승</th><th>패</th><th>무</th><th>승률</th><th>게임차</th><th>득점</th><th>실점</th></tr></thead><tbody>
  ${R.map((x,k)=>`<tr class="${x.i===0?'me':''}"><td>${k+1}</td><td class="l"><i class="dot" style="background:${x.i===0?'#e07a45':L.teams[x.i].color}"></i>${tvLink(x.i,L)}</td><td>${x.g}</td><td>${x.w}</td><td>${x.l}</td><td>${x.d}</td><td>${x.pct.toFixed(3).replace(/^0/,'')}</td><td>${k?(((top.w-x.w)+(x.l-top.l))/2).toFixed(1):'-'}</td><td>${x.rs}</td><td>${x.ra}</td></tr>`).join('')}</tbody></table></div></section>`}
function lastHTML(L){return lastRes(L)+gamesHTML(L)+statsHTML(L)}
function lastRes(L){return L.last&&L.last.length?`<section class="band"><h3>지난 경기</h3><div class="res">${L.last.map(x=>`<div class="${x.me?'me':''}"><span class="${x.sc[0]>x.sc[1]?'win':'lose'}">${esc(tname(x.a,L))}</span><b><i class="${x.sc[0]>x.sc[1]?'hi':''}">${x.sc[0]}</i> : <i class="${x.sc[1]>x.sc[0]?'hi':''}">${x.sc[1]}</i></b><span class="${x.sc[1]>x.sc[0]?'win':'lose'}">${esc(tname(x.h,L))}</span></div>`).join('')}</div></section>`:''}
// 내 투수 피로도 표시: 피로가 남은 투수만. 선발은 15 미만이어야 등판, 불펜은 55 이상이면 그날 휴식
function fatHTML(L){const T=teamOf(0,L),F=fatPrev(L,0,T),P=[...(T.rot||[]).map(id=>[id,'선발']),...(T.pen||[]).map(id=>[id,'불펜'])].filter(([id])=>id&&((F[id]||0)>0||fatStreak(F,id)>=2)).sort((a,b)=>F[b[0]]-F[a[0]]);
 if(!P.length)return '<p class="note fat" style="margin:6px 0 0">투수 피로 없음</p>';
 return `<p class="note fat" style="margin:6px 0 0" title="던진 만큼 피로가 쌓이고 체력에 비례해 하루마다 회복. 선발은 피로 15 미만일 때 등판(아니면 다음 순번), 피로 20을 넘으면 구위·제구가 떨어지고, 불펜은 55 이상이면 그날 휴식. 시즌 중 새로 로테이션에 넣은 선발은 피로 75로 합류, 몇 경기 휴식">투수 피로 ${P.map(([id,r])=>{const v=F[id],out=r==='선발'?v>=FAT.spOk:v>=FAT.rpOut;return `<span style="white-space:nowrap;display:inline-flex;align-items:center;gap:4px;margin-right:10px${out?';color:#ff8a7a':''}">${esc(byId[id].name)} ${fatBar(v,r==='선발')}${out?(r==='선발'?' 등판 대기':' 휴식'):''}${r==='불펜'&&fatStreak(F,id)>=2?' 2연투':''}</span>`}).join('')}</p>`}
function muHTML(L,pr,label,aS,aA){const T=S.team,e=validate(),A=teamOf(pr[0],L),H=teamOf(pr[1],L);
  const spA=byId[fatSP(A,fatPrev(L,pr[0],A))],spH=byId[fatSP(H,fatPrev(L,pr[1],H))],sp=t=>t===A?spA:spH,cost=regCards(T).reduce((x,c)=>x+c.cost,0);
  return `<div class="mu"><div class="side"><small>원정 · 평균 ${teamOvr(A)}</small><h2>${esc(tname(pr[0],L))}</h2>${sp(A)?cardHTML(sp(A),{cond:pr[0]===0?S.cond[sp(A).id]:0}):''}</div>
   <div class="vs"><small class="mlab">${label}</small><b>VS</b><div class="btns fixbtn"><button class="big" data-a="${aS}" ${e.length?'disabled':''}>하이라이트 보기</button><button data-a="${aA}" ${e.length?'disabled':''}>결과만 보기</button></div>${predHTML(L)}${fatHTML(L)}${pvHTML(L,pr,A,H,spA,spH)}
   ${e.length?`<p class="warn">${esc(e[0])} · <a href="#lineup">라인업 수정</a></p>`:''}</div>
   <div class="side"><small>홈 · 평균 ${teamOvr(H)}</small><h2>${esc(tname(pr[1],L))}</h2>${sp(H)?cardHTML(sp(H),{cond:pr[1]===0?S.cond[sp(H).id]:0}):''}</div></div>`}
// 경기 프리뷰(SJ 2026-11-30): 순위 · 최근 10경기 · 맞대결 · 선발 시즌 기록 · 팀 기록 비교 · 예상 승률
function pvHTML(L,pr,A,H,spA,spH,plain){try{if(!L||!L.st||!L.teams)return '';const N=L.teams.length,T=rcTeams(L),st=i=>L.st[i]||{},pct=i=>{const x=st(i);return (x.w||0)/Math.max(1,(x.w||0)+(x.l||0))},ord=[...Array(N).keys()].sort((a,b)=>pct(b)-pct(a)||(st(b).w||0)-(st(a).w||0)),rk=i=>ord.indexOf(i)+1;
 const G=(L.gl||[]),res=(g,i)=>{const me=g.a===i?0:1;return g.sc[me]>g.sc[1-me]?'승':g.sc[me]<g.sc[1-me]?'패':'무'},rec=i=>G.filter(g=>g.a===i||g.h===i).slice(-10).map(g=>res(g,i)),h2h=G.filter(g=>(g.a===pr[0]&&g.h===pr[1])||(g.a===pr[1]&&g.h===pr[0])).map(g=>res(g,pr[0]));
 const cnt=(R,k)=>R.filter(x=>x===k).length,recTxt=R=>R.length?`${cnt(R,'승')}승 ${cnt(R,'패')}패${cnt(R,'무')?' '+cnt(R,'무')+'무':''}`:'-';
 const ps=(sp,t)=>sp&&Object.values(L.ps||{}).find(r=>r.t===t&&baseId(r.id)===baseId(sp.id)),spl=(sp,t)=>{const r=ps(sp,t);return sp?`<b>${esc(sp.name)}</b> ${r&&r.outs?`${r.w}승 ${r.l||0}패 · 평균자책 ${(r.er*27/r.outs).toFixed(2)} · ${ipx(r.outs)}이닝 · ${r.so}K`:'이번 시즌 첫 등판'}`:'-'};
 const ov=[teamOvr(A),teamOvr(H)],gp=i=>Math.max(1,T[i].g),rd=i=>(T[i].rs-T[i].ra)/gp(i),z=(ov[0]-ov[1])*0.09+(rd(pr[0])-rd(pr[1]))*0.3-0.04,pA=Math.round(100/(1+Math.exp(-z))),pa=Math.min(92,Math.max(8,pA));
 const C=[['rs','득점',v=>v,1],['avg','타율',f3x,1],['hr','홈런',v=>v,1],['era','평균자책',v=>v.toFixed(2),0],['whip','WHIP',v=>v.toFixed(2),0],['e','실책',v=>v,0]],trk=(i,k,hi)=>1+T.filter(t=>hi?t[k]>T[i][k]:t[k]<T[i][k]).length;
 const side=i=>`<div class="pvs${i===0?' me':''}"><h4>${esc(tname(i,L))}</h4><p>${rk(i)}위 · ${st(i).w||0}승 ${st(i).l||0}패${st(i).d?' '+st(i).d+'무':''}</p><p class="note">최근 ${rec(i).length}경기 ${recTxt(rec(i))}${rec(i).length?` <span class="pvr">${rec(i).slice(-10).map(x=>`<i class="r${x==='승'?'w':x==='패'?'l':'d'}">${x}</i>`).join('')}</span>`:''}</p></div>`;
 const hd=`예상 승률 <b>${esc(tname(pr[0],L))} ${pa}%</b> : <b>${esc(tname(pr[1],L))} ${100-pa}%</b>`;return `${plain?`<div class="pvw plain"><p class="pvh">${hd}</p>`:`<details class="pvw"${S.pvOpen?' open':''} data-tg="pvOpen"><summary>경기 프리뷰 · ${hd}</summary>`}
 <div class="pvbar" aria-hidden="true"><i style="width:${pa}%"></i></div>
 <div class="pvg">${side(pr[0])}<div class="pvm"><p class="note">맞대결 ${h2h.length?`${esc(tname(pr[0],L))} 기준 ${recTxt(h2h)}`:'아직 없음'}</p><p class="note">팀 평균 능력 ${ov[0]} : ${ov[1]}</p></div>${side(pr[1])}</div>
 <div class="pvsp"><p><small>원정 선발</small> ${spl(spA,pr[0])}</p><p><small>홈 선발</small> ${spl(spH,pr[1])}</p></div>
 <table class="tbl rtbl pvt"><thead><tr><th>${esc(tname(pr[0],L))}</th><th>팀 기록</th><th>${esc(tname(pr[1],L))}</th></tr></thead><tbody>${C.map(([k,n,f,hi])=>{const a=T[pr[0]][k],b=T[pr[1]][k],ba=hi?a>b:a<b,bb=hi?b>a:b<a;return `<tr><td class="${ba?'sk':''}">${f(a)}<small class="lrk">${trk(pr[0],k,hi)}위</small></td><th>${n}</th><td class="${bb?'sk':''}">${f(b)}<small class="lrk">${trk(pr[1],k,hi)}위</small></td></tr>`}).join('')}</tbody></table>
 <p class="note help">예상 승률은 두 팀 평균 능력과 경기당 득실차로 계산한 참고값(실제 경기는 선발 · 컨디션 · 운에 따라 달라짐).</p>${plain?'</div>':'</details>'}`}catch(e){return ''}}
function ladderHTML(s){return `<div class="btns" style="flex-wrap:wrap;margin-top:8px" aria-label="리그 단계">${TIERS.map((t,i)=>`<span class="chip lad ${i+1===s.tier?'cur':i+1<=(S.lgBest||1)?'done':'todo'}">${i+1<s.tier||(i+1!==s.tier&&i+1<=(S.lgBest||1))?'✓ ':''}${i+1}. ${t.n}</span>`).join('')}</div>`}
// 리그 화면 탭(SJ 2026-11-26): 감독실 판 + 상세는 탭으로 나눠 한 화면에 하나씩
// 팀 기록(SJ 2026-11-26, OOTP 참고): 리그 모든 팀 공격·수비 기록 + 항목별 우리 팀 순위
// 개인 순위(SJ 2026-11-29): 리그 전체 선수 부문별 순위 · 규정타석(팀 경기×3.1)·규정이닝(팀 경기×1) 적용
const LDC=[['avg','타율',1,r=>r.ab?r.h/r.ab:0,v=>v.toFixed(3).replace(/^0/,''),'b'],['hr','홈런',1,r=>r.hr,v=>v,'b'],['rbi','타점',1,r=>r.rbi,v=>v,'b'],['h','안타',1,r=>r.h,v=>v,'b'],['sb','도루',1,r=>r.sb,v=>v,'b'],['obp','출루율',1,r=>(r.h+r.bb)/Math.max(1,r.ab+r.bb),v=>v.toFixed(3).replace(/^0/,''),'b'],
 ['era','평균자책',0,r=>r.er*27/r.outs,v=>v.toFixed(2),'p'],['w','다승',1,r=>r.w,v=>v,'p'],['sv','세이브',1,r=>r.sv,v=>v,'p'],['so','탈삼진',1,r=>r.so,v=>v,'p']];
function ldrRank(L){
 const P=Object.values(L.ps||{}),gp=L.st.map(x=>x.w+x.l+x.d),out={};
 for(const [k,,hi,f,,ty] of LDC){const ok=k==='avg'||k==='obp'?r=>r.ab+r.bb>=Math.max(1,gp[r.t]*3.1):k==='era'?r=>r.outs>0&&r.outs>=Math.max(1,gp[r.t]*3):ty==='b'?r=>r.ab+r.bb>0:r=>r.outs>0;
  const Q=P.filter(ok).map(r=>({r,v:f(r)})).filter(x=>isFinite(x.v)&&(k==='avg'||k==='obp'||k==='era'||x.v>0));Q.sort((a,b)=>hi?b.v-a.v:a.v-b.v);
  let rk=0;Q.forEach((x,i)=>{if(!i||x.v!==Q[i-1].v)rk=i+1;x.rk=rk});out[k]={Q,ix:new Map(Q.map(x=>[x.r,x]))}}
 return out}
function leadersHTML(L){const P=Object.values(L.ps||{});if(!P.some(r=>r.ab+r.outs>0))return '';const R=ldrRank(L),K=LDC.find(c=>c[0]===S.ldK)||LDC[0],[k,n,,,fm]=K,D=R[k];
 const nm=r=>esc((byId[baseId(r.id)]||{}).name||'?');
 const best=LDC.map(([k2,n2,,,f2])=>{const m=R[k2].Q.find(x=>x.r.t===0);return m?`<span class="tsr${m.rk<=3?' top':''}">${n2} <b>${m.rk}위</b> <small>${nm(m.r)} ${f2(m.v)}</small></span>`:''}).filter(Boolean).join('');
 const top=D.Q.slice(0,10),mine=D.Q.filter(x=>x.r.t===0&&x.rk>10).slice(0,3);
 const row=x=>`<tr class="${x.r.t===0?'me':''}"><td>${x.rk}</td><td class="l">${nm(x.r)}</td><td class="l"><small>${esc(tname(x.r.t,L))}</small></td><td><b>${fm(x.v)}</b></td></tr>`;
 return `<section class="band ldr"><div class="tools"><h3 style="margin:0;margin-right:auto">개인 순위 <small class="note">리그 전체 선수 · 타율·출루율 규정타석, 평균자책 규정이닝</small></h3></div>
 ${best?`<div class="tsrow"><b>우리</b>${best}</div>`:''}
 <div class="tabs ldtabs" style="margin:10px 0 6px">${LDC.map(([k2,n2,,,,ty])=>`<button class="${k===k2?'on':''}${ty==='p'?' p':''}" data-a="ldk" data-k="${k2}">${n2}</button>`).join('')}</div>
 ${D.Q.length?`<div class="scroll"><table class="tbl"><thead><tr><th>순위</th><th class="l">선수</th><th class="l">구단</th><th>${n}</th></tr></thead><tbody>${top.map(row).join('')}${mine.length?`<tr><td colspan="4" class="note">· · ·</td></tr>`+mine.map(row).join(''):''}</tbody></table></div>`:`<p class="note">아직 ${n} 순위에 들 만한 기록 없음${k==='avg'||k==='obp'||k==='era'?' (규정 미달)':''}</p>`}</section>`}
// ── 기록실(SJ 2026-11-29): 모든 리그 공통. 타격 리더 · 투수 리더 · 팀 기록 · 우리 팀 · 핫&콜드 ──
const f3x=v=>isFinite(v)?v.toFixed(3).replace(/^0/,''):'-',ipx=o=>`${Math.floor(o/3)}.${o%3}`;
// [키, 이름, 높을수록 1위, 값, 표시, 타자/투수, 규정(qa: 규정타석, qi: 규정이닝, nd: 새 항목이라 값 있는 선수만)]
const RCB=[['avg','타율',1,r=>r.h/r.ab,f3x,'qa'],['hr','홈런',1,r=>r.hr,v=>v],['rbi','타점',1,r=>r.rbi,v=>v],['obp','출루율',1,r=>(r.h+r.bb)/Math.max(1,r.ab+r.bb),f3x,'qa'],
 ['h','안타',1,r=>r.h,v=>v],['run','득점',1,r=>r.run||0,v=>v,'nd'],['sb','도루',1,r=>r.sb,v=>v],['bb','볼넷',1,r=>r.bb,v=>v],
 ['hsx','최장 연속 안타',1,r=>r.hsx||0,v=>v+'경기','nd'],['ab','타수',1,r=>r.ab,v=>v],['bk','삼진',1,r=>r.bk||0,v=>v,'nd'],
 ['d2','2루타',1,r=>r.d2||0,v=>v,'nd'],['d3','3루타',1,r=>r.d3||0,v=>v,'nd'],['xbh','장타',1,r=>(r.d2||0)+(r.d3||0)+r.hr,v=>v,'nd'],['slg','장타율',1,r=>(r.h+(r.d2||0)+(r.d3||0)*2+r.hr*3)/r.ab,f3x,'qa'],['ops','OPS',1,r=>(r.h+r.bb)/Math.max(1,r.ab+r.bb)+(r.h+(r.d2||0)+(r.d3||0)*2+r.hr*3)/Math.max(1,r.ab),f3x,'qa']];
// 수비·주루 리더(SJ 2026-12-10): 보살은 야수 송구만, 포수 도루저지·저지율 따로. 비율은 시도 5번 이상(qs 도루, qc 포수)
const pct1=v=>isFinite(v)?(v*100).toFixed(1)+'%':'-';
const RCD=[['a','보살',1,r=>r.a||0,v=>v],['e','실책',1,r=>r.e||0,v=>v,'nd'],['csx','도루저지',1,r=>r.csx||0,v=>v,'nd'],['csp','도루저지율',1,r=>(r.csx||0)/((r.csx||0)+(r.sba||0)),pct1,'qc'],
 ['sb','도루',1,r=>r.sb,v=>v],['cs','도루실패',1,r=>r.cs||0,v=>v,'nd'],['sbp','도루성공률',1,r=>r.sb/(r.sb+(r.cs||0)),pct1,'qs']];
const RCP=[['era','평균자책',0,r=>r.er*27/r.outs,v=>v.toFixed(2),'qi'],['w','다승',1,r=>r.w,v=>v],['sv','세이브',1,r=>r.sv,v=>v],['so','탈삼진',1,r=>r.so,v=>v],
 ['ip','이닝',1,r=>r.outs,ipx],['whip','WHIP',0,r=>((r.ph||0)+(r.pbb||0))*3/r.outs,v=>v.toFixed(2),'qin'],['k9','9이닝당 탈삼진',1,r=>r.so*27/r.outs,v=>v.toFixed(1),'qi'],['gs','선발 등판',1,r=>r.gs||0,v=>v,'nd'],
 ['l','패전',1,r=>r.l||0,v=>v,'nd'],['phr','피홈런',1,r=>r.phr||0,v=>v,'nd'],['pbb','볼넷 허용',1,r=>r.pbb||0,v=>v,'nd'],['bb9','9이닝당 볼넷',0,r=>(r.pbb||0)*27/r.outs,v=>v.toFixed(1),'qin']];
function rcRank(L,D,isP){const P=Object.values(L.ps||{}),gp=L.st.map(x=>(x.w||0)+(x.l||0)+(x.d||0)),out={};
 for(const [k,,hi,f,,q] of D){const ok=q==='qs'?r=>r.sb+(r.cs||0)>=5:q==='qc'?r=>(r.csx||0)+(r.sba||0)>=5:q==='qa'?r=>r.ab>0&&r.ab+r.bb>=Math.max(1,gp[r.t]*3.1):q==='qi'?r=>r.outs>0&&r.outs>=Math.max(1,gp[r.t]*3):q==='qin'?r=>r.outs>0&&r.ph!=null&&r.outs>=Math.max(1,gp[r.t]*3):isP?r=>r.outs>0:r=>r.ab+r.bb>0;
  const Q=P.filter(ok).map(r=>({r,v:f(r)})).filter(x=>isFinite(x.v)&&(q&&q!=='nd'||x.v>0));Q.sort((a,b)=>hi?b.v-a.v:a.v-b.v);let rk=0;Q.forEach((x,i)=>{if(!i||x.v!==Q[i-1].v)rk=i+1;x.rk=rk});out[k]=Q}return out}
const rcNm=r=>(byId[baseId(r.id)]||{}).name||'?';
const rcTag=(L,t)=>{const n=tname(t,L);return n.length>4?n.slice(0,4):n};
function rcPos(r){if(r.outs>0&&!(r.ab>0))return (r.gs||0)*2>=(r.pg||1)?'SP':'RP';let b=null;for(const k in r.pos||{})if(!b||r.pos[k]>r.pos[b])b=k;return b||((byId[baseId(r.id)]||{}).pos)||''}
// 기록실 리더(SJ 2026-11-30): 선수 이름 → 그 선수 시즌 기록 전체, 부문 제목 → TOP5 대신 전체 순위
const rcPK=r=>`${r.t}|${r.id}`,rcBtn=(r,txt)=>`<button class="rcpn" data-a="rcp" data-k="${esc(rcPK(r))}">${txt}</button>`;
function rcPlayer(L){if(!S.rcP)return '';const r=Object.values(L.ps||{}).find(x=>rcPK(x)===S.rcP);if(!r)return '';const c=byId[baseId(r.id)],LR=Object.assign(rcRank(L,RCB,0),rcRank(L,RCP,1)),rk=k=>{const Z=LR[k];if(!Z)return '';const x=Z.find(z=>z.r===r);return x?`<small class="lrk${x.rk<=3?' t3':''}">${x.rk}위</small>`:''};
 const tb=(D,RK)=>`<div class="scroll"><table class="tbl rtbl"><thead><tr>${D.map(([,n])=>`<th>${n}</th>`).join('')}</tr></thead><tbody><tr>${D.map(([k,,f,fm])=>`<td>${fm(f(r))}${RK.includes(k)?rk(k):''}</td>`).join('')}</tr></tbody></table></div>`;
 const B=r.ab+r.bb>0,P=r.outs>0;
 return `<div class="rcb rcfull rcpl"><div class="rch"><span>${esc(rcPos(r))} ${esc(rcNm(r))} · ${esc(tname(r.t,L))}${c?` · ${c.year} ${esc(c.team)}`:''}</span><button class="ghost rcx1" data-a="rcp" data-k="" aria-label="닫기">닫기 ✕</button></div><div style="padding:8px 10px">${c?`<button class="tvl" data-dexv="${esc(c.id)}">카드 보기</button>`:''}
  ${B?`<h4 style="margin:6px 0 4px">타격</h4>${tb(RCMB,['avg','obp','hr','rbi','h','run','sb','bb'])}`:''}${P?`<h4 style="margin:6px 0 4px">투구</h4>${tb(RCMP,['era','w','sv','so','whip','k9','ip'])}`:''}${!B&&!P?'<p class="note">기록 없음</p>':''}<p class="note" style="margin:4px 0 0">숫자 아래는 리그 순위</p></div></div>`}
function rcLeaders(L,D,isP){const R=rcRank(L,D,isP);return `<div class="rcg">${rcPlayer(L)}${D.map(([k,n,,,fm,q])=>{const Q=R[k],ttl=`<button class="rctt" data-a="rcall" data-k="${k}" title="전체 순위 보기">${n} ${S.rcAll===k?'▴':'▾'}</button>`;if(!Q.length)return `<div class="rcb${isP?' p':''}"><div class="rch"><b>${n}</b></div><p class="note" style="padding:10px">기록 없음${q==='qa'||q==='qi'||q==='qin'?' (규정 미달)':''}</p></div>`;
  const ld=Q[0],r=ld.r,c=byId[baseId(r.id)],me=Q.find(x=>x.r.t===0),sub=isP?`${r.w}승 ${r.l||0}패${r.sv?' '+r.sv+'세':''}<br>${r.outs?(r.er*27/r.outs).toFixed(2):'-'} ERA<br>${ipx(r.outs)} 이닝<br>${r.so} K`:`${f3x(r.h/Math.max(1,r.ab))} 타율<br>${r.hr} 홈런<br>${r.rbi} 타점<br>${r.sb} 도루`,all=S.rcAll===k;
  const li=x=>`<li class="${x.r.t===0?'me':''}"><i>${x.rk}.</i><span>${rcBtn(x.r,`${esc(rcNm(x.r))}, ${esc(rcTag(L,x.r.t))}`)}</span><b>${fm(x.v)}</b></li>`;
  if(all)return `<div class="rcb rcfull${isP?' p':''}"><div class="rch"><span>전체 ${Q.length}명</span><b>${ttl}</b></div><ol class="rct rcall">${Q.map(li).join('')}</ol></div>`;
  return `<div class="rcb${isP?' p':''}"><div class="rch"><span>${esc(rcPos(r))} ${rcBtn(r,esc(rcNm(r)))} · ${esc(rcTag(L,r.t))}</span><b>${ttl}</b></div><div class="rcbody"><div class="rcl"><div class="rcv">${fm(ld.v)}</div><div class="rcm"><small>${sub}</small>${c?`<span class="oart rcph" style="--tc:${c.col}" data-dexv="${esc(c.id)}" role="button" tabindex="0">${photo(c,0,0)}</span>`:''}</div></div>
   <ol class="rct">${Q.slice(0,5).map(li).join('')}${me&&me.rk>5?`<li class="me more"><i>${me.rk}.</i><span>${rcBtn(me.r,`${esc(rcNm(me.r))}, 우리`)}</span><b>${fm(me.v)}</b></li>`:''}</ol></div></div>`}).join('')}</div>`}
// 팀 집계
function rcTeams(L){const N=L.teams.length,T=Array.from({length:N},(_,i)=>({i,ab:0,h:0,hr:0,rbi:0,bb:0,sb:0,run:0,bk:0,outs:0,er:0,so:0,sv:0,e:0,a:0,ph:0,pbb:0,phr:0,w:0,l:0}));
 for(const r of Object.values(L.ps||{})){const t=T[r.t];if(!t)continue;for(const k of ['ab','h','hr','rbi','bb','sb','run','bk','outs','er','so','sv','e','a','ph','pbb','phr'])t[k]+=r[k]||0}
 for(const t of T){const st=L.st[t.i]||{};t.g=(st.w||0)+(st.l||0)+(st.d||0);t.w=st.w||0;t.l=st.l||0;t.d=st.d||0;t.rs=st.rs||0;t.ra=st.ra||0;t.avg=t.ab?t.h/t.ab:0;t.obp=t.ab+t.bb?(t.h+t.bb)/(t.ab+t.bb):0;t.era=t.outs?t.er*27/t.outs:0;t.whip=t.outs?(t.ph+t.pbb)*3/t.outs:0;t.k9=t.outs?t.so*27/t.outs:0;t.eg=t.g?t.e/t.g:0;t.pct=t.g?t.w/Math.max(1,t.w+t.l):0;t.rd=t.rs-t.ra}
 return T}
const RCT={o:[['g','경기',v=>v,1],['ab','타수',v=>v,1],['h','안타',v=>v,1],['hr','홈런',v=>v,1],['rbi','타점',v=>v,1],['rs','득점',v=>v,1],['bb','볼넷',v=>v,1],['bk','삼진',v=>v,0],['sb','도루',v=>v,1],['avg','타율',f3x,1],['obp','출루율',f3x,1]],
 d:[['g','경기',v=>v,1],['w','승',v=>v,1],['l','패',v=>v,0],['sv','세이브',v=>v,1],['outs','이닝',ipx,1],['ph','피안타',v=>v,0],['ra','실점',v=>v,0],['er','자책',v=>v,0],['phr','피홈런',v=>v,0],['pbb','볼넷',v=>v,0],['so','탈삼진',v=>v,1],['whip','WHIP',v=>v.toFixed(2),0],['era','평균자책',v=>v.toFixed(2),0]],
 f:[['g','경기',v=>v,1],['outs','수비 이닝',ipx,1],['a','보살',v=>v,1],['e','실책',v=>v,0],['eg','경기당 실책',v=>v.toFixed(2),0],['ra','실점',v=>v,0],['rd','득실차',v=>(v>0?'+':'')+v,1]]};
function rcTeamTable(L){const T=rcTeams(L),N=T.length,K=RCT[S.tsK]?S.tsK:'o',C=RCT[K],sk=C.find(c=>c[0]===S.tsS)||C[K==='d'?C.length-1:C.length-2],R=T.slice().sort((a,b)=>sk[3]?b[sk[0]]-a[sk[0]]:a[sk[0]]-b[sk[0]]);
 const rk=(x,k,hi)=>1+T.filter(t=>hi?t[k]>x[k]:t[k]<x[k]).length;
 return `<section class="band rcx"><div class="tabs rcsub">${[['o','팀 타격'],['d','팀 투수'],['f','팀 수비']].map(([k,n])=>`<button class="${K===k?'on':''}" data-a="tsk" data-k="${k}">${n}</button>`).join('')}<small class="note">머리글을 누르면 정렬 · 우리 팀 칸 아래 숫자는 리그 순위</small></div>
 <div class="scroll"><table class="tbl rtbl"><thead><tr><th></th><th class="l">구단</th>${C.map(([k,n])=>`<th><button class="thb${sk[0]===k?' on':''}" data-a="tss" data-k="${k}">${n}${sk[0]===k?' ▾':''}</button></th>`).join('')}</tr></thead><tbody>${R.map((t,j)=>`<tr class="${t.i===0?'me':''}"><td>${j+1}</td><td class="l"><i class="dot" style="background:${t.i===0?'#e07a45':L.teams[t.i].color||'#888'}"></i>${L.fr?esc(tname(t.i,L)):tvLink(t.i,L)}</td>${C.map(([k,,f,hi])=>`<td class="${sk[0]===k?'sk':''}">${f(t[k])}${t.i===0?`<small class="lrk${rk(t,k,hi)<=3?' t3':''}">${rk(t,k,hi)}위</small>`:''}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`}
// 우리 팀 순위 패널
function rcMyRank(L){const T=rcTeams(L),N=T.length,me=T[0],rk=(k,hi)=>1+T.filter(t=>hi?t[k]>me[k]:t[k]<me[k]).length;
 const A=[['rs','득점',v=>v,1],['avg','타율',f3x,1],['obp','출루율',f3x,1],['hr','홈런',v=>v,1],['rbi','타점',v=>v,1],['sb','도루',v=>v,1],['bb','볼넷',v=>v,1],['bk','삼진',v=>v,0]],
  B=[['ra','실점',v=>v,0],['era','평균자책',v=>v.toFixed(2),0],['whip','WHIP',v=>v.toFixed(2),0],['so','탈삼진',v=>v,1],['sv','세이브',v=>v,1],['phr','피홈런',v=>v,0],['e','실책',v=>v,0],['a','보살',v=>v,1]];
 const col=C=>C.map(([k,n,f,hi])=>{const r=rk(k,hi);return `<div class="rkr"><b>${f(me[k])}</b><span>${n}</span><i class="rkn${r<=3?' t3':r>N-3?' lo':''}">${r}위</i></div>`}).join('');
 return `<section class="band rcx"><h3>팀 순위 <small class="note">리그 ${N}팀 중 우리 팀</small></h3><div class="rkp"><div>${col(S.rcMy==='p'?B.slice(0,4):A.slice(0,4))}</div><div>${col(S.rcMy==='p'?B.slice(4):A.slice(4))}</div></div></section>`}
// 우리 선수 전체 기록(정렬)
const RCMB=[['pos','포지션',r=>rcPos(r),v=>v],['g','경기',r=>r.g||0,v=>v],['pa','타석',r=>r.ab+r.bb,v=>v],['ab','타수',r=>r.ab,v=>v],['h','안타',r=>r.h,v=>v],['hr','홈런',r=>r.hr,v=>v],['rbi','타점',r=>r.rbi,v=>v],['run','득점',r=>r.run||0,v=>v],['bb','볼넷',r=>r.bb,v=>v],['bk','삼진',r=>r.bk||0,v=>v],['sb','도루',r=>r.sb,v=>v],['cs','도루실패',r=>r.cs||0,v=>v],['a','보살',r=>r.a||0,v=>v],['csx','도루저지',r=>r.csx||0,v=>v],['e','실책',r=>r.e||0,v=>v],['xbh','장타',r=>(r.d2||0)+(r.d3||0)+r.hr,v=>v],['avg','타율',r=>r.ab?r.h/r.ab:0,f3x],['obp','출루율',r=>(r.h+r.bb)/Math.max(1,r.ab+r.bb),f3x],['slg','장타율',r=>r.ab?(r.h+(r.d2||0)+(r.d3||0)*2+r.hr*3)/r.ab:0,f3x]];
const RCMP=[['pos','보직',r=>rcPos(r),v=>v],['pg','경기',r=>r.pg||0,v=>v],['gs','선발',r=>r.gs||0,v=>v],['w','승',r=>r.w,v=>v],['l','패',r=>r.l||0,v=>v],['sv','세이브',r=>r.sv,v=>v],['ip','이닝',r=>r.outs,ipx],['ph','피안타',r=>r.ph||0,v=>v],['phr','피홈런',r=>r.phr||0,v=>v],['pbb','볼넷',r=>r.pbb||0,v=>v],['so','탈삼진',r=>r.so,v=>v],['er','자책',r=>r.er,v=>v],['whip','WHIP',r=>r.outs?((r.ph||0)+(r.pbb||0))*3/r.outs:0,v=>v.toFixed(2)],['k9','K/9',r=>r.outs?r.so*27/r.outs:0,v=>v.toFixed(1)],['era','평균자책',r=>r.outs?r.er*27/r.outs:0,v=>v.toFixed(2)]];
function rcMine(L){const P=Object.values(L.ps||{}).filter(r=>r.t===0);if(!P.length)return '<section class="band"><p class="note">아직 기록 없음</p></section>';
 const isP=S.rcMy==='p',D=isP?RCMP:RCMB,Q=P.filter(r=>isP?r.outs>0:r.ab+r.bb>0),sk=D.find(c=>c[0]===S.rcMs)||D[isP?D.length-1:D.length-2],lowGood=isP&&['era','whip','ph','phr','pbb','er','l'].includes(sk[0]);
 Q.sort((a,b)=>{const x=sk[2](a),y=sk[2](b);if(typeof x==='string')return x.localeCompare(y);return lowGood?x-y:y-x});
 const LR=Object.assign(rcRank(L,RCB,0),rcRank(L,RCP,1)),RKK=['avg','obp','hr','rbi','h','run','sb','bb','era','w','sv','so','whip','k9','ip'],rkOf=(k,r)=>{const Z=RKK.includes(k)&&LR[k];if(!Z)return '';const x=Z.find(z=>z.r===r);return x?`<small class="lrk${x.rk<=3?' t3':''}">${x.rk}위</small>`:''};
 return `<section class="band rcx"><h3>${isP?'투수':'타자'} 기록 <small class="note">머리글을 누르면 정렬 · 숫자 아래는 리그 순위</small></h3>
 <div class="scroll"><table class="tbl rtbl"><thead><tr><th class="l">선수</th>${D.map(([k,n])=>`<th><button class="thb${sk[0]===k?' on':''}" data-a="rcms" data-k="${k}">${n}${sk[0]===k?' ▾':''}</button></th>`).join('')}</tr></thead><tbody>${Q.map(r=>`<tr><td class="l"><button class="tvl" data-dexv="${esc(baseId(r.id))}">${esc(rcNm(r))}</button></td>${D.map(([k,,f,fm])=>`<td class="${sk[0]===k?'sk':''}">${fm(f(r))}${rkOf(k==='ip'?'ip':k,r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`}
// 핫&콜드(최근 5경기) · 연속 기록
function rcHot(L){const P=Object.values(L.ps||{}),sum=(a,i)=>a.reduce((s,x)=>s+(x[i]||0),0);
 const B=P.filter(r=>r.rb&&r.rb.length).map(r=>({r,g:r.rb.length,ab:sum(r.rb,0),h:sum(r.rb,1),hr:sum(r.rb,2),rbi:sum(r.rb,3),bb:sum(r.rb,4)})).filter(x=>x.ab>=10);B.forEach(x=>x.avg=x.h/x.ab);
 const Pp=P.filter(r=>r.rp&&r.rp.length).map(r=>({r,g:r.rp.length,outs:sum(r.rp,0),er:sum(r.rp,1),so:sum(r.rp,2),hb:sum(r.rp,3)})).filter(x=>x.outs>=9);Pp.forEach(x=>{x.era=x.er*27/x.outs;x.whip=x.hb*3/x.outs});
 if(!B.length&&!Pp.length)return '<section class="band"><p class="note">최근 경기 기록이 쌓이면 표시(이번 업데이트 이후 경기부터)</p></section>';
 const bt=(t,X)=>`<table class="tbl rtbl"><thead><tr><th class="l">${t}</th><th class="l">구단</th><th>경기</th><th>타수</th><th>안타</th><th>홈런</th><th>타점</th><th>볼넷</th><th>타율</th></tr></thead><tbody>${X.map(x=>`<tr class="${x.r.t===0?'me':''}"><td class="l">${esc(rcNm(x.r))}</td><td class="l"><small>${esc(tname(x.r.t,L))}</small></td><td>${x.g}</td><td>${x.ab}</td><td>${x.h}</td><td>${x.hr}</td><td>${x.rbi}</td><td>${x.bb}</td><td><b>${f3x(x.avg)}</b></td></tr>`).join('')}</tbody></table>`;
 const pt=(t,X)=>`<table class="tbl rtbl"><thead><tr><th class="l">${t}</th><th class="l">구단</th><th>경기</th><th>이닝</th><th>자책</th><th>탈삼진</th><th>WHIP</th><th>평균자책</th></tr></thead><tbody>${X.map(x=>`<tr class="${x.r.t===0?'me':''}"><td class="l">${esc(rcNm(x.r))}</td><td class="l"><small>${esc(tname(x.r.t,L))}</small></td><td>${x.g}</td><td>${ipx(x.outs)}</td><td>${x.er}</td><td>${x.so}</td><td>${x.whip.toFixed(2)}</td><td><b>${x.era.toFixed(2)}</b></td></tr>`).join('')}</tbody></table>`;
 const HS=P.filter(r=>(r.hs||0)>=2).sort((a,b)=>b.hs-a.hs).slice(0,5),HX=P.filter(r=>(r.hsx||0)>=2).sort((a,b)=>b.hsx-a.hsx).slice(0,5);
 const sl=(t,X,k)=>`<div class="rcb"><div class="rch"><b>${t}</b></div><ol class="rct" style="padding:8px 10px">${X.map((r,i)=>`<li class="${r.t===0?'me':''}"><i>${i+1}.</i><span>${esc(rcNm(r))}, ${esc(rcTag(L,r.t))}</span><b>${r[k]}경기</b></li>`).join('')||'<li class="note">없음</li>'}</ol></div>`;
 const isP=S.rcMy==='p';return `<section class="band rcx"><h3>최근 5경기 <small class="note">${isP?'투수 3이닝':'타자 10타수'} 이상</small></h3><div class="scroll">${isP?pt('🔥 뜨거운 투수',Pp.slice().sort((a,b)=>a.era-b.era).slice(0,5))+pt('❄ 차가운 투수',Pp.slice().sort((a,b)=>b.era-a.era).slice(0,5)):bt('🔥 뜨거운 타자',B.slice().sort((a,b)=>b.avg-a.avg).slice(0,5))+bt('❄ 차가운 타자',B.slice().sort((a,b)=>a.avg-b.avg).slice(0,5))}</div>
 ${isP?'':`<h3 style="margin-top:14px">연속 기록</h3><div class="rcg">${sl('연속 안타 진행 중',HS,'hs')}${sl('시즌 최장 연속 안타',HX,'hsx')}</div>`}</section>`}
// 우리 팀 대시보드: 팀 내 타격·투수 리더 3명씩 + 최근 5경기 좋음/나쁨
function rcMyLead(L){const P=Object.values(L.ps||{}).filter(r=>r.t===0),B=P.filter(r=>r.ab>0),Pp=P.filter(r=>r.outs>0),gp=(L.st[0].w||0)+(L.st[0].l||0)+(L.st[0].d||0);
 const top=(X,f,fm,hi=1)=>X.map(r=>({r,v:f(r)})).filter(x=>isFinite(x.v)).sort((a,b)=>hi?b.v-a.v:a.v-b.v).slice(0,3).map(x=>`<li><span>${esc(rcNm(x.r))}</span><b>${fm(x.v)}</b></li>`).join('')||'<li class="note">-</li>';
 const Bq=B.filter(r=>r.ab+r.bb>=gp*2),Pq=Pp.filter(r=>r.outs>=Math.max(3,gp*1.5));
 const box=(t,L2)=>`<div class="mlb"><h4>${t}</h4>${L2.map(([n,h])=>`<div class="mlc"><b>${n}</b><ol>${h}</ol></div>`).join('')}</div>`;
 const sum=(a,i)=>a.reduce((s,x)=>s+(x[i]||0),0),hot=[];for(const r of B)if(r.rb&&r.rb.length){const ab=sum(r.rb,0);if(ab>=8)hot.push({r,t:'b',v:sum(r.rb,1)/ab,s:`${r.rb.length}경기 ${sum(r.rb,1)}안타 ${sum(r.rb,2)}홈런 · 타율 ${f3x(sum(r.rb,1)/ab)}`})}
 for(const r of Pp)if(r.rp&&r.rp.length){const o=sum(r.rp,0);if(o>=6){const e=sum(r.rp,1)*27/o;hot.push({r,t:'p',v:e,s:`${r.rp.length}경기 ${ipx(o)}이닝 ${sum(r.rp,2)}K · 평균자책 ${e.toFixed(2)}`})}}
 const sc=x=>x.t==='b'?(x.v-.27)*10:(4-x.v)/2,H=hot.slice().sort((a,b)=>sc(b)-sc(a)),hl=X=>X.map(x=>`<li><span>${esc(rcNm(x.r))}</span><small>${x.s}</small></li>`).join('')||'<li class="note">기록 쌓이는 중</li>';
 const isP=S.rcMy==='p';return `<section class="band rcx"><div class="mlg">${isP?'':box('팀 타격 리더',[['타율',top(Bq.length?Bq:B,r=>r.h/r.ab,f3x)],['홈런',top(B,r=>r.hr,v=>v)],['타점',top(B,r=>r.rbi,v=>v)],['도루',top(B,r=>r.sb,v=>v)]])}
 ${!isP?'':box('팀 투수 리더',[['평균자책',top(Pq.length?Pq:Pp,r=>r.er*27/r.outs,v=>v.toFixed(2),0)],['승',top(Pp,r=>r.w,v=>v)],['탈삼진',top(Pp,r=>r.so,v=>v)],['세이브',top(Pp,r=>r.sv,v=>v)]])}
 <div class="mlb"><h4>최근 5경기 좋음</h4><ol class="mlh">${hl(H.filter(x=>x.t===(isP?'p':'b')&&sc(x)>0).slice(0,4))}</ol><h4 style="margin-top:8px">최근 5경기 부진</h4><ol class="mlh">${hl(H.filter(x=>x.t===(isP?'p':'b')&&sc(x)<0).reverse().slice(0,4))}</ol></div></div></section>`}
// 포지션별 수비율(SJ 2026-12-10, 리그 전체): 그 경기 수비 위치 기준 자살·보살·실책 합계와 수비율, 그 포지션 10경기 이상 중 수비율 1위
function rcFpos(L){const P=Object.values(L.ps||{}),POS=['C','1B','2B','3B','SS','LF','CF','RF'],fp=x=>x[0]+x[1]+x[2]?(x[0]+x[1])/(x[0]+x[1]+x[2]):NaN;
 const rows=POS.map(ps=>{const t=[0,0,0];let best=null;for(const r of P){const x=r.fp&&r.fp[ps];if(!x)continue;t[0]+=x[0];t[1]+=x[1];t[2]+=x[2];if((r.pos&&r.pos[ps]||0)>=10&&x[0]+x[1]+x[2]>0){const v=fp(x);if(!best||v>best.v||(v===best.v&&x[0]+x[1]>best.n))best={r,v,n:x[0]+x[1]}}}return {ps,t,best}});
 if(!rows.some(x=>x.t[0]+x.t[1]+x.t[2]))return '<p class="note" style="margin:10px 0 0">포지션별 수비율은 2026-12-10 이후 경기부터 쌓입니다.</p>';
 return `<h3 style="margin-top:14px">포지션별 수비율 <small class="note">리그 전체 · 수비율 = (자살+보살)÷(자살+보살+실책) · 1위는 그 포지션 10경기 이상</small></h3><div class="scroll"><table class="tbl rtbl"><thead><tr><th class="l">포지션</th><th>자살</th><th>보살</th><th>실책</th><th>수비율</th><th class="l">수비율 1위</th></tr></thead><tbody>${rows.map(({ps,t,best})=>`<tr><td class="l">${esc(PFULL[ps]||ps)}</td><td>${t[0]}</td><td>${t[1]}</td><td>${t[2]}</td><td><b>${f3x(fp(t))}</b></td><td class="l">${best?`${rcBtn(best.r,`${esc(rcNm(best.r))}, ${esc(rcTag(L,best.r.t))}`)} <small>${f3x(best.v)}</small>`:'<span class="note">-</span>'}</td></tr>`).join('')}</tbody></table></div>`}
const RCTABS=[['bl','타격 리더'],['pl','투수 리더'],['dl','수비·주루'],['tm','팀 기록'],['my','우리 팀'],['hc','핫 & 콜드']];
function recordsHTML(L,extra){if(!L||!L.ps||!Object.keys(L.ps).length)return '<section class="band"><p class="note">아직 기록 없음</p></section>'+(extra?extra():'');
 const TB=extra?[...RCTABS,['tt','타이틀']]:RCTABS,k=TB.find(t=>t[0]===S.rcTab)?S.rcTab:'bl',nav=`<div class="rcnav">${TB.map(([t,n])=>`<button class="${k===t?'on':''}" data-a="rctab" data-k="${t}">${n}</button>`).join('')}</div>`;
 const body=k==='bl'?`<section class="band rcx"><h3>타격 리더 <small class="note">리그 전체 · 타율·출루율은 규정타석(팀 경기×3.1) · 내 선수가 5위 밖이면 맨 아래 표시</small></h3>${rcLeaders(L,RCB,0)}</section>`
  :k==='pl'?`<section class="band rcx"><h3>투수 리더 <small class="note">리그 전체 · 평균자책·WHIP·9이닝당은 규정이닝(팀 경기×1)</small></h3>${rcLeaders(L,RCP,1)}</section>`
  :k==='dl'?`<section class="band rcx"><h3>수비·주루 리더 <small class="note">리그 전체 · 보살은 야수 송구만(포수 도루저지는 따로) · 성공률·저지율은 시도 5번 이상 · 도루실패·도루저지·2루타·3루타는 2026-12-10 이후 경기부터</small></h3>${rcLeaders(L,RCD,0)}${rcFpos(L)}</section>`
  :k==='tt'?extra():k==='tm'?rcTeamTable(L):k==='my'?rcBP()+`<div class="rcmy"><div class="rcmyl">${rcMine(L)}</div><div class="rcmyr">${rcMyRank(L)}${rcMyLead(L)}</div></div>`:rcBP()+rcHot(L);
 return nav+body}
// 우리 팀 · 핫&콜드는 타자 / 투수 버튼으로 나눠 하나만(SJ 2026-11-30: 기록실 스크롤 줄이기)
function rcBP(){const p=S.rcMy==='p';return `<div class="tabs rcsub rcbp"><button class="${!p?'on':''}" data-a="rcmy" data-k="b">타자</button><button class="${p?'on':''}" data-a="rcmy" data-k="p">투수</button></div>`}
function teamStatsHTML(L){const N=L.teams.length,T=Array.from({length:N},(_,i)=>({i,ab:0,h:0,hr:0,bb:0,sb:0,outs:0,er:0,so:0,sv:0,e:0}));
 for(const r of Object.values(L.ps||{})){const t=T[r.t];if(!t)continue;t.ab+=r.ab;t.h+=r.h;t.hr+=r.hr;t.bb+=r.bb;t.sb+=r.sb;t.outs+=r.outs;t.er+=r.er;t.so+=r.so;t.sv+=r.sv;t.e+=r.e||0}
 if(!T.some(t=>t.ab))return '';const f3=v=>v.toFixed(3).replace(/^0/,'');
 for(const t of T){const st=L.st[t.i]||{};t.g=(st.w||0)+(st.l||0)+(st.d||0);t.rs=st.rs||0;t.ra=st.ra||0;t.avg=t.ab?t.h/t.ab:0;t.obp=t.ab+t.bb?(t.h+t.bb)/(t.ab+t.bb):0;t.era=t.outs?t.er*27/t.outs:0}
 const OF=[['avg','타율',f3,1],['obp','출루율',f3,1],['hr','홈런',v=>v,1],['rs','득점',v=>v,1],['sb','도루',v=>v,1]],DF=[['era','평균자책',v=>v.toFixed(2),0],['ra','실점',v=>v,0],['so','탈삼진',v=>v,1],['sv','세이브',v=>v,1],['e','실책',v=>v,0]];
 const rk2=(x,k,hi)=>1+T.filter(t=>hi?t[k]>x[k]:t[k]<x[k]).length,rk=(k,hi)=>rk2(T[0],k,hi);
 const chips=(C)=>C.map(([k,n,f,hi])=>{const r=rk(k,hi);return `<span class="tsr${r<=3?' top':r>N-3?' low':''}">${n} <b>${r}위</b> <small>${f(T[0][k])}</small></span>`}).join('');
 const K=S.tsK||'o',C=K==='o'?OF:DF,sk=S.tsS&&C.find(c=>c[0]===S.tsS)||C[0],R=T.slice().sort((a,b)=>sk[3]?b[sk[0]]-a[sk[0]]:a[sk[0]]-b[sk[0]]);
 return `<section class="band tstat"><div class="tools"><h3 style="margin:0;margin-right:auto">팀 기록 <small class="note">리그 ${N}팀 · 칸 옆 숫자는 부문 순위</small></h3></div>
 <div class="tsrow"><b>공격</b>${chips(OF)}</div><div class="tsrow"><b>수비</b>${chips(DF)}</div>
 <div class="tabs" style="margin:10px 0 6px">${[['o','공격'],['d','수비']].map(([k,n])=>`<button class="${K===k?'on':''}" data-a="tsk" data-k="${k}">${n}</button>`).join('')}</div>
 <div class="scroll"><table class="tbl"><thead><tr><th></th><th class="l">구단</th><th>경기</th>${C.map(([k,n])=>`<th><button class="thb${sk[0]===k?' on':''}" data-a="tss" data-k="${k}">${n}${sk[0]===k?' ▾':''}</button></th>`).join('')}</tr></thead><tbody>${R.map((t,j)=>`<tr class="${t.i===0?'me':''}"><td>${j+1}</td><td class="l"><i class="dot" style="background:${t.i===0?'#e07a45':L.teams[t.i].color}"></i>${tvLink(t.i,L)}</td><td>${t.g}</td>${C.map(([k,,f,hi])=>`<td>${f(t[k])}<small class="lrk">${rk2(t,k,hi)}위</small></td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`}
// 다른 팀 보기(SJ 2026-11-26): 순위표·팀 기록의 구단 이름을 누르면 그 팀 라인업·투수진·시즌 기록
const tvLink=(i,L)=>`<button class="tvl" data-a="tview" data-g="${MODEK(L)}" data-i="${i}">${esc(tname(i,L))}</button>`;
// 다른 팀 라인업 보드(읽기 전용): 내 라인업 화면처럼 카드 줄로
function tvBoard(T){const cell=(id,lab)=>{const c=byId[id];return c?`<div class="tvc" data-dexv="${esc(id)}" role="button" tabindex="0" title="${esc(c.name)} 상세 보기">${card(c,{stats:0,nocond:1})}<span class="tvlab">${lab}</span></div>`:''};
 const B=(T.lineup||[]).map((x,k)=>cell(x.id,`${k+1}번 · ${x.pos}`)).join(''),Bn=(T.bench||[]).map(id=>cell(id,'벤치')).join(''),Rt=(T.rot||[]).map((id,k)=>cell(id,`선발 ${k+1}`)).join(''),Pn=(T.pen||[]).map((id,k)=>cell(id,k===(T.pen||[]).length-1?'마무리':'불펜')).join('');
 return `<div class="tvb"><div class="tvr"><b class="tvh">야수</b><div class="tvs">${B}<i class="tvsep"></i>${Bn}</div></div><div class="tvr"><b class="tvh">투수</b><div class="tvs">${Rt}<i class="tvsep"></i>${Pn}</div></div></div>`}
function teamViewHTML(L,i){const T=teamOf(i,L);if(!T)return '';const R=lgStand(L),rk=R.findIndex(x=>x.i===i)+1,st=R.find(x=>x.i===i)||{},P=L.ps||{},ps=id=>P[i+'|'+id]||P[i+'|'+baseId(id)]||null,f3=v=>v.toFixed(3).replace(/^0/,'');
 const nm=c=>`<button class="tvl" data-dexv="${esc(c.id)}">${esc(c.name)}</button>`;
 const bat=(c,lab,pos)=>{const r=ps(c.id);return `<tr><td>${lab}</td><td>${esc(pos||c.pos)}</td><td class="l">${nm(c)}</td><td>${c.year}</td><td>${c.ovr}</td><td>${r&&r.ab?f3(r.h/r.ab):'-'}</td><td>${r?r.hr:'-'}</td><td>${r?r.rbi:'-'}</td><td>${r?r.sb:'-'}</td><td>${r?r.ab:'-'}</td></tr>`};
 const pit=(c,lab)=>{const r=ps(c.id);return `<tr><td>${lab}</td><td class="l">${nm(c)}</td><td>${c.year}</td><td>${c.ovr}</td><td>${r&&r.outs?(r.er*27/r.outs).toFixed(2):'-'}</td><td>${r?r.w:'-'}</td><td>${r?r.sv:'-'}</td><td>${r?r.so:'-'}</td><td>${r&&r.outs?`${Math.floor(r.outs/3)}.${r.outs%3}`:'-'}</td></tr>`};
 const lu=(T.lineup||[]).map((x,k)=>{const c=byId[x.id];return c?bat(c,k+1,x.pos):''}).join(''),bn=(T.bench||[]).map(id=>byId[id]).filter(Boolean).map(c=>bat(c,'벤치')).join('');
 const rot=(T.rot||[]).map(id=>byId[id]).filter(Boolean).map((c,k)=>pit(c,'선발 '+(k+1))).join(''),pen=(T.pen||[]).map(id=>byId[id]).filter(Boolean).map(c=>pit(c,'불펜')).join('');
 return `<section class="band tview"><div class="tools"><button class="ghost" data-a="tvx" data-g="${MODEK(L)}">← 돌아가기</button><h3 style="margin:0"><i class="dot" style="background:${i===0?'#e07a45':L.teams[i].color||'#888'}"></i>${esc(tname(i,L))}</h3><span class="pill">${rk}위 · ${st.w||0}승 ${st.l||0}패${st.d?' '+st.d+'무':''} · 득점 ${st.rs||0} · 실점 ${st.ra||0}</span>${typeof teamOvr==='function'&&T.lineup?`<span class="pill">평균 능력 ${teamOvr(T)}</span>`:''}</div>
 ${tvBoard(T)}
 <h3 style="margin:12px 0 6px">야수 기록</h3><div class="scroll"><table class="tbl"><thead><tr><th></th><th>포지션</th><th class="l">선수</th><th>연도</th><th>능력</th><th>타율</th><th>홈런</th><th>타점</th><th>도루</th><th>타수</th></tr></thead><tbody>${lu}${bn}</tbody></table></div>
 <h3 style="margin:12px 0 6px">투수 기록</h3><div class="scroll"><table class="tbl"><thead><tr><th></th><th class="l">선수</th><th>연도</th><th>능력</th><th>평균자책</th><th>승</th><th>세이브</th><th>탈삼진</th><th>이닝</th></tr></thead><tbody>${rot}${pen}</tbody></table></div></section>`}
function standFull(L,t){const o=S.showStand;S.showStand=1;const h=tableHTML(L,t);S.showStand=o;return h.replace(/<button class="ghost" data-a="m-stand"[^>]*>접기<\/button>/,'')}
function lgPage(key,T,hd){const o=T.find(t=>t[0]===S['lgTab_'+key])||T[0],tb=`<div class="lgtabs2" role="tablist">${T.map(([k,n])=>`<button role="tab" aria-selected="${k===o[0]}" class="${k===o[0]?'on':''}" data-a="lgtab" data-g="${key}" data-k="${k}">${n}</button>`).join('')}</div>`;
 const tv=S['tv_'+key];if(tv!=null&&hd.L.teams[tv]){const L=hd.L,R=lgStand(L),me=R.findIndex(x=>x.i===0)+1,my=R.find(x=>x.i===0)||{};return `<section class="ofc"><div class="ofhead"><h2>${esc(hd.title)}</h2><span class="pill">${hd.pill?hd.pill+' · ':''}${me}위 · ${my.w||0}승 ${my.l||0}패</span>${tb}</div></section>${teamViewHTML(L,tv)}`}
 if(o[0]==='ofc')return o[2](tb);const L=hd.L,R=lgStand(L),me=R.findIndex(x=>x.i===0)+1,my=R.find(x=>x.i===0)||{};
 const h=o[2]();return `<section class="ofc"><div class="ofhead"><h2>${esc(hd.title)}</h2><span class="pill">${hd.pill?hd.pill+' · ':''}${me}위 · ${my.w||0}승 ${my.l||0}패</span>${tb}</div></section>${['lg'].includes(o[0])?h.replace(/<details(?![^>]*\bopen\b)/,'<details open'):h}`}
function vSeason(){
  weekTick();useMode('lg');const s=S.season,T=S.team,nxt=s.wk+CY_D*864e5,po=s.po,mx=po&&po.ser.find(x=>x.a===0||x.b===0),up=s.champ===0&&s.tier<10;
  const head=`<p class="mini" title="${esc(TIER_DESC[s.tier-1])} · 정규시즌은 2일차 24시, 시즌은 3일차 24시에 끝나고 남은 경기는 결과만 처리(보상 없음)">${wkLabel(s.wk)} · ${s.tier<10?`포스트시즌 우승하면 <b>${tierName(s.tier+1)}</b> 승급`:'최고 단계'}</p>${ladderHTML(s)}`;
  const poTxt=po?`<p style="margin:8px 0 0"><b>${po.st}</b> ${po.ser.map(x=>`${esc(tname(x.a,s))} ${x.w[0]} : ${x.w[1]} ${esc(tname(x.b,s))}`).join(' · ')} <small>(3전 2선승)</small></p>${po.log.length?`<p class="mini">${po.log.map(esc).join(' · ')}</p>`:''}`:'';
  const state=s.over?`<p style="margin:8px 0 0"><b>${tierName(s.tier)} 시즌 종료</b> · 정규 ${s.rank}위 · 우승 <b>${esc(tname(s.champ,s))}</b></p><p>다음 시즌 <b>${md(nxt)} 0시</b> · ${up?`${tierName(s.tier+1)} 승급`:'재도전'}</p>`
    :s.regDone&&!poOpen(s)?(()=>{/* 포스트시즌 대기 안내(SJ 2026-11-30: 뭘 눌러야 넘어가냐는 문의) */const at=s.wk+2*864e5,left=Math.max(0,at-Date.now()),hh=Math.floor(left/36e5),mm=Math.floor(left%36e5/6e4);return `<p style="margin:8px 0 0">정규시즌 ${s.rank}위 마감</p>${s.rank<=4?`<p class="powait" style="margin:8px 0 0;padding:8px 10px;border:1px solid var(--gold);border-radius:10px;background:rgba(240,190,60,.12)">⏳ <b>포스트시즌 대기 중</b> · <b>${md(at)} 0시</b>에 열림${left?` (${hh?hh+'시간 ':''}${mm}분 남음)`:''}<br><small>지금은 누를 버튼 없음. 열리면 여기에 준결승 경기 시작 버튼이 나옴</small></p>`:'<p style="margin:4px 0 0">포스트시즌 진출 실패 · 결과는 3일차에</p>'}`})()
    :s.regDone?`<p class="note" style="margin:8px 0 0">${mx&&!mx.done?'내 포스트시즌 진행 중':'내 포스트시즌 끝 · 나머지는 자동 진행'} · 3일차 24시에 남은 경기는 결과만 처리</p>`
    :`<p class="note" style="margin:8px 0 0">다음 경기 ${wdayOf(s)} · 정규시즌 남은 경기 ${s.sched.length-s.round} · ${md(s.wk+864e5)} 24시에 마감 · 상위 4팀 포스트시즌</p>`;
  const pr=s.over?null:curPair(s),six=head+poTxt+state;
  // SJ 2026-11-26: 리그 화면 첫머리 = 감독실 3×2 판, 나머지 상세는 접어 둠
  return lgPage('lg',[['ofc','감독실',tb=>ofcHTML(s,{right:tb,key:'lg',title:'주간 리그',pill:esc(tierName(s.tier)),prog:po&&mx?`${po.st} ${mx.a===0?mx.w[0]:mx.w[1]}승 ${mx.a===0?mx.w[1]:mx.w[0]}패`:undefined,sixT:'리그 진행',six,idle:s.over||s.regDone?poTxt+state:''})],['lu','라인업',()=>vLineup()],['sc','일정',()=>(pr?`<section class="hero">${muHTML(s,pr,`${s.round+1}/${s.sched.length}경기`,'start','auto')}</section>`:'')+lastRes(s)+gamesHTML(s)],['st','기록실',()=>recordsHTML(s,()=>titleHTML(s)+myTeamHTML(s,'lg'))],['lg','리그 정보',()=>`<section class="band"><h3>리그 진행</h3>${six}</section>`+standFull(s)]],{L:s,title:'주간 리그',pill:esc(tierName(s.tier))})} // 구단 설정·백업·초기화는 홈 화면 아래(ui2 vHome)
function vYears(){useMode('yl');const L=S.yl,won=S.ylWon||{};ranked();
  if(L&&!L.done){const pr=curPair(L),c=L.post&&L.post.cur,nx=ylNextAt(Date.now()),hm=t=>{const d=new Date(t+H9);return `${md(t)} ${String(d.getUTCHours()).padStart(2,'0')}:${String(d.getUTCMinutes()).padStart(2,'0')}`};
    const stage=L.post?`${c.nm} · ${tname(c.lo,L)} ${c.w[0]} : ${c.w[1]} ${tname(c.hi,L)} (${c.need}선승)`:`정규시즌 ${Math.min(L.round+1,L.sched.length)}/${L.sched.length}라운드 · ${wdayOf(L)}`;
    const xtra=!L.post?`<button class="ghost hgo2" data-hk="3" data-a="m-torest" ${pr?'':'disabled'} title="휴식 라운드나 포스트시즌 직전, 최대 ${YL_RUN_MAX}경기까지 결과만 보기로 이어서 진행">다음 휴식일까지 자동</button>`:''; // SJ 2026-12-04: 진행 버튼과 한곳(위 큰 판)에 고정
    const six=`<p class="mini" title="${L.teams.length>=8?'상위 4팀 포스트시즌(준PO 2선승·PO 3선승·KS 4선승)':'상위 2팀 한국시리즈(4선승)'}">${stage} · ${L.teams.length}팀</p><p title="08~23시 15분마다 자동 진행 · 직접 눌러 앞당길 수 있음">다음 자동 <b>${hm(nx)}</b>${pr?` · 내 다음 상대 <b>${esc(tname(pr[0]===0?pr[1]:pr[0],L))}</b>`:L.post?'':' · 다음 라운드는 휴식'}</p>
    <div class="ylquit">${S.ylQuit&&Date.now()-S.ylQuit<8000?`<span class="note" style="margin:0">정말 ${L.year} 리그 포기? 기록과 보상 삭제.</span><button data-a="m-quit" data-c="1" class="danger">포기하기</button><button data-a="m-quitx" class="ghost">취소</button>`:`<button data-a="m-quit" class="ghost quitb">이 리그 포기…</button>`}</div>`; // SJ 2026-11-28: 자동 버튼이 사라지면 포기 버튼이 그 자리로 밀려와 잘못 눌림 → 자리 고정 + 확인 단계
    return lgPage('yl',[['ofc','감독실',tb=>ofcHTML(L,{right:tb,key:'yl',title:L.year+' 리그',pill:L.post?'포스트시즌':'정규시즌',start:'m-start',auto:'m-auto',startN:'하이라이트 보기',prog:L.post?esc(c.nm):`${Math.min(L.round+1,L.sched.length)}/${L.sched.length}라운드`,sixT:'시즌 진행',six,extra:xtra,extraA:L.post?null:pr=>[`data-hk="3" data-a="m-torest" ${pr?'':'disabled'} title="휴식 라운드나 포스트시즌 직전, 최대 ${YL_RUN_MAX}경기까지"`,'휴식일까지'],idleT:L.post?'내 경기 없음':'이번 라운드는 휴식',idleB:[['m-bye',`다음 ${L.post?'경기':'라운드'} 진행`],['m-bye','휴식 넘기기','휴식일이라 내 경기 없음. 결과만 보기 자리에서 그대로 진행']],idle:`<p class="note">${L.post?'내 경기 없음':'이번 라운드는 휴식'}</p><div class="tools"><button class="big" data-a="m-bye">다음 ${L.post?'경기':'라운드'} 진행</button><button data-a="m-bye" title="휴식일이라 내 경기 없음. 결과만 보기 자리에서 그대로 진행">휴식 넘기기</button></div>`})],['lu','라인업',()=>vLineup()],['sc','일정',()=>`<section class="hero">${pr?`<p class="mini" style="margin-top:0">내 선발 예정 <b>${esc((byId[fatSP(teamOf(0,L),fatPrev(L,0,teamOf(0,L)))]||{}).name||'-')}</b></p>`:''}${fatHTML(L)}${pr?predHTML(L):''}
          ${L.hl?`<details><summary>내 지난 경기 하이라이트 · ${esc(tname(L.hl.a,L))} ${L.hl.sc[0]} : ${L.hl.sc[1]} ${esc(tname(L.hl.h,L))}</summary><ol class="log">${L.hl.log.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></details>`:''}</section>`+lastRes(L)+gamesHTML(L)],['st','기록실',()=>recordsHTML(L,()=>titleHTML(L)+asHTML(L)+myTeamHTML(L,'yl'))],['lg','리그 정보',()=>`<section class="band"><h3>시즌 진행</h3>${six}</section>${L.log.length?`<section class="band"><h3>포스트시즌</h3>${L.log.map(x=>`<p class="mini">${esc(x)}</p>`).join('')}</section>`:''}${standFull(L,L.post?'정규시즌 최종 순위':'순위표')}`]],{L,title:L.year+' 리그',pill:L.post?'포스트시즌':'정규시즌'})}
  const Y=YL_YEARS(),res=L&&L.done?`<section class="band"><h3>${L.year} 리그 결과</h3><p>정규시즌 ${L.rank}위 · 우승 <b>${esc(tname(L.champ,L))}</b>${L.champ===0?' (우승)':''}</p>${L.log.map(x=>`<p class="mini">${esc(x)}</p>`).join('')}</section>${tableHTML(L,'정규시즌 최종 순위')}${titleHTML(L)}${asHTML(L)}`:'';
  return (S.work?'':stage({a:'연도 선택'})+abar(homeLeft(),[['disabled','결과만 보기'],['data-hk="1" data-a="m-joinsel"','이 연도로 참가']]))+`<section class="ofc"><div class="ofhead"><h2>연도별 리그</h2><span class="pill">${L&&L.done?L.year+' 리그 종료':'참가 중인 리그 없음'}</span></div><p class="mini" title="그해 실제 구단들과 팀당 144경기 + 포스트시즌. 08~23시 15분마다 자동 진행(약 2~3일). 숫자는 구단 수·평균 전력">144경기 · 15분마다 자동 · 우승 ${Object.keys(won).length}/${Y.length}</p>
   <div class="tools ylpick"><select id="ylsel" aria-label="참가할 연도">${Y.filter(y=>S.ylF==='won'?won[y]:S.ylF==='not'?!won[y]:true).map(y=>{const ks=yearKeys(y),o=Math.round(ks.reduce((s,k)=>s+YOVR[k],0)/ks.length);return `<option value="${y}"${+S.ylPick===y?' selected':''}>${y} · ${ks.length}팀 · 평균 ${o}${won[y]?` · 우승${won[y]>1?' ×'+won[y]:''}`:''}</option>`}).join('')}</select><select id="ylfsel" aria-label="우승 여부">${[['all','전체 '+Y.length],['not','미우승 '+Y.filter(y=>!won[y]).length],['won','우승 '+Y.filter(y=>won[y]).length]].map(([k,n])=>`<option value="${k}"${(S.ylF||'all')===k?' selected':''}>${n}</option>`).join('')}</select>${S.work?'<button class="big" data-a="m-joinsel">이 연도로 참가</button>':''}</div></section>${res}`}
function mAct(a,b){
  if(a==='m-stand'){S.showStand=!S.showStand;render();return}
  if(a==='m-ylf'){S.ylF=b.dataset.v;render();return}
  if(a==='m-pred'){const L=location.hash==='#years'?S.yl:S.season;if(L){L.pk=b.dataset.k;save();render()}return}
  if(a==='m-torest')ylToRest();else if(a==='m-start')startGame(false,'yl');else if(a==='m-auto')startGame(true,'yl');else if(a==='m-bye'){if(S.yl&&!S.yl.done)ylBye(S.yl)}
  else if(a==='m-join'){ylNew(+b.dataset.y);render()}
  else if(a==='m-joinsel'){const el=document.getElementById('ylsel');const y=+(el&&el.value);if(y){ylNew(y);render()}}
  else if(a==='m-quit'){if(b.dataset.c&&S.ylQuit&&Date.now()-S.ylQuit>700){S.yl=null;S.ylQuit=0;save();render()}else if(!b.dataset.c){S.ylQuit=Date.now();render()}}
  else if(a==='m-quitx'){S.ylQuit=0;render()}}

// ── 능력치 가이드: 각 능력치가 경기 엔진(core2 pa)에서 어디에 쓰이는지. 엔진 식을 바꾸면 여기도 고칠 것 ──
function vGuide(){const T=(h,rows)=>`<table class="tbl"><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((x,i)=>i?`<td>${x}</td>`:`<th scope="row" style="text-align:left;white-space:nowrap;padding-right:8px">${x}</th>`).join('')}</tr>`).join('')}</tbody></table>`,
  sec=(t,b)=>`<section class="band"><h3>${t}</h3>${b}</section>`,secH=(t,b)=>`<section class="band help"><h3>${t}</h3>${b}</section>`, // 계산식 섹션은 설명 보기(?)를 켰을 때만(SJ 2026-11-30)
 up='<b style="color:var(--good,#2e8b57)">▲</b>',dn='<b style="color:var(--bad,#c0392b)">▼</b>';
 return `<section class="band"><h2>능력치 가이드</h2><p class="note keepn">평균 70 · 높을수록 좋음</p></section>
 ${sec('타자 능력치',T(['능력치','쓰이는 곳'],[
  ['교타','안타를 잘 치고 삼진을 덜 당함'],['장타','홈런·2루타 같은 장타'],['선구','볼넷을 잘 고름'],
  ['주력','내야안타, 3루타, 도루, 한 베이스 더 가기, 병살 피하기'],
  ['수비','안타를 막고 실책을 줄임. 포수는 도루 저지에도 영향'],
  ['멘탈','접전이나 득점권 같은 승부처에서 더 잘 침'],['번트','희생번트 성공']]))}
 ${sec('투수 능력치',T(['능력치','쓰이는 곳'],[
  ['구속','삼진을 잡는 힘(가장 중요)'],['변화구','삼진을 잡는 힘'],['구위','홈런·장타·안타를 억제'],
  ['구종','땅볼/뜬공 성향. 등급이 높을수록 효과가 큼'],['제구','볼넷 억제'],
  ['체력','한 경기에 오래 던질 수 있는 정도. 한계를 넘기면 구위·제구가 떨어짐'],
  ['멘탈','접전이나 위기 상황에서 흔들리지 않음']]))}
 ${secH('그 밖의 요소',T(['항목','효과'],[
  ['좌우 상성','타자와 투수가 같은 손이면 타자가 불리. 언더핸드·사이드암 투수는 이 차이가 더 큼. 스위치히터는 늘 유리한 쪽'],
  ['컨디션','좋을수록 능력치가 오르고 나쁠수록 떨어짐'],
  ['덱 효과(팀컬러)','조건을 맞추면 능력치 보너스'],['포수 궁합','투수와 포수의 궁합에 따라 투구가 좋아지거나 나빠짐'],
  ['감독 성향','강공·도루·번트·대타·투수 교체 같은 작전 경향'],
  ['작전·서포트 카드, 스킬 블록','카드에 적힌 상황에서 능력치가 오르거나 내림']]))}
 ${secH('교체 규칙',T(['교체','언제'],[
  ['선발 강판','지치거나 많이 맞았을 때'],['셋업','경기 후반 근소하게 앞설 때'],
  ['마무리','9회 근소하게 앞설 때'],['필승조 (중계1)','경기 후반 동점이나 리드 상황'],['접전 (중계2)','점수 차가 적은 상황'],['롱릴리프 (중계3)','선발이 일찍 내려갔을 때 길게 던짐'],['패전처리 (중계4)','점수 차가 크게 벌어졌을 때'],
  ['대타','경기 후반 승부처에서 벤치 타자가 더 나을 때'],['대주자','경기 후반 접전에서 느린 주자를 빠른 선수로'],
  ['대수비','경기 후반 리드 상황에서 수비가 약한 자리']]))}`}

// ── 투수 피로 바(SJ 2026-11-26): 0~100, 빨강 등판불가 · 노랑 등판 가능(구위 하락 구간) · 초록 정상 ──
// 기준은 core2 FAT: 선발 spOk(15) 이상이면 이번 순번 건너뜀, 불펜 rpOut(55) 이상이면 휴식, pen0(20) 초과부터 구위·제구 하락
function fatLv(v,sp){return sp?(v>=FAT.spOk?'r':'g'):(v>=FAT.rpOut?'r':v>FAT.pen0?'y':'g')}
function fatBar(v,sp){v=Math.max(0,Math.min(100,Math.round(v)));const lv=fatLv(v,sp),col={r:'#e5534b',y:'#e3b341',g:'#3fb950'}[lv],tx={r:sp?'등판 대기':'휴식',y:'등판 가능(구위↓)',g:'정상'}[lv];
  return `<span class="fbar" title="피로 ${v}/100 · ${tx}" style="display:inline-flex;align-items:center;gap:6px;white-space:nowrap"><span style="display:inline-block;width:64px;height:8px;border-radius:4px;background:rgba(127,127,127,.25);overflow:hidden"><span style="display:block;height:100%;width:${Math.max(v,3)}%;background:${col}"></span></span><small style="color:${col};min-width:2.2em;text-align:right">${v}</small></span>`}
// ── 우리 팀 패널(SJ 2026-11-26): 리그마다 쓰는 덱의 라인업·로테이션·불펜과 그 리그 시즌 성적을 한 곳에 ──
// L: 리그 객체(성적 L.ps, 피로 L.fat). 친구 리그는 L 없이 m='on'
function myTeamHTML(L,m){const k=MODEK(m),T=userT(m),P=(L&&L.ps)||{},st=id=>P['0|'+id]||P['0|'+baseId(id)],f3=v=>v.toFixed(3).replace(/^0/,'');
  const F=L?fatPrev(L,0,T):{},spN=L?fatSP(T,F):null,nm=id=>{const c=byId[baseId(id)];return c?`<a data-pick="${esc(id)}" role="button" tabindex="0" style="cursor:pointer"><b>${esc(c.name)}</b></a> <small>${c.year} ${esc(c.team)} · ${c.cost}코</small>`:'-'};
  const bat=r=>!r||!(r.ab+r.bb)?'<td>-</td><td>-</td><td>-</td><td>-</td>':`<td>${r.ab?f3(r.h/r.ab):'-'}</td><td>${f3((r.h+r.bb)/Math.max(1,r.ab+r.bb))}</td><td>${r.hr}</td><td>${r.rbi}</td>`;
  const pit=(r,id,sp)=>`<td>${r&&r.outs?(r.er*27/r.outs).toFixed(2):'-'}</td><td>${r?`${Math.floor(r.outs/3)}.${r.outs%3}`:'-'}</td><td>${r?r.w:'-'}</td><td>${r?r.sv:'-'}</td><td>${r?r.so:'-'}</td>${L?`<td>${fatBar(F[id]||0,sp)}</td>`:''}`;
  const fx=(()=>{try{return simTeam(T).tc.fx.map(x=>x.n).join(' · ')}catch(e){return ''}})();
  const open=(S.tpOpen||{})[k]!==false;
  return `<section class="band myteam"><details${open?' open':''} data-tp="${k}"><summary><h3 style="display:inline;margin:0">우리 팀</h3> <span class="pill">${MODEN[k]} 전용 라인업</span>${fx?` <small>${esc(fx)}</small>`:''}</summary>
   <div class="tools" style="margin:8px 0"><a><button class="ghost" data-a="lgtab" data-g="${k}" data-k="lu">이 리그 라인업 수정</button></a>${L?'<small style="margin-left:auto">성적은 이 리그 기록</small>':''}</div>
   <div class="scroll"><table class="tbl"><thead><tr><th>타순</th><th>위치</th><th class="l">타자</th><th>타율</th><th>출루율</th><th>홈런</th><th>타점</th></tr></thead><tbody>
   ${(T.lineup||[]).map((x,i)=>`<tr><td>${i+1}</td><td>${esc(PK[x.pos]||x.pos)}</td><td class="l">${nm(x.id)}</td>${bat(st(x.id))}</tr>`).join('')}
   ${(T.bench||[]).filter(Boolean).map(id=>`<tr class="use"><td>벤치</td><td>${esc((byId[baseId(id)]||{}).pos||'')}</td><td class="l">${nm(id)}</td>${bat(st(id))}</tr>`).join('')}</tbody></table>
   <table class="tbl"><thead><tr><th>보직</th><th class="l">투수</th><th>평균자책</th><th>이닝</th><th>승</th><th>세이브</th><th>탈삼진</th>${L?'<th>피로</th>':''}</tr></thead><tbody>
   ${(T.rot||[]).filter(Boolean).map((id,i)=>`<tr${id===spN?' class="me"':''}><td>선발${i+1}${id===spN?' · 다음':''}</td><td class="l">${nm(id)}</td>${pit(st(id),id,1)}</tr>`).join('')}
   ${(T.pen||[]).filter(Boolean).map((id,i)=>`<tr><td>${['마무리','셋업',...PEN_RL][i]||'중계'}</td><td class="l">${nm(id)}</td>${pit(st(id),id)}</tr>`).join('')}</tbody></table></div></details></section>`}

// ── 덱 대결 시뮬(SJ 2026-11-26): 보유 덱·가상으로 짜본 덱·리그별 라인업끼리 N경기 시뮬. 보상·기록·피로 없음(순수 확인용) ──
// 양쪽 다 내 스킬 블록·유학·장비가 그대로 붙음. 홈/원정은 번갈아, 선발은 로테이션 순서대로
const DS_N=[1,'s7',10,50,144],dsN=o=>o.n==='s7'?7:+o.n||10,DS_NN=v=>v==='s7'?'한국시리즈 (4선승)':v+'경기';
function dsOpts(){const o=[['m:lg',MODEN.lg+' 라인업','내 덱'],['m:yl',MODEN.yl+' 라인업','내 덱'],['m:on',MODEN.on+' 라인업','내 덱']];
  for(const d of S.decks||[])o.push(['d:'+d.id,(d.name||'덱')+(deckOk(d)?'':' · 가상'),'내 덱']);
  // 2026-11-30 SJ: 연습 상대 추가. 그 해 한국시리즈 우승팀(실제 그 해 선수단), 팀컬러 팀(전체 카드로 그 덱 효과를 노린 최강 덱)
  for(const y of Object.keys(CHAMPS).map(Number).sort((a,b)=>b-a))if(TEAMYEARS[y+' '+CHAMPS[y]])o.push(['ks:'+y,`${y} ${CHAMPS[y]} (우승)${(S.dsClr||{})['ks:'+y]?' ✓':''}`,'역대 우승팀']);
  for(const t of FX_TARGETS)o.push(['fx:'+t.k,t.n+((S.dsClr||{})['fx:'+t.k]?' ✓':''),'팀컬러 팀 · '+t.g]);return o}
const DS_FX={},DS_KS={}; // 연습 상대 덱은 한 번 짜면 이번 접속 동안 재사용(전체 카드 추천이 무거움)
// 우승팀: 실제 그 해 선수단 + 모자란 자리(1982~87은 같은 묶음 연도, 1988~는 연습생 포함)를 같은 계보·같은 단일연도 묶음 카드로 채워 25명 → 단일연도 S
function dsKS(y){if(DS_KS[y])return DS_KS[y];const T=teamYear(y+' '+CHAMPS[y]),c0=byId[T.lineup[0].id],yk=yearKey(c0),ids=()=>[...T.lineup.map(x=>x.id),...T.bench,...T.rot,...T.pen].filter(Boolean),U=new Set(ids().map(id=>pkt(byId[id])));
  const pool=CARDS.filter(c=>(!c.v||c.v==='FL')&&yearKey(c)===yk&&!U.has(pkt(c))).sort((a,b)=>b.ovr-a.ovr),take=f=>{const c=pool.find(c=>f(c)&&!U.has(pkt(c)));if(c)U.add(pkt(c));return c&&c.id};
  T.bench=[...T.bench];T.rot=[...T.rot];T.pen=[...T.pen];
  while(T.rot.length<5){const id=take(c=>c.pos==='SP')||take(c=>c.type==='P');if(!id)break;T.rot.push(id)}
  while(T.pen.length<ROSTER.rp){const id=take(c=>c.type==='P');if(!id)break;T.pen.push(id)}
  while(T.bench.length<ROSTER.bench){const id=take(c=>c.type==='B');if(!id)break;T.bench.push(id)}
  return DS_KS[y]=T}
// 팀컬러 팀: 그 목표로 짠 덱 + 같은 계보의 S급 목표(우승년도·시대 세트)로 짠 덱 중, 원래 목표 효과를 유지하면서 덱 효과 합이 가장 큰 것
function dsFX(fk){if(DS_FX[fk])return DS_FX[fk];const mk=r=>({lineup:r.lu.filter(x=>x[1]).map(([pos,id])=>({id,pos})),bench:r.bench.filter(Boolean),rot:r.rot.filter(Boolean),pen:r.pen.filter(Boolean),fxsel:[]}),tc=t=>teamColor([...t.lineup.map(x=>x.id),...t.rot,...t.pen].map(id=>byId[id]),undefined,t.bench.map(id=>byId[id]));
  const t0=mk(recommendAll(fk)),c0=tc(t0),need=c0.fx.filter(x=>x.g!=='B').map(x=>x.name+'|'+x.g),tg=FX_T_BY[fk],ls=tg.ls||[];let best=t0,bs=c0.pw;
  if(ls.length&&!c0.fx.some(x=>x.g==='S'))for(const t of FX_TARGETS){if(!/^(A|E):/.test(t.k)||!(t.ls||[]).some(l=>ls.includes(l)))continue;const x=mk(recommendAll(t.k)),c=tc(x);if(!need.every(n=>c.all.some(y=>y.name+'|'+y.g===n)))continue;if(c.pw>bs){best=x;bs=c.pw}}
  return DS_FX[fk]=best}
// 난이도와 첫 클리어 보상: 25명 평균 능력 + 덱 효과로 1~5단계. 한국시리즈(4선승)를 이겨야 클리어. 전체의 1/3·2/3·전부 클리어마다 EX 조각 1개(3개 = EX 선택권)
const DS_TIER_PT=[0,100,150,250,350,500],DS_POW={};
function dsPow(k){if(DS_POW[k])return DS_POW[k];const t=k.startsWith('ks:')?dsKS(+k.slice(3)):dsFX(k.slice(3)),cs=[...t.lineup.map(x=>x.id),...t.bench,...t.rot,...t.pen].map(id=>byId[id]).filter(Boolean),c=teamColor(cs.filter(x=>!t.bench.includes(x.id)),undefined,t.bench.map(id=>byId[id]));
  const p=cs.reduce((s,x)=>s+x.ovr,0)/Math.max(1,cs.length)+(c.pw||0)/4,tier=p<63?1:p<64.5?2:p<66.5?3:p<68.5?4:5; /* 2026-12-04 능력치 재조정 환산(예전 73.5·75·77.5·80, 실제 팀 평균 OVR 대응) */return DS_POW[k]={p,tier}}
const dsOppAll=()=>dsOpts().filter(x=>/^(ks|fx):/.test(x[0])).map(x=>x[0]);
function dsClear(o,R){const k=o.b;if(!R.ser||R.w[0]<4||!/^(ks|fx):/.test(k||''))return '';const a=o.a||'';let ok=a.startsWith('m:');if(a.startsWith('d:')){const d=(S.decks||[]).find(x=>x.id===a.slice(2));ok=!!d&&deckOk(d)}
  if(ok){const t=a.startsWith('m:')?modeTeam(a.slice(2)):((S.decks||[]).find(x=>x.id===a.slice(2))||{}).t;if(!t||validateT(t).length)return '규칙 위반 덱이라 클리어 보상이 없어요 (라인업 화면에서 고칠 점 확인)'}
  if(!ok)return '가상 덱으로는 클리어 보상이 없어요';S.dsClr=S.dsClr||{};if(S.dsClr[k])return '이미 클리어한 상대';S.dsClr[k]=1;const t=dsPow(k).tier,out=[give({pt:DS_TIER_PT[t]},0,false)];
  const N=dsOppAll().length,n=Object.keys(S.dsClr).length,ms=[Math.ceil(N/3),Math.ceil(N*2/3),N];if(ms.includes(n)){S.exShard=(S.exShard|0)+1;let x=`EX 조각 +1`;if(S.exShard>=3){S.exShard-=3;S.tix=S.tix||{};S.tix.ex=(S.tix.ex|0)+1;x+=' → EX 선택권 획득!'}out.push(x)}
  return `첫 클리어 (난이도 ${t}) · `+out.filter(Boolean).join(' · ')}
function dsTeam(k,color){let t,name;if(!k)return null;
  // 2026-11-30 SJ: 연습 상대는 넣을 수 있는 팀컬러를 최대한 채우고, 작전 카드는 경기마다 무작위
  if(k.startsWith('ks:')){const y=+k.slice(3);return {...dsKS(y),name:`${y} ${CHAMPS[y]}`,color,rotIdx:0,tsel:pick(TCARDS)[0]}}
  if(k.startsWith('fx:')){const fk=k.slice(3),tg=FX_T_BY[fk];if(!tg)return null;return {...dsFX(fk),name:tg.n,color,rotIdx:0,tsel:pick(TCARDS)[0]}}
  if(k.startsWith('m:')){const m=k.slice(2);t=modeTeam(m);name=MODEN[m]}else{const d=(S.decks||[]).find(x=>x.id===k.slice(2));if(!d)return null;t=d.t;name=d.name||'덱'}
  t=JSON.parse(JSON.stringify(t||{}));if(!t.lineup||t.lineup.filter(x=>x&&x.id&&byId[x.id]).length<9||!(t.rot||[]).filter(Boolean).length||!(t.pen||[]).filter(Boolean).length)return {err:`${name}: 타순 9명·선발·불펜이 모두 필요`};
  return {...clean(t),name,color,blocks:S.blocks,abSt:S.abSt||{},eq:eqMap(),rotIdx:0}}
function dsRun(){const o=S.ds||{},A=dsTeam(o.a,'#e07a45'),B=dsTeam(o.b,'#4a8fe0'),n=dsN(o),ser=o.n==='s7';
  if(!A||!B){S.dsRes={err:'양쪽 덱 선택'};return}if(A.err||B.err){S.dsRes={err:A.err||B.err};return}
  if(o.a===o.b)B.name+=' (복제)';
  const R={n,w:[0,0],t:0,rs:[0,0],bat:[{},{}],pit:[{},{}],names:[A.name,B.name],last:null},T=[A,B],G=[];
  for(let i=0;i<n;i++){const aw=i%2,away=aw?1:0,home=1-away;T[0].rotIdx=i;T[1].rotIdx=i;
    const g=simAll(mkGame(simTeam(T[away]),simTeam(T[home])));const side=[away,home]; // g 쪽 s(0 원정,1 홈) → 덱 번호
    for(let s=0;s<2;s++){const d=side[s];R.rs[d]+=g.sc[s];
      for(const b of Object.values(g.bx[s])){const x=R.bat[d][b.c.id]=R.bat[d][b.c.id]||{c:b.c,g:0,ab:0,h:0,hr:0,rbi:0,bb:0};x.g++;x.ab+=b.ab;x.h+=b.h;x.hr+=b.hr;x.rbi+=b.rbi;x.bb+=b.bb}
      for(const p of g.px[s]){const x=R.pit[d][p.c.id]=R.pit[d][p.c.id]||{c:p.c,g:0,outs:0,r:0,k:0,bb:0,h:0};x.g++;x.outs+=p.outs;x.r+=p.r;x.k+=p.k;x.bb+=p.bb;x.h+=p.h}}
    if(g.res<0)R.t++;else R.w[side[g.res]]++;G.push(dsRec(g,away));
    const end=i===n-1||ser&&Math.max(...R.w)>=4;if(end&&ser)R.ser=1;if(end)R.last={away,sc:g.sc,log:hlOf(g,[away,home]).log};if(ser&&end){R.n=i+1;R.ser=1;break}}
  const P=S.dsPred;if(P&&P.key===dsKey()&&P.pick!=null&&dsDay().tr<DS_TRY_DAY){S.dsIt.tr++;const x=P.opts[P.pick],hit=dsTest(x,dsStat(G));let msg=hit?'예측 적중':'예측 실패';
    if(hit){const t=dsGive(x);if(t)msg+=' · '+t}R.pred={label:x.label,hit,msg}}
  if(R.ser){const m=dsClear(o,R);if(m)R.clr=m}S.dsPred=null;S.dsRes=R;save()}
// 덱 대결 예측(SJ 2026-11-26): 매번 무작위 3개(종류·기준값 랜덤). 보상은 적중 확률에 반비례(미리 30경기 몰래 돌려 부트스트랩으로 확률 추정) → 뻔한 예측은 적게, 어려운 예측은 많이. 연도 리그 예측과 같은 하루 상한
const dsKey=()=>{const o=S.ds||{};return `${o.a}|${o.b}|${o.n}`};
function dsRec(g,away){const me=away===0?0:1,bx=Object.values(g.bx[me]);return {w:g.res<0?0:g.res===me?1:-1,r:g.sc[me],ra:g.sc[1-me],hr:bx.reduce((s,b)=>s+b.hr,0),k:g.px[me].reduce((s,p)=>s+p.k,0)}}
function dsStat(G){const n=G.length||1;return {n,w:G.filter(x=>x.w>0).length,r:G.reduce((s,x)=>s+x.r,0)/n,ra:G.reduce((s,x)=>s+x.ra,0)/n,hr:G.reduce((s,x)=>s+x.hr,0),k:G.reduce((s,x)=>s+x.k,0),so:G.filter(x=>x.w>0&&x.ra===0).length,big:G.filter(x=>x.r>=10).length,mx:Math.max(...G.map(x=>x.r-x.ra))}}
function dsTest(x,t){return x.ty==='w'?t.w>=x.th:x.ty==='r'?t.r>=x.th:x.ty==='ra'?t.ra<=x.th:x.ty==='hr'?t.hr>=x.th:x.ty==='k'?t.k>=x.th:x.ty==='so'?t.so>=x.th:x.ty==='big'?t.big>=x.th:x.ty==='mx'?t.mx>=x.th:false}
const DS_TY=[['w',n=>{const k=Math.max(1,Math.round(n*(.35+Math.random()*.4)));return [k,n===1?'내 덱 승리':`내 덱 ${k}승 이상`]}],
  ['r',n=>{const v=(6+Math.floor(Math.random()*9))/2;return [v,n===1?`내 덱 ${Math.ceil(v)}점 이상`:`내 덱 경기당 ${v.toFixed(1)}점 이상`]}],
  ['ra',n=>{const v=(4+Math.floor(Math.random()*8))/2;return [v,n===1?`상대 ${Math.floor(v)}점 이하로 막기`:`상대 경기당 ${v.toFixed(1)}점 이하`]}],
  ['hr',n=>{const k=Math.max(1,Math.round(n*(.4+Math.random()*1.4)));return [k,`내 덱 홈런 ${k}개 이상`]}],
  ['k',n=>{const k=Math.max(4,Math.round(n*(5+Math.random()*5)));return [k,`내 투수진 탈삼진 ${k}개 이상`]}],
  ['so',n=>{const k=Math.max(1,Math.round(n*Math.random()*.12));return [k,k===1?'완봉승 1번 이상':`완봉승 ${k}번 이상`]}],
  ['big',n=>{const k=Math.max(1,Math.round(n*Math.random()*.25));return [k,k===1?'10득점 경기 1번 이상':`10득점 경기 ${k}번 이상`]}],
  ['mx',n=>{const k=5+Math.floor(Math.random()*6);return [k,`${k}점 차 이상 승리 1번 이상`]}]];
// 예측 보상 종류(SJ 2026-11-26): 포인트만이 아니라 스킬 블록·서포트·작전 카드도. 어려울수록(확률 낮을수록) 등급이 높음. 아이템 보상은 하루 DS_ITEM_DAY개까지(넘으면 포인트로)
const DS_ITEM_DAY=6,DS_TRY_DAY=10; // 예측은 하루 10번까지(맞든 틀리든). 어려운 보상만 골라 무한히 찍는 것 방지
const dsDay=()=>{const d=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);S.dsIt=S.dsIt&&S.dsIt.day===d?S.dsIt:{day:d,n:0,tr:0};S.dsIt.tr=S.dsIt.tr||0;return S.dsIt};
function dsRw(p){const u=Math.random();if(p>.6||u<.4)return {k:'pt'};if(u<.65)return {k:'blk',g:p<.12?'A':p<.35?'B':'C'};if(u<.83)return {k:'sup'};return {k:'tc',g:p<.15?'특수':'일반'}}
const dsRwTxt=x=>!x.rw||x.rw.k==='pt'?`${x.pt}P`:x.rw.k==='blk'?`${x.rw.g}급 스킬 블록`:x.rw.k==='sup'?'서포트 카드':`${x.rw.g} 작전 카드`;
function dsGive(x){dsDay();
  if(x.rw&&x.rw.k!=='pt'&&S.dsIt.n<DS_ITEM_DAY){S.dsIt.n++;
    if(x.rw.k==='blk'){const b=gainBlock(null,x.rw.g);return `${x.rw.g}급 ${b.t==='B'?'타자':'투수'}용 ${bname(b)}`}
    if(x.rw.k==='sup'){const c=pick(SUPS.filter(t=>!t[0].endsWith('+')));S.sq[c[0]]=(S.sq[c[0]]||0)+1;return '서포트 카드 '+c[1]}
    const c=pick(TCARDS.filter(t=>t[3]===x.rw.g));S.tq[c[0]]=(S.tq[c[0]]||0)+1;return `${x.rw.g} 작전 카드 ${c[1]}`}
  const E=EC();let rw={pt:x.pt};if(E&&E.predCapped)rw=E.predCapped(S,rw);return (rw.pt?(give(rw,0,false)||rw.pt+'P'):'')+(rw.capped?' (오늘 예측 보상 상한)':'')+(x.rw&&x.rw.k!=='pt'?' (오늘 아이템 보상은 다 받아서 포인트로)':'')}
function dsPredGen(){const o=S.ds||{},A=dsTeam(o.a,'#e07a45'),B=dsTeam(o.b,'#4a8fe0'),n=dsN(o);if(!A||!B||A.err||B.err)return null;
  const T=[A,B],G=[];for(let i=0;i<30;i++){const away=i%2;T[0].rotIdx=i;T[1].rotIdx=i;G.push(dsRec(simAll(mkGame(simTeam(T[away]),simTeam(T[1-away]))),away))}
  const boot=[];for(let j=0;j<240;j++){const X=[];for(let i=0;i<n;i++)X.push(G[Math.floor(Math.random()*G.length)]);boot.push(dsStat(X))}
  const opts=[],used=new Set();for(let tries=0;tries<60&&opts.length<3;tries++){const [ty,gen]=DS_TY[Math.floor(Math.random()*DS_TY.length)];if(used.has(ty))continue;
    const [th,label]=gen(n),x={ty,th,label},p=boot.filter(t=>dsTest(x,t)).length/boot.length;if(p<.04||p>.92)continue;
    used.add(ty);opts.push({...x,p,pt:Math.max(10,Math.min(300,Math.round((10+25*(1-p)/p)/5)*5)),rw:dsRw(p)})}
  return {key:dsKey(),opts,pick:null}}
function dsPredHTML(){if(dsDay().tr>=DS_TRY_DAY)return `<p class="note" style="text-align:center">오늘 예측 ${DS_TRY_DAY}번 모두 사용. 시뮬레이션은 계속 가능.</p>`;let P=S.dsPred;if(!P||P.key!==dsKey()){P=S.dsPred=dsPredGen();if(!P)return ''}if(!P.opts.length)return '';
  return `<div class="btns pred" style="justify-content:center" aria-label="덱 대결 예측 고르기"><small>예측 (오늘 ${DS_TRY_DAY-S.dsIt.tr}번 남음)</small>${P.opts.map((x,i)=>`<button data-a="ds-pred" data-i="${i}" class="${P.pick===i?'big':'ghost'}" aria-pressed="${P.pick===i}">${esc(x.label)} · ${esc(dsRwTxt(x))}</button>`).join('')}<button class="ghost" data-a="ds-reroll" title="예측 선택지 다시 뽑기">새로 뽑기</button></div>
   <p class="note help" style="text-align:center;margin:4px 0 0">하나 골라 시뮬레이션 → 결과로 판정. 어려울수록 보상 큼. 포인트는 하루 상한, 아이템은 하루 ${DS_ITEM_DAY}개.</p>`}
function dsChalHTML(o){const k=o.b||'',N=dsOppAll().length,n=Object.keys(S.dsClr||{}).length,ms=[Math.ceil(N/3),Math.ceil(N*2/3),N],nx=ms.find(m=>m>n);
  const head=`<p class="mini" style="text-align:center;margin:6px 0 0">연습 상대 도전 <b>${n} / ${N}</b> 클리어${nx?` · 다음 EX 조각까지 ${nx-n}팀`:' · 모두 클리어!'} <small class="help">(전체의 1/3·2/3·전부를 깰 때마다 EX 조각 1개, 3개면 EX 선택권)</small></p>`;
  if(!/^(ks|fx):/.test(k))return head;const t=dsPow(k).tier,done=(S.dsClr||{})[k];
  return head+`<p class="mini" style="text-align:center;margin:2px 0 0">이 상대 난이도 <b>${'★'.repeat(t)}${'☆'.repeat(5-t)}</b> · ${done?'클리어 완료':`한국시리즈(4선승)에서 이기면 첫 클리어 보상 <b>${DS_TIER_PT[t]}P</b>`}${o.n!=='s7'?' <small>(경기 수를 한국시리즈로 바꿔야 클리어돼요)</small>':''} · 상대 작전 카드는 경기마다 무작위</p>`}
function vDsim(){const o=S.ds=S.ds||{a:'m:lg',b:(S.decks&&S.decks[0])?'d:'+S.decks[0].id:'m:yl',n:10},O=dsOpts(),R=S.dsRes,f3=v=>v.toFixed(3).replace(/^0/,'');
  const sel=(k)=>`<select data-ds="${k}" aria-label="${k==='a'?'내 덱':'상대 덱'}">${[...new Set(O.map(x=>x[2]))].map(g=>`<optgroup label="${esc(g)}">${O.filter(x=>x[2]===g).map(([v,nm])=>`<option value="${esc(v)}"${o[k]===v?' selected':''}>${esc(nm)}</option>`).join('')}</optgroup>`).join('')}</select>`;
  const side=d=>{const B=Object.values(R.bat[d]).sort((x,y)=>(y.h+y.bb)/Math.max(1,y.ab+y.bb)-(x.h+x.bb)/Math.max(1,x.ab+x.bb)),P=Object.values(R.pit[d]).sort((x,y)=>y.outs-x.outs);
    return `<div><h3 style="margin:8px 0 4px">${esc(R.names[d])} <small>${R.w[d]}승 · 평균 ${(R.rs[d]/R.n).toFixed(1)}점</small></h3><div class="scroll"><table class="tbl"><thead><tr><th class="l">타자</th><th>경기</th><th>타율</th><th>출루율</th><th>홈런</th><th>타점</th></tr></thead><tbody>
    ${B.map(x=>`<tr><td class="l">${esc(x.c.name)} <small>${String(x.c.year).slice(2)}' ${esc(x.c.team)}</small></td><td>${x.g}</td><td>${x.ab?f3(x.h/x.ab):'-'}</td><td>${f3((x.h+x.bb)/Math.max(1,x.ab+x.bb))}</td><td>${x.hr}</td><td>${x.rbi}</td></tr>`).join('')}</tbody></table>
    <table class="tbl"><thead><tr><th class="l">투수</th><th>경기</th><th>이닝</th><th>실점/9</th><th>탈삼진</th><th>WHIP</th></tr></thead><tbody>
    ${P.map(x=>`<tr><td class="l">${esc(x.c.name)} <small>${String(x.c.year).slice(2)}' ${esc(x.c.team)}</small></td><td>${x.g}</td><td>${Math.floor(x.outs/3)}.${x.outs%3}</td><td>${x.outs?(x.r*27/x.outs).toFixed(2):'-'}</td><td>${x.k}</td><td>${x.outs?((x.h+x.bb)*3/x.outs).toFixed(2):'-'}</td></tr>`).join('')}</tbody></table></div></div>`};
  return `<section class="hero"><h1>덱 대결</h1><p class="mini help">보유 덱, 가상 덱, 리그별 라인업끼리 또는 역대 한국시리즈 우승팀·팀컬러 팀과 연습 경기. 보상·기록·피로 없음.</p>
   <div class="tools" style="flex-wrap:wrap;gap:6px;justify-content:center">${sel('a')}<b style="align-self:center">VS</b>${sel('b')}
   <select data-ds="n" aria-label="경기 수">${DS_N.map(v=>`<option value="${v}"${String(o.n)===String(v)?' selected':''}>${DS_NN(v)}</option>`).join('')}</select>${S.work?'<button class="big" data-a="ds-go">시뮬레이션</button>':''}</div>${dsChalHTML(o)}${dsPredHTML()}
   <p class="note help" style="text-align:center">홈·원정 교대, 선발은 로테이션 순. 스킬·유학·장비는 양쪽 모두 현재 상태 적용.</p></section>
   ${R?R.err?`<section class="band"><p class="note" style="color:#ff8a7a">${esc(R.err)}</p></section>`:`<section class="band"><h2>${esc(R.names[0])} ${R.w[0]} : ${R.w[1]} ${esc(R.names[1])}${R.t?` <small>(무 ${R.t})</small>`:''}${R.ser?` <small>· 한국시리즈 ${R.w[0]>=4?'우승':'준우승'}</small>`:''}</h2>
   ${R.clr?`<p class="mini" style="color:#e3b341"><b>${esc(R.clr)}</b></p>`:''}${R.pred?`<p class="mini" style="color:${R.pred.hit?'#3fb950':'#ff8a7a'}">예측 「${esc(R.pred.label)}」 · ${esc(R.pred.msg)}</p>`:''}<p class="mini">${R.n}경기 · 승률 ${f3(R.w[0]/Math.max(1,R.w[0]+R.w[1]))} · 경기당 ${(R.rs[0]/R.n).toFixed(1)} : ${(R.rs[1]/R.n).toFixed(1)}</p>
   ${R.last?`<details><summary>마지막 경기 하이라이트 · ${esc(R.names[R.last.away])} ${R.last.sc[0]} : ${R.last.sc[1]} ${esc(R.names[1-R.last.away])}</summary><ol class="log">${R.last.log.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></details>`:''}
   <div class="dsg" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:12px">${side(0)}${side(1)}</div></section>`:''}`+(S.work?'':abar(homeLeft(),[['data-hk="1" data-a="ds-go"','경기하기']]))}
