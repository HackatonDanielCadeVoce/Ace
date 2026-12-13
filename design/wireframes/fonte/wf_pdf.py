import os
import json, base64
from playwright.sync_api import sync_playwright
from pypdf import PdfWriter, PdfReader
OUT = os.path.abspath(os.environ.get('WF_OUT', 'saida'))
idx = json.load(open(OUT + '/index.json'))
F = os.environ.get('WF_FONTES', 'fontes') + '/balsamiq-sans-latin-%d-normal.woff2'
ff = ''.join("@font-face{font-family:'B';font-weight:%d;src:url(data:font/woff2;base64,%s)}" % (w, base64.b64encode(open(F % w,'rb').read()).decode()) for w in (400,700))
mob = [x for x in idx if x[0].startswith('M')]; web = [x for x in idx if x[0].startswith('W')]
li = lambda xs, off: ''.join('<li><span>%s</span><span class="pg">p. %d</span></li>' % (t, off+i) for i,(k,t,w,h) in enumerate(xs))
html = f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>{ff}
body{{margin:0;font-family:B,sans-serif;color:#2B2B2B}} .p{{width:1504px;height:996px;box-sizing:border-box;padding:64px 72px;display:flex;gap:64px}}
h1{{font-size:44px;margin:0 0 8px}} .sub{{font-size:20px;color:#5E5E5E;margin:0 0 32px}} h2{{font-size:22px;margin:0 0 12px}}
ul{{list-style:none;margin:0;padding:0;font-size:17px}} li{{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #D0D0D0}} .pg{{color:#5E5E5E}}
.n{{font-size:16px;color:#5E5E5E;line-height:1.5;margin-top:28px;max-width:560px}} .c{{flex:1}}
</style></head><body><div class="p"><div class="c"><h1>Minuano · Wireframes</h1><p class="sub">Baixa fidelidade · Defesa Civil de Pelotas<br>Hackapel 2026 · Equipe Pastel de Belém · 13/12/2026</p>
<h2>App da população (mobile, 390 px)</h2><ul>{li(mob, 2)}</ul>
<p class="n">Cinza de propósito: mostra estrutura, hierarquia e fluxo, não cor nem marca. Retângulos com X são imagens ou mapas; barras cinza são texto; círculos são ícones; números pretos marcam passos ou itens em ordem. Telas baseadas no código da branch main em 13/12.</p></div>
<div class="c"><h2>Sistema web da Defesa Civil (1440 px)</h2><ul>{li(web, 2+len(mob))}</ul>
<h2 style="margin-top:28px">Fluxos principais</h2><ul style="font-size:16px">
<li>Alerta: M01 → M02 → abrigo no M03</li><li>Laudo: M01 → M05 → M06 → M07 → M08 → M09</li><li>Entrar: M10 → M11 (opcional)</li><li>Entrega: W05 gera códigos → M12 → M13</li><li>Relato: WhatsApp → W04 → W05 ou W07/W08</li><li>Alerta oficial: W03 → app (M01/M02) e W12</li></ul></div></div></body></html>'''
open(OUT+'/capa.html','w').write(html)
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(); pg.goto('file://'+OUT+'/capa.html'); pg.wait_for_timeout(200)
    pg.pdf(path=OUT+'/capa.pdf', width='1504px', height='996px', print_background=True, margin={'top':'0','bottom':'0','left':'0','right':'0'}, page_ranges='1'); b.close()
w = PdfWriter()
for f in ['capa'] + ['pdf/'+k for k,*_ in idx]: w.append(PdfReader(f'{OUT}/{f}.pdf'))
w.add_metadata({'/Title': 'Minuano · Wireframes de baixa fidelidade', '/Author': 'Equipe Pastel de Belém'})
w.write(OUT+'/Minuano-wireframes.pdf'); print(len(w.pages))
