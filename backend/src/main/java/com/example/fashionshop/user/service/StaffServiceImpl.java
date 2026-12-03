package com.example.fashionshop.user.service;

import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ConflictException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.user.dto.CreateStaffRequest;
import com.example.fashionshop.user.dto.StaffResponse;
import com.example.fashionshop.user.dto.UpdateStaffStatusRequest;
import com.example.fashionshop.user.entity.Role;
import com.example.fashionshop.user.entity.User;
import com.example.fashionshop.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Triển khai nghiệp vụ quản lý nhân sự dành cho Quản trị viên (ADMIN).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StaffServiceImpl implements StaffService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "createdAt", "fullName", "email");
    private static final int DEFAULT_PAGE_SIZE = 20;
    private static final int MAX_PAGE_SIZE = 50;

    @Override
    @Transactional(readOnly = true)
    public PagedResponse<StaffResponse> getStaffList(String keyword, int page, int size, String sortBy, String sortDir) {
        int safePage = Math.max(page, 0);
        int safeSize = (size <= 0) ? DEFAULT_PAGE_SIZE : Math.min(size, MAX_PAGE_SIZE);

        String safeSortBy = (sortBy != null && ALLOWED_SORT_FIELDS.contains(sortBy)) ? sortBy : "createdAt";
        Sort.Direction direction = "asc".equalsIgnoreCase(sortDir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(direction, safeSortBy));

        String sanitizedKeyword = (keyword != null && !keyword.isBlank()) ? keyword.trim() : null;
        Page<User> staffPage = userRepository.searchStaff(Role.STAFF, sanitizedKeyword, pageable);

        List<StaffResponse> content = staffPage.getContent().stream()
                .map(this::mapToStaffResponse)
                .toList();

        return PagedResponse.from(staffPage, content);
    }

    @Override
    @Transactional
    public StaffResponse createStaff(CreateStaffRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase(Locale.ROOT);
        String trimmedPhone = request.getPhone().trim();

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("Email đã được đăng ký trên hệ thống");
        }

        if (userRepository.existsByPhone(trimmedPhone)) {
            throw new ConflictException("Số điện thoại đã được đăng ký trên hệ thống");
        }

        // Server luôn ấn định vai trò là STAFF, trạng thái mặc định là active
        User staff = User.builder()
                .email(normalizedEmail)
                .phone(trimmedPhone)
                .fullName(request.getFullName().trim())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .role(Role.STAFF)
                .isActive(true)
                .build();

        try {
            User savedStaff = userRepository.save(staff);
            log.info("Quản trị viên tạo tài khoản nhân viên thành công: id={}, email={}", savedStaff.getId(), savedStaff.getEmail());
            return mapToStaffResponse(savedStaff);
        } catch (DataIntegrityViolationException ex) {
            log.warn("Xung đột CSDL khi tạo nhân viên đồng thời: email={}", normalizedEmail);
            throw new ConflictException("Email hoặc số điện thoại đã tồn tại trên hệ thống");
        }
    }

    @Override
    @Transactional
    public StaffResponse updateStaffStatus(Long targetStaffId, UpdateStaffStatusRequest request, Long currentAdminId) {
        User targetUser = userRepository.findById(targetStaffId)
                .orElseThrow(() -> new ResourceNotFoundException("Tài khoản nhân viên không tồn tại"));

        // 1. Kiểm tra ranh giới vai trò: Chỉ được phép cập nhật tài khoản có role STAFF
        if (targetUser.getRole() != Role.STAFF) {
            log.warn("Cố gắng thay đổi trạng thái tài khoản không phải STAFF qua API Staff: targetId={}, role={}",
                    targetStaffId, targetUser.getRole());
            throw new BadRequestException("Chỉ được phép thay đổi trạng thái của tài khoản nhân viên");
        }

        // 2. Kiểm tra tự khóa: Admin không thể tự khóa tài khoản của chính mình (chỉ chặn khi yêu cầu isActive = false)
        if (targetStaffId.equals(currentAdminId) && Boolean.FALSE.equals(request.getIsActive())) {
            log.warn("Quản trị viên cố gắng tự khóa chính mình: adminId={}", currentAdminId);
            throw new BadRequestException("Quản trị viên không thể tự khóa tài khoản của chính mình");
        }

        targetUser.setIsActive(request.getIsActive());
        User updatedStaff = userRepository.save(targetUser);

        log.info("Cập nhật trạng thái nhân viên thành công: staffId={}, isActive={}, thực hiện bởi adminId={}",
                targetStaffId, updatedStaff.getIsActive(), currentAdminId);

        return mapToStaffResponse(updatedStaff);
    }

    private StaffResponse mapToStaffResponse(User user) {
        return StaffResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .phone(user.getPhone())
                .role(user.getRole())
                .isActive(user.getIsActive())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .build();
    }
}
