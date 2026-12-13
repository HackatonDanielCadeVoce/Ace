import os
# Screen definitions for the low-fidelity wireframes (mobile + web), matching the app on main (Minuano).
from wf import *

MW = 390
# ---------------------------------------------------------------- MOBILE
M = {}

def mobile(key, title, h_, body):
    M[key] = dict(title=title, w=MW, h=h_, html=wpage(title, MW, h_, body))

act = [('Realizar entrega', 'Código recebido pelo WhatsApp'), ('Mapa de riscos e abrigos', 'Áreas de risco, abrigos, ventos'),
       ('Relatar perda ou dano', 'Pelo WhatsApp da Defesa Civil'), ('Pedir laudo da moradia', 'Para programas habitacionais'),
       ('Central de Libras', 'WhatsApp · abre em outra janela'), ('Acompanhar meus pedidos', '1 pedido em andamento')]
mobile('M01', 'M01 · Início', 1060, m_head() + m_main(
    h('Início', 24),
    box(row(icon(28), col(t('Nível do alerta', 13, True, MID), h('Título do alerta ativo', 18), bars((100, 70)), t('Veja o que fazer ›', 15, True), gap=6, extra='; flex: 1'), align='flex-start', wrap=False), border='3px solid ' + INK, bg=FILL2),
    box(row(ph('ícone tempo', '64px', 64), col(t('Condições do tempo agora', 15, True), t('Temperatura · vento · chuva', 13, color=MID), bars((80,), 8), gap=4, extra='; flex: 1'), wrap=False)),
    list_rows(act),
    box(col(btn('Entrar com gov.br', full=True), t('Opcional · agiliza seus pedidos e o Cadastro Único', 13, color=MID, extra='; text-align: center'), gap=8)),
    row(t('Tema', 14, True), chip('Claro', True), chip('Escuro'), chip('Alto contraste'), gap=8),
) + m_nav(0))

steps3 = ''.join(row(note(i + 1), bars((100, 70), 9), gap=10, wrap=False, align='flex-start', extra='; flex: 1') for i in range(3))
mobile('M02', 'M02 · Alerta', 1560, m_head('Alerta', back=True) + m_main(
    box(row(icon(28), col(t('Nível: Atenção', 15, True), t('Defesa Civil de Pelotas · emitido às 00h00', 13, color=MID), gap=2), wrap=False), bg=FILL, border='2px solid ' + MID),
    h('Título do alerta (o risco)', 22), bars((100, 95, 60)),
    t('Onde: bairros · Até: horário', 15, True),
    box(col(h('O que fazer agora', 18), col(*[row(note(i + 1), bars((100, 70), 9), gap=10, wrap=False, align='flex-start') for i in range(3)], gap=12), gap=12)),
    t('A previsão pode mudar. Próxima atualização às 00h00.', 14, color=MID),
    grid([btn('Avisar a família', full=True), btn('Aviso oficial', full=True)], 2, gap=10),
    box(col(t('Receba alertas sem internet (SMS 40199)', 15, True), bars((100, 60), 8), btn('Receber notificação', full=True), gap=8)),
    box(col(t('Precisa de ajuda agora?', 15, True), grid([btn('☎ 199 Defesa Civil', True, 52, True), btn('☎ 193 Bombeiros', True, 52, True)], 2, gap=10), gap=8)),
    h('Se precisar sair de casa', 18),
    box(col(ph('foto do abrigo', h_=150), t('Nome do abrigo mais próximo', 16, True), t('Endereço · bairro · 0,0 km', 13, color=MID),
            col(row(t('Capacidade', 14, True), t('00 vagas livres', 14, True), justify='space-between'), '<div style="height: 10px; border: 2px solid %s; border-radius: 6px"><div style="width: 62%%; height: 6px; background: %s"></div></div>' % (LINE, MID), t('00 de 00 ocupadas · atualizado às 00h00', 13, color=MID), gap=6),
            grid([btn('Como chegar', full=True, small=True), btn('Ver no mapa', full=True, small=True)], 2, gap=8), gap=10)),
    box(col(t('Guia de proteção (tirinha)', 15, True), ph('ilustração do guia', h_=110), gap=8)),
) + m_nav(0))

