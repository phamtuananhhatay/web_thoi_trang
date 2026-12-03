package com.example.fashionshop.auth.controller;

import com.example.fashionshop.auth.dto.*;
import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.auth.service.AuthService;
import com.example.fashionshop.common.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * Controller xử lý các API xác thực, đăng nhập và thông tin tài khoản cá nhân.
 */
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(
        name = "Xác thực & Tài khoản (Auth)",
        description = "Các API phục vụ đăng ký, đăng nhập, lấy hồ sơ cá nhân và đổi mật khẩu. " +
                "Lưu ý: Hệ thống sử dụng Stateless JWT (thời hạn 60 phút), không có API Logout ở backend; " +
                "phía Client thực hiện đăng xuất bằng cách xóa Token khỏi bộ nhớ lưu trữ."
)
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    @Operation(summary = "Đăng ký tài khoản khách hàng mới (mặc định vai trò CUSTOMER)")
    public ResponseEntity<ApiResponse<UserResponse>> register(@Valid @RequestBody RegisterRequest request) {
        UserResponse userResponse = authService.register(request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.created("Đăng ký tài khoản thành công", userResponse));
    }

    @PostMapping("/login")
    @Operation(summary = "Đăng nhập hệ thống và nhận Access Token JWT")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest) {
        AuthResponse authResponse = authService.login(request, httpRequest);
        return ResponseEntity.ok(ApiResponse.success("Đăng nhập thành công", authResponse));
    }

    @GetMapping("/me")
    @Operation(summary = "Lấy thông tin hồ sơ của tài khoản đang đăng nhập")
    public ResponseEntity<ApiResponse<UserResponse>> getCurrentUser(
            @AuthenticationPrincipal UserPrincipal principal) {
        UserResponse userResponse = authService.getCurrentUser(principal.getId());
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin tài khoản thành công", userResponse));
    }

    @PutMapping("/me")
    @Operation(summary = "Cập nhật họ tên và số điện thoại của tài khoản đang đăng nhập")
    public ResponseEntity<ApiResponse<UserResponse>> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateProfileRequest request) {
        UserResponse userResponse = authService.updateProfile(principal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật thông tin tài khoản thành công", userResponse));
    }

    @PutMapping("/change-password")
    @Operation(summary = "Đổi mật khẩu tài khoản đang đăng nhập")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ChangePasswordRequest request) {
        authService.changePassword(principal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Đổi mật khẩu thành công", null));
    }
}

