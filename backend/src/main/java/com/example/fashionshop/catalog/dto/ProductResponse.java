package com.example.fashionshop.catalog.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.math.BigDecimal;
import java.time.Instant;

public record ProductResponse(
        Long id, Long categoryId, Long brandId, String name, String slug,
        String description, BigDecimal basePrice, @JsonProperty("isActive") boolean active,
        Instant createdAt, Instant updatedAt) {
}
