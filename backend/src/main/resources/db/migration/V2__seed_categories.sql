-- =============================================================================
-- V2__seed_categories.sql: Nạp cây danh mục chuẩn 2 cấp cho shop thời trang
-- Cấp 1: 3 nhóm gốc (Quần áo, Trang sức, Phụ kiện) với parent_id = NULL
-- Cấp 2: Các danh mục con trực thuộc với parent_id trỏ về nhóm gốc tương ứng
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. NẠP 3 NHÓM GỐC CẤP 1 (parent_id = NULL)
-- -----------------------------------------------------------------------------
INSERT INTO categories (id, parent_id, name, slug, is_active, created_at, updated_at) VALUES
(1, NULL, 'Quần áo', 'quan-ao', true, NOW(), NOW()),
(2, NULL, 'Trang sức', 'trang-suc', true, NOW(), NOW()),
(3, NULL, 'Phụ kiện', 'phu-kien', true, NOW(), NOW());

-- -----------------------------------------------------------------------------
-- 2. NẠP CÁC DANH MỤC CON CẤP 2 THUỘC 'QUẦN ÁO' (parent_id = 1)
-- -----------------------------------------------------------------------------
INSERT INTO categories (id, parent_id, name, slug, is_active, created_at, updated_at) VALUES
(101, 1, 'Áo thun', 'ao-thun', true, NOW(), NOW()),
(102, 1, 'Áo sơ mi', 'ao-so-mi', true, NOW(), NOW()),
(103, 1, 'Áo khoác', 'ao-khoac', true, NOW(), NOW()),
(104, 1, 'Quần jean', 'quan-jean', true, NOW(), NOW()),
(105, 1, 'Quần tây', 'quan-tay', true, NOW(), NOW()),
(106, 1, 'Váy & Đầm', 'vay-dam', true, NOW(), NOW());

-- -----------------------------------------------------------------------------
-- 3. NẠP CÁC DANH MỤC CON CẤP 2 THUỘC 'TRANG SỨC' (parent_id = 2)
-- -----------------------------------------------------------------------------
INSERT INTO categories (id, parent_id, name, slug, is_active, created_at, updated_at) VALUES
(201, 2, 'Nhẫn', 'nhan', true, NOW(), NOW()),
(202, 2, 'Dây chuyền', 'day-chuyen', true, NOW(), NOW()),
(203, 2, 'Vòng tay', 'vong-tay', true, NOW(), NOW()),
(204, 2, 'Bông tai', 'bong-tai', true, NOW(), NOW());

-- -----------------------------------------------------------------------------
-- 4. NẠP CÁC DANH MỤC CON CẤP 2 THUỘC 'PHỤ KIỆN' (parent_id = 3)
-- -----------------------------------------------------------------------------
INSERT INTO categories (id, parent_id, name, slug, is_active, created_at, updated_at) VALUES
(301, 3, 'Túi xách', 'tui-xach', true, NOW(), NOW()),
(302, 3, 'Thắt lưng', 'that-lung', true, NOW(), NOW()),
(303, 3, 'Kính mắt', 'kinh-mat', true, NOW(), NOW()),
(304, 3, 'Mũ & Nón', 'mu-non', true, NOW(), NOW());

-- -----------------------------------------------------------------------------
-- Đồng bộ lại Sequence của bảng categories để các bản ghi mới tự tăng không bị đụng ID
-- -----------------------------------------------------------------------------
SELECT setval('categories_id_seq', (SELECT MAX(id) FROM categories));

