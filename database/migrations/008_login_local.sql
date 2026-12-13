-- Credencial independente dos cadastros pessoais; não registrar hashes na auditoria.
CREATE TABLE dc.credencial_local (
    usuario_id uuid PRIMARY KEY REFERENCES dc.usuario_interno(id) ON DELETE RESTRICT,
    login text UNIQUE NOT NULL CHECK (login = lower(login) AND length(login) BETWEEN 1 AND 80),
    senha_hash text NOT NULL,
    tentativas integer NOT NULL DEFAULT 0 CHECK (tentativas >= 0),
    bloqueado_ate timestamptz,
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON dc.credencial_local FROM PUBLIC;
