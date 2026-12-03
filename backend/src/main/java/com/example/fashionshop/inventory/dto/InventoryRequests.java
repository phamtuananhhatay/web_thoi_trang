package com.example.fashionshop.inventory.dto;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.deser.std.StdDeserializer;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.io.IOException;

public final class InventoryRequests {

    private InventoryRequests() {
    }

    public record Import(
            @NotNull @Positive @JsonDeserialize(using = IdDeserializer.class) Long variantId,
            @NotNull @Positive @JsonDeserialize(using = QuantityDeserializer.class) Integer quantity,
            String note) {
    }

    public record Export(
            @NotNull @Positive @JsonDeserialize(using = IdDeserializer.class) Long variantId,
            @NotNull @Positive @JsonDeserialize(using = QuantityDeserializer.class) Integer quantity,
            @NotBlank String note) {
    }

    public record Adjust(
            @NotNull @Positive @JsonDeserialize(using = IdDeserializer.class) Long variantId,
            @NotNull @PositiveOrZero @JsonDeserialize(using = QuantityDeserializer.class) Integer newQuantity,
            @NotBlank String note) {
    }

    public record Threshold(
            @NotNull @Positive @JsonDeserialize(using = IdDeserializer.class) Long variantId,
            @NotNull @PositiveOrZero @JsonDeserialize(using = QuantityDeserializer.class) Integer lowStockThreshold) {
    }

    public static final class QuantityDeserializer extends StdDeserializer<Integer> {

        public QuantityDeserializer() {
            super(Integer.class);
        }

        @Override
        public Integer deserialize(JsonParser parser, DeserializationContext context) throws IOException {
            if (!parser.hasToken(JsonToken.VALUE_NUMBER_INT)) {
                return context.reportInputMismatch(Integer.class, "Số lượng phải là số nguyên JSON");
            }
            return parser.getIntValue();
        }
    }

    public static final class IdDeserializer extends StdDeserializer<Long> {

        public IdDeserializer() {
            super(Long.class);
        }

        @Override
        public Long deserialize(JsonParser parser, DeserializationContext context) throws IOException {
            if (!parser.hasToken(JsonToken.VALUE_NUMBER_INT)) {
                return context.reportInputMismatch(Long.class, "ID biến thể phải là số nguyên JSON");
            }
            return parser.getLongValue();
        }
    }
}
