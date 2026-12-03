package com.example.fashionshop.order.repository;

import com.example.fashionshop.order.entity.OrderStatusHistory;
import org.springframework.data.repository.Repository;

import java.util.List;
import java.util.Collection;

// Application history access is append/read only.
public interface OrderStatusHistoryRepository extends Repository<OrderStatusHistory, Long> {
    OrderStatusHistory save(OrderStatusHistory history);

    List<OrderStatusHistory> findByOrderIdOrderByCreatedAtAscIdAsc(long orderId);

    List<OrderStatusHistory> findByOrderIdInOrderByOrderIdAscCreatedAtAscIdAsc(Collection<Long> orderIds);
}
