package com.example.fashionshop.report;

import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.inventory.dto.InventoryItemResponse;
import com.example.fashionshop.inventory.repository.InventoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

@Repository
@RequiredArgsConstructor
public class ReportRepository {
    private final NamedParameterJdbcTemplate jdbc;
    private final InventoryRepository inventory;

    public record RevenueRow(LocalDate period, BigDecimal revenue, long deliveredOrders) { }
    public record TopRow(long variantId, String sku, String productName, String color, String size,
                         String material, long quantity) { }

    public List<RevenueRow> revenue(Instant from, Instant to, String groupBy) {
        String period = groupBy.equals("month")
                ? "date_trunc('month', delivered_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date"
                : "(delivered_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date";
        return jdbc.query("SELECT " + period + " AS period, SUM(total_amount) AS revenue, COUNT(*) AS orders " +
                        "FROM orders WHERE order_status = 'DELIVERED' AND payment_status = 'PAID' " +
                        "AND delivered_at >= :from AND delivered_at < :to GROUP BY period ORDER BY period",
                range(from, to), (rs, n) -> new RevenueRow(rs.getDate("period").toLocalDate(),
                        rs.getBigDecimal("revenue"), rs.getLong("orders")));
    }

    public Map<String, Long> statusCounts(Instant from, Instant to) {
        var params = new MapSqlParameterSource();
        String sql = "SELECT order_status, COUNT(*) AS total FROM orders WHERE TRUE";
        if (from != null) { sql += " AND created_at >= :from AND created_at < :to"; params.addValue("from", utc(from)).addValue("to", utc(to)); }
        return jdbc.query(sql + " GROUP BY order_status", params, rs -> {
            var result = new java.util.HashMap<String, Long>();
            while (rs.next()) result.put(rs.getString("order_status"), rs.getLong("total"));
            return result;
        });
    }

    public List<TopRow> top(Instant from, Instant to, int limit) {
        return jdbc.query("""
                WITH sold AS (
                  SELECT i.product_variant_id, SUM(i.quantity) AS quantity
                  FROM order_items i JOIN orders o ON o.id = i.order_id
                  WHERE o.order_status = 'DELIVERED' AND o.payment_status = 'PAID'
                    AND o.delivered_at >= :from AND o.delivered_at < :to
                  GROUP BY i.product_variant_id
                ), latest AS (
                  SELECT DISTINCT ON (i.product_variant_id) i.product_variant_id,
                    i.sku_snapshot, i.product_name_snapshot, i.color_snapshot,
                    i.size_snapshot, i.material_snapshot
                  FROM order_items i JOIN orders o ON o.id = i.order_id
                  WHERE o.order_status = 'DELIVERED' AND o.payment_status = 'PAID'
                    AND o.delivered_at >= :from AND o.delivered_at < :to
                  ORDER BY i.product_variant_id, o.delivered_at DESC, o.id DESC, i.id DESC
                )
                SELECT s.product_variant_id, l.sku_snapshot, l.product_name_snapshot,
                  l.color_snapshot, l.size_snapshot, l.material_snapshot, s.quantity
                FROM sold s JOIN latest l USING (product_variant_id)
                ORDER BY s.quantity DESC, s.product_variant_id ASC LIMIT :limit
                """, range(from, to).addValue("limit", limit), (rs, n) -> new TopRow(
                rs.getLong("product_variant_id"), rs.getString("sku_snapshot"),
                rs.getString("product_name_snapshot"), rs.getString("color_snapshot"),
                rs.getString("size_snapshot"), rs.getString("material_snapshot"), rs.getLong("quantity")));
    }

    public PagedResponse<InventoryItemResponse> lowStock(int page, int size) {
        return PagedResponse.from(inventory.lowStockReport(PageRequest.of(page, size)));
    }

    private static MapSqlParameterSource range(Instant from, Instant to) {
        return new MapSqlParameterSource().addValue("from", utc(from)).addValue("to", utc(to));
    }

    private static OffsetDateTime utc(Instant instant) { return instant.atOffset(ZoneOffset.UTC); }
}
