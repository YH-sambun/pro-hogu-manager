// 2026-12-08 SJ: 투수 정신력의 성적 항목을 평균자책 대신 '주자 있을 때 실점 억제'(잔루율, LOB%)로 교체.
// 잔루율 = (피안타+볼넷+사구-실점) / (피안타+볼넷+사구-1.4×피홈런). 소표본은 리그 평균 쪽으로 당김(convert.js와 같은 W=TBF/(TBF+300)).
// 기존 카드 값에 (새 항목 - 옛 평균자책 항목) 차이만 더함. r과 r0 모두 반영, OVR도 공식 차이만 반영(코스트는 그대로).
// c.ml=적용한 차이(다시 돌리면 이전 차이를 빼고 다시 계산하므로 여러 번 돌려도 같은 결과).
// 사용: node tools/men_lob.js data/cards.json data/kbo_raw_1982_2026.json
const fs=require('fs'),[,,f='data/cards.json',rf='data/kbo_raw_1982_2026.json']=process.argv;
const J=JSON.parse(fs.readFileSync(f)),RAW=JSON.parse(fs.readFileSync(rf));
const num=v=>{if(v==null||v==='-'||v==='')return 0;v=String(v).replace(/,/g,'');const m=v.match(/^(\d+)\s+(\d)\/3$/);if(m)return +m[1]+m[2]/3;const q=v.match(/^(\d)\/3$/);if(q)return q[1]/3;return +v||0};
const K_LOB=.04,P_LOB=5; // 잔루율 4%p 차이당 정신력 5
const lob=(h,bb,hbp,r,hr)=>{const on=h+bb+hbp,d=on-1.4*hr;return d>0?(on-r)/d:null};
const info={},lgL={};
for(const y in RAW){const Y=RAW[y];let L={ip:0,er:0,h:0,bb:0,hbp:0,r:0,hr:0};const rows=[];
  for(const t in Y)for(const x of Y[t].P||[]){const p={n:x[0],t,tbf:num(x[11]),ip:num(x[12]),h:num(x[13]),hr:num(x[14]),bb:num(x[15]),hbp:num(x[16]),r:num(x[18]),er:num(x[19])};rows.push(p);for(const k in L)L[k]+=p[k]}
  const lgEra=L.er*9/L.ip,lgLob=lob(L.h,L.bb,L.hbp,L.r,L.hr);lgL[y]=lgLob;
  const cnt={};for(const p of rows){const k=p.n+'|'+p.t;cnt[k]=(cnt[k]||0)+1}
  for(const p of rows){const k=y+'|'+p.n+'|'+p.t;if(cnt[p.n+'|'+p.t]>1){info[k]=null;continue}
    const W=p.tbf/(p.tbf+300),bl=(o,q)=>W*o+(1-W)*q;
    const eraR=bl(p.ip?p.er*9/p.ip:lgEra*1.5,lgEra+.8),old=(lgEra-eraR)/.6*3;
    const lo=lob(p.h,p.bb,p.hbp,p.r,p.hr),lobR=bl(lo==null?lgLob:lo,lgLob-.02),nw=(lobR-lgLob)/K_LOB*P_LOB;
    info[k]={d:Math.round(nw-old),lob:lo,lobR}}}
const W=(c,r)=>c.p==='SP'?(r[0]*.15+r[1]*.2+r[2]*.2+r[3]*.25+r[4]*.15+r[5]*.05):(r[0]*.2+r[1]*.25+r[2]*.2+r[3]*.25+r[5]*.1);
// 전체 평균 변화가 0이 되도록 맞춤(정신력 전체 수준은 그대로, 선수 간 순서만 바뀜)
const keyOf=c=>c.y+'|'+c.n.replace(/#\d+$/,'')+'|'+c.t,MS=J.cards.filter(c=>c.k==='P'&&info[keyOf(c)]),MEAN=MS.reduce((a,c)=>a+info[keyOf(c)].d,0)/Math.max(1,MS.length);
let n=0,miss=0,up=0,dn=0;const hist={};
for(const c of J.cards){if(c.k!=='P')continue;const i0=info[keyOf(c)];if(!i0){miss++;continue}const i={d:Math.round(i0.d-MEAN)};
  const prev=c.ml||0,d=i.d-prev;if(d){const w0=W(c,c.r);c.r[5]+=d;if(c.r0)c.r0[5]+=d;c.o+=Math.round(W(c,c.r))-Math.round(w0)}
  c.ml=i.d;n++;if(i.d>0)up++;if(i.d<0)dn++;const b=Math.max(-12,Math.min(12,Math.round(i.d/3)*3));hist[b]=(hist[b]||0)+1}
fs.writeFileSync(f,JSON.stringify(J));
console.log('평균 보정',MEAN.toFixed(2));console.log('투수 카드',n,'매칭 실패',miss,'오름',up,'내림',dn);console.log('변화 분포(3단위)',Object.keys(hist).sort((a,b)=>a-b).map(k=>k+':'+hist[k]).join(' '));
console.log('리그 잔루율 예',['1982','1999','2014','2026'].map(y=>y+' '+(lgL[y]*100).toFixed(1)+'%').join(', '));
