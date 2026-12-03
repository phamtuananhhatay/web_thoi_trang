package com.example.fashionshop.catalog.dto;

import com.example.fashionshop.inventory.dto.InventorySnapshot;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.math.BigDecimal;

public record VariantResponse(
        Long id, Long productId, String sku, String color, String size, String material,
        BigDecimal priceOverride, BigDecimal effectivePrice, @JsonProperty("isActive") boolean active,
        InventorySnapshot inventory) {
}