mobile('M03', 'M03 · Mapa', 1120, m_head('Mapa de riscos e abrigos') + m_main(
    col(t('O que ver no mapa', 14, True), grid([chip('Áreas de risco', True), chip('Abrigos'), chip('Ventos fortes')], 3, gap=6), gap=6),
    row(t('Tipo de mapa', 14, True), chip('Ruas', True), chip('Satélite'), gap=8),
    ph('mapa (OpenStreetMap + camadas)', h_=360),
    row(chip('Todos (00)', True), chip('Muito alto (00)'), chip('Alto (00)'), gap=6),
    box(col(t('Legenda', 14, True), row(*[row('<span style="width: 18px; height: 12px; border: 2px solid %s; background: %s"></span>' % (INK, c), t(l, 13), gap=6, wrap=False) for c, l in [(MID, 'Risco muito alto'), (FILL, 'Atenção prioritária'), (WHITE, 'Abrigo')]], gap=12), gap=6), pad=10),
    box(col(t('Setor selecionado', 13, True, MID), h('Nome do setor', 18), t('Sistema · pico: meses · máx. 00 cm', 13, color=MID), bars((100, 70), 8), t('Abrigo mais próximo: nome · 0,0 km', 14, True), grid([btn('Guia de proteção', full=True, small=True), btn('Ver ventos fortes', full=True, small=True)], 2, gap=8), gap=8)),
) + m_nav(1))

mobile('M04', 'M04 · Relatar perda', 844, m_head('Relatar perda ou dano', back=True) + m_main(
    h('O relato é feito pelo WhatsApp da Defesa Civil', 20), bars((100, 90, 50)),
    box(col(t('Tenha em mãos', 16, True), *[radio(x, square=True) for x in ['Endereço ou localização', 'Quantas pessoas moram na casa', 'Idosos, pessoas com deficiência', 'CPF e telefone', 'Fotos da perda']], gap=10)),
    box(row(icon(20), t('Seus dados são usados só para o atendimento. Podem ser consultados no CadÚnico.', 13, color=MID, extra='; flex: 1'), wrap=False, align='flex-start'), bg=FILL2),
    btn('Abrir o WhatsApp da Defesa Civil', True, 52, True),
    t('Sem internet? Ligue 199 ou 193.', 14, color=MID, extra='; text-align: center'),
) + m_nav(0))

mobile('M05', 'M05 · Laudo 1/3 · Moradia', 980, m_head('Pedir laudo', back=True, step=(1, 3)) + m_main(
    bars((100, 80)),
    col(t('Qual é a situação da sua moradia?', 16, True), *[box(radio(x, i == 0), pad=12) for i, x in enumerate(['Risco de desabamento ou deslizamento', 'Área que alaga com frequência', 'Ocupação irregular', 'Outra situação de risco'])], gap=8),
    row(col(inp('CEP', '00000-000'), extra='; flex: 1'), btn('Buscar CEP', small=True), align='flex-end', wrap=False),
    inp('Rua e número'), inp('Bairro'),
    btn('◎ Usar a localização do celular', full=True),
) + m_bottom(btn('Voltar', full=True), btn('Continuar', True, full=True)))

mobile('M06', 'M06 · Laudo 2/3 · Seus dados', 980, m_head('Pedir laudo', back=True, step=(2, 3)) + m_main(
    h('Seus dados', 20),
    box(row(icon(20), t('Preenchido pelo gov.br (se você entrou)', 13, color=MID), wrap=False), bg=FILL2, pad=10),
    inp('Nome completo'), inp('CPF'), inp('Telefone (WhatsApp)', 'Avisamos cada etapa por aqui.'), inp('Pessoas na moradia', '0'),
    col(t('Fotos da moradia (opcional, até 3)', 15, True), row(ph('foto 1', '100px', 100), ph('foto 2', '100px', 100), '<span style="width: 100px; height: 100px; box-sizing: border-box; border: 2px dashed %s; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-size: 28px; color: %s">+</span>' % (LINE, MID), gap=10), gap=8),
) + m_bottom(btn('Voltar', full=True), btn('Continuar', True, full=True)))

mobile('M07', 'M07 · Laudo 3/3 · Confira', 900, m_head('Pedir laudo', back=True, step=(3, 3)) + m_main(
    h('Confira antes de enviar', 20),
    '<div style="border: 2px solid %s; border-radius: 8px">%s</div>' % (LINE, ''.join('<div style="padding: 12px; %s display: flex; align-items: center; gap: 10px">%s%s</div>' % ('' if i == 5 else 'border-bottom: 1px solid %s;' % LINE, col(t(k, 13, True, MID), bars((80,), 9), gap=4, extra='; flex: 1'), t('Alterar', 14, True)) for i, k in enumerate(['Situação', 'Endereço', 'Responsável', 'Contato', 'Pessoas na moradia', 'Fotos']))),
    box(row(icon(20), t('Sem internet, o pedido fica salvo no celular e é enviado sozinho.', 13, color=MID, extra='; flex: 1'), wrap=False, align='flex-start'), bg=FILL2),
) + m_bottom(btn('Voltar', full=True), btn('Enviar pedido', True, full=True)))

