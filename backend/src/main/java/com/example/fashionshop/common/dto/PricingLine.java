package com.example.fashionshop.common.dto;

import java.math.BigDecimal;

/** Giá hiện tại và số lượng do backend đọc từ Catalog/giỏ hàng. */
public record PricingLine(BigDecimal basePrice, BigDecimal priceOverride, int quantity) {
}
