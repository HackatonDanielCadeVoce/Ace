# Low-fidelity wireframes (grayscale) for the current Minuano screens.
import json
def fill(tpl, **kw):
    for k, v in kw.items():
        tpl = tpl.replace('@@' + k + '@@', str(v))
    return tpl

INK, MID, LINE, FILL, FILL2, WHITE = '#2B2B2B', '#5E5E5E', '#9A9A9A', '#E3E3E3', '#F3F3F3', '#FFFFFF'
FONT = "'Balsamiq Sans', 'Comic Neue', system-ui, sans-serif"

def wpage(title, w, h, body):
    return fill('''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>@@title@@</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Balsamiq+Sans:wght@400;700&amp;display=swap" rel="stylesheet">
<style>
body{margin:0}
a{color:#2B2B2B}a:hover{color:#000000}
</style>
</helmet>
<div style="width: @@w@@px; height: @@h@@px; box-sizing: border-box; overflow: hidden; background: #FFFFFF; color: #2B2B2B; font-family: @@font@@; @@layout@@">
@@body@@
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='@@props@@'>
class Component extends DCLogic {
  renderVals() {
    return {};
  }
}
</script>
</body>
</html>
''', title=title, w=w, h=h, font=FONT, body=body,
        layout='display: flex; flex-direction: column' if w < 600 else 'display: flex',
        props=json.dumps({"$preview": {"width": w, "height": h}}))

# ---- primitives
def t(s, size=16, bold=False, color=INK, extra=''):
    return '<span style="font-size: %dpx; line-height: 1.3; font-weight: %d; color: %s%s">%s</span>' % (size, 700 if bold else 400, color, extra, s)

def h(s, size=20):
    return '<span style="font-size: %dpx; line-height: 1.2; font-weight: 700">%s</span>' % (size, s)

def bars(widths=(100, 85, 60), height=10, gap=8):
    return '<div style="flex: 1 1 auto; width: 100%%; min-width: 60px; display: flex; flex-direction: column; gap: %dpx">%s</div>' % (
        gap, ''.join('<span style="display: block; width: %d%%; height: %dpx; border-radius: 4px; background: %s"></span>' % (w, height, FILL) for w in widths))

def box(inner, pad=14, gap=10, direction='column', border='2px solid ' + LINE, bg=WHITE, extra='', radius=8):
    return ('<div style="box-sizing: border-box; padding: %dpx; border: %s; border-radius: %dpx; background: %s; display: flex; flex-direction: %s; gap: %dpx; min-width: 0%s">%s</div>'
            % (pad, border, radius, bg, direction, gap, extra, inner))

def row(*items, gap=12, align='center', justify='flex-start', wrap=True, extra=''):
    return ('<div style="display: flex; flex-wrap: %s; align-items: %s; justify-content: %s; gap: %dpx%s">%s</div>'
            % ('wrap' if wrap else 'nowrap', align, justify, gap, extra, ''.join(items)))

def col(*items, gap=12, extra=''):
    return '<div style="display: flex; flex-direction: column; gap: %dpx; min-width: 0%s">%s</div>' % (gap, extra, ''.join(items))

def grid(items, cols, gap=12, extra=''):
    return ('<div style="display: grid; grid-template-columns: repeat(%d, minmax(0, 1fr)); gap: %dpx%s">%s</div>' % (cols, gap, extra, ''.join(items)))

def btn(label, primary=False, h_=44, full=False, small=False):
    fs = 14 if small else 16
    style = ('background: %s; color: %s; border: 2px solid %s' % (MID, WHITE, MID)) if primary else ('background: %s; color: %s; border: 2px solid %s' % (WHITE, INK, INK))
    return ('<span style="box-sizing: border-box; min-height: %dpx; padding: 0 14px; border-radius: 6px; %s; display: %s; align-items: center; justify-content: center; font-size: %dpx; font-weight: 700; text-align: center">%s</span>'
            % (h_, style, 'flex' if full else 'inline-flex', fs, label))

def inp(label, ph='', h_=42, area=False):
    hh = 90 if area else h_
    return col(t(label, 14, True),
               '<span style="box-sizing: border-box; height: %dpx; padding: 10px 12px; border: 2px solid %s; border-radius: 6px; font-size: 14px; color: %s; display: block">%s</span>' % (hh, LINE, LINE, ph), gap=4)

def sel(label, value=''):
    return col(t(label, 14, True),
               '<span style="box-sizing: border-box; height: 42px; padding: 0 12px; border: 2px solid %s; border-radius: 6px; font-size: 14px; color: %s; display: flex; align-items: center; justify-content: space-between">%s<span>▾</span></span>' % (LINE, MID, value), gap=4)

