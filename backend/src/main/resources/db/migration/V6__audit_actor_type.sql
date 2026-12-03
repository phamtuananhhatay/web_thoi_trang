ALTER TABLE order_status_history
    ADD COLUMN actor_type VARCHAR(10) NOT NULL DEFAULT 'USER',
    ALTER COLUMN changed_by DROP NOT NULL,
    ADD CONSTRAINT chk_order_status_history_actor CHECK (
        (actor_type = 'USER' AND changed_by IS NOT NULL) OR
        (actor_type = 'SYSTEM' AND changed_by IS NULL)
    );

ALTER TABLE inventory_transactions
    ADD COLUMN actor_type VARCHAR(10) NOT NULL DEFAULT 'USER',
    ALTER COLUMN created_by DROP NOT NULL,
    ADD CONSTRAINT chk_inventory_tx_actor CHECK (
        (actor_type = 'USER' AND created_by IS NOT NULL) OR
        (actor_type = 'SYSTEM' AND created_by IS NULL)
    );
