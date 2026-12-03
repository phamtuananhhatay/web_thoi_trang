package com.example.fashionshop.inventory.service;

import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.common.dto.StockLine;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.OutOfStockException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.common.service.StockService;
import com.example.fashionshop.inventory.dto.InventoryItemResponse;
import com.example.fashionshop.inventory.dto.InventoryTransactionResponse;
import com.example.fashionshop.inventory.dto.InventoryTransactionType;
import com.example.fashionshop.inventory.repository.InventoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;

import static com.example.fashionshop.inventory.dto.InventoryTransactionType.*;

@Service
@RequiredArgsConstructor
public class InventoryService implements StockService {

    private final InventoryRepository inventory;

    @Transactional
    public InventoryTransactionResponse importStock(StockLine line, long actorId, String note) {
        return applyDelta(line.variantId(), line.quantity(), IMPORT, null, actorId, note);
    }

    @Transactional
    public InventoryTransactionResponse exportStock(StockLine line, long actorId, String note) {
        return applyDelta(line.variantId(), -line.quantity(), EXPORT, null, actorId, note);
    }

    @Transactional
    public InventoryTransactionResponse adjust(long variantId, int quantity, long actorId, String note) {
        int before = inventory.lockQuantity(variantId).orElseThrow(() -> missing(variantId));
        int after = inventory.setQuantity(variantId, quantity);
        return inventory.append(variantId, ADJUST, after - before, after, null, note, actorId);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PagedResponse<InventoryItemResponse> list(String keyword, boolean lowStock, int page, int size) {
        return PagedResponse.from(inventory.list(keyword, lowStock, pageRequest(page, size)));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PagedResponse<InventoryTransactionResponse> history(String sku, InventoryTransactionType type,
                                                               OffsetDateTime from, OffsetDateTime to, int page, int size) {
        if (from != null && to != null && !from.isBefore(to)) {
            throw new BadRequestException("Mốc from phải trước mốc to");
        }
        return PagedResponse.from(inventory.history(sku, type, from, to, pageRequest(page, size)));
    }

    @Transactional
    public InventoryItemResponse updateThreshold(long variantId, int threshold) {
        if (!inventory.setThreshold(variantId, threshold)) {
            throw missing(variantId);
        }
        return inventory.findItem(variantId).orElseThrow(() -> missing(variantId));
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void deductForOrder(List<StockLine> lines, long orderId, long userId) {
        for (StockLine line : sortedLines(lines)) {
            applyDelta(line.variantId(), -line.quantity(), ORDER_DEDUCT, orderId, userId, null);
        }
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void restockForOrder(List<StockLine> lines, long orderId, long userId, String reason) {
        for (StockLine line : sortedLines(lines)) {
            applyDelta(line.variantId(), line.quantity(), ORDER_RESTOCK, orderId, userId, reason);
        }
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void restockForSystem(List<StockLine> lines, long orderId, String reason) {
        for (StockLine line : sortedLines(lines)) {
            int after = changeQuantityOrThrow(line.variantId(), line.quantity());
            inventory.appendSystemRestock(line.variantId(), line.quantity(), after, orderId, reason);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public int getAvailableStock(long variantId) {
        return inventory.quantity(variantId).orElseThrow(() -> missing(variantId));
    }

    private InventoryTransactionResponse applyDelta(long variantId, int delta, InventoryTransactionType type,
                                                    Long orderId, long actorId, String note) {
        int after = changeQuantityOrThrow(variantId, delta);
        return inventory.append(variantId, type, delta, after, orderId, note, actorId);
    }

    private int changeQuantityOrThrow(long variantId, int delta) {
        var updated = inventory.changeQuantity(variantId, delta);
        if (updated.isEmpty()) {
            int current = getAvailableStock(variantId);
            if (delta < 0) {
                throw new OutOfStockException(variantId, current);
            }
            throw new BadRequestException("Số tồn sau cập nhật vượt giới hạn cho phép");
        }
        return updated.getAsInt();
    }

    private static List<StockLine> sortedLines(List<StockLine> lines) {
        return lines.stream().sorted(Comparator.comparingLong(StockLine::variantId)).toList();
    }

    private static ResourceNotFoundException missing(long variantId) {
        return new ResourceNotFoundException("tồn kho của biến thể", "variantId", variantId);
    }

    private static PageRequest pageRequest(int page, int size) {
        if (page < 0 || size < 1 || size > 50) {
            throw new BadRequestException("Trang phải không âm và kích thước trang phải từ 1 đến 50");
        }
        return PageRequest.of(page, size);
    }
}