mobile('M08', 'M08 · Pedido enviado', 844, m_head('Pedido enviado', back=True) + m_main(
    '<div style="height: 24px"></div>',
    '<span style="align-self: center; width: 72px; height: 72px; border-radius: 999px; border: 3px solid %s; display: flex; align-items: center; justify-content: center; font-size: 34px">✓</span>' % INK,
    h('Pedido enviado', 24).replace('font-weight: 700"', 'font-weight: 700; text-align: center"'),
    t('Protocolo LAU-0000-000', 18, True, extra='; text-align: center'),
    bars((100, 80, 50)),
    box(col(t('Próximos passos', 16, True), *[row(note(i + 1), t(s, 14), gap=10, wrap=False) for i, s in enumerate(['Análise do pedido', 'Vistoria na moradia', 'Laudo emitido'])], gap=10)),
    btn('Ver meus pedidos', True, full=True), btn('Voltar ao início', full=True),
) + m_nav(2))

tl = ''.join(row('<span style="width: 22px; height: 22px; border-radius: 999px; border: 2px solid %s; background: %s; flex-shrink: 0"></span>' % (INK, MID if i < 2 else WHITE), col(t(s, 15, True), t('dd/mm · 00h00' if i < 2 else 'aguardando', 13, color=MID), gap=2), gap=12, wrap=False) for i, s in enumerate(['Pedido recebido', 'Em análise', 'Vistoria na moradia', 'Laudo emitido']))
mobile('M09', 'M09 · Meus pedidos', 960, m_head('Meus pedidos') + m_main(
    box(col(t('Laudo da moradia', 13, True, MID), h('Laudo da moradia', 18), t('LAU-0000-000 · bairro', 13, color=MID), '<div style="display: flex; flex-direction: column; gap: 14px; padding: 6px 0">%s</div>' % tl, btn('Falar com a Defesa Civil sobre este pedido', full=True, small=True), gap=10)),
    h('Pedidos anteriores', 18),
    list_rows([('Laudo da moradia', 'LAU-0000-000 · dd/mm'), ('Laudo da moradia', 'LAU-0000-000 · dd/mm')]),
) + m_nav(2))

mobile('M10', 'M10 · Entrar com gov.br', 844, m_head('Entrar', back=True) + m_main(
    h('Entrar é opcional', 22), t('Alertas, mapa e abrigos funcionam sem cadastro. Entrar ajuda a Defesa Civil a atender você mais rápido.', 15, color=MID),
    box(col(*[row(note(i + 1), t(s, 14, extra='; flex: 1'), wrap=False, align='flex-start') for i, s in enumerate(['Seus dados vêm preenchidos nos pedidos', 'Acompanhe pedidos em qualquer celular', 'Opção de vincular o Cadastro Único'])], gap=10)),
    btn('Entrar com gov.br', True, 52, True),
    t('Você entra no site gov.br com CPF e senha. O Minuano não vê sua senha.', 13, color=MID, extra='; text-align: center'),
    t('Continuar sem entrar', 15, True, extra='; text-align: center; text-decoration: underline'),
) + m_nav(0))

mobile('M11', 'M11 · Cadastro Único', 900, m_head('Cadastro Único', back=True) + m_main(
    h('Olá, Nome. Quer vincular seu Cadastro Único?', 20), bars((100, 85)),
    box(col(t('O que será consultado', 16, True), *[radio(x, square=True) for x in ['Composição da família', 'Renda e benefícios', 'Endereço cadastrado', 'Pessoas com deficiência e idosos']], gap=10)),
    box(row(icon(20), t('Usado só no atendimento da Defesa Civil. Você pode cancelar quando quiser.', 13, color=MID, extra='; flex: 1'), wrap=False, align='flex-start'), bg=FILL2),
    box(radio('Autorizo a consulta ao meu Cadastro Único.', True, True), pad=12),
    t('Não tem Cadastro Único? Saiba como fazer ↗', 14, True, extra='; text-decoration: underline'),
) + m_bottom(btn('Agora não', full=True), btn('Autorizar', True, full=True)))

