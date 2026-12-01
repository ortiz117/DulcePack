ALTER TABLE orders
    ADD COLUMN idempotency_key VARCHAR(100);

ALTER TABLE orders
    ADD COLUMN request_fingerprint VARCHAR(64);

ALTER TABLE orders
    ADD CONSTRAINT uk_orders_owner_idempotency
    UNIQUE (owner_subject, idempotency_key, request_fingerprint);
