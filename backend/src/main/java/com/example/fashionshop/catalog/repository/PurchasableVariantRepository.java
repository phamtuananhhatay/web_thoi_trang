package com.example.fashionshop.catalog.repository;

import com.example.fashionshop.catalog.dto.PurchasableVariant;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Map;

@Repository
@RequiredArgsConstructor
public class PurchasableVariantRepository {
    private final NamedParameterJdbcTemplate jdbc;

    public List<PurchasableVariant> findByIds(Collection<Long> ids) {
        if (ids.isEmpty()) return List.of();
        return jdbc.query("""
                SELECT v.id, p.name, v.sku, v.color, v.size, v.material, p.base_price, v.price_override,
                       (v.is_active AND p.is_active AND c.is_active
                        AND (c.parent_id IS NULL OR parent.is_active)
                        AND (p.brand_id IS NULL OR b.is_active)) AS active
                FROM product_variants v
                JOIN products p ON p.id = v.product_id
                JOIN categories c ON c.id = p.category_id
                LEFT JOIN categories parent ON parent.id = c.parent_id
                LEFT JOIN brands b ON b.id = p.brand_id
                WHERE v.id IN (:ids)
                """, Map.of("ids", ids), (rs, index) -> new PurchasableVariant(
                rs.getLong("id"), rs.getString("name"), rs.getString("sku"), rs.getString("color"),
                rs.getString("size"), rs.getString("material"), rs.getBigDecimal("base_price"),
                rs.getBigDecimal("price_override"), rs.getBoolean("active")));
    }
}
