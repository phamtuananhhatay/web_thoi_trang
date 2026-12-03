package com.example.fashionshop.order.service;

import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ConflictException;
import com.example.fashionshop.order.dto.CheckoutResult;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.NOT_SUPPORTED)
public class CheckoutFacade {
    private static final Pattern KEY = Pattern.compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");
    private final OrderReadService reads;
    private final CheckoutTransactionService checkout;

    public CheckoutResult checkout(long userId, String rawKey, JsonNode body) {
        if (rawKey == null || !KEY.matcher(rawKey).matches()) {
            throw new BadRequestException("Idempotency-Key phải là UUID chuẩn 36 ký tự");
        }
        String key = rawKey.toLowerCase(Locale.ROOT);
        var existing = reads.findByKey(userId, key);
        if (existing.isPresent()) return new CheckoutResult(existing.get(), false);
        for (int attempt = 0; attempt < 3; attempt++) {
            try {
                return checkout.checkout(userId, key, body);
            } catch (DataIntegrityViolationException ex) {
                // Spring proxy đã rollback transaction thua trước khi đi vào nhánh này.
                String constraint = uniqueConstraint(ex);
                if ("uq_orders_user_idempotency".equals(constraint)) {
                    var winner = reads.findByKey(userId, key).orElseThrow(() -> ex);
                    return new CheckoutResult(winner, false);
                }
                if (!"orders_order_code_key".equals(constraint)) throw ex;
            }
        }
        throw new ConflictException("Không thể tạo mã đơn duy nhất sau 3 lượt, vui lòng thử lại");
    }

    private static String uniqueConstraint(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof ConstraintViolationException violation && "23505".equals(violation.getSQLState())) {
                return violation.getConstraintName();
            }
        }
        return null;
    }
}
