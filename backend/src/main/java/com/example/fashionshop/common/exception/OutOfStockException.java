package com.example.fashionshop.common.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * Ngoại lệ khi sản phẩm/biến thể đã hết hàng hoặc tồn kho khả dụng không đủ (Quy tắc BR-07).
 * Ánh xạ HTTP 409 Conflict.
 */
@Getter
public class OutOfStockException extends AppException {

    private final long variantId;
    private final int availableQuantity;

    public OutOfStockException(long variantId, int availableQuantity) {
        super(HttpStatus.CONFLICT,
                String.format("Sản phẩm (mã biến thể #%d) không đủ số lượng tồn kho khả dụng (chỉ còn %d sản phẩm)",
                        variantId, availableQuantity));
        this.variantId = variantId;
        this.availableQuantity = availableQuantity;
    }

    public OutOfStockException(String message) {
        super(HttpStatus.CONFLICT, message);
        this.variantId = 0;
        this.availableQuantity = 0;
    }
}

