ALTER TABLE orders
    DROP CONSTRAINT chk_orders_status,
    ADD CONSTRAINT chk_orders_status CHECK (
        order_status IN ('PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPING',
                         'DELIVERED', 'CANCELLED', 'DELIVERY_FAILED', 'RETURNED')
    );

ALTER TABLE order_status_history
    DROP CONSTRAINT chk_order_status_history_from,
    DROP CONSTRAINT chk_order_status_history_to,
    ADD CONSTRAINT chk_order_status_history_from CHECK (
        from_status IS NULL OR
        from_status IN ('PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPING',
                        'DELIVERED', 'CANCELLED', 'DELIVERY_FAILED', 'RETURNED')
    ),
    ADD CONSTRAINT chk_order_status_history_to CHECK (
        to_status IN ('PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPING',
                      'DELIVERED', 'CANCELLED', 'DELIVERY_FAILED', 'RETURNED')
    );
