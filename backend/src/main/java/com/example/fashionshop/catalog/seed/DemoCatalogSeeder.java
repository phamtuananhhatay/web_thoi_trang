package com.example.fashionshop.catalog.seed;

import com.example.fashionshop.catalog.dto.CreateProductRequest;
import com.example.fashionshop.catalog.dto.VariantRequest;
import com.example.fashionshop.catalog.service.ProductAdminService;
import com.example.fashionshop.catalog.service.ProductImageService;
import com.example.fashionshop.common.dto.StockLine;
import com.example.fashionshop.inventory.service.InventoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Font;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.util.List;

@Component
@Profile("(dev | demo) & !perf")
@RequiredArgsConstructor
public class DemoCatalogSeeder {

    private static final List<Fixture> FIXTURES = List.of(
            new Fixture("ao-thun", "ao-thun", "Áo thun cotton", 200000, "Cotton", "M", "L"),
            new Fixture("ao-so-mi", "ao-so-mi", "Áo sơ mi linen", 320000, "Linen", "S", "M"),
            new Fixture("ao-khoac", "ao-khoac", "Áo khoác nhẹ", 520000, "Nylon", "M", "XL"),
            new Fixture("quan-jean", "quan-jean", "Quần jean dáng thẳng", 450000, "Denim", "28", "30"),
            new Fixture("nhan", "nhan", "Nhẫn bạc trơn", 280000, "Bạc", "16", "18"),
            new Fixture("day-chuyen", "day-chuyen", "Dây chuyền bạc", 390000, "Bạc", "40CM", "45CM"),
            new Fixture("vong-tay", "vong-tay", "Vòng tay mắt xích", 260000, "Thép", "S", "M"),
            new Fixture("tui", "tui-xach", "Túi đeo vai", 340000, "Da PU", "S", "M"),
            new Fixture("kinh", "kinh-mat", "Kính gọng tròn", 250000, "Acetate", "S", "M"),
            new Fixture("non", "mu-non", "Nón lưỡi trai", 180000, "Cotton", "M", "L")
    );

    private final JdbcTemplate jdbc;
    private final ProductAdminService products;
    private final ProductImageService images;
    private final InventoryService inventory;

    @Transactional(propagation = Propagation.MANDATORY)
    public void seed(long staffId) {
        String brandName = "Fashion Shop Demo";
        jdbc.update("INSERT INTO brands (name) VALUES (?) ON CONFLICT (name) DO NOTHING", brandName);
        Long brandId = jdbc.queryForObject("SELECT id FROM brands WHERE name = ?", Long.class, brandName);

        for (Fixture fixture : FIXTURES) {
            String slug = "demo-" + fixture.key();
            if (Boolean.TRUE.equals(jdbc.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM products WHERE slug = ?)", Boolean.class, slug))) {
                continue;
            }
            Long categoryId = jdbc.queryForObject("SELECT id FROM categories WHERE slug = ?", Long.class, fixture.category());
            var black = new VariantRequest(slug + "-black", "Đen", fixture.firstSize(), fixture.material(), null);
            var white = new VariantRequest(slug + "-white", "Trắng", fixture.secondSize(), fixture.material(),
                    BigDecimal.valueOf(fixture.price() + 50000));
            var product = products.create(new CreateProductRequest(categoryId, brandId, fixture.name(), slug,
                    "Sản phẩm mẫu để thử Catalog và Inventory", BigDecimal.valueOf(fixture.price()), List.of(black, white)));
            images.upload(product.product().id(), swatch(fixture.key(), "DEN", new Color(37, 45, 57)), black.color(), true);
            images.upload(product.product().id(), swatch(fixture.key(), "TRANG", new Color(235, 235, 230)), white.color(), false);

            inventory.importStock(new StockLine(product.variants().getFirst().id(), 12), staffId, "Tồn mẫu lần đầu");
            if (!fixture.key().equals("ao-thun")) {
                inventory.importStock(new StockLine(product.variants().getLast().id(), 3), staffId, "Tồn mẫu lần đầu");
            }
        }
    }

    /** Opt-in Phase 6 fixture: never replenish stock or overwrite existing products on restart. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void seedPhase6(long staffId) {
        String slug = "demo-phase6-boundaries";
        if (Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM products WHERE slug=?)", Boolean.class, slug))) return;
        long category = jdbc.queryForObject("SELECT id FROM categories WHERE slug='ao-thun'", Long.class);
        long brand = jdbc.queryForObject("SELECT id FROM brands WHERE name='Fashion Shop Demo'", Long.class);
        var product = products.create(new CreateProductRequest(category, brand, "SKU kiểm chứng Phase 6", slug,
                "Ngưỡng ship và tranh tồn; chỉ nạp một lần với profile demo,phase6-demo", BigDecimal.valueOf(499999), List.of(
                new VariantRequest("P6-SHIP-499999", "Đen", "M", "Cotton", null),
                new VariantRequest("P6-SHIP-500000", "Trắng", "L", "Cotton", BigDecimal.valueOf(500000)),
                new VariantRequest("P6-RACE-2", "Xanh", "XL", "Cotton", BigDecimal.valueOf(100000)))));
        for (var variant : product.variants()) {
            inventory.importStock(new StockLine(variant.id(), variant.sku().equals("P6-RACE-2") ? 2 : 20),
                    staffId, "Fixture Phase 6 lần đầu");
        }
    }

    private static byte[] swatch(String key, String color, Color sample) {
        var image = new BufferedImage(320, 240, BufferedImage.TYPE_INT_RGB);
        var graphics = image.createGraphics();
        try {
            graphics.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            graphics.setColor(new Color(247, 243, 236));
            graphics.fillRect(0, 0, image.getWidth(), image.getHeight());
            graphics.setColor(sample);
            graphics.fillRoundRect(40, 28, 240, 142, 26, 26);
            graphics.setColor(new Color(37, 45, 57));
            graphics.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 16));
            graphics.drawString(key.toUpperCase(java.util.Locale.ROOT) + " / " + color, 40, 207);
        } finally {
            graphics.dispose();
        }
        try (var bytes = new ByteArrayOutputStream()) {
            ImageIO.write(image, "png", bytes);
            return bytes.toByteArray();
        } catch (IOException ex) {
            throw new UncheckedIOException("Không tạo được ảnh dữ liệu mẫu", ex);
        }
    }

    private record Fixture(String key, String category, String name, int price, String material,
                           String firstSize, String secondSize) {
    }
}
