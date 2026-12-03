ALTER TABLE orders ADD COLUMN expires_at TIMESTAMPTZ;

UPDATE orders
SET expires_at = statement_timestamp() + INTERVAL '24 hours'
WHERE order_status = 'PENDING';

ALTER TABLE orders
    ADD CONSTRAINT chk_orders_pending_expiry
    CHECK (order_status <> 'PENDING' OR expires_at IS NOT NULL);

CREATE INDEX idx_orders_pending_expiry
    ON orders (expires_at, id)
    WHERE order_status = 'PENDING';
