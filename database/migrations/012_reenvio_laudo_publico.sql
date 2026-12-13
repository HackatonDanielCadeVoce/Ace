CREATE TABLE dc.reenvio_laudo_publico (
    chave text PRIMARY KEY CHECK (chave ~ '^[a-zA-Z0-9_-]{12,80}$'),
    hash_pedido text NOT NULL,
    protocolo_id uuid NOT NULL UNIQUE REFERENCES dc.protocolo(id),
    recebido_em timestamptz NOT NULL
);

GRANT SELECT, INSERT ON dc.reenvio_laudo_publico TO nexus_app;
