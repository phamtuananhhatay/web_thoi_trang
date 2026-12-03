package com.example.fashionshop.common.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * Ngoại lệ khi chuyển đổi trạng thái đơn hàng không hợp lệ theo quy tắc một chiều (BR-02)
 * hoặc đơn hàng đã bị tiến trình khác thay đổi trạng thái trước đó (BR-11).
 * Ánh xạ HTTP 409 Conflict.
 */
@Getter
public class InvalidStatusTransitionException extends AppException {

    private final String fromStatus;
    private final String toStatus;

    public InvalidStatusTransitionException(String fromStatus, String toStatus) {
        super(HttpStatus.CONFLICT,
                String.format("Không thể chuyển đổi trạng thái đơn hàng từ '%s' sang '%s'", fromStatus, toStatus));
        this.fromStatus = fromStatus;
        this.toStatus = toStatus;
    }

    public InvalidStatusTransitionException(String message) {
        super(HttpStatus.CONFLICT, message);
        this.fromStatus = null;
        this.toStatus = null;
    }
}

