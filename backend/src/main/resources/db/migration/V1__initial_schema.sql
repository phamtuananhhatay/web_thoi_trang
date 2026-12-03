-- =============================================================================
-- V1__initial_schema.sql: Khởi tạo toàn bộ lược đồ CSDL hệ thống bán hàng thời trang
-- Quản trị CSDL: PostgreSQL 15+
-- Kiến trúc: Chuẩn hóa 3NF, Snapshot đơn hàng độc lập, Sổ cái Append-Only
-- Tài liệu thiết kế: docs/data-model.md (Phiên bản 2.0 chuẩn xác)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- PHÂN VÙNG 1: QUẢN TRỊ TÀI KHOẢN & ĐỊA CHỈ (users, user_addresses)
-- -----------------------------------------------------------------------------

-- Bảng 1: users (Người dùng hệ thống)
CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    email           VARCHAR(150) NOT NULL,
    phone           VARCHAR(20) UNIQUE NULL,
    password_hash   VARCHAR(255) NOT NULL,
    full_name       VARCHAR(100) NOT NULL,
    role            VARCHAR(20) NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_users_role CHECK (role IN ('ADMIN', 'STAFF', 'CUSTOMER'))
);

-- Chỉ mục email duy nhất không phân biệt hoa thường
CREATE UNIQUE INDEX idx_users_email_lower ON users (lower(email));

