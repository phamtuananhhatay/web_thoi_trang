package com.example.fashionshop.tryon.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

/** Runs before security, so rejected JWT/role/multipart requests are no-store too. */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class TryOnResponseFilter extends OncePerRequestFilter {
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        return !path.equals("/api/v1/tryon") && !path.equals("/api/v1/tryon/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("Pragma", "no-cache");
        UUID requestId;
        try { requestId = UUID.fromString(request.getHeader("Idempotency-Key")); }
        catch (RuntimeException exception) { requestId = UUID.randomUUID(); }
        long start = System.nanoTime();
        try {
            chain.doFilter(request, response);
        } finally {
            log.info("tryon_request requestId={} status={} elapsedMs={}", requestId, response.getStatus(),
                    (System.nanoTime() - start) / 1_000_000);
        }
    }
}
