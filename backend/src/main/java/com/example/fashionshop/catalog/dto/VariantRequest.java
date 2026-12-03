package com.example.fashionshop.catalog.dto;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record VariantRequest(
        @NotBlank @Size(max = 50) String sku,
        @Size(max = 50) String color,
        @Size(max = 20) String size,
        @Size(max = 100) String material,
        @PositiveOrZero @Digits(integer = 13, fraction = 2) BigDecimal priceOverride) {
}
