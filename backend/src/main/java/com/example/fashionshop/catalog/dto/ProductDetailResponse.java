package com.example.fashionshop.catalog.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.util.List;

public record ProductDetailResponse(
        @JsonUnwrapped ProductResponse product, List<VariantResponse> variants) {
}
