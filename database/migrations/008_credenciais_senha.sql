CREATE TABLE dc.credencial_senha (
    usuario_id uuid PRIMARY KEY,
    criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
    senha_hash text NOT NULL,
    FOREIGN KEY (usuario_id) REFERENCES dc.usuario_interno(id) ON DELETE CASCADE,
    CHECK (length(senha_hash) BETWEEN 100 AND 512)
);
