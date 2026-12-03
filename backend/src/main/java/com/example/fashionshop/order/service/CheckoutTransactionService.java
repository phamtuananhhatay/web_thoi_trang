package com.example.fashionshop.order.service;

import com.example.fashionshop.cart.service.CartCheckoutService;
import com.example.fashionshop.catalog.service.CatalogPurchaseService;
import com.example.fashionshop.common.dto.PricingLine;
import com.example.fashionshop.common.dto.StockLine;
import com.example.fashionshop.common.entity.ActorType;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ConflictException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.common.service.PricingService;
import com.example.fashionshop.common.service.StockService;
import com.example.fashionshop.order.dto.CheckoutResult;
import com.example.fashionshop.order.dto.ShippingAddress;
import com.example.fashionshop.order.entity.Order;
import com.example.fashionshop.order.entity.OrderItem;
import com.example.fashionshop.order.entity.OrderStatus;
import com.example.fashionshop.order.entity.OrderStatusHistory;
import com.example.fashionshop.order.repository.OrderItemRepository;
import com.example.fashionshop.order.repository.OrderRepository;
import com.example.fashionshop.order.repository.OrderStatusHistoryRepository;
import com.example.fashionshop.user.service.AddressService;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;

@Service
@RequiredArgsConstructor
public class CheckoutTransactionService {
    @org.springframework.beans.factory.annotation.Autowired
    private org.springframework.core.env.Environment environment;
    private final CartCheckoutService carts;
    private final CatalogPurchaseService catalog;
    private final AddressService addresses;
    private final PricingService pricing;
    private final StockService stock;
    private final CheckoutRequestParser parser;
    private final OrderCodeGenerator codes;
    private final OrderRepository orders;
    private final OrderItemRepository items;
    private final OrderStatusHistoryRepository histories;
    private final OrderReadService reads;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public CheckoutResult checkout(long userId, String key, JsonNode body) {
        long cartId = carts.lock(userId);
        var existing = reads.findByKey(userId, key);
        if (existing.isPresent()) return new CheckoutResult(existing.get(), false);

        var request = parser.parse(body);
        var lines = carts.lines(cartId);
        if (lines.isEmpty()) throw new BadRequestException("Giỏ hàng trống");
        ShippingAddress address = request.shippingAddress();
        if (request.addressId() != null) {
            var saved = addresses.getOwnedAddress(request.addressId(), userId);
            address = new ShippingAddress(saved.getReceiverName(), saved.getReceiverPhone(), saved.getProvince(),
                    saved.getDistrict(), saved.getWard(), saved.getStreetAddress());
        }
        parser.validateAddress(address);
        var variants = catalog.findByIds(lines.stream().map(CartCheckoutService.Line::variantId).toList());
        var prices = pricing.calculate(lines.stream().map(line -> {
            var variant = variants.get(line.variantId());
            if (variant == null) throw new ResourceNotFoundException("SKU", "id", line.variantId());
            if (!variant.active()) throw new ConflictException("SKU " + variant.sku() + " không còn khả năng mua");
            return new PricingLine(variant.basePrice(), variant.priceOverride(), line.quantity());
        }).toList());

        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        var order = new Order();
        order.setOrderCode(codes.nextCode());
        order.setUserId(userId);
        order.setIdempotencyKey(key);
        order.setReceiverName(address.receiverName().trim());
        order.setReceiverPhone(address.receiverPhone().trim());
        order.setShippingAddress(address.fullAddress());
        order.setNote(request.note());
        order.setTotalItemAmount(prices.subtotal());
        order.setShippingFee(prices.shippingFee());
        order.setTotalAmount(prices.total());
        order.setCreatedAt(now);
        order.setUpdatedAt(now);
        // Thời hạn ngắn chỉ dùng trong profile thử e2e; demo luôn giữ 24 giờ.
        order.setExpiresAt(now.plus(environment.acceptsProfiles(org.springframework.core.env.Profiles.of("e2e"))
                ? Duration.ofSeconds(180) : Duration.ofHours(24)));
        // Đơn phải tồn tại trước khi StockService ghi lịch sử kho có FK order_id.
        orders.saveAndFlush(order);
        stock.deductForOrder(lines.stream().map(l -> new StockLine(l.variantId(), l.quantity())).toList(), order.getId(), userId);

        var snapshots = new ArrayList<OrderItem>();
        for (int i = 0; i < lines.size(); i++) {
            var line = lines.get(i);
            var variant = variants.get(line.variantId());
            var money = prices.items().get(i);
            var item = new OrderItem();
            item.setOrderId(order.getId());
            item.setProductVariantId(variant.id());
            item.setProductNameSnapshot(variant.productName());
            item.setSkuSnapshot(variant.sku());
            item.setColorSnapshot(variant.color());
            item.setSizeSnapshot(variant.size());
            item.setMaterialSnapshot(variant.material());
            item.setUnitPriceSnapshot(money.unitPrice());
            item.setQuantity(line.quantity());
            item.setSubtotal(money.lineSubtotal());
            snapshots.add(item);
        }
        items.saveAllAndFlush(snapshots);
        var history = new OrderStatusHistory();
        history.setOrderId(order.getId());
        history.setToStatus(OrderStatus.PENDING);
        history.setActorType(ActorType.USER);
        history.setChangedBy(userId);
        history.setCreatedAt(now);
        histories.save(history);
        // Cùng transaction: lỗi chi tiết/lịch sử/xóa giỏ hoàn tác cả đơn và lần trừ kho.
        carts.clear(cartId);
        return new CheckoutResult(reads.get(order.getId()), true);
    }
}
