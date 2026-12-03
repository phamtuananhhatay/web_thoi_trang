package com.example.fashionshop.catalog.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

public record CategoryResponse(
        Long id, Long parentId, String name, String slug,
        @JsonProperty("isActive") boolean active, List<CategoryResponse> children) {
}
