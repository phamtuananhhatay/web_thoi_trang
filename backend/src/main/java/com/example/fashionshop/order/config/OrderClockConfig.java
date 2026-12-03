package com.example.fashionshop.order.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class OrderClockConfig {
    @Bean
    public Clock orderClock() {
        return Clock.systemUTC();
    }
}
