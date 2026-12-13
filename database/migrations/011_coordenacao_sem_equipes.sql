-- Operadores internos coordenam o atendimento; executores de remessa usam sessão temporária.
-- Os vínculos antigos de equipe permanecem somente para leitura histórica.
ALTER TABLE dc.vistoria ADD COLUMN responsavel_id uuid REFERENCES dc.usuario_interno(id);
DO $$ DECLARE c record;
BEGIN
 FOR c IN SELECT conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint
  WHERE conrelid='dc.vistoria'::regclass AND contype='c' LOOP
  IF position('equipe_id IS NOT NULL' IN c.definition)>0 THEN
   EXECUTE format('ALTER TABLE dc.vistoria DROP CONSTRAINT %I',c.conname);
   EXECUTE format('ALTER TABLE dc.vistoria ADD CONSTRAINT %I %s',c.conname,
     replace(c.definition,'equipe_id IS NOT NULL','(equipe_id IS NOT NULL OR responsavel_id IS NOT NULL)'));
  END IF;
 END LOOP;
END $$;
ALTER TABLE dc.notificacao_whatsapp ADD COLUMN papel text NOT NULL DEFAULT 'citizen' CHECK(papel IN ('worker','citizen'));
ALTER TABLE dc.notificacao_whatsapp DROP CONSTRAINT notificacao_whatsapp_evento_id_destinatario_key;
ALTER TABLE dc.notificacao_whatsapp ADD UNIQUE(evento_id,papel);

-- Mudanças no catálogo não podem tornar inválidas quantidades já movimentadas.
CREATE FUNCTION dc.proteger_fracionamento_material() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,dc,public AS $$
BEGIN
 IF OLD.fracionavel AND NOT NEW.fracionavel AND (
  EXISTS(SELECT 1 FROM dc.item_movimentacao WHERE material_id=NEW.id AND quantidade<>trunc(quantidade)) OR
  EXISTS(SELECT 1 FROM dc.item_entrega WHERE material_id=NEW.id AND (quantidade_planejada<>trunc(quantidade_planejada) OR quantidade_entregue<>trunc(quantidade_entregue)))) THEN
  RAISE EXCEPTION 'Material possui quantidades fracionadas no histórico';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER proteger_fracionamento BEFORE UPDATE OF fracionavel ON dc.material FOR EACH ROW EXECUTE FUNCTION dc.proteger_fracionamento_material();
