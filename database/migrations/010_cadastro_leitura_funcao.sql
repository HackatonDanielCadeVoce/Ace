CREATE FUNCTION dc.registrar_operador_leitura(
    p_username text,
    p_password_hash text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, dc AS $$
DECLARE
    v_usuario_id uuid;
    v_perfil_id uuid;
BEGIN
    IF p_username !~ '^[a-z0-9._-]{3,64}$' THEN
        RAISE EXCEPTION 'Nome de usuário inválido';
    END IF;
    IF p_password_hash !~ '^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$' THEN
        RAISE EXCEPTION 'Hash de senha inválido';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM dc.orgao
        WHERE id = '00000000-0000-4000-8000-000000000009'
          AND ativo
    ) THEN
        RAISE EXCEPTION 'Organização padrão de cadastro não está ativa';
    END IF;

    SELECT id INTO v_perfil_id
    FROM dc.perfil_acesso
    WHERE codigo = 'nexus_self_registration_readonly'
      AND ativo;
    IF v_perfil_id IS NULL OR NOT EXISTS (
        SELECT 1
        FROM dc.perfil_permissao pp
        JOIN dc.permissao p ON p.id = pp.permissao_id
        WHERE pp.perfil_id = v_perfil_id
          AND p.codigo = 'ocorrencia.ler'
    ) OR EXISTS (
        SELECT 1
        FROM dc.perfil_permissao pp
        JOIN dc.permissao p ON p.id = pp.permissao_id
        WHERE pp.perfil_id = v_perfil_id
          AND p.codigo <> 'ocorrencia.ler'
    ) THEN
        RAISE EXCEPTION 'Perfil de cadastro não está limitado à leitura';
    END IF;

    INSERT INTO dc.usuario_interno (
        orgao_id, identificador_autenticacao, nome_exibicao
    )
    VALUES (
        '00000000-0000-4000-8000-000000000009',
        p_username,
        p_username
    )
    ON CONFLICT (identificador_autenticacao) DO NOTHING
    RETURNING id INTO v_usuario_id;

    IF v_usuario_id IS NULL THEN
        RETURN NULL;
    END IF;

    INSERT INTO dc.usuario_perfil (usuario_id, perfil_id)
    VALUES (v_usuario_id, v_perfil_id);

    INSERT INTO dc.credencial_senha (usuario_id, senha_hash)
    VALUES (v_usuario_id, p_password_hash);

    RETURN v_usuario_id;
END;
$$;

REVOKE ALL ON FUNCTION dc.registrar_operador_leitura(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dc.registrar_operador_leitura(text, text) TO nexus_app;

REVOKE INSERT ON dc.usuario_interno, dc.usuario_perfil, dc.credencial_senha
FROM nexus_app;
REVOKE INSERT (orgao_id, identificador_autenticacao, nome_exibicao)
ON dc.usuario_interno FROM nexus_app;
REVOKE INSERT (usuario_id, perfil_id) ON dc.usuario_perfil FROM nexus_app;
REVOKE INSERT (usuario_id, senha_hash) ON dc.credencial_senha FROM nexus_app;
REVOKE SELECT (codigo) ON dc.perfil_acesso FROM nexus_app;
