package com.example.fashionshop.catalog.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

public record CreateProductRequest(
        @NotNull @Positive Long categoryId,
        @Positive Long brandId,
        @NotBlank @Size(max = 200) String name,
        @NotBlank @Size(max = 220) @Pattern(regexp = "[a-z0-9]+(?:-[a-z0-9]+)*") String slug,
        String description,
        @NotNull @PositiveOrZero @Digits(integer = 13, fraction = 2) BigDecimal basePrice,
        @NotEmpty List<@NotNull @Valid VariantRequest> variants) {
    public ProductRequest product() {
        return new ProductRequest(categoryId, brandId, name, slug, description, basePrice);
    }
}