mobile('M12', 'M12 · Realizar entrega', 844, m_head('Realizar entrega', back=True) + m_main(
    h('Realizar entrega', 20), t('Para trabalhadores e voluntários que receberam um código da Defesa Civil.', 15, color=MID),
    box(col(inp('Código da remessa recebido pelo WhatsApp', 'EX: AB12CD'), btn('Acessar entrega', True, full=True), gap=12)),
    box(row(icon(20), t('Sem conexão, as ações são liberadas quando a internet voltar.', 13, color=MID, extra='; flex: 1'), wrap=False, align='flex-start'), bg=FILL2),
    h('Entregas vinculadas neste aparelho', 16), list_rows([('PRT-0000 · Entrega a caminho', 'Previsão dd/mm 00h00'), ('PRT-0000 · Entrega concluída', 'dd/mm')]),
) + m_nav(0))

mobile('M13', 'M13 · Entrega em andamento', 1000, m_head('Realizar entrega', back=True) + m_main(
    box(col(t('PRT-0000-000', 14, True, MID), h('Entrega a caminho', 20), t('Previsão: dd/mm 00h00', 14),
            *[row(t(k, 14, True), bars((70,), 9), gap=8, wrap=False, extra='; flex: 1') for k in ['Destino', 'Recebedor', 'Retirada']],
            col(t('Itens', 14, True), *[row('•', bars((60,), 9), gap=8, wrap=False) for _ in range(3)], gap=6), gap=10)),
    inp('Confirmação do recebimento', 'Nome de quem recebeu e observações', area=True),
    box(radio('Confirmo que todos os materiais foram recebidos.', True, True), pad=12),
    btn('Concluir entrega', True, 52, True), btn('Informar problema', full=True),
    col(t('Andamento', 15, True), *[row(note(i + 1), t(s, 14), gap=10, wrap=False) for i, s in enumerate(['Preparada para retirada', 'Responsável a caminho do depósito', 'Entrega a caminho'])], gap=8),
) + m_nav(0))

# ---------------------------------------------------------------- WEB
WW = 1440
W = {}

def web(key, title, h_, active, *content, gap=20):
    body = w_side(active) + w_content(*content, gap=gap)
    W[key] = dict(title=title, w=WW, h=h_, html=wpage(title, WW, h_, body))

def side_panel(*items, w=420):
    return '<div style="width: %dpx; flex-shrink: 0; display: flex; flex-direction: column; gap: 16px">%s</div>' % (w, ''.join(items))

def two(main, side, gap=20):
    return '<div style="display: flex; gap: %dpx; align-items: flex-start"><div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px">%s</div>%s</div>' % (gap, main, side)

def filters(*labels):
    return row(*['<div style="width: 200px">%s</div>' % sel(l, 'Todos') for l in labels], btn('Limpar filtros', small=True, h_=42), gap=12, align='flex-end')

# W00 Login (no sidebar)
login = ('<div style="flex: 1; display: flex; align-items: center; justify-content: center; background: %s">' % FILL2 +
         box(col('<span style="align-self: center; width: 160px; height: 34px; border: 2px solid %s; border-radius: 4px; font-size: 13px; display: flex; align-items: center; justify-content: center; color: %s">logo Minuano</span>' % (LINE, MID),
                 t('Defesa Civil de Pelotas', 15, color=MID, extra='; text-align: center'), h('Acesso interno', 26), t('Entre com seu usuário e senha cadastrados.', 15, color=MID),
                 inp('Usuário'), inp('Senha', '••••••••••'), btn('Entrar', True, 48, True), t('Ainda não tem senha? Criar senha', 14, True, extra='; text-align: center; text-decoration: underline'), gap=14),
             pad=36, extra='; width: 440px') + '</div>')
W['W00'] = dict(title='W00 · Acesso interno', w=WW, h=900, html=wpage('W00 · Acesso interno', WW, 900, login))