def chip(label, on=False):
    return ('<span style="box-sizing: border-box; height: 32px; padding: 0 12px; border-radius: 999px; border: 2px solid %s; background: %s; color: %s; display: inline-flex; align-items: center; font-size: 14px; font-weight: 700; white-space: nowrap">%s</span>'
            % (INK if on else LINE, MID if on else WHITE, WHITE if on else INK, label))

def radio(label, on=False, square=False):
    r = '3px' if square else '999px'
    dot = ('<span style="width: 10px; height: 10px; border-radius: %s; background: %s"></span>' % (r, INK)) if on else ''
    return ('<span style="display: flex; align-items: center; gap: 10px; font-size: 15px"><span style="flex-shrink: 0; width: 20px; height: 20px; box-sizing: border-box; border: 2px solid %s; border-radius: %s; display: flex; align-items: center; justify-content: center">%s</span>%s</span>'
            % (INK, r, dot, label))

def ph(label, w='100%', h_=120, extra=''):
    return ('<div style="position: relative; width: %s; height: %spx; box-sizing: border-box; border: 2px solid %s; border-radius: 6px; background: %s; overflow: hidden; flex-shrink: 0%s">'
            '<svg width="100%%" height="100%%" preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true" style="position: absolute; inset: 0"><line x1="0" y1="0" x2="100" y2="100" stroke="%s" stroke-width="0.6" vector-effect="non-scaling-stroke"></line><line x1="100" y1="0" x2="0" y2="100" stroke="%s" stroke-width="0.6" vector-effect="non-scaling-stroke"></line></svg>'
            '<span style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center"><span style="background: %s; padding: 4px 10px; border-radius: 4px; font-size: 14px; font-weight: 700; color: %s">%s</span></span></div>'
            % (w, h_, LINE, FILL2, extra, LINE, LINE, WHITE, MID, label))

def icon(size=24):
    return '<span style="flex-shrink: 0; width: %dpx; height: %dpx; border-radius: 999px; background: %s; box-sizing: border-box"></span>' % (size, size, LINE)

def table(headers, nrows=5, widths=None):
    widths = widths or [70] * len(headers)
    th = ''.join('<div style="padding: 10px; font-size: 14px; font-weight: 700; border-bottom: 2px solid %s">%s</div>' % (LINE, hd) for hd in headers)
    cells = ''
    for r in range(nrows):
        for i, _ in enumerate(headers):
            w = widths[i] - (r * 7 + i * 11) % 30
            cells += '<div style="padding: 12px 10px; border-bottom: 1px solid %s"><span style="display: block; width: %d%%; height: 10px; border-radius: 4px; background: %s"></span></div>' % (FILL, max(w, 25), FILL)
    return '<div style="display: grid; grid-template-columns: repeat(%d, minmax(0, 1fr))">%s%s</div>' % (len(headers), th, cells)

def tabs(labels, active=0):
    out = ''.join('<span style="padding: 10px 14px; font-size: 15px; font-weight: 700; border-bottom: %s; margin-bottom: -2px; color: %s">%s</span>'
                  % ('4px solid ' + INK if i == active else '4px solid transparent', INK if i == active else MID, l) for i, l in enumerate(labels))
    return '<div style="display: flex; flex-wrap: wrap; border-bottom: 2px solid %s">%s</div>' % (LINE, out)

def metric(label):
    return box(col(t(label, 14, color=MID), t('000', 26, True), bars((60,), 8)), pad=12, gap=6)

def note(n):
    """numbered annotation marker"""
    return '<span style="flex-shrink: 0; width: 22px; height: 22px; border-radius: 999px; background: %s; color: %s; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center">%s</span>' % (INK, WHITE, n)

def card(title, inner, right='', pad=16):
    return box(row(h(title, 18), right, justify='space-between') + inner, pad=pad, gap=12)

