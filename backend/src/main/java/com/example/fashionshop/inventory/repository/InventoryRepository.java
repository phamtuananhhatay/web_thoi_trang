package com.example.fashionshop.inventory.repository;

import com.example.fashionshop.common.entity.ActorType;
import com.example.fashionshop.inventory.dto.InventoryItemResponse;
import com.example.fashionshop.inventory.dto.InventoryTransactionResponse;
import com.example.fashionshop.inventory.dto.InventoryTransactionType;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalInt;

@Repository
@RequiredArgsConstructor
public class InventoryRepository {

    private static final String INVENTORY_COLUMNS = """
            SELECT i.id, v.id AS variant_id, v.sku, p.id AS product_id, p.name AS product_name,
                v.is_active AS variant_active, p.is_active AS product_active, i.quantity_available,
                i.low_stock_threshold, i.quantity_available <= i.low_stock_threshold AS low_stock, i.updated_at
            """;
    private static final String INVENTORY_FROM = """
            FROM inventory i
            JOIN product_variants v ON v.id = i.product_variant_id
            JOIN products p ON p.id = v.product_id
            WHERE TRUE
            """;
    private static final RowMapper<InventoryItemResponse> ITEM_MAPPER = (row, index) -> new InventoryItemResponse(
            row.getLong("id"), row.getLong("variant_id"), row.getString("sku"), row.getLong("product_id"),
            row.getString("product_name"), row.getBoolean("variant_active"), row.getBoolean("product_active"),
            row.getInt("quantity_available"), row.getInt("low_stock_threshold"), row.getBoolean("low_stock"),
            row.getObject("updated_at", OffsetDateTime.class));

    private static final String HISTORY_COLUMNS = """
            SELECT t.id, t.product_variant_id, v.sku, t.transaction_type, t.quantity_change, t.quantity_after,
                t.order_id, t.note, t.created_by, u.full_name AS created_by_name, t.created_at, t.actor_type
            """;
    private static final String HISTORY_FROM = """
            FROM inventory_transactions t
            JOIN product_variants v ON v.id = t.product_variant_id
            LEFT JOIN users u ON u.id = t.created_by
            WHERE TRUE
            """;
    private static final RowMapper<InventoryTransactionResponse> HISTORY_MAPPER = (row, index) ->
            new InventoryTransactionResponse(row.getLong("id"), row.getLong("product_variant_id"), row.getString("sku"),
                    InventoryTransactionType.valueOf(row.getString("transaction_type")), row.getInt("quantity_change"),
                    row.getInt("quantity_after"), row.getObject("order_id", Long.class), row.getString("note"),
                    row.getObject("created_by", Long.class), row.getString("created_by_name"),
                    row.getObject("created_at", OffsetDateTime.class), ActorType.valueOf(row.getString("actor_type")));

    private final NamedParameterJdbcTemplate jdbc;

    public OptionalInt changeQuantity(long variantId, int delta) {
        return queryQuantity("""
                UPDATE inventory
                SET quantity_available = quantity_available + :delta, updated_at = clock_timestamp()
                WHERE product_variant_id = :variantId
                  AND CAST(quantity_available AS bigint) + :delta BETWEEN 0 AND 2147483647
                RETURNING quantity_available
                """, Map.of("variantId", variantId, "delta", delta));
    }

    public OptionalInt quantity(long variantId) {
        return queryQuantity("SELECT quantity_available FROM inventory WHERE product_variant_id = :variantId",
                Map.of("variantId", variantId));
    }

    public OptionalInt lockQuantity(long variantId) {
        return queryQuantity("""
                SELECT quantity_available FROM inventory WHERE product_variant_id = :variantId FOR UPDATE
                """, Map.of("variantId", variantId));
    }

    public int setQuantity(long variantId, int quantity) {
        return jdbc.queryForObject("""
                UPDATE inventory SET quantity_available = :quantity, updated_at = clock_timestamp()
                WHERE product_variant_id = :variantId RETURNING quantity_available
                """, Map.of("variantId", variantId, "quantity", quantity), Integer.class);
    }

    public boolean setThreshold(long variantId, int threshold) {
        return jdbc.update("""
                UPDATE inventory SET low_stock_threshold = :threshold, updated_at = clock_timestamp()
                WHERE product_variant_id = :variantId
                """, Map.of("variantId", variantId, "threshold", threshold)) == 1;
    }

    public Optional<InventoryItemResponse> findItem(long variantId) {
        return jdbc.query(INVENTORY_COLUMNS + INVENTORY_FROM + " AND v.id = :id",
                Map.of("id", variantId), ITEM_MAPPER).stream().findFirst();
    }

