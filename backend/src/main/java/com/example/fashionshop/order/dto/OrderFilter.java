package com.example.fashionshop.order.dto;

import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.order.entity.OrderStatus;

import java.time.Instant;
import java.time.OffsetDateTime;

public record OrderFilter(OrderStatus status, Instant from, Instant to, String receiverPhone,
                           String orderCode, int page, int size) {
    public OrderFilter {
        if (page < 0 || size < 1 || size > 50) {
            throw new BadRequestException("Trang phải không âm và kích thước trang phải từ 1 đến 50");
        }
        if (from != null && to != null && !from.isBefore(to)) {
            throw new BadRequestException("Mốc from phải trước mốc to");
        }
        receiverPhone = trimmed(receiverPhone);
        orderCode = trimmed(orderCode);
    }

    public static OrderFilter of(String status, OffsetDateTime from, OffsetDateTime to,
                                  String receiverPhone, String orderCode, int page, int size) {
        OrderStatus parsed = null;
        if (status != null) {
            try {
                parsed = OrderStatus.valueOf(status.trim());
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Trạng thái đơn hàng không hợp lệ");
            }
        }
        return new OrderFilter(parsed, from == null ? null : from.toInstant(), to == null ? null : to.toInstant(),
                receiverPhone, orderCode, page, size);
    }

    private static String trimmed(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
