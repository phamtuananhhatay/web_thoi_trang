package com.example.fashionshop.common.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Khuôn mẫu phản hồi API chuẩn hóa toàn hệ thống (Single Response Contract).
 *
 * @param <T> Kiểu dữ liệu của payload trả về trong trường 'data'
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ApiResponse<T> {

    /**
     * Mã trạng thái HTTP hoặc mã kết quả nghiệp vụ (200, 201, 400, 404, 409, 500...)
     */
    private int code;

    /**
     * Thông điệp phản hồi bằng tiếng Việt thân thiện với người dùng
     */
    private String message;

    /**
     * Dữ liệu trả về (null đối với các phản hồi lỗi hoặc chỉ có thông báo)
     */
    private T data;

    /**
     * Thời điểm phát sinh phản hồi theo chuẩn thời gian quốc tế UTC
     */
    @Builder.Default
    private Instant timestamp = Instant.now();

    /**
     * Tạo nhanh phản hồi thành công (HTTP 200 OK)
     */
    public static <T> ApiResponse<T> success(T data) {
        return ApiResponse.<T>builder()
                .code(200)
                .message("Thao tác thành công")
                .data(data)
                .timestamp(Instant.now())
                .build();
    }

    /**
     * Tạo nhanh phản hồi thành công kèm thông điệp tùy biến
     */
    public static <T> ApiResponse<T> success(String message, T data) {
        return ApiResponse.<T>builder()
                .code(200)
                .message(message)
                .data(data)
                .timestamp(Instant.now())
                .build();
    }

    /**
     * Tạo nhanh phản hồi tạo mới thành công (HTTP 201 Created)
     */
    public static <T> ApiResponse<T> created(String message, T data) {
        return ApiResponse.<T>builder()
                .code(201)
                .message(message)
                .data(data)
                .timestamp(Instant.now())
                .build();
    }

    /**
     * Tạo nhanh phản hồi lỗi với mã và thông điệp
     */
    public static <T> ApiResponse<T> error(int code, String message) {
        return ApiResponse.<T>builder()
                .code(code)
                .message(message)
                .data(null)
                .timestamp(Instant.now())
                .build();
    }

    /**
     * Tạo nhanh phản hồi lỗi kèm chi tiết (ví dụ danh sách lỗi validation)
     */
    public static <T> ApiResponse<T> error(int code, String message, T data) {
        return ApiResponse.<T>builder()
                .code(code)
                .message(message)
                .data(data)
                .timestamp(Instant.now())
                .build();
    }
}

