package com.example.fashionshop.auth.service;

import com.example.fashionshop.auth.dto.*;
import jakarta.servlet.http.HttpServletRequest;

/**
 * Interface nghiệp vụ xác thực và quản lý tài khoản người dùng.
 */
public interface AuthService {

    /**
     * Đăng ký tài khoản khách hàng mới (mặc định vai trò CUSTOMER).
     */
    UserResponse register(RegisterRequest request);

    /**
     * Đăng nhập hệ thống, kiểm tra brute-force và cấp Access Token JWT.
     */
    AuthResponse login(LoginRequest request, HttpServletRequest httpRequest);

    /**
     * Lấy thông tin hồ sơ của tài khoản đang đăng nhập.
     */
    UserResponse getCurrentUser(Long currentUserId);

    /**
     * Cập nhật thông tin hồ sơ (họ tên, số điện thoại) của tài khoản đang đăng nhập.
     */
    UserResponse updateProfile(Long currentUserId, UpdateProfileRequest request);

    /**
     * Đổi mật khẩu cá nhân cho tài khoản đang đăng nhập.
     */
    void changePassword(Long currentUserId, ChangePasswordRequest request);
}

