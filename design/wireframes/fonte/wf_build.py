import os, re, sys, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wf_screens import M, W
OUT = os.path.abspath(os.environ.get('WF_OUT', 'saida')); os.makedirs(OUT + '/html', exist_ok=True)
F = os.environ.get('WF_FONTES', 'fontes') + '/balsamiq-sans-latin-%d-normal.woff2'
ff = ''.join("@font-face{font-family:'Balsamiq Sans';font-weight:%d;src:url(data:font/woff2;base64,%s) format('woff2')}" % (w, base64.b64encode(open(F % w, 'rb').read()).decode()) for w in (400, 700))
def plain(html):
    body = re.search(r'<x-dc>(.*)</x-dc>', html, re.S).group(1)
    style = re.search(r'<style>(.*?)</style>', body, re.S).group(1)
    body = re.sub(r'<helmet>.*?</helmet>', '', body, flags=re.S)
    title = re.search(r'<title>(.*?)</title>', html).group(1)
    return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>%s</title><style>%s%s</style></head><body>%s</body></html>' % (title, ff, style, body)
items = [(k, v) for k, v in sorted(M.items())] + [(k, v) for k, v in sorted(W.items())]
for k, v in items:
    open(f'{OUT}/html/{k}.html', 'w').write(plain(v['html']))
import json; json.dump([(k, v['title'], v['w'], v['h']) for k, v in items], open(OUT + '/index.json', 'w'), ensure_ascii=False)
print(len(items))
