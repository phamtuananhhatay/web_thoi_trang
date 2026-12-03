package com.example.fashionshop.cart.dto;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.example.fashionshop.common.exception.BadRequestException;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record AddCartItemRequest(@NotNull(message = "SKU không được trống") @Positive(message = "SKU phải là ID dương")
                                 @JsonDeserialize(using = CartVariantIdDeserializer.class) Long variantId,
                                 @NotNull(message = "Số lượng không được trống")
                                 @Min(value = 1, message = "Số lượng phải từ 1 đến 20")
                                 @Max(value = 20, message = "Số lượng phải từ 1 đến 20")
                                 @JsonDeserialize(using = CartIntegerDeserializer.class) Integer quantity) {
    @JsonAnySetter
    public void rejectUnknown(String name, JsonNode value) {
        throw new BadRequestException("Trường không được hỗ trợ: " + name);
    }
}
