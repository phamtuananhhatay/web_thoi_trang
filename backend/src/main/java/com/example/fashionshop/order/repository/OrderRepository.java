package com.example.fashionshop.order.repository;

import com.example.fashionshop.order.entity.Order;
import com.example.fashionshop.order.entity.OrderStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.List;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;

public interface OrderRepository extends JpaRepository<Order, Long>, JpaSpecificationExecutor<Order> {
    boolean existsByOrderCode(String orderCode);
    Optional<Order> findByOrderCode(String orderCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from ShopOrder o where o.orderCode = :code")
    Optional<Order> findForUpdateByOrderCode(@Param("code") String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from ShopOrder o where o.id = :id")
    Optional<Order> findForUpdateById(@Param("id") long id);

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    @Query("""
            select o.id from ShopOrder o
            where o.orderStatus = com.example.fashionshop.order.entity.OrderStatus.PENDING and o.expiresAt <= :cutoff
            order by o.expiresAt asc, o.id asc
            """)
    List<Long> findExpiredPendingIds(@Param("cutoff") Instant cutoff, Pageable pageable);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update ShopOrder o set o.orderStatus = com.example.fashionshop.order.entity.OrderStatus.CANCELLED,
                o.cancelledAt = :now, o.updatedAt = :now, o.version = o.version + 1
            where o.id = :id and o.orderStatus = com.example.fashionshop.order.entity.OrderStatus.PENDING
                and o.expiresAt <= :now
            """)
    int expirePending(@Param("id") long id, @Param("now") Instant now);

    Optional<Order> findByOrderCodeAndUserId(String orderCode, long userId);

    Optional<Order> findByUserIdAndIdempotencyKey(long userId, String idempotencyKey);

    Page<Order> findByUserId(long userId, Pageable pageable);

    // The service validates the state machine before issuing this conditional update.
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update ShopOrder o set o.orderStatus = :toStatus, o.version = o.version + 1,
                o.updatedAt = :now,
                o.paymentStatus = case when :toStatus = com.example.fashionshop.order.entity.OrderStatus.DELIVERED
                    then com.example.fashionshop.order.entity.PaymentStatus.PAID else o.paymentStatus end,
                o.deliveredAt = case when :toStatus = com.example.fashionshop.order.entity.OrderStatus.DELIVERED
                    then :now else o.deliveredAt end
            where o.id = :id and o.orderStatus = :fromStatus
                and (:toStatus <> com.example.fashionshop.order.entity.OrderStatus.CONFIRMED or o.expiresAt > :now)
            """)
    int transition(@Param("id") long id, @Param("fromStatus") OrderStatus fromStatus,
                   @Param("toStatus") OrderStatus toStatus, @Param("now") Instant now);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update ShopOrder o set o.orderStatus = com.example.fashionshop.order.entity.OrderStatus.CANCELLED,
                o.cancelledAt = :now, o.updatedAt = :now, o.version = o.version + 1
            where o.id = :id and o.userId = :userId
                and o.orderStatus = com.example.fashionshop.order.entity.OrderStatus.PENDING
            """)
    int cancelForCustomer(@Param("id") long id, @Param("userId") long userId, @Param("now") Instant now);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update ShopOrder o set o.orderStatus = com.example.fashionshop.order.entity.OrderStatus.CANCELLED,
                o.cancelledAt = :now, o.updatedAt = :now, o.version = o.version + 1
            where o.id = :id and o.orderStatus = :fromStatus and o.orderStatus in
                (com.example.fashionshop.order.entity.OrderStatus.PENDING,
                 com.example.fashionshop.order.entity.OrderStatus.CONFIRMED,
                 com.example.fashionshop.order.entity.OrderStatus.PREPARING)
            """)
    int cancelForStaff(@Param("id") long id, @Param("fromStatus") OrderStatus fromStatus,
                       @Param("now") Instant now);
}
