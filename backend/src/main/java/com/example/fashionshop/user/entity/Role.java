package com.example.fashionshop.user.entity;

/**
 * Các vai trò (Role) của người dùng trong hệ thống bán hàng thời trang.
 * Ánh xạ với ràng buộc CSDL: CHECK (role IN ('ADMIN', 'STAFF', 'CUSTOMER'))
 */
public enum Role {
    ADMIN,
    STAFF,
    CUSTOMER
}

