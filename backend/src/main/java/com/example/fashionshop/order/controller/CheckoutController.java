package com.example.fashionshop.order.controller;

import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.order.dto.CheckoutRequest;
import com.example.fashionshop.order.dto.OrderResponse;
import com.example.fashionshop.order.service.CheckoutFacade;
import com.fasterxml.jackson.databind.JsonNode;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.parameters.RequestBody;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
@Tag(name = "Checkout", description = "Customer đặt toàn bộ giỏ server, COD; kho được trừ khi tạo đơn")
public class CheckoutController {
    private final CheckoutFacade checkout;

    @PostMapping("/checkout")
    @Operation(summary = "Đặt hàng COD; đơn mới 201, gửi lại cùng khách/key trả đơn cũ 200",
            description = "Idempotency-Key là UUID chuẩn 36 ký tự. Chọn addressId hoặc shippingAddress, note tối đa 2000 ký tự. "
                    + "400: input/giỏ trống; 401: chưa xác thực/tài khoản khóa; 403: sai quyền/chủ địa chỉ; "
                    + "404: thiếu tài nguyên; 409: SKU không mua được/thiếu tồn.",
            requestBody = @RequestBody(required = true, content = @Content(schema = @Schema(implementation = CheckoutRequest.class))))
    public ResponseEntity<ApiResponse<OrderResponse>> checkout(
            @AuthenticationPrincipal UserPrincipal user,
            @RequestHeader(value = "Idempotency-Key", required = false) String key,
            @org.springframework.web.bind.annotation.RequestBody JsonNode body) {
        var result = checkout.checkout(user.getId(), key, body);
        return result.created()
                ? ResponseEntity.status(201).body(ApiResponse.created("Đặt hàng thành công", result.order()))
                : ResponseEntity.ok(ApiResponse.success("Đơn hàng đã được tạo", result.order()));
    }
}
