package com.example.fashionshop.catalog.dto;

import java.math.BigDecimal;

/** Dữ liệu Catalog hiện tại phục vụ giỏ và checkout, kể cả SKU đã bị ẩn. */
public record PurchasableVariant(long id, String productName, String sku, String color, String size,
                                 String material, BigDecimal basePrice, BigDecimal priceOverride,
                                 boolean active) {
    public BigDecimal unitPrice() {
        return priceOverride == null ? basePrice : priceOverride;
    }
}
