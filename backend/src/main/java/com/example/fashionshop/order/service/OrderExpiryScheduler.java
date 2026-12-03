package com.example.fashionshop.order.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;

@RequiredArgsConstructor
@Slf4j
public class OrderExpiryScheduler {
    private final OrderExpiryService expiry;

    @Scheduled(fixedDelayString = "${app.orders.expiry.scan-delay-ms:300000}",
            initialDelayString = "${app.orders.expiry.initial-delay-ms:300000}")
    public void expirePendingOrders() {
        var result = expiry.scan();
        if (result.selected() > 0) log.info("Quét hạn đơn: {}", result);
    }
}