# ---- mobile chrome
def m_head(title=None, back=False, step=None):
    if title is None:
        left = row('<span style="width: 96px; height: 22px; border: 2px solid %s; border-radius: 4px; font-size: 11px; display: flex; align-items: center; justify-content: center; color: %s">logo Minuano</span>' % (LINE, MID), t('Defesa Civil de Pelotas', 13, color=MID), gap=8, wrap=False)
        return ('<header style="flex-shrink: 0; height: 64px; box-sizing: border-box; padding: 0 12px 0 16px; border-bottom: 2px solid %s; display: flex; align-items: center; justify-content: space-between; gap: 8px">%s%s</header>'
                % (LINE, left, btn('☎ 199', h_=40)))
    s = '' if not step else t('Etapa %d de %d' % step, 13, color=MID)
    bar = '' if not step else '<div style="height: 6px; background: %s"><div style="width: %d%%; height: 6px; background: %s"></div></div>' % (FILL, round(100 * step[0] / step[1]), MID)
    return ('<header style="flex-shrink: 0; border-bottom: 2px solid %s"><div style="height: 56px; box-sizing: border-box; padding: 0 16px 0 8px; display: flex; align-items: center; gap: 8px">%s%s%s</div>%s</header>'
            % (LINE, t('‹' if back else '', 28, True), h(title, 19).replace('font-weight: 700"', 'font-weight: 700; flex: 1"'), s, bar))

def m_nav(active):
    items = ['Início', 'Mapa', 'Meus pedidos']
    cells = ''.join('<span style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 13px; font-weight: 700; color: %s; %s">%s%s</span>'
                    % (INK if i == active else MID, ('border-top: 4px solid ' + INK + '; margin-top: -2px') if i == active else '', icon(22), l) for i, l in enumerate(items))
    return '<nav style="flex-shrink: 0; height: 68px; border-top: 2px solid %s; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr))">%s</nav>' % (LINE, cells)

def m_main(*items, gap=14):
    return '<main style="flex: 1; min-height: 0; box-sizing: border-box; padding: 16px; display: flex; flex-direction: column; gap: %dpx">%s</main>' % (gap, ''.join(items))

def m_bottom(*items, cols=2):
    return '<div style="flex-shrink: 0; box-sizing: border-box; padding: 12px 16px 16px; border-top: 2px solid %s; display: grid; grid-template-columns: repeat(%d, minmax(0, 1fr)); gap: 10px">%s</div>' % (LINE, cols, ''.join(items))

def list_rows(items):
    rows = ''
    for i, (title, meta) in enumerate(items):
        bb = '' if i == len(items) - 1 else 'border-bottom: 1px solid %s;' % LINE
        rows += '<div style="min-height: 58px; box-sizing: border-box; padding: 8px 12px; %s display: flex; align-items: center; gap: 12px">%s%s%s</div>' % (bb, icon(24), col(t(title, 16, True), t(meta, 13, color=MID), gap=2, extra='; flex: 1'), t('›', 22, True, MID))
    return '<div style="border: 2px solid %s; border-radius: 8px">%s</div>' % (LINE, rows)

# ---- web chrome
NAV = [('Administração', ['Cadastrar']), ('Visão geral', ['Painel']),
       ('Desastres naturais', ['Mapa e previsão', 'Alertas', 'Abrigos', 'Relatos do WhatsApp', 'Entregas de recursos', 'Estoque de materiais', 'Mapeamento de danos']),
       ('Desastres individuais', ['Protocolos e laudos'])]

def w_side(active):
    out = '<div style="display: flex; flex-direction: column; gap: 4px; padding: 0 4px 12px"><span style="width: 128px; height: 26px; border: 2px solid %s; border-radius: 4px; font-size: 12px; display: flex; align-items: center; justify-content: center; color: %s">logo Minuano</span>%s</div>' % (LINE, MID, t('Defesa Civil de Pelotas', 13, color=MID))
    for sec, items in NAV:
        out += t(sec, 13, True, MID, '; padding: 12px 8px 4px; display: block')
        for it in items:
            on = it == active
            out += '<div style="height: 38px; padding: 0 10px; border-radius: 6px; display: flex; align-items: center; gap: 10px; font-size: 15px; %s">%s%s</div>' % ('background: %s; color: %s; font-weight: 700;' % (MID, WHITE) if on else '', icon(18), it)
    out += '<div style="margin-top: auto; padding: 12px 8px 0; border-top: 1px solid %s; display: flex; flex-direction: column; gap: 4px">%s%s</div>' % (LINE, t('Nome do operador', 14, True), t('Sair', 14, color=MID))
    return '<aside style="width: 248px; flex-shrink: 0; box-sizing: border-box; padding: 20px 12px; border-right: 2px solid %s; background: %s; display: flex; flex-direction: column">%s</aside>' % (LINE, FILL2, out)

def w_content(*items, gap=20):
    return '<div style="flex: 1; min-width: 0; box-sizing: border-box; padding: 24px 28px; display: flex; flex-direction: column; gap: %dpx">%s</div>' % (gap, ''.join(items))

def w_header(title, sub, actions=''):
    return row(col(h(title, 28), t(sub, 15, color=MID), gap=4), row(actions, gap=10), justify='space-between', align='flex-end')