-- Bảng 2: user_addresses (Sổ địa chỉ giao hàng của khách hàng)
CREATE TABLE user_addresses (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_name   VARCHAR(100) NOT NULL,
    receiver_phone  VARCHAR(20) NOT NULL,
    province        VARCHAR(100) NOT NULL,
    district        VARCHAR(100) NOT NULL,
    ward            VARCHAR(100) NOT NULL,
    street_address  VARCHAR(255) NOT NULL,
    is_default      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ràng buộc Partial Unique Index: Mỗi người dùng có tối đa 1 địa chỉ mặc định
CREATE UNIQUE INDEX idx_user_addresses_default ON user_addresses (user_id) WHERE is_default = true;

-- -----------------------------------------------------------------------------
-- PHÂN VÙNG 2: DANH MỤC, THƯƠNG HIỆU & BIẾN THỂ SẢN PHẨM
-- -----------------------------------------------------------------------------

-- Bảng 3: categories (Cây danh mục 2 cấp: 3 nhóm gốc và các nhóm con)
CREATE TABLE categories (
    id              BIGSERIAL PRIMARY KEY,
    parent_id       BIGINT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    name            VARCHAR(100) NOT NULL,
    slug            VARCHAR(120) NOT NULL UNIQUE,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_categories_not_self_parent CHECK (parent_id <> id)
);

-- Bảng 4: brands (Thương hiệu sản phẩm)
CREATE TABLE brands (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bảng 5: products (Sản phẩm thời trang gốc)
CREATE TABLE products (
    id              BIGSERIAL PRIMARY KEY,
    category_id     BIGINT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    brand_id        BIGINT NULL REFERENCES brands(id) ON DELETE RESTRICT,
    name            VARCHAR(200) NOT NULL,
    slug            VARCHAR(220) NOT NULL UNIQUE,
    description     TEXT NULL,
    base_price      NUMERIC(15,2) NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_products_base_price CHECK (base_price >= 0)
);

-- Bảng 6: product_variants (Biến thể SKU: màu sắc, kích cỡ, chất liệu)
CREATE TABLE product_variants (
    id              BIGSERIAL PRIMARY KEY,
    product_id      BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    sku             VARCHAR(50) NOT NULL UNIQUE,
    color           VARCHAR(50) NULL,
    size            VARCHAR(20) NOT NULL DEFAULT 'FREESIZE',
    material        VARCHAR(100) NULL,
    price_override  NUMERIC(15,2) NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_variants_price_override CHECK (price_override >= 0),
    -- Ràng buộc PostgreSQL 15+: NULL cũng được coi là bằng nhau để chống tạo trùng biến thể
    CONSTRAINT uq_product_variant_attributes UNIQUE NULLS NOT DISTINCT (product_id, color, size, material)
);

-- Bảng 7: product_images (Bộ sưu tập ảnh sản phẩm liên kết theo màu)
CREATE TABLE product_images (
    id              BIGSERIAL PRIMARY KEY,
    product_id      BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    color           VARCHAR(50) NULL,
    image_url       VARCHAR(500) NOT NULL,
    is_thumbnail    BOOLEAN NOT NULL DEFAULT FALSE,
    display_order   INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ràng buộc Partial Unique Index: Mỗi sản phẩm chỉ có tối đa 1 ảnh đại diện (thumbnail)
CREATE UNIQUE INDEX idx_product_images_thumbnail ON product_images (product_id) WHERE is_thumbnail = true;

-- -----------------------------------------------------------------------------
-- PHÂN VÙNG 3: GIỎ HÀNG SERVER-SIDE
-- -----------------------------------------------------------------------------

-- Bảng 8: carts (Giỏ hàng của khách hàng thành viên)
CREATE TABLE carts (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bảng 9: cart_items (Các món hàng trong giỏ)
CREATE TABLE cart_items (
    id                  BIGSERIAL PRIMARY KEY,
    cart_id             BIGINT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    product_variant_id  BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    quantity            INT NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_cart_items_quantity CHECK (quantity > 0 AND quantity <= 20),
    CONSTRAINT uq_cart_variant UNIQUE (cart_id, product_variant_id)
);

-- -----------------------------------------------------------------------------
-- PHÂN VÙNG 4: ĐƠN HÀNG, SNAPSHOT & LỊCH SỬ TRẠNG THÁI
-- -----------------------------------------------------------------------------

-- Bảng 10: orders (Đơn hàng thương mại điện tử)
CREATE TABLE orders (
    id                  BIGSERIAL PRIMARY KEY,
    order_code          VARCHAR(30) NOT NULL UNIQUE,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    idempotency_key     VARCHAR(100) NOT NULL,
    receiver_name       VARCHAR(100) NOT NULL,
    receiver_phone      VARCHAR(20) NOT NULL,
    shipping_address    VARCHAR(500) NOT NULL,
    note                TEXT NULL,
    total_item_amount   NUMERIC(15,2) NOT NULL,
    shipping_fee        NUMERIC(15,2) NOT NULL,
    total_amount        NUMERIC(15,2) NOT NULL,
    order_status        VARCHAR(30) NOT NULL,
    payment_status      VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
    payment_method      VARCHAR(20) NOT NULL DEFAULT 'COD',
    version             BIGINT NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    delivered_at        TIMESTAMPTZ NULL,
    cancelled_at        TIMESTAMPTZ NULL,
    -- Ràng buộc chống đặt trùng Idempotency theo cặp người dùng (BR-06)
    CONSTRAINT uq_orders_user_idempotency UNIQUE (user_id, idempotency_key),
    CONSTRAINT chk_orders_total_calc CHECK (total_amount = total_item_amount + shipping_fee),
    CONSTRAINT chk_orders_item_amount CHECK (total_item_amount >= 0),
    CONSTRAINT chk_orders_shipping_fee CHECK (shipping_fee >= 0),
    CONSTRAINT chk_orders_total_amount CHECK (total_amount >= 0),
    CONSTRAINT chk_orders_status CHECK (order_status IN ('PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED', 'CANCELLED')),
    CONSTRAINT chk_orders_payment_status CHECK (payment_status IN ('UNPAID', 'PAID')),
    CONSTRAINT chk_orders_payment_method CHECK (payment_method IN ('COD'))
);

-- Bảng 11: order_items (Snapshot độc lập từng mặt hàng tại thời điểm mua - BR-05)
CREATE TABLE order_items (
    id                      BIGSERIAL PRIMARY KEY,
    order_id                BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_variant_id      BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
    product_name_snapshot   VARCHAR(200) NOT NULL,
    sku_snapshot            VARCHAR(50) NOT NULL,
    color_snapshot          VARCHAR(50) NULL,
    size_snapshot           VARCHAR(20) NOT NULL,
    material_snapshot       VARCHAR(100) NULL,
    unit_price_snapshot     NUMERIC(15,2) NOT NULL,
    quantity                INT NOT NULL,
    subtotal                NUMERIC(15,2) NOT NULL,
    CONSTRAINT chk_order_items_unit_price CHECK (unit_price_snapshot >= 0),
    CONSTRAINT chk_order_items_quantity CHECK (quantity > 0),
    CONSTRAINT chk_order_items_subtotal CHECK (subtotal = unit_price_snapshot * quantity),
    CONSTRAINT uq_order_items_variant UNIQUE (order_id, product_variant_id)
);

-- Bảng 12: order_status_history (Nhật ký chuyển trạng thái đơn hàng Append-Only)
CREATE TABLE order_status_history (
    id              BIGSERIAL PRIMARY KEY,
    order_id        BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    from_status     VARCHAR(30) NULL,
    to_status       VARCHAR(30) NOT NULL,
    changed_by      BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    reason          TEXT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_order_status_history_to CHECK (
        to_status IN ('PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED', 'CANCELLED')
    ),
    CONSTRAINT chk_order_status_history_from CHECK (
        from_status IS NULL OR
        from_status IN ('PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED', 'CANCELLED')
    )
);

-- -----------------------------------------------------------------------------
-- PHÂN VÙNG 5: QUẢN LÝ KHO & SỔ CÁI BIẾN ĐỘNG APPEND-ONLY
-- -----------------------------------------------------------------------------

-- Bảng 13: inventory (Tồn kho khả dụng hiện tại cho từng biến thể SKU)
CREATE TABLE inventory (
    id                  BIGSERIAL PRIMARY KEY,
    product_variant_id  BIGINT NOT NULL UNIQUE REFERENCES product_variants(id) ON DELETE RESTRICT,
    quantity_available  INT NOT NULL DEFAULT 0,
    low_stock_threshold INT NOT NULL DEFAULT 5,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_inventory_qty CHECK (quantity_available >= 0),
    CONSTRAINT chk_inventory_threshold CHECK (low_stock_threshold >= 0)
);

-- Bảng 14: inventory_transactions (Sổ cái kiểm toán biến động kho Append-Only)
CREATE TABLE inventory_transactions (
    id                  BIGSERIAL PRIMARY KEY,
    product_variant_id  BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
    transaction_type    VARCHAR(30) NOT NULL,
    quantity_change     INT NOT NULL,
    quantity_after      INT NOT NULL,
    order_id            BIGINT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    note                TEXT NULL,
    created_by          BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_inventory_tx_type CHECK (
        transaction_type IN ('IMPORT', 'EXPORT', 'ADJUST', 'ORDER_DEDUCT', 'ORDER_RESTOCK')
    ),
    CONSTRAINT chk_inventory_tx_qty_after CHECK (quantity_after >= 0),
    CONSTRAINT chk_inventory_tx_qty_sign CHECK (
        (transaction_type IN ('IMPORT', 'ORDER_RESTOCK') AND quantity_change > 0) OR
        (transaction_type IN ('EXPORT', 'ORDER_DEDUCT') AND quantity_change < 0) OR
        (transaction_type = 'ADJUST')
    )
);

-- -----------------------------------------------------------------------------
-- CHIẾN LƯỢC LẬP CHỈ MỤC (16 INDEXES TỐI ƯU HIỆU NĂNG NFR-01 <= 300ms)
-- -----------------------------------------------------------------------------

-- 1. Tối ưu hóa truy vấn lọc sản phẩm công khai theo danh mục
CREATE INDEX idx_products_category_active ON products(category_id, is_active);

-- 2. Tối ưu hóa bộ lọc sản phẩm theo thương hiệu
CREATE INDEX idx_products_brand ON products(brand_id);

-- 3. Hỗ trợ tìm kiếm từ khóa tên sản phẩm (khớp tiền tố hoặc chính xác)
CREATE INDEX idx_products_lower_name ON products(lower(name));

-- 4. Tối ưu hóa trang 'Đơn hàng của tôi' của khách hàng (sắp xếp mới nhất)
CREATE INDEX idx_orders_user_created ON orders(user_id, created_at DESC);

-- 5. Tối ưu hóa màn hình danh sách xử lý đơn hàng của nhân viên theo trạng thái
CREATE INDEX idx_orders_status_created ON orders(order_status, created_at DESC);

-- 6. Tối ưu hóa tra cứu nhanh đơn hàng theo số điện thoại người nhận
CREATE INDEX idx_orders_receiver_phone ON orders(receiver_phone);

-- 7. Tối ưu hóa truy vấn báo cáo doanh thu theo mốc thời gian giao hàng thành công (BR-09)
CREATE INDEX idx_orders_delivered_at ON orders(delivered_at);

-- 8. Tối ưu hóa nạp chi tiết các món trong đơn hàng (triệt tiêu lỗi N+1)
CREATE INDEX idx_order_items_order_id ON order_items(order_id);

-- 9. Tối ưu hóa tra cứu lịch sử biến động kho theo từng mã SKU biến thể
CREATE INDEX idx_inventory_tx_variant_created ON inventory_transactions(product_variant_id, created_at DESC);

-- 10. Tối ưu hóa nạp giỏ hàng theo cart_id
CREATE INDEX idx_cart_items_cart_id ON cart_items(cart_id);

-- 11. Tối ưu hóa tra cứu hành trình tiến trình đơn hàng
CREATE INDEX idx_order_status_history_order_id ON order_status_history(order_id);

-- 12. Tối ưu hóa thống kê sản phẩm / biến thể bán chạy nhất
CREATE INDEX idx_order_items_variant_id ON order_items(product_variant_id);

-- 13. Tối ưu hóa truy vết giao dịch kho phát sinh theo đơn hàng
CREATE INDEX idx_inventory_tx_order_id ON inventory_transactions(order_id);

-- 14. Tối ưu hóa tải bộ sưu tập ảnh theo sản phẩm
CREATE INDEX idx_product_images_product_id ON product_images(product_id);

-- 15. Tối ưu hóa nạp danh sách địa chỉ nhận hàng của khách
CREATE INDEX idx_user_addresses_user_id ON user_addresses(user_id);

-- 16. Tối ưu hóa nạp danh mục con theo danh mục cha
CREATE INDEX idx_categories_parent_id ON categories(parent_id);

