package com.example.fashionshop.order.controller;

import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.order.dto.ChangeOrderStatusRequest;
import com.example.fashionshop.order.dto.OrderResponse;
import com.example.fashionshop.order.service.OrderTransitionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/orders")
@RequiredArgsConstructor
@Tag(name = "Xử lý trạng thái đơn", description = "Staff/Admin, cập nhật có điều kiện và lịch sử trong cùng transaction")
public class OrderStatusController {
    private final OrderTransitionService transitions;

    @PatchMapping("/{orderCode}/status")
    @Operation(summary = "Chuyển trạng thái đơn theo fromStatus/toStatus/reason",
            description = "Chỉ xác nhận PENDING trước expiresAt tại thời điểm sau khi lấy khóa. "
                    + "Giao thất bại/nhận hoàn bắt buộc lý do (tối đa 1000 ký tự). DELIVERED thu COD PAID; "
                    + "DELIVERY_FAILED chưa hoàn kho; RETURNED xác nhận đã nhận đủ hàng còn bán được và hoàn kho, giữ UNPAID. "
                    + "Hủy dùng API riêng. Input sai 400; không có quyền 403; mã thiếu 404; cạnh sai, request cũ hoặc hết hạn 409.")
    public ApiResponse<OrderResponse> change(@PathVariable String orderCode,
                                             @AuthenticationPrincipal UserPrincipal actor,
                                             @Valid @RequestBody ChangeOrderStatusRequest request) {
        return ApiResponse.success("Cập nhật trạng thái đơn thành công",
                transitions.change(orderCode, request, actor.getId(), actor.getRole()));
    }
}
