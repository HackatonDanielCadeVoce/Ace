-- Execução por acesso temporário, sem cadastro de trabalhadores.
CREATE TABLE dc.remessa (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 entrega_id uuid NOT NULL UNIQUE REFERENCES dc.entrega(id),
 orgao_id uuid NOT NULL REFERENCES dc.orgao(id),
 criado_por uuid NOT NULL REFERENCES dc.usuario_interno(id),
 deposito_id uuid NOT NULL REFERENCES dc.deposito(id),
 recebedor_id uuid NOT NULL REFERENCES dc.pessoa(id),
 estado text NOT NULL DEFAULT 'liberada' CHECK(estado IN ('liberada','assumida','em_transporte','entregue','cancelada','devolvida')),
 codigo_hash text UNIQUE, acompanhamento_hash text UNIQUE NOT NULL,
 sessao_hash text, acesso_versao uuid NOT NULL DEFAULT gen_random_uuid(),
 expira_em timestamptz NOT NULL DEFAULT now()+interval '7 days',
 telefone_trabalhador text NOT NULL, telefone_cidadao text NOT NULL,
 orientacoes text NOT NULL DEFAULT '',
 movimento_saida_id uuid UNIQUE REFERENCES dc.movimentacao_estoque(id),
 comprovante text, atualizado_em timestamptz NOT NULL DEFAULT now(), criado_em timestamptz NOT NULL DEFAULT now(),
 CHECK(estado NOT IN ('em_transporte','entregue','devolvida') OR movimento_saida_id IS NOT NULL),
 CHECK(estado<>'entregue' OR nullif(btrim(comprovante),'') IS NOT NULL)
);
CREATE TABLE dc.remessa_item (
 remessa_id uuid NOT NULL REFERENCES dc.remessa(id),
 material_id uuid NOT NULL REFERENCES dc.material(id),
 quantidade numeric(18,3) NOT NULL CHECK(quantidade>0),
 PRIMARY KEY(remessa_id,material_id)
);
CREATE TABLE dc.remessa_evento (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), remessa_id uuid NOT NULL REFERENCES dc.remessa(id),
 etapa text NOT NULL, descricao text NOT NULL, ator text NOT NULL,
 criado_em timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX ON dc.remessa_evento(remessa_id,criado_em);
