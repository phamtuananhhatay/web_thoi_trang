package com.example.fashionshop.catalog.seed;

import com.example.fashionshop.inventory.service.InventoryInitializationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("perf")
@RequiredArgsConstructor
@Slf4j
public class PerformanceCatalogSeeder implements CommandLineRunner {

    private final JdbcTemplate jdbc;
    private final InventoryInitializationService inventory;
    private final Environment environment;

    @Override
    @Transactional
    public void run(String... args) {
        if (environment.acceptsProfiles(Profiles.of("dev", "demo"))) {
            throw new IllegalStateException("Chạy profile perf riêng trên cơ sở dữ liệu hiệu năng");
        }
        jdbc.execute("SELECT pg_advisory_xact_lock(5005, 13)");

        long productCount = count("SELECT count(*) FROM products");
        if (productCount != 0) {
            verifyDataset();
            return;
        }

        jdbc.update("""
                INSERT INTO brands (name)
                SELECT 'Perf Brand ' || n FROM generate_series(1, 5) AS fixture(n)
                ON CONFLICT (name) DO NOTHING
                """);
        jdbc.update("""
                WITH category_choices AS (
                    SELECT id, row_number() OVER (ORDER BY id) AS n
                    FROM categories WHERE slug IN ('ao-thun', 'ao-so-mi', 'nhan', 'day-chuyen', 'tui-xach', 'kinh-mat')
                )
                INSERT INTO products (category_id, brand_id, name, slug, description, base_price)
                SELECT c.id, b.id, 'Perf Product ' || fixture.n, 'perf-product-' || lpad(fixture.n::text, 4, '0'),
                       'Dữ liệu lọc Catalog hiệu năng', 100000 + (fixture.n % 100) * 5000
                FROM generate_series(1, 1000) AS fixture(n)
                JOIN category_choices c ON c.n = ((fixture.n - 1) % 6) + 1
                JOIN brands b ON b.name = 'Perf Brand ' || (((fixture.n - 1) % 5) + 1)
                """);
        var variants = jdbc.queryForList("""
                INSERT INTO product_variants (product_id, sku, color, size, material, price_override)
                SELECT p.id, 'PERF-' || right(p.slug, 4) || '-' || lpad(v.n::text, 2, '0'),
                       (ARRAY['Đen', 'Trắng', 'Xanh', 'Đỏ', 'Be'])[((v.n - 1) % 5) + 1],
                       (ARRAY['M', 'L'])[((v.n - 1) / 5) + 1],
                       (ARRAY['Cotton', 'Linen', 'Da PU'])[((v.n - 1) % 3) + 1],
                       CASE WHEN v.n % 3 = 0 THEN p.base_price + 25000 END
                FROM products p CROSS JOIN generate_series(1, 10) AS v(n)
                WHERE p.slug LIKE 'perf-product-%'
                RETURNING id
                """, Long.class);
        inventory.initializeAll(variants);
        verifyDataset();
        log.info("Đã tạo dữ liệu perf gồm 1000 sản phẩm và 10000 SKU có tồn khởi tạo");
    }

    private void verifyDataset() {
        if (count("SELECT count(*) FROM products") != 1000
                || count("SELECT count(*) FROM products WHERE slug LIKE 'perf-product-%'") != 1000
                || count("SELECT count(*) FROM product_variants") != 10000
                || count("SELECT count(*) FROM product_variants WHERE sku LIKE 'PERF-%'") != 10000
                || count("SELECT count(*) FROM inventory") != 10000) {
            throw new IllegalStateException("Profile perf cần DB riêng, sạch hoặc đã có đầy đủ fixture perf");
        }
    }

    private long count(String sql) {
        return jdbc.queryForObject(sql, Long.class);
    }
}
