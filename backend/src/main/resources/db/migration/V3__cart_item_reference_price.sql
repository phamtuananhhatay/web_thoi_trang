ALTER TABLE cart_items
    ADD COLUMN reference_unit_price NUMERIC(15,2) NULL,
    ADD CONSTRAINT chk_cart_items_reference_price CHECK (reference_unit_price >= 0);
