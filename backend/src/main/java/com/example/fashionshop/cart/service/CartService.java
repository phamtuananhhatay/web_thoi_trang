package com.example.fashionshop.cart.service;

import com.example.fashionshop.cart.dto.CartResponse;
import com.example.fashionshop.cart.entity.Cart;
import com.example.fashionshop.cart.entity.CartItem;
import com.example.fashionshop.cart.repository.CartItemRepository;
import com.example.fashionshop.cart.repository.CartRepository;
import com.example.fashionshop.catalog.dto.PurchasableVariant;
import com.example.fashionshop.catalog.service.CatalogPurchaseService;
import com.example.fashionshop.common.dto.PricingLine;
import com.example.fashionshop.common.exception.AccessDeniedException;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ConflictException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.common.service.PricingService;
import com.example.fashionshop.common.service.StockService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CartService {
    private final CartRepository carts;
    private final CartItemRepository items;
    private final CatalogPurchaseService catalog;
    private final StockService stock;
    private final PricingService pricing;

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public CartResponse get(long userId) {
        return carts.findByUserId(userId).map(c -> response(c.getId())).orElseGet(this::empty);
    }

    @Transactional
    public CartResponse add(long userId, long variantId, int quantity) {
        validateQuantity(quantity);
        // Khóa giỏ trước khi đọc dòng; checkout sẽ dùng cùng thứ tự khóa này.
        carts.insertIfAbsent(userId);
        Cart cart = carts.findForUpdateByUserId(userId).orElseThrow();
        CartItem item = items.findByCartIdAndProductVariantId(cart.getId(), variantId).orElseGet(CartItem::new);
        int combined = item.getQuantity() + quantity;
        validateQuantity(combined);
        PurchasableVariant variant = requirePurchasable(variantId, combined);
        item.setCartId(cart.getId());
        item.setProductVariantId(variantId);
        item.setQuantity(combined);
        item.setReferenceUnitPrice(variant.unitPrice());
        items.saveAndFlush(item);
        cart.setUpdatedAt(Instant.now());
        return response(cart.getId());
    }

    @Transactional
    public CartResponse update(long userId, long itemId, int quantity) {
        validateQuantity(quantity);
        Cart cart = lockExistingCart(userId, itemId);
        CartItem item = requireOwned(cart, itemId);
        PurchasableVariant variant = requirePurchasable(item.getProductVariantId(), quantity);
        item.setQuantity(quantity);
        item.setReferenceUnitPrice(variant.unitPrice());
        items.flush();
        cart.setUpdatedAt(Instant.now());
        return response(cart.getId());
    }

    @Transactional
    public void delete(long userId, long itemId) {
        Cart cart = lockExistingCart(userId, itemId);
        items.delete(requireOwned(cart, itemId));
        cart.setUpdatedAt(Instant.now());
    }

    private Cart lockExistingCart(long userId, long itemId) {
        return carts.findForUpdateByUserId(userId).orElseGet(() -> {
            if (items.existsById(itemId)) throw new AccessDeniedException("Dòng giỏ không thuộc khách hàng hiện tại");
            throw missingItem(itemId);
        });
    }

    private CartItem requireOwned(Cart cart, long itemId) {
        CartItem item = items.findById(itemId).orElseThrow(() -> missingItem(itemId));
        if (!item.getCartId().equals(cart.getId())) {
            throw new AccessDeniedException("Dòng giỏ không thuộc khách hàng hiện tại");
        }
        return item;
    }

    private PurchasableVariant requirePurchasable(long variantId, int quantity) {
        var variant = catalog.findByIds(List.of(variantId)).get(variantId);
        if (variant == null) throw new ResourceNotFoundException("SKU", "id", variantId);
        if (!variant.active()) throw new ConflictException("SKU không còn khả năng mua");
        if (stock.getAvailableStock(variantId) < quantity) throw new ConflictException("Tồn kho không đủ");
        return variant;
    }

    private CartResponse response(long cartId) {
        var lines = items.findByCartIdOrderByProductVariantIdAsc(cartId);
        var variants = catalog.findByIds(lines.stream().map(CartItem::getProductVariantId).toList());
        var priced = pricing.calculate(lines.stream().map(line -> {
            var v = variants.get(line.getProductVariantId());
            if (v == null) throw new ResourceNotFoundException("SKU", "id", line.getProductVariantId());
            return new PricingLine(v.basePrice(), v.priceOverride(), line.getQuantity());
        }).toList());
        var result = new ArrayList<CartResponse.Item>();
        for (int i = 0; i < lines.size(); i++) {
            var line = lines.get(i);
            var v = variants.get(line.getProductVariantId());
            var money = priced.items().get(i);
            int available = stock.getAvailableStock(v.id());
            boolean changed = line.getReferenceUnitPrice() != null
                    && line.getReferenceUnitPrice().compareTo(money.unitPrice()) != 0;
            result.add(new CartResponse.Item(line.getId(), v.id(), v.productName(), v.sku(), v.color(), v.size(),
                    v.material(), line.getQuantity(), money.unitPrice(), line.getReferenceUnitPrice(),
                    money.lineSubtotal(), available, available >= line.getQuantity(), !v.active(), changed));
        }
        boolean canCheckout = !result.isEmpty() && result.stream().allMatch(i -> i.inStock() && !i.inactive());
        return new CartResponse(result, priced.subtotal(), priced.shippingFee(), priced.total(), canCheckout);
    }

    private CartResponse empty() {
        var value = pricing.calculate(List.of());
        return new CartResponse(List.of(), value.subtotal(), value.shippingFee(), value.total(), false);
    }

    private static void validateQuantity(int quantity) {
        if (quantity < 1 || quantity > 20) throw new BadRequestException("Số lượng phải từ 1 đến 20");
    }

    private static ResourceNotFoundException missingItem(long id) {
        return new ResourceNotFoundException("dòng giỏ", "id", id);
    }
}
