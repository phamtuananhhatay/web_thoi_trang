package com.example.fashionshop.order.dto;

import com.example.fashionshop.common.entity.ActorType;
import com.example.fashionshop.order.entity.OrderStatus;
import com.example.fashionshop.order.entity.PaymentMethod;
import com.example.fashionshop.order.entity.PaymentStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderResponse(long id, String orderCode, long userId, OrderStatus orderStatus,
                             PaymentStatus paymentStatus, PaymentMethod paymentMethod,
                             String receiverName, String receiverPhone, String shippingAddress, String note,
                             BigDecimal totalItemAmount, BigDecimal shippingFee, BigDecimal totalAmount,
                             long version, Instant createdAt, Instant expiresAt, Instant updatedAt,
                             Instant deliveredAt, Instant cancelledAt, List<Item> items, List<History> history) {
    public OrderResponse {
        items = List.copyOf(items);
        history = List.copyOf(history);
    }

    /** Mọi trường hàng hóa/giá bên dưới đều đọc snapshot trong order_items. */
    public record Item(long id, long variantId, String productName, String sku, String color, String size,
                       String material, BigDecimal unitPrice, int quantity, BigDecimal subtotal) { }

    public record History(long id, OrderStatus fromStatus, OrderStatus toStatus, ActorType actorType,
                          Long changedBy, String reason, Instant createdAt) { }
}
