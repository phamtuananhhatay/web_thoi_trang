package com.example.fashionshop.customer.dto;

import com.example.fashionshop.common.exception.BadRequestException;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import jakarta.validation.constraints.NotNull;

public record CustomerStatusRequest(
        @NotNull @JsonDeserialize(using = StrictBooleanDeserializer.class) Boolean isActive) {
    @JsonAnySetter
    public void rejectUnknown(String field, JsonNode value) {
        throw new BadRequestException("Trường không được hỗ trợ: " + field);
    }
}