CREATE TRIGGER imutavel BEFORE UPDATE OR DELETE ON dc.remessa_evento FOR EACH ROW EXECUTE FUNCTION dc.bloquear_alteracao();
CREATE TABLE dc.notificacao_whatsapp (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), evento_id uuid NOT NULL REFERENCES dc.remessa_evento(id),
 destinatario text NOT NULL, conteudo_cifrado text NOT NULL,
 tentativas integer NOT NULL DEFAULT 0, proxima_em timestamptz NOT NULL DEFAULT now(),
 enviada_em timestamptz, erro text,
 UNIQUE(evento_id,destinatario)
);
CREATE INDEX ON dc.notificacao_whatsapp(proxima_em) WHERE enviada_em IS NULL;
CREATE TABLE dc.remessa_tentativa (
 chave text PRIMARY KEY, tentativas integer NOT NULL DEFAULT 0, inicio timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON dc.remessa,dc.remessa_item,dc.remessa_evento,dc.notificacao_whatsapp,dc.remessa_tentativa FROM PUBLIC;

CREATE VIEW dc.reserva_remessa AS
 SELECT r.deposito_id,i.material_id,sum(i.quantidade) AS quantidade
 FROM dc.remessa r JOIN dc.remessa_item i ON i.remessa_id=r.id
 WHERE r.estado IN ('liberada','assumida') AND r.movimento_saida_id IS NULL
 GROUP BY r.deposito_id,i.material_id;

-- A confirmação digital da remessa é uma alternativa ao comprovante legado em arquivo.
ALTER TABLE dc.entrega ADD COLUMN confirmacao_remessa_id uuid REFERENCES dc.remessa(id);
DO $$ DECLARE c record; sql text;
BEGIN
 FOR c IN SELECT conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint
   WHERE conrelid='dc.entrega'::regclass AND contype='c' LOOP
   IF position('comprovante_id IS NOT NULL' IN c.definition)>0 THEN
     EXECUTE format('ALTER TABLE dc.entrega DROP CONSTRAINT %I',c.conname);
     sql:=replace(c.definition,'comprovante_id IS NOT NULL','(comprovante_id IS NOT NULL OR confirmacao_remessa_id IS NOT NULL)');
     EXECUTE format('ALTER TABLE dc.entrega ADD CONSTRAINT %I %s',c.conname,sql);
   END IF;
 END LOOP;
 sql:=pg_get_functiondef('dc.validar_estoque_entregas()'::regprocedure);
 sql:=replace(sql,
   'NOT EXISTS(SELECT 1 FROM dc.arquivo WHERE id=e.comprovante_id AND situacao=''disponivel'')',
   '(NOT EXISTS(SELECT 1 FROM dc.arquivo WHERE id=e.comprovante_id AND situacao=''disponivel'') AND NOT EXISTS(SELECT 1 FROM dc.remessa r WHERE r.id=e.confirmacao_remessa_id AND r.entrega_id=e.id AND r.estado=''entregue'' AND r.movimento_saida_id=e.movimentacao_saida_id AND r.recebedor_id=e.recebedor_id AND r.criado_por=e.responsavel_id AND nullif(btrim(r.comprovante),'''') IS NOT NULL))');
 EXECUTE sql;
END $$;

CREATE FUNCTION dc.validar_reservas_remessa() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,dc,public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM dc.reserva_remessa r LEFT JOIN dc.saldo_estoque s USING(deposito_id,material_id)
   WHERE r.quantidade>coalesce(s.saldo,0)) THEN RAISE EXCEPTION 'Saldo disponível insuficiente: existem reservas de remessas'; END IF;
 IF EXISTS(SELECT 1 FROM dc.remessa r JOIN dc.entrega e ON e.id=r.entrega_id
   WHERE (r.estado IN ('liberada','assumida','em_transporte') AND e.situacao<>'planejada')
      OR (r.estado='entregue' AND (e.situacao<>'realizada' OR e.confirmacao_remessa_id IS DISTINCT FROM r.id))) THEN
   RAISE EXCEPTION 'Entrega vinculada a remessa deve ser alterada pelo fluxo da remessa'; END IF;
 IF EXISTS(SELECT 1 FROM dc.remessa r JOIN dc.deposito d ON d.id=r.deposito_id WHERE d.orgao_id<>r.orgao_id) THEN
   RAISE EXCEPTION 'Depósito de outro órgão'; END IF;
 RETURN NULL;
END $$;
DO $$ DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['remessa','remessa_item','entrega','movimentacao_estoque','item_movimentacao'] LOOP
  EXECUTE format('CREATE CONSTRAINT TRIGGER reservas_consistentes AFTER INSERT OR UPDATE OR DELETE ON dc.%I DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION dc.validar_reservas_remessa()',t);
 END LOOP;
END $$;

CREATE FUNCTION dc.proteger_itens_remessa() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,dc,public AS $$
DECLARE entrega uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(742901,2);
 entrega:=CASE WHEN TG_OP='DELETE' THEN OLD.entrega_id ELSE NEW.entrega_id END;
 IF EXISTS(SELECT 1 FROM dc.remessa WHERE entrega_id=entrega AND estado NOT IN ('cancelada','devolvida'))
   AND coalesce(current_setting('app.remessa_operacao',true),'')<>'concluir' THEN
   RAISE EXCEPTION 'Itens já liberados para remessa não podem ser alterados'; END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER remessa_itens BEFORE INSERT OR UPDATE OR DELETE ON dc.item_entrega FOR EACH ROW EXECUTE FUNCTION dc.proteger_itens_remessa();
