ALTER TABLE orders
    DROP CONSTRAINT uk_orders_owner_idempotency;

ALTER TABLE orders
    ADD CONSTRAINT uk_orders_owner_idempotency
    UNIQUE (owner_subject, idempotency_key);
