package com.example.fashionshop.cart.controller;

import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.cart.dto.AddCartItemRequest;
import com.example.fashionshop.cart.dto.CartResponse;
import com.example.fashionshop.cart.dto.UpdateCartItemRequest;
import com.example.fashionshop.cart.service.CartService;
import com.example.fashionshop.common.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/cart")
@RequiredArgsConstructor
@Tag(name = "Giỏ hàng", description = "Giỏ server của Customer; thêm/sửa không giữ hoặc trừ kho")
public class CartController {
    private final CartService carts;

    @GetMapping
    @Operation(summary = "Đọc giỏ, giá hiện tại và cảnh báo; giỏ chưa tồn tại trả rỗng")
    public ApiResponse<CartResponse> get(@AuthenticationPrincipal UserPrincipal user) {
        return ApiResponse.success("Lấy giỏ hàng thành công", carts.get(user.getId()));
    }

    @PostMapping("/items")
    @Operation(summary = "Thêm SKU hoặc cộng dồn số lượng (1–20), trả giỏ sau cập nhật")
    public ApiResponse<CartResponse> add(@AuthenticationPrincipal UserPrincipal user,
                                         @Valid @RequestBody AddCartItemRequest request) {
        return ApiResponse.success("Thêm vào giỏ thành công", carts.add(user.getId(), request.variantId(), request.quantity()));
    }

    @PutMapping("/items/{itemId}")
    @Operation(summary = "Đặt số lượng dòng giỏ (1–20), cập nhật giá tham chiếu")
    public ApiResponse<CartResponse> update(@AuthenticationPrincipal UserPrincipal user, @PathVariable long itemId,
                                            @Valid @RequestBody UpdateCartItemRequest request) {
        return ApiResponse.success("Cập nhật giỏ thành công", carts.update(user.getId(), itemId, request.quantity()));
    }

    @DeleteMapping("/items/{itemId}")
    @Operation(summary = "Xóa dòng giỏ của mình, cho phép xóa SKU bị ẩn")
    public ApiResponse<Void> delete(@AuthenticationPrincipal UserPrincipal user, @PathVariable long itemId) {
        carts.delete(user.getId(), itemId);
        return ApiResponse.success("Xóa dòng giỏ thành công", null);
    }
}