web('W01', 'W01 · Painel', 1080, 'Painel',
    w_header('Painel da Defesa Civil', 'Painel operacional · ocorrências, alertas, protocolos e entregas'),
    grid([metric(x) for x in ['Ocorrências abertas', 'Alertas ativos', 'Protocolos em aberto', 'Entregas pendentes']], 4),
    grid([card('Desastres naturais', col(box(row(icon(24), col(t('Alerta ativo · nível', 14, True), bars((90, 60), 8), gap=6, extra='; flex: 1'), wrap=False), bg=FILL2),
                                          *[col(row(t(k, 14), t('00%', 14, True), justify='space-between'), '<div style="height: 8px; background: %s; border-radius: 4px"><div style="width: %d%%; height: 8px; background: %s; border-radius: 4px"></div></div>' % (FILL, p, MID), gap=4) for k, p in [('Antes · preparação', 80), ('Durante · resposta', 55), ('Depois · recuperação', 30)]], gap=12), btn('Ver alertas', small=True, h_=34)),
          card('Desastres individuais', col(*[row(chip('Prioridade'), col(t('PRT-0000 · tipo de ocorrência', 14, True), t('bairro · prazo', 13, color=MID), gap=2, extra='; flex: 1'), t('status', 13, True, MID), wrap=False) for _ in range(4)], gap=12), btn('Ver protocolos', small=True, h_=34))], 2, gap=20),
    card('Relatos recentes do WhatsApp', table(['Recebido', 'Responsável', 'Bairro', 'Perda', 'Vulnerabilidade', 'Situação'], 5), btn('Ver todos', small=True, h_=34)),
)

web('W02', 'W02 · Mapa e previsão', 1180, 'Mapa e previsão',
    w_header('Mapa e previsão', 'Antes do desastre · áreas de risco, abrigos e previsão 72 h', btn('Previsão real 72 h', small=True) + btn('Modo apresentação', small=True)),
    tabs(['Áreas de risco', 'Abrigos', 'Ventos fortes', 'Inundação simulada', 'Rotas']),
    two(ph('mapa interativo de Pelotas (MDT/TWI · setores SGB · grafo OSM)', h_=560) +
        row(t('Zoom:', 14, True), chip('Área urbana', True), chip('Laranjal'), chip('Z3'), t('Linha do tempo T+0h → T+72h', 14, True), '<span style="flex: 1; min-width: 200px; height: 8px; background: %s; border-radius: 4px"></span>' % FILL, btn('▶', small=True, h_=34), gap=10),
        side_panel(card('Camadas', col(*[radio(x, i < 2, True) for i, x in enumerate(['Setores de risco SGB 2025', 'Abrigos ativos', 'Alertas publicados', 'Danos registrados', 'Malha viária'])], gap=8)),
                   card('Itens da camada', col(*[row(icon(20), col(t('Nome do setor/abrigo', 14, True), t('detalhe', 13, color=MID), gap=2), wrap=False) for _ in range(4)], gap=10)), w=360)),
    grid([card('Previsão para 72 horas', table(['Data', 'Chuva (mm)', 'Vento máx.', 'Vento S/SE'], 4)), card('Predição de impactos (IA)', col(ph('gráfico Monte Carlo T+0h → T+72h', h_=150), bars((90, 60), 8), gap=10))], 2, gap=20),
)

web('W03', 'W03 · Novo alerta', 1120, 'Alertas',
    w_header('Novo alerta', 'Durante · publicar, substituir ou retirar alertas oficiais', btn('Salvar rascunho', small=True) + btn('Publicar alerta', True, small=True)),
    row(*[row(note(i + 1), t(s, 15, True, INK if i == 0 else MID), gap=8) for i, s in enumerate(['Conteúdo', 'Áreas e canais', 'Revisar e publicar'])], gap=28),
    two(box(col(grid([sel('Evento relacionado'), sel('Fonte'), sel('Substitui alerta publicado', 'Nenhum')], 3),
                 col(t('Nível do alerta', 14, True), grid([box(row(icon(20), t(x, 15, True), wrap=False), pad=10, border='2px solid ' + (INK if i == 1 else LINE), bg=FILL2 if i == 1 else WHITE) for i, x in enumerate(['Informativo', 'Atenção', 'Severo', 'Extremo'])], 4, gap=10), gap=6),
                 inp('Título curto'), inp('O que a população deve fazer (3 ações)', area=True),
                 grid([inp('Válido a partir de', 'dd/mm 00h00'), inp('Válido até', 'dd/mm 00h00')], 2),
                 col(t('Áreas atingidas', 14, True), row(*[chip(x, i < 2) for i, x in enumerate(['Centro', 'Fragata', 'Laranjal', 'Três Vendas', 'Areal', 'Z3'])], gap=8), gap=6),
                 col(t('Canais', 14, True), row(radio('App e site', True, True), radio('WhatsApp', True, True), radio('SMS · obrigatório', True, True), gap=24), gap=6), gap=16), pad=20),
        side_panel(card('Prévia por canal', col(*[col(t(c, 14, True), box(bars((100, 80, 50), 8), pad=10, bg=FILL2), gap=6) for c in ['WhatsApp', 'App e site', 'SMS · 000/160 caracteres']], gap=12)), w=380)),
    card('Alertas e rascunhos recentes', table(['Título', 'Nível', 'Situação', 'Válido até', 'Ações'], 3)),
)

