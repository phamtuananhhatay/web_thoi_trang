package com.example.fashionshop.auth.service;

import com.example.fashionshop.auth.dto.*;
import com.example.fashionshop.auth.security.JwtTokenProvider;
import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.common.exception.AppException;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ConflictException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.user.entity.Role;
import com.example.fashionshop.user.entity.User;
import com.example.fashionshop.user.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

/**
 * Triển khai nghiệp vụ xác thực và quản lý tài khoản người dùng.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final LoginAttemptService loginAttemptService;

    @Override
    @Transactional
    public UserResponse register(RegisterRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase(Locale.ROOT);
        String trimmedPhone = request.getPhone().trim();

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("Email đã được đăng ký trên hệ thống");
        }

        if (userRepository.existsByPhone(trimmedPhone)) {
            throw new ConflictException("Số điện thoại đã được đăng ký trên hệ thống");
        }

        User user = User.builder()
                .email(normalizedEmail)
                .phone(trimmedPhone)
                .fullName(request.getFullName().trim())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .role(Role.CUSTOMER)
                .isActive(true)
                .build();

        try {
            User savedUser = userRepository.save(user);
            log.info("Đăng ký tài khoản Customer thành công: id={}, email={}", savedUser.getId(), savedUser.getEmail());
            return mapToUserResponse(savedUser);
        } catch (DataIntegrityViolationException ex) {
            log.warn("Xung đột CSDL khi đăng ký đồng thời: email={}", normalizedEmail);
            throw new ConflictException("Email hoặc số điện thoại đã tồn tại trên hệ thống");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request, HttpServletRequest httpRequest) {
        String clientIp = loginAttemptService.resolveClientIp(httpRequest);
        String normalizedEmail = request.getEmail().trim().toLowerCase(Locale.ROOT);

        // 1. Kiểm tra xem cặp (email, IP) có đang bị tạm khóa brute-force không
        if (loginAttemptService.isBlocked(normalizedEmail, clientIp)) {
            log.warn("Chặn đăng nhập do Brute-force: email={}, ip={}", normalizedEmail, clientIp);
            throw new BadRequestException("Tài khoản tạm thời bị khóa do đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.");
        }

        // 2. Xác thực thông tin đăng nhập qua Spring Security AuthenticationManager
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(normalizedEmail, request.getPassword())
            );
        } catch (AuthenticationException ex) {
            // Ghi nhận lần đăng nhập thất bại
            loginAttemptService.loginFailed(normalizedEmail, clientIp);
            log.warn("Đăng nhập thất bại: email={}, ip={}, lý do={}", normalizedEmail, clientIp, ex.getMessage());
            // Trả thông báo chung để chống rò rỉ sự tồn tại của Email
            throw new AppException(HttpStatus.UNAUTHORIZED, "Email hoặc mật khẩu không chính xác");
        }

        // 3. Đăng nhập thành công -> Xóa bộ đếm thất bại
        loginAttemptService.loginSucceeded(normalizedEmail, clientIp);

        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        if (!principal.isEnabled()) {
            throw new AppException(HttpStatus.UNAUTHORIZED, "Tài khoản đã bị khóa hoặc không còn hoạt động trên hệ thống");
        }

        // 4. Sinh Access Token JWT 60 phút
        String token = jwtTokenProvider.generateToken(principal.getId());

        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại"));

        log.info("Đăng nhập thành công: userId={}, email={}", user.getId(), user.getEmail());

        return AuthResponse.builder()
                .accessToken(token)
                .tokenType("Bearer")
                .expiresIn(3600L)
                .user(mapToUserResponse(user))
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(Long currentUserId) {
        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại"));
        return mapToUserResponse(user);
    }

    @Override
    @Transactional
    public UserResponse updateProfile(Long currentUserId, UpdateProfileRequest request) {
        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại"));

        String newPhone = request.getPhone().trim();
        if (!newPhone.equals(user.getPhone()) && userRepository.existsByPhone(newPhone)) {
            throw new ConflictException("Số điện thoại đã được đăng ký bởi tài khoản khác");
        }

        user.setFullName(request.getFullName().trim());
        user.setPhone(newPhone);

        try {
            User updatedUser = userRepository.save(user);
            log.info("Cập nhật thông tin cá nhân thành công: userId={}", currentUserId);
            return mapToUserResponse(updatedUser);
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException("Số điện thoại đã được đăng ký trên hệ thống");
        }
    }

    @Override
    @Transactional
    public void changePassword(Long currentUserId, ChangePasswordRequest request) {
        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại"));

        // Kiểm tra mật khẩu cũ
        if (!passwordEncoder.matches(request.getOldPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Mật khẩu hiện tại không chính xác");
        }

        // Kiểm tra mật khẩu mới không được trùng mật khẩu cũ
        if (passwordEncoder.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Mật khẩu mới không được trùng với mật khẩu hiện tại");
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        log.info("Đổi mật khẩu thành công: userId={}", currentUserId);
    }

    private UserResponse mapToUserResponse(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .phone(user.getPhone())
                .role(user.getRole())
                .isActive(user.getIsActive())
                .createdAt(user.getCreatedAt())
                .build();
    }
}

