package com.example.fashionshop.order.service;

import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class OrderCodeGenerator {
    public String nextCode() {
        return "ORD-" + UUID.randomUUID().toString().replace("-", "").substring(0, 26);
    }
}
