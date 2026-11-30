// 2026-11-30 SJ: 외국인 선수 표시(fg:1). 1군 25명 중 외국인 최대 3명(투수·타자 합산) 제한에 씀
// 기준: 출신 고교(hs)가 없고, 이름이 한국식(성+2글자, 또는 성+1글자 국내 선수 목록)이 아닌 선수 + 성처럼 시작하는 외국인 이름 목록
// 재일교포·국내 선수 중 출신고가 비어 있는 경우(선우대영·감사용·계기범·황목치승 등)는 국내로 둠
// 사용: node tools/foreign.js data/cards.json   (cards.json 재생성 시 ggboost.js 다음에 실행)
const fs=require('fs'),f=process.argv[2];const J=JSON.parse(fs.readFileSync(f,'utf8'));
const SN=new Set('김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예봉경사부'.split(''));
const KOR=new Set('선우대영 감사용 계기범 황목치승 조호 허운 김력 윤혁 윤찬 김훈 배훈 김실 김성 조현 허준 정훈'.split(' '));
const FOR=new Set('갈베스 차베스 이리키 이시온 차바치 마테오 서브넥 구톰슨 나이트 부에노 오넬리 주키치 마리오 나바로 조쉬벨 한나한 마르테 보우덴 고메즈 서캠프 마리몬 오간도 보니야 서폴드 채드벨 마차도 마티니 오스틴 구드럼 제러드 위즈덤 사토시 사우어 보쉴리 왕옌청 우즈 부시 기론 우드 배스 보이 마뇽 마틴 서튼 고든 부첵 유먼 소사 마야 모건 어윈 허프 지크 모넬 조셉 모터 반즈 보어 노바 도슨 하트 보스 유토 연지'.split(' '));
const fake=n=>/[A-Z]|빙그레|해태|롯데|한화|OB|MBC/.test(n)&&/^[김이박최]/.test(n);
// 2026-11-30 SJ: 아시아쿼터(2026~). 2026년 이후 카드 중 일본·대만·호주 선수는 aq:1로 따로 셈(외국인 3명과 별도로 1명)
const ASIA=new Set('미야지 사토시 스기모토 시라카와 타카다 타무라 타케다 긴지로 이이무라 쿄야마 토다 왕옌청 유토 웰스'.split(' '));
let n=0,na=0;const names=new Set();
for(const c of J.cards){const nm=c.n.replace(/#\d+$/,'');const ch=[...nm];let fg=false;
  if(!c.hs&&!KOR.has(nm)&&!fake(nm)){if(FOR.has(nm))fg=true;else if(!((ch.length===3||ch.length===2)&&SN.has(ch[0])))fg=true}
  if(fg){c.fg=1;n++;names.add(nm)}else delete c.fg;if(fg&&c.y>=2026&&ASIA.has(nm)){c.aq=1;na++}else delete c.aq}
fs.writeFileSync(f,JSON.stringify(J));console.log('외국인 카드',n,'명',names.size,'아시아쿼터 카드',na);
