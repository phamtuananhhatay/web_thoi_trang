package com.example.fashionshop.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Ngoại lệ khi dữ liệu yêu cầu từ client không hợp lệ hoặc vi phạm logic nghiệp vụ cơ bản.
 * Ánh xạ HTTP 400 Bad Request.
 */
public class BadRequestException extends AppException {

    public BadRequestException(String message) {
        super(HttpStatus.BAD_REQUEST, message);
    }
}

