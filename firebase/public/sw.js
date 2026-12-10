// 프로호구 매니저 서비스 워커: 카드 데이터·기본 사진 캐시(미리 받기). 빌드 때 2c301a5b50가 cards.json 해시로 바뀜
// cards.json은 버전(해시)별 캐시: 데이터가 바뀌면 새 버전만 받고 옛 버전 캐시는 지움
// 기본 사진(img/, 위키미디어 공용)은 파일명이 내용 기준이라 캐시 우선. 직접 올린 사진(data: URL)은 건드리지 않음
const VER='2c301a5b50',DATA='phm-data-'+VER,IMG='phm-img';
// 2026-12-10 SJ(업데이트 후 공지가 뜰 때 폰 먹통): 설치 때 카드 파일을 따로 받지 않음. 페이지가 같은 파일을 동시에 받아서 4MB를 두 번 받았음 → 페이지 요청을 아래 cacheFirst가 캐시에 넣음
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('phm-data-')&&k!==DATA)await caches.delete(k);await self.clients.claim()})()));
async function cacheFirst(n,r,key){const c=await caches.open(n),h=await c.match(key||r);if(h)return h;const res=await fetch(r);if(res.ok||res.type==='opaque')c.put(key||r,res.clone()).catch(()=>{});return res}
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  // 2026-11-30: 요청한 버전 그대로만 캐시(예전엔 cards.json 요청에 워커 자기 버전을 돌려줘 새 화면이 옛 데이터를 받음)
  if(u.origin===location.origin&&/\/cards\.[0-9a-f]+\.json$/.test(u.pathname)){e.respondWith(u.pathname.endsWith('/cards.'+VER+'.json')?cacheFirst(DATA,r):fetch(r));return}
  if((u.origin===location.origin&&u.pathname.includes('/img/'))||u.hostname==='commons.wikimedia.org'||u.hostname==='upload.wikimedia.org')e.respondWith(cacheFirst(IMG,r).catch(()=>fetch(r)))});
