package com.example.fashionshop.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Ngoại lệ khi người dùng cố tình truy cập hoặc sửa đổi tài nguyên không thuộc quyền sở hữu của mình (BR-13 IDOR).
 * Ánh xạ HTTP 403 Forbidden.
 */
public class AccessDeniedException extends AppException {

    public AccessDeniedException(String message) {
        super(HttpStatus.FORBIDDEN, message);
    }

    public AccessDeniedException() {
        super(HttpStatus.FORBIDDEN, "Bạn không có quyền truy cập hoặc thao tác trên tài nguyên này");
    }
}

