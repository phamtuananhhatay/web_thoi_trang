package com.example.fashionshop.user.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO yêu cầu cập nhật trạng thái hoạt động (khóa/mở khóa) của tài khoản nhân viên.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateStaffStatusRequest {

    @NotNull(message = "Trạng thái hoạt động không được để trống")
    private Boolean isActive;
}

