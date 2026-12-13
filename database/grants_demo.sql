-- Somente para o banco descartável da demonstração, com dados fictícios.
-- Complementa grants_publico_mobile.sql e grants_web_integracao.sql.
-- Em produção, defina os privilégios por serviço, operação e coluna.
BEGIN;

-- Cadastros administrativos, operação de alertas e danos.
GRANT SELECT, INSERT, UPDATE ON
  dc.evento_desastre, dc.fonte_dados, dc.deposito, dc.fornecedor,
  dc.material, dc.orgao, dc.abrigo, dc.tipo_ocorrencia, dc.alerta_publico TO nexus_app;
GRANT SELECT, INSERT, DELETE ON dc.evento_tipo, dc.alerta_area, dc.alerta_evento TO nexus_app;
GRANT SELECT ON dc.area_geografica TO nexus_app;
GRANT SELECT (id, categoria, quantidade, unidade, natureza, avaliado_em, avaliador_id, avaliacao),
  INSERT (ocorrencia_id, imovel_id, categoria, descricao, quantidade, unidade,
          natureza, avaliado_em, avaliador_id, avaliacao) ON dc.dano TO nexus_app;
GRANT SELECT (referencia, ponto, origem) ON dc.local TO nexus_app;

-- Estoque e entregas. Movimentos e eventos só recebem novos registros.
GRANT SELECT, INSERT ON dc.item_movimentacao, dc.remessa_item, dc.remessa_evento TO nexus_app;
GRANT SELECT (destino_deposito_id, responsavel_id, efetivada_em),
  INSERT ON dc.movimentacao_estoque TO nexus_app;
GRANT SELECT, INSERT, UPDATE ON dc.remessa, dc.notificacao_whatsapp, dc.remessa_tentativa TO nexus_app;
GRANT UPDATE (quantidade_entregue) ON dc.item_entrega TO nexus_app;
GRANT UPDATE (situacao, realizada_em, responsavel_id, recebedor_id, movimentacao_saida_id,
              confirmacao_remessa_id, comprovante_id, motivo_cancelamento) ON dc.entrega TO nexus_app;
GRANT SELECT (responsavel_id), INSERT (responsavel_id) ON dc.vistoria TO nexus_app;

COMMIT;
