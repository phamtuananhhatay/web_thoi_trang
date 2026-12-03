package com.example.fashionshop.cart.service;

import com.example.fashionshop.cart.repository.CartItemRepository;
import com.example.fashionshop.cart.repository.CartRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/** Ranh giới giỏ cho checkout; caller giữ cùng transaction từ lấy khóa đến xóa dòng. */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class CartCheckoutService {
    private final CartRepository carts;
    private final CartItemRepository items;

    public long lock(long userId) {
        carts.insertIfAbsent(userId);
        return carts.findForUpdateByUserId(userId).orElseThrow().getId();
    }

    public List<Line> lines(long cartId) {
        return items.findByCartIdOrderByProductVariantIdAsc(cartId).stream()
                .map(i -> new Line(i.getProductVariantId(), i.getQuantity())).toList();
    }

    public void clear(long cartId) {
        // Chỉ gọi sau khi khóa giỏ. Các thao tác giỏ khác phải chờ đến khi checkout commit.
        carts.findById(cartId).orElseThrow().setUpdatedAt(Instant.now());
        items.deleteItemsByCartId(cartId);
    }

    public record Line(long variantId, int quantity) { }
}
