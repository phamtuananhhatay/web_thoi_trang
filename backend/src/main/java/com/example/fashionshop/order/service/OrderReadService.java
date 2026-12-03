package com.example.fashionshop.order.service;

import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.common.exception.AccessDeniedException;
import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.order.dto.OrderFilter;
import com.example.fashionshop.order.dto.OrderResponse;
import com.example.fashionshop.order.entity.Order;
import com.example.fashionshop.order.entity.OrderItem;
import com.example.fashionshop.order.entity.OrderStatusHistory;
import com.example.fashionshop.order.repository.OrderItemRepository;
import com.example.fashionshop.order.repository.OrderRepository;
import com.example.fashionshop.order.repository.OrderStatusHistoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.List;
import java.util.ArrayList;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class OrderReadService {
    private final OrderRepository orders;
    private final OrderItemRepository items;
    private final OrderStatusHistoryRepository histories;

    public Optional<OrderResponse> findByKey(long userId, String key) {
        return orders.findByUserIdAndIdempotencyKey(userId, key).map(this::response);
    }

    public OrderResponse get(long id) {
        return response(orders.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("đơn hàng", "id", id)));
    }

    public PagedResponse<OrderResponse> myOrders(long userId, OrderFilter filter) {
        return list(userId, filter);
    }

    public PagedResponse<OrderResponse> internalOrders(OrderFilter filter) {
        return list(null, filter);
    }

    public OrderResponse customerDetail(String orderCode, long userId) {
        String code = orderCode.trim();
        Order order = orders.findByOrderCodeAndUserId(code, userId).orElseGet(() -> {
            if (orders.existsByOrderCode(code)) {
                throw new AccessDeniedException("Đơn hàng không thuộc khách hàng hiện tại");
            }
            throw missingCode(code);
        });
        return response(order);
    }

    public OrderResponse internalDetail(String orderCode) {
        String code = orderCode.trim();
        return response(orders.findByOrderCode(code).orElseThrow(() -> missingCode(code)));
    }

    private PagedResponse<OrderResponse> list(Long userId, OrderFilter filter) {
        Specification<Order> specification = (root, query, cb) -> {
            var predicates = new ArrayList<Predicate>();
            if (userId != null) predicates.add(cb.equal(root.get("userId"), userId));
            if (filter.status() != null) predicates.add(cb.equal(root.get("orderStatus"), filter.status()));
            if (filter.from() != null) predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), filter.from()));
            if (filter.to() != null) predicates.add(cb.lessThan(root.get("createdAt"), filter.to()));
            if (filter.receiverPhone() != null) predicates.add(cb.equal(root.get("receiverPhone"), filter.receiverPhone()));
            if (filter.orderCode() != null) predicates.add(cb.equal(root.get("orderCode"), filter.orderCode()));
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        var page = orders.findAll(specification, PageRequest.of(filter.page(), filter.size(),
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
        if (page.isEmpty()) return PagedResponse.from(page, List.of());
        // Đọc theo lô trong cùng snapshot DB, tránh truy vấn dòng/lịch sử riêng cho từng đơn.
        var ids = page.getContent().stream().map(Order::getId).toList();
        var lines = items.findByOrderIdInOrderByOrderIdAscProductVariantIdAsc(ids).stream()
                .collect(Collectors.groupingBy(OrderItem::getOrderId));
        var history = histories.findByOrderIdInOrderByOrderIdAscCreatedAtAscIdAsc(ids).stream()
                .collect(Collectors.groupingBy(OrderStatusHistory::getOrderId));
        var result = page.getContent().stream().map(order -> response(order,
                lines.getOrDefault(order.getId(), List.of()), history.getOrDefault(order.getId(), List.of()))).toList();
        return PagedResponse.from(page, result);
    }

    private static ResourceNotFoundException missingCode(String code) {
        return new ResourceNotFoundException("đơn hàng", "orderCode", code);
    }

    private OrderResponse response(Order order) {
        return response(order, items.findByOrderIdOrderByProductVariantIdAsc(order.getId()),
                histories.findByOrderIdOrderByCreatedAtAscIdAsc(order.getId()));
    }

    private OrderResponse response(Order order, List<OrderItem> orderItems, List<OrderStatusHistory> orderHistory) {
        var lines = orderItems.stream()
                .map(i -> new OrderResponse.Item(i.getId(), i.getProductVariantId(), i.getProductNameSnapshot(),
                        i.getSkuSnapshot(), i.getColorSnapshot(), i.getSizeSnapshot(), i.getMaterialSnapshot(),
                        i.getUnitPriceSnapshot(), i.getQuantity(), i.getSubtotal())).toList();
        var history = orderHistory.stream()
                .map(h -> new OrderResponse.History(h.getId(), h.getFromStatus(), h.getToStatus(), h.getActorType(),
                        h.getChangedBy(), h.getReason(), h.getCreatedAt())).toList();
        return new OrderResponse(order.getId(), order.getOrderCode(), order.getUserId(), order.getOrderStatus(),
                order.getPaymentStatus(), order.getPaymentMethod(), order.getReceiverName(), order.getReceiverPhone(),
                order.getShippingAddress(), order.getNote(), order.getTotalItemAmount(), order.getShippingFee(),
                order.getTotalAmount(), order.getVersion(), order.getCreatedAt(), order.getExpiresAt(), order.getUpdatedAt(),
                order.getDeliveredAt(), order.getCancelledAt(), lines, history);
    }
}
