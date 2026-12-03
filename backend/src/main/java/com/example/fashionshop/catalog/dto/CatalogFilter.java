package com.example.fashionshop.catalog.dto;

import com.example.fashionshop.common.exception.BadRequestException;

import java.math.BigDecimal;

public record CatalogFilter(String keyword, Long categoryId, Long brandId, BigDecimal minPrice,
                            BigDecimal maxPrice, String color, String size, String sort, int page, int limit) {

    public CatalogFilter {
        if (page < 0 || limit < 1 || limit > 50) {
            throw new BadRequestException("Trang phải không âm và kích thước trang phải từ 1 đến 50");
        }
        if ((categoryId != null && categoryId <= 0) || (brandId != null && brandId <= 0)) {
            throw new BadRequestException("ID danh mục và thương hiệu phải lớn hơn 0");
        }
        if ((minPrice != null && minPrice.signum() < 0) || (maxPrice != null && maxPrice.signum() < 0)
                || (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0)) {
            throw new BadRequestException("Khoảng giá không hợp lệ");
        }
        switch (sort) {
            case "newest", "price_asc", "price_desc" -> { }
            default -> throw new BadRequestException("Kiểu sắp xếp không hợp lệ");
        }
    }
}
