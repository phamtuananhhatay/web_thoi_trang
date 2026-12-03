package com.example.fashionshop.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.domain.Page;

import java.util.Collections;
import java.util.List;

/**
 * Khuôn mẫu phản hồi dữ liệu phân trang chuẩn cho toàn hệ thống.
 *
 * @param <T> Kiểu dữ liệu của phần tử trong danh sách
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PagedResponse<T> {

    /**
     * Danh sách các phần tử thuộc trang hiện tại
     */
    @Builder.Default
    private List<T> items = Collections.emptyList();

    /**
     * Số thứ tự trang hiện tại (bắt đầu từ 0)
     */
    private int page;

    /**
     * Kích thước số phần tử trên mỗi trang
     */
    private int size;

    /**
     * Tổng số lượng phần tử trên toàn bộ hệ thống
     */
    private long totalElements;

    /**
     * Tổng số trang tương ứng
     */
    private int totalPages;

    /**
     * Cờ đánh dấu đây có phải là trang cuối cùng hay không
     */
    private boolean isLast;

    /**
     * Chuyển đổi trực tiếp từ đối tượng Page của Spring Data
     */
    public static <T> PagedResponse<T> from(Page<T> springPage) {
        return PagedResponse.<T>builder()
                .items(springPage.getContent())
                .page(springPage.getNumber())
                .size(springPage.getSize())
                .totalElements(springPage.getTotalElements())
                .totalPages(springPage.getTotalPages())
                .isLast(springPage.isLast())
                .build();
    }

    /**
     * Chuyển đổi từ Spring Page gốc sang danh sách DTO mới
     */
    public static <E, D> PagedResponse<D> from(Page<E> springPage, List<D> dtoItems) {
        return PagedResponse.<D>builder()
                .items(dtoItems)
                .page(springPage.getNumber())
                .size(springPage.getSize())
                .totalElements(springPage.getTotalElements())
                .totalPages(springPage.getTotalPages())
                .isLast(springPage.isLast())
                .build();
    }
}

