package com.example.fashionshop.order.service;

import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.order.dto.CheckoutRequest;
import com.example.fashionshop.order.dto.ShippingAddress;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.ObjectReader;
import com.fasterxml.jackson.databind.cfg.CoercionAction;
import com.fasterxml.jackson.databind.cfg.CoercionInputShape;
import com.fasterxml.jackson.databind.type.LogicalType;
import jakarta.validation.Validator;
import org.springframework.stereotype.Component;

import java.io.IOException;

@Component
public class CheckoutRequestParser {
    private final ObjectReader reader;
    private final Validator validator;

    public CheckoutRequestParser(ObjectMapper mapper, Validator validator) {
        // Chỉ siết DTO checkout; giữ cấu hình Jackson hiện tại của toàn ứng dụng.
        ObjectMapper local = mapper.copy();
        local.coercionConfigFor(LogicalType.Integer)
                .setCoercion(CoercionInputShape.Float, CoercionAction.Fail)
                .setCoercion(CoercionInputShape.String, CoercionAction.Fail)
                .setCoercion(CoercionInputShape.EmptyString, CoercionAction.Fail);
        local.coercionConfigFor(LogicalType.Textual)
                .setCoercion(CoercionInputShape.Integer, CoercionAction.Fail)
                .setCoercion(CoercionInputShape.Float, CoercionAction.Fail)
                .setCoercion(CoercionInputShape.Boolean, CoercionAction.Fail);
        this.reader = local.readerFor(CheckoutRequest.class).with(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
        this.validator = validator;
    }

    public CheckoutRequest parse(JsonNode body) {
        if (body == null || !body.isObject()) throw invalid();
        try {
            CheckoutRequest request = reader.readValue(body);
            if (!validator.validate(request).isEmpty()
                    || (request.addressId() == null) == (request.shippingAddress() == null)) throw invalid();
            if (request.shippingAddress() != null) validateAddress(request.shippingAddress());
            return request;
        } catch (IOException ex) {
            throw invalid();
        }
    }

    public void validateAddress(ShippingAddress address) {
        if (!validator.validate(address).isEmpty()) throw invalid();
        if (address.fullAddress().length() > 500) {
            throw new BadRequestException("Địa chỉ giao hàng ghép không được vượt quá 500 ký tự");
        }
    }

    private static BadRequestException invalid() {
        return new BadRequestException("Dữ liệu checkout không hợp lệ; chọn đúng một địa chỉ giao hàng");
    }
}
