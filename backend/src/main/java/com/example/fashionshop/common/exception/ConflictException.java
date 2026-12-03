package com.example.fashionshop.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Ngoại lệ ném ra khi xảy ra xung đột dữ liệu (HTTP 409 Conflict),
 * ví dụ như trùng email, trùng số điện thoại, hoặc trạng thái xung đột.
 */
public class ConflictException extends AppException {

    public ConflictException(String message) {
        super(HttpStatus.CONFLICT, message);
    }
}

