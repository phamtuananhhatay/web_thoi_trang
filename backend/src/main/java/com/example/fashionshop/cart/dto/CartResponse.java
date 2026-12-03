package com.example.fashionshop.cart.dto;

import java.math.BigDecimal;
import java.util.List;

public record CartResponse(List<Item> items, BigDecimal subtotal, BigDecimal shippingFee,
                            BigDecimal total, boolean canCheckout) {
    public CartResponse {
        items = List.copyOf(items);
    }

    public record Item(long id, long variantId, String productName, String sku, String color, String size,
                       String material, int quantity, BigDecimal unitPrice, BigDecimal referenceUnitPrice,
                       BigDecimal lineSubtotal, int availableStock, boolean inStock, boolean inactive,
                       boolean priceChanged) { }
}