web('W04', 'W04 · Relatos do WhatsApp', 1040, 'Relatos do WhatsApp',
    w_header('Relatos do WhatsApp', 'Durante e depois · relatos recebidos pelo chatbot, cruzados com o CadÚnico', btn('Exportar CSV', small=True)),
    filters('Bairro', 'Perda', 'Vulnerabilidade', 'Situação'),
    two(box(table(['', 'Recebido', 'Responsável', 'Perda', 'Vulnerabilidade', 'Situação'], 9, [20, 60, 80, 70, 70, 60]), pad=8),
        side_panel(box(col(t('Detalhes do relato', 13, True, MID), h('Perda · Bairro', 20),
                           *[row(t(k, 14, True), bars((70,), 9), gap=8, wrap=False, extra='; flex: 1') for k in ['Responsável', 'Pessoas', 'Vulnerab.', 'CadÚnico', 'Contato']],
                           t('CPF e contato mascarados · ver dados completos (LGPD, com justificativa)', 13, color=MID),
                           t('Fotos enviadas (3)', 14, True), row(ph('foto', '110px', 80), ph('foto', '110px', 80), ph('foto', '110px', 80), gap=8),
                           btn('Incluir em entrega de materiais', True, full=True, small=True), btn('Abrir protocolo individual', full=True, small=True), gap=10), pad=18), w=420)),
)

web('W05', 'W05 · Entregas de recursos', 1120, 'Entregas de recursos',
    w_header('Entregas de recursos', 'Depois · distribuição de materiais, equipes, órgãos e fornecedores', btn('Nova entrega', True, small=True)),
    tabs(['Entregas', 'Remessas por código', 'Equipes', 'Órgãos envolvidos', 'Fornecedores']),
    grid([metric(x) for x in ['Entregas planejadas', 'Em transporte', 'Concluídas hoje', 'Famílias atendidas']], 4),
    two(card('Entregas planejadas', table(['Família / protocolo', 'Material', 'Quantidade', 'Data', 'Situação'], 7)),
        side_panel(card('Remessas por código', col(sel('Entrega preparada'), sel('Depósito de retirada'), inp('Pessoa que receberá'), inp('WhatsApp do trabalhador'), inp('WhatsApp do cidadão'), btn('Gerar códigos', True, full=True, small=True), gap=10)),
                   card('Banco de materiais', col(*[row(t('Material', 14), bars((50,), 8), gap=8, wrap=False) for _ in range(3)], gap=8)), w=400)),
)

web('W06', 'W06 · Mapeamento de danos', 1000, 'Mapeamento de danos',
    w_header('Mapeamento de danos', 'Depois · histórico agregado de danos declarados e verificados', sel('Evento', 'Evento atual') + btn('Registrar dano verificado', True, small=True)),
    two(card('Onde houve danos', ph('mapa de danos por bairro', h_=380)) + card('Danos por bairro e categoria', table(['Bairro', 'Categoria', 'Procedência', 'Imóveis distintos'], 5)) + t('Grupos com menos de 5 imóveis não aparecem (privacidade).', 13, color=MID),
        side_panel(card('Registrar dano verificado', col(sel('Protocolo e imóvel *'), sel('Categoria *'), inp('Descrição observada *', area=True), inp('Avaliação técnica *', area=True), grid([inp('Quantidade'), inp('Unidade')], 2, gap=10), inp('Motivo da verificação *'), btn('Registrar', True, full=True, small=True), gap=10)), w=420)),
)

