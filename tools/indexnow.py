"""sitemap.txt 의 주소를 IndexNow(네이버·빙 등)에 알린다. 구글은 참여하지 않는다.
사용: python tools/indexnow.py
키 파일(<키>.txt)은 저장소 맨 위에 있어야 하고 푸시된 뒤에 실행한다.
"""
import glob, io, json, os, re, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://changho105-dotcom.github.io/permit-bridge/'
ENDPOINTS = ['https://searchadvisor.naver.com/indexnow', 'https://api.indexnow.org/indexnow']

keys = [os.path.basename(p)[:-4] for p in glob.glob(os.path.join(ROOT, '*.txt'))
        if re.fullmatch(r'[0-9a-f]{32}\.txt', os.path.basename(p))]
if len(keys) != 1:
    sys.exit('키 파일이 하나여야 합니다: %s' % keys)
key = keys[0]

with io.open(os.path.join(ROOT, 'sitemap.txt'), encoding='utf-8') as f:
    urls = [u.strip() for u in f if u.strip().startswith(BASE)]

live = urllib.request.urlopen(BASE + key + '.txt', timeout=30).read().decode().strip()
if live != key:
    sys.exit('올라간 키 파일이 다릅니다.')

body = json.dumps({'host': 'changho105-dotcom.github.io', 'key': key,
                   'keyLocation': BASE + key + '.txt', 'urlList': urls}).encode()
for ep in ENDPOINTS:
    req = urllib.request.Request(ep, data=body, headers={'Content-Type': 'application/json; charset=utf-8'})
    try:
        r = urllib.request.urlopen(req, timeout=60)
        print(ep, '->', r.status, len(urls), '개', r.read()[:200].decode('utf-8', 'ignore'))
    except urllib.error.HTTPError as e:
        print(ep, '-> 실패', e.code, e.read()[:300].decode('utf-8', 'ignore'))
