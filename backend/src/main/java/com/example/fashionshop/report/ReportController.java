package com.example.fashionshop.report;

import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.inventory.dto.InventoryItemResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/admin/reports")
@RequiredArgsConstructor
@Tag(name = "Báo cáo Admin", description = "Chỉ Admin; from bao gồm, to loại trừ, ngày theo Asia/Ho_Chi_Minh")
@SecurityRequirement(name = "Bearer Authentication")
public class ReportController {
    private final ReportService reports;

    @GetMapping("/revenue")
    @Operation(summary = "Doanh thu và số đơn đã giao", description = "DELIVERED/PAID, gồm phí ship; groupBy day hoặc month. Ngày trống bằng 0. Kỳ tối đa 366 ngày.")
    public ApiResponse<ReportService.Revenue> revenue(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "day") String groupBy) {
        return ApiResponse.success(reports.revenue(from, to, groupBy));
    }

    @GetMapping("/order-summary")
    @Operation(summary = "Số lượng và tỷ lệ đơn theo trạng thái", description = "Nếu có kỳ, lọc theo created_at. Không truyền kỳ để xem toàn bộ.")
    public ApiResponse<ReportService.Summary> summary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ApiResponse.success(reports.summary(from, to));
    }

    @GetMapping("/top-selling")
    @Operation(summary = "Top SKU bán chạy", description = "Cộng số lượng snapshot của đơn DELIVERED/PAID trong kỳ giao; limit 1–20, mặc định 5.")
    public ApiResponse<ReportService.TopSelling> top(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "5") int limit) {
        return ApiResponse.success(reports.top(from, to, limit));
    }

    @GetMapping("/low-stock")
    @Operation(summary = "SKU tồn thấp", description = "Tồn hiện tại <= ngưỡng, gồm SKU ẩn; page từ 0, size 1–50.")
    public ApiResponse<PagedResponse<InventoryItemResponse>> lowStock(
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success(reports.lowStock(page, size));
    }
}
