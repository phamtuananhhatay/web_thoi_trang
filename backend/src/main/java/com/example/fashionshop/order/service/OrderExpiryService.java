package com.example.fashionshop.order.service;

import com.example.fashionshop.order.repository.OrderRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;

@Service
@Slf4j
public class OrderExpiryService {
    private final OrderRepository orders;
    private final OrderCancellationService cancellations;
    private final Clock orderClock;
    private final int batchSize;

    public OrderExpiryService(OrderRepository orders, OrderCancellationService cancellations, Clock orderClock,
                              @Value("${app.orders.expiry.batch-size:100}") int batchSize) {
        if (batchSize < 1 || batchSize > 1000) throw new IllegalArgumentException("Expiry batch-size phải từ 1 đến 1000");
        this.orders = orders;
        this.cancellations = cancellations;
        this.orderClock = orderClock;
        this.batchSize = batchSize;
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public ScanResult scan() {
        var ids = orders.findExpiredPendingIds(orderClock.instant(), PageRequest.of(0, batchSize));
        int cancelled = 0, skipped = 0, failed = 0;
        for (long id : ids) {
            try {
                if (cancellations.expire(id)) cancelled++; else skipped++;
            } catch (RuntimeException ex) {
                // Transaction của đơn lỗi đã rollback; tiếp tục đơn khác, để lượt quét sau thử lại.
                failed++;
                log.warn("Không thể tự hủy đơn {}, sẽ thử lại ở lượt sau", id, ex);
            }
        }
        return new ScanResult(ids.size(), cancelled, skipped, failed);
    }

    public record ScanResult(int selected, int cancelled, int skipped, int failed) { }
}
