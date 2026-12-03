package com.example.fashionshop.catalog.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record BrandResponse(
        Long id, String name, @JsonProperty("isActive") boolean active) {
}