web('W07', 'W07 · Protocolos e laudos', 960, 'Protocolos e laudos',
    w_header('Protocolos e laudos', 'Desastres individuais · situações isoladas que envolvem um ou mais órgãos', btn('Exportar CSV', small=True) + btn('Novo protocolo', True, small=True)),
    grid([metric(x) for x in ['Em aberto', 'Prazo vencendo', 'Vistorias agendadas', 'Laudos emitidos']], 4),
    row(chip('Todos', True), chip('Risco de desabamento'), chip('Moradia irregular'), chip('Incêndio'), chip('Árvore com risco'), chip('Laudo habitacional'), sel('Ordenar por', 'Prazo'), gap=8, align='flex-end'),
    box(table(['Protocolo', 'Tipo', 'Bairro', 'Órgãos', 'Prazo', 'Situação'], 8), pad=8),
    row(btn('‹ Anterior', small=True, h_=36), t('Página 1 de 5', 14), btn('Próxima ›', small=True, h_=36), justify='flex-end'),
)

web('W08', 'W08 · Detalhe do protocolo', 1180, 'Protocolos e laudos',
    t('Protocolos e laudos › PRT-0000-000', 14, color=MID),
    w_header('PRT-0000-000 · Tipo de ocorrência', 'Bairro · aberto em dd/mm · prazo dd/mm', chip('Situação atual', True)),
    tabs(['Situação e responsável', 'Encaminhamentos', 'Tarefas', 'Vistorias', 'Documentos e laudos']),
    two(card('Situação e responsável', grid([sel('Situação do protocolo'), sel('Responsável do protocolo')], 2) + inp('Motivo (obrigatório ao encerrar, cancelar ou reabrir)') + row(btn('Atualizar situação', True, small=True), btn('Salvar responsável', small=True), gap=10)) +
        card('Vistorias registradas', col(inp('Conclusões técnicas', area=True), inp('Recomendações', area=True), btn('Registrar vistoria realizada', True, small=True), gap=10)) +
        card('Documentos e laudos emitidos', table(['Documento', 'Número', 'Emitido em', 'Arquivo'], 2)),
        side_panel(card('Solicitação', col(*[row(t(k, 14, True), bars((60,), 9), gap=8, wrap=False) for k in ['Tipo', 'Bairro', 'Prioridade', 'Finalidade']], gap=10)),
                   card('Órgãos envolvidos', col(*[row(icon(20), t('Órgão', 14, True), t('situação', 13, color=MID), gap=8, wrap=False) for _ in range(3)], gap=10)),
                   card('Andamento auditável', col(*[row(note(i + 1), col(t('Fato registrado', 14, True), t('quem · dd/mm 00h00', 13, color=MID), gap=2), gap=10, wrap=False, align='flex-start') for i in range(4)], gap=10)), w=400)),
)

web('W09', 'W09 · Abrigos', 1100, 'Abrigos',
    w_header('Gestão de abrigos', 'Durante · operação, lotação e famílias acolhidas', btn('Abrir operação de abrigo', True, small=True)),
    grid([metric(x) for x in ['Abrigos ativos', 'Pessoas acolhidas', 'Vagas livres', 'Quase lotados']], 4),
    box(row(icon(22), t('Alerta de lotação: abrigo acima de 90%', 15, True), wrap=False), bg=FILL2, border='2px solid ' + MID),
    row(chip('Todos', True), chip('Em operação'), chip('Quase lotados'), chip('Encerrados'), gap=8),
    two(box(col(*[box(row(col(t('Nome do abrigo', 15, True), t('Bairro · endereço', 13, color=MID), gap=2, extra='; flex: 1'), col(t('00/00 pessoas', 14, True), '<div style="width: 160px; height: 8px; background: %s; border-radius: 4px"><div style="width: %d%%; height: 8px; background: %s; border-radius: 4px"></div></div>' % (FILL, p, MID), gap=4), wrap=False), pad=12) for p in [92, 70, 45, 30, 15]], gap=10), pad=12),
        side_panel(card('Abrigo selecionado', col(ph('foto do abrigo', h_=120), row(btn('Ajustar capacidade', small=True, h_=36), btn('Encerrar operação', small=True, h_=36), gap=8), t('Demanda estimada de insumos', 14, True), bars((90, 70, 50), 8),
                                                   t('Famílias acolhidas (00)', 14, True), inp('Buscar família ou morador'), *[row(t('Família', 14, True), t('0 pessoas', 13, color=MID), btn('Saída', small=True, h_=30), gap=8, justify='space-between', wrap=False) for _ in range(3)],
                                                   btn('Check-in de família', True, full=True, small=True), gap=10)), w=440)),
)

