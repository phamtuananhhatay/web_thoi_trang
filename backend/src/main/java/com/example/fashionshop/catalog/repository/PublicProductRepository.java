package com.example.fashionshop.catalog.repository;

import com.example.fashionshop.catalog.dto.CatalogFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
@RequiredArgsConstructor
public class PublicProductRepository {

    private static final String EFFECTIVE_PRICE = "COALESCE(v.price_override, p.base_price)";
    private static final String VISIBLE_PRODUCTS = """
            FROM products p
            JOIN categories c ON c.id = p.category_id AND c.is_active
            LEFT JOIN categories parent ON parent.id = c.parent_id
            LEFT JOIN brands b ON b.id = p.brand_id
            JOIN product_variants v ON v.product_id = p.id AND v.is_active
            WHERE p.is_active
              AND (c.parent_id IS NULL OR parent.is_active)
              AND (p.brand_id IS NULL OR b.is_active)
            """;
    private static final String PRODUCT_COLUMNS = "p.id, p.name, p.slug, p.description, p.category_id, p.brand_id";
    private static final RowMapper<ProductRow> PRODUCT_MAPPER = (row, index) -> new ProductRow(
            row.getLong("id"), row.getString("name"), row.getString("slug"), row.getString("description"),
            row.getLong("category_id"), row.getObject("brand_id", Long.class), row.getBigDecimal("price"));

    private final NamedParameterJdbcTemplate jdbc;

    public PageRows findPage(CatalogFilter filter) {
        var parameters = new MapSqlParameterSource();
        StringBuilder sql = new StringBuilder(VISIBLE_PRODUCTS);
        if (hasText(filter.keyword())) {
            sql.append(" AND LOWER(p.name) LIKE LOWER(:keyword) ESCAPE '!'");
            String keyword = filter.keyword().strip()
                    .replace("!", "!!").replace("%", "!%").replace("_", "!_");
            parameters.addValue("keyword", "%" + keyword + "%");
        }
        if (filter.categoryId() != null) {
            sql.append(" AND (c.id = :categoryId OR c.parent_id = :categoryId)");
            parameters.addValue("categoryId", filter.categoryId());
        }
        if (filter.brandId() != null) {
            sql.append(" AND p.brand_id = :brandId");
            parameters.addValue("brandId", filter.brandId());
        }
        appendVariantFilters(sql, parameters, filter);
        long total = jdbc.queryForObject("SELECT COUNT(DISTINCT p.id) " + sql, parameters, Long.class);
        long offset = (long) filter.page() * filter.limit();
        if (offset >= total) {
            return new PageRows(List.of(), total);
        }
        String order = switch (filter.sort()) {
            case "price_asc" -> "price ASC, p.id ASC";
            case "price_desc" -> "price DESC, p.id ASC";
            default -> "p.created_at DESC, p.id DESC";
        };
        parameters.addValue("limit", filter.limit()).addValue("offset", offset);
        return new PageRows(jdbc.query(productQuery(sql) + " ORDER BY " + order + " LIMIT :limit OFFSET :offset",
                parameters, PRODUCT_MAPPER), total);
    }

    public Optional<ProductRow> findVisible(long id) {
        return jdbc.query(productQuery(VISIBLE_PRODUCTS + " AND p.id = :id"),
                new MapSqlParameterSource("id", id), PRODUCT_MAPPER).stream().findFirst();
    }

    public Optional<VariantRow> findActiveVariant(long id) {
        return jdbc.query("""
                SELECT v.id, v.product_id, v.sku, v.color, v.size, v.material,
                """ + EFFECTIVE_PRICE + """
                 AS price
                FROM product_variants v JOIN products p ON p.id = v.product_id
                WHERE v.id = :id AND v.is_active
                """, new MapSqlParameterSource("id", id),
                (row, index) -> new VariantRow(row.getLong("id"), row.getLong("product_id"),
                        row.getString("sku"), row.getString("color"), row.getString("size"),
                        row.getString("material"), row.getBigDecimal("price")))
                .stream().findFirst();
    }

    public List<VariantRow> findActiveVariants(Collection<Long> productIds, CatalogFilter filter) {
        var parameters = new MapSqlParameterSource("ids", productIds);
        var sql = new StringBuilder("""
                SELECT v.id, v.product_id, v.sku, v.color, v.size, v.material,
                """).append(EFFECTIVE_PRICE).append("""
                 AS price
                FROM product_variants v JOIN products p ON p.id = v.product_id
                WHERE v.is_active AND v.product_id IN (:ids)
                """);
        if (filter != null) {
            appendVariantFilters(sql, parameters, filter);
        }
        sql.append(" ORDER BY v.product_id, v.id");
        return jdbc.query(sql.toString(), parameters, (row, index) -> new VariantRow(
                row.getLong("id"), row.getLong("product_id"), row.getString("sku"), row.getString("color"),
                row.getString("size"), row.getString("material"), row.getBigDecimal("price")));
    }

    private static String productQuery(CharSequence criteria) {
        return "SELECT " + PRODUCT_COLUMNS + ", MIN(" + EFFECTIVE_PRICE + ") AS price " + criteria + " GROUP BY p.id";
    }

    private static void appendVariantFilters(StringBuilder sql, MapSqlParameterSource parameters, CatalogFilter filter) {
        if (hasText(filter.color())) {
            sql.append(" AND LOWER(v.color) = LOWER(:color)");
            parameters.addValue("color", filter.color().strip());
        }
        if (hasText(filter.size())) {
            sql.append(" AND LOWER(v.size) = LOWER(:size)");
            parameters.addValue("size", filter.size().strip());
        }
        if (filter.minPrice() != null) {
            sql.append(" AND ").append(EFFECTIVE_PRICE).append(" >= :minPrice");
            parameters.addValue("minPrice", filter.minPrice());
        }
        if (filter.maxPrice() != null) {
            sql.append(" AND ").append(EFFECTIVE_PRICE).append(" <= :maxPrice");
            parameters.addValue("maxPrice", filter.maxPrice());
        }
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    public record ProductRow(long id, String name, String slug, String description, long categoryId, Long brandId,
                             BigDecimal representativePrice) {
    }

    public record VariantRow(long id, long productId, String sku, String color, String size, String material,
                             BigDecimal effectivePrice) {
    }

    public record PageRows(List<ProductRow> items, long total) {
    }
}
