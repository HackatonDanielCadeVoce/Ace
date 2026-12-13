import os
import json, os
from playwright.sync_api import sync_playwright
OUT = os.path.abspath(os.environ.get('WF_OUT', 'saida')); os.makedirs(OUT + '/png', exist_ok=True); os.makedirs(OUT + '/pdf', exist_ok=True)
idx = json.load(open(OUT + '/index.json')); sizes = {}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for k, title, w, h in idx:
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.goto('file://%s/html/%s.html' % (OUT, k)); pg.wait_for_timeout(150)
        if k.startswith('W') and k not in ('W00',):
            nh = pg.evaluate('''() => { const f=document.body.firstElementChild; const c=f.lastElementChild;
                const b=[...c.querySelectorAll('*')].reduce((m,e)=>Math.max(m,e.getBoundingClientRect().bottom),0);
                const h=Math.max(900, Math.ceil(b+32)); f.style.height=h+'px'; return h }''')
            h = nh; pg.set_viewport_size({'width': w, 'height': h}); sizes[k] = h
        # overflow check: content taller than frame?
        over = pg.evaluate("() => { const f=document.body.firstElementChild; return [...f.querySelectorAll('*')].reduce((m,e)=>Math.max(m,e.getBoundingClientRect().bottom),0) - f.getBoundingClientRect().bottom }")
        if over > 1: print(k, 'overflow', round(over))
        pg.screenshot(path=f'{OUT}/png/{k}.png', full_page=False)
        kind = 'Mobile · 390 px' if k.startswith('M') else 'Web · 1440 px'
        pg.evaluate('''([t, kind]) => { const f=document.body.firstElementChild; f.style.outline='2px solid #9A9A9A';
            document.body.style.cssText='margin:0;padding:24px 32px 32px;background:#F3F3F3;font-family:"Balsamiq Sans",sans-serif;color:#2B2B2B';
            const m=kind.startsWith('Mobile'); const hd=document.createElement('div'); hd.style.cssText='height:'+(m?56:40)+'px;display:flex;flex-direction:'+(m?'column':'row')+';align-items:baseline;gap:'+(m?2:16)+'px';
            hd.innerHTML='<b style="font-size:22px">'+t+'</b><span style="font-size:15px;color:#5E5E5E">'+kind+(kind.startsWith('Mobile')?' · wireframe':' · NEXO / Minuano · wireframe de baixa fidelidade')+'</span>';
            document.body.insertBefore(hd, f) }''', [title, kind])
        pg.pdf(path=f'{OUT}/pdf/{k}.pdf', width=f'{w+64}px', height=f'{h+(112 if k.startswith("M") else 96)}px', print_background=True, margin={'top':'0','bottom':'0','left':'0','right':'0'}, page_ranges='1')
        pg.close()
    b.close()
json.dump([(k,t,w,sizes.get(k,h)) for k,t,w,h in idx], open(OUT+'/index.json','w'), ensure_ascii=False); print(sizes)
