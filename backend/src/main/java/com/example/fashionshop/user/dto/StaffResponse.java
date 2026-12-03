package com.example.fashionshop.user.dto;

import com.example.fashionshop.user.entity.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * DTO phản hồi thông tin nhân viên (an toàn, không chứa thông tin mật khẩu nhạy cảm).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StaffResponse {

    private Long id;
    private String email;
    private String fullName;
    private String phone;
    private Role role;
    private Boolean isActive;
    private Instant createdAt;
    private Instant updatedAt;
}

