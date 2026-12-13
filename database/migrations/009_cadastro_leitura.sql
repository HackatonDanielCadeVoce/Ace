INSERT INTO dc.orgao (id, nome, tipo, ativo)
VALUES (
    '00000000-0000-4000-8000-000000000009',
    'NEXUS - Ambiente de testes',
    'ambiente_teste',
    true
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM dc.orgao
        WHERE id = '00000000-0000-4000-8000-000000000009'
          AND nome = 'NEXUS - Ambiente de testes'
          AND ativo
    ) THEN
        RAISE EXCEPTION 'A organização padrão de cadastro já existe com configuração diferente';
    END IF;
END $$;

INSERT INTO dc.perfil_acesso (codigo, nome, descricao)
VALUES (
    'nexus_self_registration_readonly',
    'Leitura - Ambiente de testes',
    'Perfil limitado às telas autorizadas pela permissão ocorrencia.ler.'
)
ON CONFLICT (codigo) DO NOTHING;

DO $$
DECLARE
    v_perfil_id uuid;
    v_permissao_id uuid;
BEGIN
    SELECT id INTO v_perfil_id
    FROM dc.perfil_acesso
    WHERE codigo = 'nexus_self_registration_readonly'
      AND ativo;
    SELECT id INTO v_permissao_id
    FROM dc.permissao
    WHERE codigo = 'ocorrencia.ler';

    IF v_perfil_id IS NULL OR v_permissao_id IS NULL THEN
        RAISE EXCEPTION 'Perfil de leitura ou permissão ocorrencia.ler não encontrado';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM dc.perfil_permissao pp
        JOIN dc.permissao p ON p.id = pp.permissao_id
        WHERE pp.perfil_id = v_perfil_id
          AND p.codigo <> 'ocorrencia.ler'
    ) THEN
        RAISE EXCEPTION 'Perfil do cadastro contém permissões além de ocorrencia.ler';
    END IF;

    INSERT INTO dc.perfil_permissao (perfil_id, permissao_id)
    VALUES (v_perfil_id, v_permissao_id)
    ON CONFLICT (perfil_id, permissao_id) DO NOTHING;
END $$;
