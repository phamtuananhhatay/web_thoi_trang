package com.example.fashionshop.catalog.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;

public record CatalogStatusRequest(
        @NotNull @JsonProperty("isActive") Boolean active) {
}
