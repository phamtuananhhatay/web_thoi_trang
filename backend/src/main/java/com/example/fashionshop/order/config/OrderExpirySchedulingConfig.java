package com.example.fashionshop.order.config;

import com.example.fashionshop.order.service.OrderExpiryScheduler;
import com.example.fashionshop.order.service.OrderExpiryService;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration
@EnableScheduling
@ConditionalOnProperty(prefix = "app.orders.expiry", name = "enabled", havingValue = "true", matchIfMissing = true)
public class OrderExpirySchedulingConfig {
    @Bean
    public OrderExpiryScheduler orderExpiryScheduler(OrderExpiryService service) {
        return new OrderExpiryScheduler(service);
    }
}
