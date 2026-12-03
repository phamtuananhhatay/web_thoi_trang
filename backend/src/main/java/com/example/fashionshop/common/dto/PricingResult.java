package com.example.fashionshop.common.dto;

import java.math.BigDecimal;
import java.util.List;

/** Kết quả cùng thứ tự dòng đầu vào để các luồng giỏ và checkout dùng chung. */
public record PricingResult(List<LinePrice> items, BigDecimal subtotal,
                            BigDecimal shippingFee, BigDecimal total) {
    public PricingResult {
        items = List.copyOf(items);
    }

    public record LinePrice(BigDecimal unitPrice, int quantity, BigDecimal lineSubtotal) {
    }
}
