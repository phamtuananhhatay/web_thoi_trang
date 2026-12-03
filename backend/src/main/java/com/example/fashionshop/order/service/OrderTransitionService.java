package com.example.fashionshop.order.service;

import com.example.fashionshop.common.entity.ActorType;
import com.example.fashionshop.common.exception.AccessDeniedException;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ConflictException;
import com.example.fashionshop.common.exception.InvalidStatusTransitionException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.order.dto.ChangeOrderStatusRequest;
import com.example.fashionshop.order.dto.OrderResponse;
import com.example.fashionshop.order.entity.OrderStatus;
import com.example.fashionshop.order.entity.OrderStatusHistory;
import com.example.fashionshop.order.repository.OrderRepository;
import com.example.fashionshop.order.repository.OrderStatusHistoryRepository;
import com.example.fashionshop.user.entity.Role;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.temporal.ChronoUnit;

@Service
@RequiredArgsConstructor
public class OrderTransitionService {
    private final OrderRepository orders;
    private final OrderStatusHistoryRepository histories;
    private final OrderTransitionRules rules;
    private final OrderRestockService restock;
    private final OrderReadService reads;
    private final Clock orderClock;

    @Transactional
    public OrderResponse change(String orderCode, ChangeOrderStatusRequest request, long actorId, Role role) {
        if (role != Role.STAFF && role != Role.ADMIN) throw new AccessDeniedException("Chỉ Staff/Admin được xử lý trạng thái đơn");
        var order = orders.findForUpdateByOrderCode(orderCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("đơn hàng", "orderCode", orderCode));
        // Lấy thời điểm quyết định SAU khi giành khóa, không dùng thời điểm request bắt đầu.
        var now = orderClock.instant().truncatedTo(ChronoUnit.MICROS);
        if (order.getOrderStatus() != request.fromStatus()) {
            throw new ConflictException("Trạng thái đơn đã thay đổi, vui lòng tải lại đơn hàng");
        }
        if (!rules.allows(OrderTransitionRules.Action.STATUS, ActorType.USER, role, request.fromStatus(), request.toStatus())) {
            throw new InvalidStatusTransitionException(request.fromStatus().name(), request.toStatus().name());
        }
        String reason = request.reason() == null || request.reason().isBlank() ? null : request.reason().trim();
        if ((request.toStatus() == OrderStatus.DELIVERY_FAILED || request.toStatus() == OrderStatus.RETURNED) && reason == null) {
            throw new BadRequestException("Giao thất bại hoặc xác nhận nhận hàng hoàn bắt buộc có lý do");
        }
        if (request.toStatus() == OrderStatus.CONFIRMED
                && (order.getExpiresAt() == null || !now.isBefore(order.getExpiresAt()))) {
            throw new ConflictException("Đơn đã đến hạn, không thể xác nhận");
        }
        long orderId = order.getId();
        if (orders.transition(orderId, request.fromStatus(), request.toStatus(), now) != 1) {
            throw new ConflictException("Trạng thái hoặc hạn đơn đã thay đổi");
        }
        var history = new OrderStatusHistory();
        history.setOrderId(orderId);
        history.setFromStatus(request.fromStatus());
        history.setToStatus(request.toStatus());
        history.setActorType(ActorType.USER);
        history.setChangedBy(actorId);
        history.setReason(reason);
        history.setCreatedAt(now);
        histories.save(history);
        if (request.toStatus() == OrderStatus.RETURNED) restock.restockForUser(orderId, actorId, reason);
        return reads.get(orderId);
    }
}
