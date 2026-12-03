package com.example.fashionshop.order.dto;

import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.order.entity.OrderStatus;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ChangeOrderStatusRequest(
        @NotNull @JsonDeserialize(using = OrderStatusDeserializer.class) OrderStatus fromStatus,
        @NotNull @JsonDeserialize(using = OrderStatusDeserializer.class) OrderStatus toStatus,
        @Size(max = 1000, message = "Lý do không được vượt quá 1000 ký tự")
        @JsonDeserialize(using = OrderReasonDeserializer.class) String reason) {
    @JsonAnySetter
    public void rejectUnknown(String field, JsonNode value) {
        throw new BadRequestException("Trường không được hỗ trợ: " + field);
    }
}
