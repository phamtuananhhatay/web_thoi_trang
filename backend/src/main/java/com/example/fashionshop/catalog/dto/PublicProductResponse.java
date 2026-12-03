package com.example.fashionshop.catalog.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.util.List;

public record PublicProductResponse(long id, String name, String slug, String description,
                                    long categoryId, Long brandId, BigDecimal representativePrice,
                                    List<Variant> variants, List<ProductImageResponse> images) {

    public record Variant(long id, String sku, String color, String size, String material,
                          BigDecimal effectivePrice, @JsonProperty("inStock") boolean inStock,
                          List<ProductImageResponse> images) {
    }
}
