package com.example.fashionshop.user.controller;

import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.user.dto.CreateStaffRequest;
import com.example.fashionshop.user.dto.StaffResponse;
import com.example.fashionshop.user.dto.UpdateStaffStatusRequest;
import com.example.fashionshop.user.service.StaffService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * Controller xử lý các API quản lý nhân sự dành riêng cho Quản trị viên (ADMIN).
 */
@RestController
@RequestMapping({"/api/v1/admin/staff", "/api/v1/admin/staffs"})
@RequiredArgsConstructor
@Tag(
        name = "Quản lý Nhân sự (Admin Staff)",
        description = "Các API dành riêng cho Quản trị viên (ADMIN) quản lý danh sách, khởi tạo tài khoản nhân viên và khóa/mở khóa tài khoản"
)
public class AdminStaffController {

    private final StaffService staffService;

    @GetMapping
    @Operation(summary = "Lấy danh sách tài khoản nhân viên có tìm kiếm và phân trang (dành cho ADMIN)")
    public ResponseEntity<ApiResponse<PagedResponse<StaffResponse>>> getStaffList(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {
        PagedResponse<StaffResponse> response = staffService.getStaffList(keyword, page, size, sortBy, sortDir);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách nhân viên thành công", response));
    }

    @PostMapping
    @Operation(summary = "Tạo mới tài khoản nhân viên nội bộ (dành cho ADMIN)")
    public ResponseEntity<ApiResponse<StaffResponse>> createStaff(
            @Valid @RequestBody CreateStaffRequest request) {
        StaffResponse staffResponse = staffService.createStaff(request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo tài khoản nhân viên thành công", staffResponse));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Khóa hoặc mở khóa tài khoản nhân viên (dành cho ADMIN)")
    public ResponseEntity<ApiResponse<StaffResponse>> updateStaffStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateStaffStatusRequest request,
            @AuthenticationPrincipal UserPrincipal admin) {
        Long currentAdminId = (admin != null) ? admin.getId() : null;
        StaffResponse staffResponse = staffService.updateStaffStatus(id, request, currentAdminId);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái nhân viên thành công", staffResponse));
    }
}

