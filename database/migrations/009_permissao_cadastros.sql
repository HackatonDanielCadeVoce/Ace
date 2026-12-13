INSERT INTO dc.permissao(codigo,descricao)
VALUES('cadastro.gerenciar','Gerenciar eventos, fontes e cadastros operacionais de apoio')
ON CONFLICT(codigo) DO NOTHING;

INSERT INTO dc.perfil_permissao(perfil_id,permissao_id)
SELECT p.id,m.id FROM dc.perfil_acesso p CROSS JOIN dc.permissao m
WHERE p.codigo='administrador_sistema' AND m.codigo='cadastro.gerenciar'
ON CONFLICT(perfil_id,permissao_id) DO NOTHING;
