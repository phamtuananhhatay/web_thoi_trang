package com.example.fashionshop.report;

import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.inventory.dto.InventoryItemResponse;
import com.example.fashionshop.order.entity.OrderStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReportService {
    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");
    private final ReportRepository reports;

    public record Period(LocalDate from, LocalDate to, String timezone) { }
    public record RevenuePoint(LocalDate period, BigDecimal revenue, long deliveredOrders) { }
    public record Revenue(Period period, String groupBy, BigDecimal totalRevenue,
                          long totalDeliveredOrders, List<RevenuePoint> points) { }
    public record StatusCount(OrderStatus status, long count, BigDecimal percentage) { }
    public record Summary(Period period, String basis, long totalOrders, List<StatusCount> statuses) { }
    public record TopSelling(Period period, List<ReportRepository.TopRow> items) { }

    @Transactional(readOnly = true)
    public Revenue revenue(LocalDate from, LocalDate to, String groupBy) {
        var period = period(from, to);
        if (!groupBy.equals("day") && !groupBy.equals("month")) throw new BadRequestException("groupBy phải là day hoặc month");
        var rows = reports.revenue(start(from), start(to), groupBy);
        var points = new ArrayList<RevenuePoint>();
        var cursor = groupBy.equals("month") ? from.withDayOfMonth(1) : from;
        while (cursor.isBefore(to)) {
            LocalDate key = cursor;
            var row = rows.stream().filter(r -> r.period().equals(key)).findFirst().orElse(null);
            points.add(new RevenuePoint(key, row == null ? BigDecimal.ZERO : row.revenue(),
                    row == null ? 0 : row.deliveredOrders()));
            cursor = groupBy.equals("month") ? cursor.plusMonths(1) : cursor.plusDays(1);
        }
        return new Revenue(period, groupBy, points.stream().map(RevenuePoint::revenue).reduce(BigDecimal.ZERO, BigDecimal::add),
                points.stream().mapToLong(RevenuePoint::deliveredOrders).sum(), points);
    }

    @Transactional(readOnly = true)
    public Summary summary(LocalDate from, LocalDate to) {
        if ((from == null) != (to == null)) throw new BadRequestException("Cần truyền đủ from và to");
        Period period = from == null ? null : period(from, to);
        var counts = reports.statusCounts(from == null ? null : start(from), to == null ? null : start(to));
        long total = counts.values().stream().mapToLong(Long::longValue).sum();
        var statuses = Arrays.stream(OrderStatus.values()).map(status -> {
            long count = counts.getOrDefault(status.name(), 0L);
            BigDecimal pct = total == 0 ? BigDecimal.ZERO : BigDecimal.valueOf(count).multiply(BigDecimal.valueOf(100))
                    .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP);
            return new StatusCount(status, count, pct);
        }).toList();
        return new Summary(period, "created_at", total, statuses);
    }

    @Transactional(readOnly = true)
    public TopSelling top(LocalDate from, LocalDate to, int limit) {
        var period = period(from, to);
        if (limit < 1 || limit > 20) throw new BadRequestException("limit phải từ 1 đến 20");
        return new TopSelling(period, reports.top(start(from), start(to), limit));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PagedResponse<InventoryItemResponse> lowStock(int page, int size) {
        if (page < 0 || size < 1 || size > 50) throw new BadRequestException("Trang phải không âm và size từ 1 đến 50");
        return reports.lowStock(page, size);
    }

    private static Period period(LocalDate from, LocalDate to) {
        if (from == null || to == null || !from.isBefore(to) || ChronoUnit.DAYS.between(from, to) > 366)
            throw new BadRequestException("Kỳ báo cáo không hợp lệ hoặc dài hơn 366 ngày");
        return new Period(from, to, VN.getId());
    }

    private static Instant start(LocalDate date) { return date.atStartOfDay(VN).toInstant(); }
}