    public InventoryTransactionResponse append(long variantId, InventoryTransactionType type, int delta,
                                               int quantityAfter, Long orderId, String note, long actorId) {
        return appendWithActor(variantId, type, delta, quantityAfter, orderId, note, "USER", actorId);
    }

    public InventoryTransactionResponse appendSystemRestock(long variantId, int delta, int quantityAfter,
                                                           long orderId, String note) {
        return appendWithActor(variantId, InventoryTransactionType.ORDER_RESTOCK, delta, quantityAfter,
                orderId, note, "SYSTEM", null);
    }

    private InventoryTransactionResponse appendWithActor(long variantId, InventoryTransactionType type, int delta,
                                                         int quantityAfter, Long orderId, String note,
                                                         String actorType, Long actorId) {
        var params = new MapSqlParameterSource().addValue("variantId", variantId)
                .addValue("type", type.name()).addValue("delta", delta).addValue("quantityAfter", quantityAfter)
                .addValue("orderId", orderId).addValue("note", note)
                .addValue("actorId", actorId, java.sql.Types.BIGINT).addValue("actorType", actorType);
        // Dùng thời điểm ghi thực tế sau khi đã khóa và cập nhật dòng tồn.
        Long id = jdbc.queryForObject("""
                INSERT INTO inventory_transactions
                    (product_variant_id, transaction_type, quantity_change, quantity_after, order_id, note,
                     created_by, created_at, actor_type)
                VALUES (:variantId, :type, :delta, :quantityAfter, :orderId, :note, :actorId, clock_timestamp(), :actorType)
                RETURNING id
                """, params, Long.class);
        return jdbc.queryForObject(HISTORY_COLUMNS + HISTORY_FROM + " AND t.id = :id",
                Map.of("id", id), HISTORY_MAPPER);
    }

    public Page<InventoryItemResponse> list(String keyword, boolean lowStock, Pageable page) {
        var params = new MapSqlParameterSource();
        var criteria = new StringBuilder(INVENTORY_FROM);
        if (keyword != null && !keyword.isBlank()) {
            criteria.append(" AND (v.sku ILIKE :keyword ESCAPE '!' OR p.name ILIKE :keyword ESCAPE '!')");
            String escaped = keyword.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_");
            params.addValue("keyword", "%" + escaped + "%");
        }
        if (lowStock) {
            criteria.append(" AND i.quantity_available <= i.low_stock_threshold");
        }
        return page(INVENTORY_COLUMNS, criteria, "v.sku ASC, i.id ASC", params, page, ITEM_MAPPER);
    }

    public Page<InventoryItemResponse> lowStockReport(Pageable page) {
        return page(INVENTORY_COLUMNS, new StringBuilder(INVENTORY_FROM)
                        .append(" AND i.quantity_available <= i.low_stock_threshold"),
                "i.quantity_available ASC, v.id ASC", new MapSqlParameterSource(), page, ITEM_MAPPER);
    }

    public Page<InventoryTransactionResponse> history(String sku, InventoryTransactionType type,
                                                      OffsetDateTime from, OffsetDateTime to, Pageable page) {
        var params = new MapSqlParameterSource();
        var criteria = new StringBuilder(HISTORY_FROM);
        if (sku != null && !sku.isBlank()) {
            criteria.append(" AND v.sku = :sku");
            params.addValue("sku", sku.strip());
        }
        if (type != null) {
            criteria.append(" AND t.transaction_type = :type");
            params.addValue("type", type.name());
        }
        if (from != null) {
            criteria.append(" AND t.created_at >= :from");
            params.addValue("from", from);
        }
        if (to != null) {
            criteria.append(" AND t.created_at < :to");
            params.addValue("to", to);
        }
        return page(HISTORY_COLUMNS, criteria, "t.created_at DESC, t.id DESC", params, page, HISTORY_MAPPER);
    }

    private OptionalInt queryQuantity(String sql, Map<String, ?> parameters) {
        return jdbc.query(sql, parameters, (row, index) -> row.getInt("quantity_available"))
                .stream().mapToInt(Integer::intValue).findFirst();
    }

    private <T> Page<T> page(String columns, CharSequence criteria, String order,
                             MapSqlParameterSource params, Pageable page, RowMapper<T> mapper) {
        long total = jdbc.queryForObject("SELECT count(*) " + criteria, params, Long.class);
        params.addValue("limit", page.getPageSize()).addValue("offset", page.getOffset());
        var rows = jdbc.query(columns + criteria + " ORDER BY " + order + " LIMIT :limit OFFSET :offset", params, mapper);
        return new PageImpl<>(rows, page, total);
    }
}
