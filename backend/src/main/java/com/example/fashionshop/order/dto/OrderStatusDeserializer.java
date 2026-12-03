package com.example.fashionshop.order.dto;

import com.example.fashionshop.order.entity.OrderStatus;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.deser.std.StdDeserializer;

import java.io.IOException;

/** API chỉ nhận tên trạng thái, không nhận số thứ tự enum. */
public class OrderStatusDeserializer extends StdDeserializer<OrderStatus> {
    public OrderStatusDeserializer() { super(OrderStatus.class); }

    @Override
    public OrderStatus deserialize(JsonParser parser, DeserializationContext context) throws IOException {
        if (parser.currentToken() != JsonToken.VALUE_STRING) {
            return (OrderStatus) context.handleUnexpectedToken(OrderStatus.class, parser);
        }
        try {
            return OrderStatus.valueOf(parser.getText());
        } catch (IllegalArgumentException ex) {
            throw context.weirdStringException(parser.getText(), OrderStatus.class, "Trạng thái đơn không hợp lệ");
        }
    }
}
