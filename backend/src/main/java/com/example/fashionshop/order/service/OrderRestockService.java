package com.example.fashionshop.order.service;

import com.example.fashionshop.common.dto.StockLine;
import com.example.fashionshop.common.service.StockService;
import com.example.fashionshop.order.repository.OrderItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Chỉ gọi sau khi giành quyền đổi trạng thái; cùng transaction đơn → kho ASC. */
@Service
@RequiredArgsConstructor
public class OrderRestockService {
    private final OrderItemRepository items;
    private final StockService stock;

    @Transactional(propagation = Propagation.MANDATORY)
    public void restockForUser(long orderId, long actorId, String reason) {
        stock.restockForOrder(lines(orderId), orderId, actorId, reason);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void restockForSystem(long orderId, String reason) {
        stock.restockForSystem(lines(orderId), orderId, reason);
    }

    private java.util.List<StockLine> lines(long orderId) {
        return items.findByOrderIdOrderByProductVariantIdAsc(orderId).stream()
                .map(item -> new StockLine(item.getProductVariantId(), item.getQuantity())).toList();
    }
}
