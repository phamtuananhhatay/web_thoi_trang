package com.example.fashionshop.order.service;

import com.example.fashionshop.common.entity.ActorType;
import com.example.fashionshop.common.exception.AccessDeniedException;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ConflictException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.order.dto.CancelOrderRequest;
import com.example.fashionshop.order.dto.OrderResponse;
import com.example.fashionshop.order.entity.OrderStatus;
import com.example.fashionshop.order.entity.OrderStatusHistory;
import com.example.fashionshop.order.repository.OrderRepository;
import com.example.fashionshop.order.repository.OrderStatusHistoryRepository;
import com.example.fashionshop.user.entity.Role;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
@RequiredArgsConstructor
public class OrderCancellationService {
    public static final String EXPIRY_REASON = "Đơn chờ xác nhận quá hạn 24 giờ";
    private final OrderRepository orders;
    private final OrderStatusHistoryRepository histories;
    private final OrderTransitionRules rules;
    private final OrderRestockService restock;
    private final OrderReadService reads;
    private final Clock orderClock;

    @Transactional
    public OrderResponse cancelCustomer(String code, CancelOrderRequest request, long actorId, Role role) {
        if (role != Role.CUSTOMER) throw new AccessDeniedException("Chỉ Customer được hủy qua tuyến cá nhân");
        return cancel(code, request, actorId, role, OrderTransitionRules.Action.CUSTOMER_CANCEL);
    }

    @Transactional
    public OrderResponse cancelStaff(String code, CancelOrderRequest request, long actorId, Role role) {
        if (role != Role.STAFF && role != Role.ADMIN) throw new AccessDeniedException("Chỉ Staff/Admin được hủy qua tuyến nội bộ");
        return cancel(code, request, actorId, role, OrderTransitionRules.Action.STAFF_CANCEL);
    }

    private OrderResponse cancel(String code, CancelOrderRequest request, long actorId, Role role, OrderTransitionRules.Action action) {
        String reason = request.reason() == null || request.reason().isBlank() ? null : request.reason().trim();
        if (action == OrderTransitionRules.Action.STAFF_CANCEL && reason == null) {
            throw new BadRequestException("Staff/Admin bắt buộc có lý do hủy đơn");
        }
        var order = orders.findForUpdateByOrderCode(code.trim())
                .orElseThrow(() -> new ResourceNotFoundException("đơn hàng", "orderCode", code));
        if (action == OrderTransitionRules.Action.CUSTOMER_CANCEL && order.getUserId() != actorId) {
            throw new AccessDeniedException("Đơn hàng không thuộc khách hàng hiện tại");
        }
        var now = orderClock.instant().truncatedTo(ChronoUnit.MICROS);
        var from = order.getOrderStatus();
        if (!rules.allows(action, ActorType.USER, role, from, OrderStatus.CANCELLED)) {
            throw new ConflictException("Không thể hủy đơn ở trạng thái hiện tại");
        }
        long id = order.getId();
        int changed = action == OrderTransitionRules.Action.CUSTOMER_CANCEL
                ? orders.cancelForCustomer(id, actorId, now) : orders.cancelForStaff(id, from, now);
        if (changed != 1) throw new ConflictException("Trạng thái đơn đã thay đổi");
        recordCancellation(id, from, now, ActorType.USER, actorId, reason);
        restock.restockForUser(id, actorId, reason);
        return reads.get(id);
    }

    /** Mỗi đơn một transaction mới; bên thua/quá trình quét lặp chỉ bỏ qua. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean expire(long orderId) {
        var found = orders.findForUpdateById(orderId);
        if (found.isEmpty()) return false;
        var order = found.get();
        var now = orderClock.instant().truncatedTo(ChronoUnit.MICROS);
        if (!rules.allows(OrderTransitionRules.Action.EXPIRE, ActorType.SYSTEM, null, order.getOrderStatus(), OrderStatus.CANCELLED)
                || order.getExpiresAt() == null || now.isBefore(order.getExpiresAt())) return false;
        if (orders.expirePending(orderId, now) != 1) return false;
        recordCancellation(orderId, OrderStatus.PENDING, now, ActorType.SYSTEM, null, EXPIRY_REASON);
        restock.restockForSystem(orderId, EXPIRY_REASON);
        return true;
    }

    private void recordCancellation(long id, OrderStatus from, Instant now, ActorType actor, Long actorId, String reason) {
        var history = new OrderStatusHistory();
        history.setOrderId(id);
        history.setFromStatus(from);
        history.setToStatus(OrderStatus.CANCELLED);
        history.setActorType(actor);
        history.setChangedBy(actorId);
        history.setReason(reason);
        history.setCreatedAt(now);
        histories.save(history);
    }
}
