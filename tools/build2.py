import shutil
# usage: python3 -I tools/build2.py <game_dir>/  [fb]
import sys,os
d=sys.argv[1];fbm=len(sys.argv)>2 and sys.argv[2]=='fb'
s=open(d+'src/shell2.html').read()
ui=open(d+'src/ui2.js').read().replace('/*NOTICES*/',open(d+'src/notices.js').read() if os.path.exists(d+'src/notices.js') else 'const NOTICES=[];').replace('/*MODES*/',open(d+'src/modes.js').read()).replace('/*ONLINE*/',open(d+'src/online.js').read())
s=s.replace('/*CORE*/',open(d+'src/core2.js').read()).replace('/*ECON*/',open(d+'src/econ.js').read()).replace('/*UI*/',ui)
out=d+'v2/index.html'
if fbm:
  s=s.replace('</body>',open(d+'src/fb-loader.html').read()+'</body>')
  # Firebase 모듈 미리 연결·미리 받기(폰 로그인 대기 줄이기, 2026-11-30)
  import re as _re
  _v=_re.search(r"const V='([^']+)'",open(d+'src/fb-loader.html').read())
  if _v:
    _b='https://www.gstatic.com/firebasejs/%s/'%_v.group(1)
    s=s.replace('<head>','<head><link rel="preconnect" href="https://www.gstatic.com" crossorigin><link rel="preconnect" href="https://firestore.googleapis.com" crossorigin>'+''.join('<link rel="modulepreload" href="%s%s">'%(_b,f) for f in ('firebase-app.js','firebase-auth.js','firebase-firestore.js')),1)
  out=d+'firebase/public/index.html';os.makedirs(os.path.dirname(out),exist_ok=True)
import hashlib
od=os.path.dirname(out)+'/'
if os.path.exists(od+'cards.json'):
  # 배포용 cards.json 가볍게(2026-11-30): 게임에서 안 쓰는 r0·o0·rq(도구용 원본값) 빼고 공백 없이. 원본 data/cards.json은 그대로
  import json
  _t=open(od+'cards.json',encoding='utf-8').read()
  if '"r0"' in _t or '"rq"' in _t or '"o0"' in _t or ', "' in _t[:2000]:
    _d=json.loads(_t)
    for _c in _d.get('cards',[]):
      for _k in ('r0','o0','rq'):_c.pop(_k,None)
    open(od+'cards.json','w',encoding='utf-8').write(json.dumps(_d,ensure_ascii=False,separators=(',',':')))
  # 2026-12-09 폰 로딩 속도: 카드 파생값(보이는 능력치·OVR·km/h·타순 등, core2.loadCards 결과)을 빌드 때 미리 계산해 배포 파일로(tools/precards.js).
  # 폰은 core2.loadPre로 계산 없이 채움. precards가 결과가 loadCards와 똑같은지 확인하고 다르면 빌드 중단. 원본 cards.json은 그대로(도구·시뮬용)
  import subprocess,tempfile
  _pre=tempfile.mktemp(suffix='.json')
  subprocess.run(['node',d+'tools/precards.js',d+'src/core2.js',od+'cards.json',_pre],check=True)
  _pb=open(_pre,'rb').read();os.remove(_pre)
  h=hashlib.md5(_pb).hexdigest()[:10]
  assert s.count("fetch('cards.json')")==1
  # 버전 이름 파일(2026-11-30): 예전 서비스 워커는 cards.json 요청에 자기 버전 캐시(옛 데이터)를 돌려줘서, 새 코드가 옛 카드 목록으로 돌며 새 EX 등을 지웠음 → 해시 이름 파일을 따로 두고 그걸 받음(옛 워커가 가로채지 않음)
  import glob
  for _f in sorted(glob.glob(od+'cards.*.json'),key=os.path.getmtime)[:-3]:os.remove(_f) # 직전 버전 몇 개는 남김: 옛 화면(캐시된 index)이 자기 버전 파일을 받을 수 있게
  open(od+'cards.%s.json'%h,'wb').write(_pb)
  s=s.replace("fetch('cards.json')","fetch('cards.%s.json')"%h)
  # 카드 데이터 미리 받기: HTML·스크립트를 읽는 동안 cards.json을 동시에 받음(폰 시작 속도, 2026-11-30)
  s=s.replace('<head>','<head><link rel="preload" href="cards.%s.json" as="fetch" crossorigin="anonymous">'%h,1)
  # 서비스 워커: fb·v2(GitHub Pages) 둘 다 (홈 화면 앱 설치에 필요)
  open(od+'sw.js','w').write(open(d+'src/sw.js').read().replace('__VER__',h))
  s=s.replace('</body>',"<script>if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').catch(()=>{})</script></body>")
# 홈 화면 앱(PWA): 매니페스트·아이콘 복사
import shutil
if os.path.isdir(d+'src/pwa'):
  for f in os.listdir(d+'src/pwa'):shutil.copy(d+'src/pwa/'+f,od+f)
if "const BUILD='__BUILD__'" in s:s=s.replace("const BUILD='__BUILD__'","const BUILD='%s'"%hashlib.md5(s.encode()).hexdigest()[:10])  # 새 버전 확인용
open(out,'w').write(s)
print('wrote',out)
