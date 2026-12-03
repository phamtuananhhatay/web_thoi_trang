package com.example.fashionshop.order.service;

import com.example.fashionshop.common.entity.ActorType;
import com.example.fashionshop.order.entity.OrderStatus;
import com.example.fashionshop.user.entity.Role;
import org.springframework.stereotype.Component;

/** Bảng cạnh theo tác nhân/đường xử lý. Điều kiện hạn và chủ sở hữu được kiểm trong dịch vụ. */
@Component
public class OrderTransitionRules {
    public enum Action { STATUS, CUSTOMER_CANCEL, STAFF_CANCEL, EXPIRE }

    public boolean allows(Action action, ActorType actor, Role role, OrderStatus from, OrderStatus to) {
        if (action == null || actor == null || from == null || to == null) return false;
        if (actor == ActorType.SYSTEM) {
            return role == null && action == Action.EXPIRE && from == OrderStatus.PENDING && to == OrderStatus.CANCELLED;
        }
        if (role == null) return false;
        boolean staff = role == Role.STAFF || role == Role.ADMIN;
        return switch (action) {
            case STATUS -> staff && switch (from) {
                case PENDING -> to == OrderStatus.CONFIRMED;
                case CONFIRMED -> to == OrderStatus.PREPARING;
                case PREPARING -> to == OrderStatus.SHIPPING;
                case SHIPPING -> to == OrderStatus.DELIVERED || to == OrderStatus.DELIVERY_FAILED;
                case DELIVERY_FAILED -> to == OrderStatus.RETURNED;
                default -> false;
            };
            case CUSTOMER_CANCEL -> role == Role.CUSTOMER && from == OrderStatus.PENDING && to == OrderStatus.CANCELLED;
            case STAFF_CANCEL -> staff && to == OrderStatus.CANCELLED
                    && (from == OrderStatus.PENDING || from == OrderStatus.CONFIRMED || from == OrderStatus.PREPARING);
            case EXPIRE -> false;
        };
    }
}