web('W10', 'W10 · Estoque de materiais', 980, 'Estoque de materiais',
    w_header('Estoque de materiais', 'Saldo por depósito · entradas, transferências e saídas registradas', btn('Registrar entrada', small=True) + btn('Transferir', small=True) + btn('Cadastrar material', True, small=True)),
    filters('Depósito', 'Material'),
    box(table(['Material', 'Código', 'Depósito', 'Saldo físico', 'Reservado', 'Disponível', 'Unidade'], 8), pad=8),
    t('O saldo não é editado: cada entrada, saída ou devolução é um movimento registrado.', 13, color=MID),
)

web('W11', 'W11 · Cadastros', 900, 'Cadastrar',
    w_header('Cadastrar', 'Administração · eventos, fontes, depósitos, materiais, fornecedores, órgãos, abrigos e tipos'),
    tabs(['Eventos', 'Fontes', 'Depósitos', 'Materiais', 'Fornecedores', 'Órgãos', 'Abrigos', 'Tipos de ocorrência']),
    two(card('Novo evento', col(inp('Nome *'), sel('Tipo de ocorrência *'), grid([inp('Início *'), inp('Fim')], 2, gap=10), inp('Motivo da alteração *'), row(btn('Salvar', True, small=True), btn('Cancelar edição', small=True), gap=10), t('Campos com * são obrigatórios.', 13, color=MID), gap=10)),
        side_panel(card('Cadastros registrados', col(row(col(inp('Buscar por nome'), extra='; flex: 1'), btn('Buscar', small=True, h_=42), align='flex-end', wrap=False), table(['Nome', 'Situação', 'Ações'], 6), row(btn('Anterior', small=True, h_=34), btn('Próxima', small=True, h_=34), justify='flex-end'), gap=10)), w=560)),
)

# W12 public community portal (no sidebar, public header)
pub_head = ('<header style="height: 72px; box-sizing: border-box; padding: 0 40px; border-bottom: 2px solid %s; display: flex; align-items: center; justify-content: space-between">%s%s</header>'
            % (LINE, row('<span style="width: 128px; height: 28px; border: 2px solid %s; border-radius: 4px; font-size: 12px; display: flex; align-items: center; justify-content: center; color: %s">logo Minuano</span>' % (LINE, MID), t('Defesa Civil de Pelotas', 15, color=MID), gap=12), row(t('Alertas', 15, True), t('Mapa', 15, True), t('Relatar', 15, True), t('Laudos', 15, True), btn('Instalar app', small=True, h_=38), btn('☎ 199', True, small=True, h_=38), gap=20)))
sec = lambda n, title, inner: col(t(n, 14, True, MID), h(title, 24), inner, gap=10)
pub = ('<div style="flex: 1; display: flex; flex-direction: column">' + pub_head +
       '<div style="box-sizing: border-box; padding: 32px 40px; display: flex; flex-direction: column; gap: 36px">' +
       sec('01 · Antes e durante o evento', 'Alertas oficiais ativos', grid([box(row(icon(28), col(t('Nível · título do alerta', 16, True), bars((100, 70), 8), gap=6, extra='; flex: 1'), wrap=False, align='flex-start'), border='3px solid ' + INK), box(col(t('SMS gratuito de prevenção', 16, True), t('Envie seu CEP para 40199', 15), gap=6), bg=FILL2)], 2, gap=20)) +
       sec('02 · Mapa de riscos e proteção', 'Áreas de atenção e abrigos em operação', row(chip('Áreas de risco', True), chip('Abrigos'), chip('Alertas'), gap=8) + two(ph('mapa público', h_=360), side_panel(card('Abrigos públicos (0)', col(*[row(icon(20), col(t('Nome do abrigo', 14, True), t('bairro · vagas', 13, color=MID), gap=2), wrap=False) for _ in range(4)], gap=10)), w=380))) +
       grid([sec('03 · Durante e depois do desastre', 'Relatar perdas ou danos pelo WhatsApp', col(bars((100, 80)), btn('Abrir o WhatsApp da Defesa Civil', True, small=True), gap=10)),
             sec('04 · Moradia e programas habitacionais', 'Laudos técnicos e protocolos', grid([box(col(t('Consultar andamento do protocolo', 15, True), inp('Número do protocolo'), btn('Consultar protocolo', small=True), gap=8)), box(col(t('Solicitar laudo técnico de moradia', 15, True), bars((100, 70), 8), btn('Solicitar laudo', True, small=True), gap=8))], 2, gap=12))], 2, gap=32) +
       '</div></div>')
W['W12'] = dict(title='W12 · Portal da comunidade', w=WW, h=1260, html=wpage('W12 · Portal da comunidade', WW, 1260, pub))
