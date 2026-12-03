package com.example.fashionshop.order.repository;

import com.example.fashionshop.order.entity.OrderItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Collection;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {
    List<OrderItem> findByOrderIdOrderByProductVariantIdAsc(long orderId);

    List<OrderItem> findByOrderIdInOrderByOrderIdAscProductVariantIdAsc(Collection<Long> orderIds);
}
