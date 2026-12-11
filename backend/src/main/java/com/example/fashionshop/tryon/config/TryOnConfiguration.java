package com.example.fashionshop.tryon.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(TryOnProperties.class)
public class TryOnConfiguration {
    @Bean
    public TryOnAvailability tryOnAvailability(TryOnProperties properties) {
        return new TryOnAvailability(properties);
    }
}
