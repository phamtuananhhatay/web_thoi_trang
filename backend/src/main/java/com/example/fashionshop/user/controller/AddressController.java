package com.example.fashionshop.user.controller;

import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.user.dto.AddressRequest;
import com.example.fashionshop.user.dto.AddressResponse;
import com.example.fashionshop.user.service.AddressService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Controller xử lý các API quản lý sổ địa chỉ giao hàng của Khách hàng.
 */
@RestController
@RequestMapping({"/api/v1/addresses", "/api/v1/address"})
@RequiredArgsConstructor
@Tag(
        name = "Sổ địa chỉ Khách hàng (User Addresses)",
        description = "Các API phục vụ Khách hàng quản lý sổ địa chỉ giao hàng cá nhân, bảo đảm an toàn chống IDOR"
)
public class AddressController {

    private final AddressService addressService;

    @GetMapping
    @Operation(summary = "Lấy toàn bộ danh sách địa chỉ giao hàng của người dùng hiện tại")
    public ResponseEntity<ApiResponse<List<AddressResponse>>> getMyAddresses(
            @AuthenticationPrincipal UserPrincipal principal) {
        List<AddressResponse> addresses = addressService.getMyAddresses(principal.getId());
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách địa chỉ thành công", addresses));
    }

    @PostMapping
    @Operation(summary = "Tạo địa chỉ giao hàng mới cho người dùng hiện tại")
    public ResponseEntity<ApiResponse<AddressResponse>> createAddress(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AddressRequest request) {
        AddressResponse addressResponse = addressService.createAddress(principal.getId(), request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.created("Thêm địa chỉ giao hàng thành công", addressResponse));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Cập nhật thông tin địa chỉ giao hàng của người dùng hiện tại")
    public ResponseEntity<ApiResponse<AddressResponse>> updateAddress(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AddressRequest request) {
        AddressResponse addressResponse = addressService.updateAddress(id, principal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật địa chỉ thành công", addressResponse));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Xóa một địa chỉ khỏi sổ địa chỉ của người dùng hiện tại")
    public ResponseEntity<ApiResponse<Void>> deleteAddress(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        addressService.deleteAddress(id, principal.getId());
        return ResponseEntity.ok(ApiResponse.success("Xóa địa chỉ thành công", null));
    }

    @PatchMapping("/{id}/default")
    @Operation(summary = "Đặt một địa chỉ làm địa chỉ giao hàng mặc định")
    public ResponseEntity<ApiResponse<AddressResponse>> setDefaultAddress(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal principal) {
        AddressResponse addressResponse = addressService.setDefaultAddress(id, principal.getId());
        return ResponseEntity.ok(ApiResponse.success("Đặt địa chỉ mặc định thành công", addressResponse));
    }
}

