package com.example.fashionshop.order.controller;

import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.order.dto.CancelOrderRequest;
import com.example.fashionshop.order.dto.OrderResponse;
import com.example.fashionshop.order.service.OrderCancellationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Hủy đơn", description = "Hủy và hoàn kho trong cùng transaction; tự hủy là tác vụ nội bộ, không có endpoint")
public class OrderCancellationController {
    private final OrderCancellationService cancellations;

    @PostMapping("/orders/{orderCode}/cancel")
    @Operation(summary = "Customer hủy đơn PENDING của mình", description = "reason không bắt buộc, tối đa 1000 ký tự. Khác chủ 403, mã thiếu 404, trạng thái không còn PENDING 409. Hoàn kho đúng một lần; đơn đã tới hạn vẫn hủy được nếu còn PENDING.")
    public ApiResponse<OrderResponse> customer(@PathVariable String orderCode, @AuthenticationPrincipal UserPrincipal actor,
                                               @Valid @RequestBody CancelOrderRequest request) {
        return ApiResponse.success("Hủy đơn thành công", cancellations.cancelCustomer(orderCode, request, actor.getId(), actor.getRole()));
    }

    @PostMapping("/admin/orders/{orderCode}/cancel")
    @Operation(summary = "Staff/Admin hủy PENDING/CONFIRMED/PREPARING", description = "Bắt buộc reason sau trim, tối đa 1000 ký tự. Thiếu lý do 400; mã thiếu 404; trạng thái không cho hủy 409. Cập nhật trạng thái, version, lịch sử USER và hoàn kho cùng transaction.")
    public ApiResponse<OrderResponse> staff(@PathVariable String orderCode, @AuthenticationPrincipal UserPrincipal actor,
                                            @Valid @RequestBody CancelOrderRequest request) {
        return ApiResponse.success("Hủy đơn thành công", cancellations.cancelStaff(orderCode, request, actor.getId(), actor.getRole()));
    }
}
