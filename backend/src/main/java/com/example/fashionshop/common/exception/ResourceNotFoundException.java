package com.example.fashionshop.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Ngoại lệ khi không tìm thấy tài nguyên trong hệ thống (Ánh xạ HTTP 404 Not Found).
 */
public class ResourceNotFoundException extends AppException {

    public ResourceNotFoundException(String resourceName, String fieldName, Object fieldValue) {
        super(HttpStatus.NOT_FOUND, String.format("Không tìm thấy %s với %s: '%s'", resourceName, fieldName, fieldValue));
    }

    public ResourceNotFoundException(String message) {
        super(HttpStatus.NOT_FOUND, message);
    }
}

