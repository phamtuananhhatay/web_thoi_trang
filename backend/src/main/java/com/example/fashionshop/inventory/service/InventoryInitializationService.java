package com.example.fashionshop.inventory.service;

import com.example.fashionshop.inventory.dto.InventorySnapshot;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class InventoryInitializationService {

    private final NamedParameterJdbcTemplate jdbc;

    @Transactional(propagation = Propagation.MANDATORY)
    public void initialize(long variantId) {
        jdbc.update("INSERT INTO inventory (product_variant_id) VALUES (:id)", Map.of("id", variantId));
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void initializeAll(Collection<Long> variantIds) {
        if (!variantIds.isEmpty()) {
            jdbc.update("""
                    INSERT INTO inventory (product_variant_id)
                    SELECT unnest(ARRAY[:ids]::bigint[])
                    """, Map.of("ids", variantIds));
        }
    }

    @Transactional(readOnly = true)
    public Map<Long, InventorySnapshot> findByVariantIds(Collection<Long> variantIds) {
        if (variantIds.isEmpty()) {
            return Map.of();
        }
        return jdbc.query("""
                SELECT id, product_variant_id, quantity_available, low_stock_threshold
                FROM inventory
                WHERE product_variant_id IN (:ids)
                """, Map.of("ids", variantIds), (row, index) -> new InventorySnapshot(
                row.getLong("id"), row.getLong("product_variant_id"),
                row.getInt("quantity_available"), row.getInt("low_stock_threshold")))
                .stream().collect(Collectors.toMap(InventorySnapshot::variantId, Function.identity()));
    }
}
