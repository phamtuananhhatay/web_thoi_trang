package com.example.fashionshop.order.controller;

import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.order.dto.OrderFilter;
import com.example.fashionshop.order.dto.OrderResponse;
import com.example.fashionshop.order.service.OrderReadService;
import com.example.fashionshop.user.entity.Role;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Tra cứu đơn hàng", description = "Snapshot đơn và lịch sử; Customer chỉ xem đơn của mình, Staff/Admin xem mọi đơn")
public class OrderReadController {
    private final OrderReadService orders;

    @GetMapping("/orders/my-orders")
    @Operation(summary = "Customer xem danh sách đơn của mình",
            description = "Sắp createdAt DESC, id DESC; page từ 0, size 1–50 (mặc định 20). "
                    + "Lọc kết hợp bằng AND. Thời gian có offset, biên [from,to). orderCode/receiverPhone khớp chính xác sau trim. Input sai trả 400.")
    public ApiResponse<PagedResponse<OrderResponse>> myOrders(
            @AuthenticationPrincipal UserPrincipal user,
            @RequestParam(required = false) String status,
            @Parameter(example = "2026-11-13T00:00:00+07:00")
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @Parameter(example = "2026-11-14T00:00:00+07:00")
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(required = false) String receiverPhone,
            @RequestParam(required = false) String orderCode,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success("Danh sách đơn của bạn", orders.myOrders(user.getId(),
                OrderFilter.of(status, from, to, receiverPhone, orderCode, page, size)));
    }

    @GetMapping("/orders/{orderCode}")
    @Operation(summary = "Xem chi tiết đơn theo quyền sở hữu hoặc quyền Staff/Admin",
            description = "Customer đọc đơn khác chủ nhận 403; mã không tồn tại 404. Dòng hàng/địa chỉ là snapshot; lịch sử sắp createdAt ASC, id ASC.")
    public ApiResponse<OrderResponse> detail(@AuthenticationPrincipal UserPrincipal user, @PathVariable String orderCode) {
        var order = user.getRole() == Role.CUSTOMER
                ? orders.customerDetail(orderCode, user.getId()) : orders.internalDetail(orderCode);
        return ApiResponse.success("Chi tiết đơn hàng", order);
    }

    @GetMapping("/admin/orders")
    @Operation(summary = "Staff/Admin tìm kiếm và phân trang mọi đơn hàng",
            description = "status hỗ trợ cả DELIVERY_FAILED/RETURNED. Lọc AND; from/to là ISO-8601 có offset, biên [from,to). "
                    + "orderCode/receiverPhone khớp chính xác sau trim. page từ 0, size 1–50 (mặc định 20), sắp createdAt DESC, id DESC. Input sai trả 400.")
    public ApiResponse<PagedResponse<OrderResponse>> internalOrders(
            @RequestParam(required = false) String status,
            @Parameter(example = "2026-11-13T00:00:00+07:00")
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @Parameter(example = "2026-11-14T00:00:00+07:00")
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(required = false) String receiverPhone,
            @RequestParam(required = false) String orderCode,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success("Danh sách đơn hàng", orders.internalOrders(
                OrderFilter.of(status, from, to, receiverPhone, orderCode, page, size)));
    }

    @GetMapping("/admin/orders/{orderCode}")
    @Operation(summary = "Staff/Admin xem chi tiết, snapshot và lịch sử đơn",
            description = "Mã không tồn tại trả 404; Customer không được truy cập tuyến nội bộ (403).")
    public ApiResponse<OrderResponse> internalDetail(@PathVariable String orderCode) {
        return ApiResponse.success("Chi tiết đơn hàng", orders.internalDetail(orderCode));
    }
}
