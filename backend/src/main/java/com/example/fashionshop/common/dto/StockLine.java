package com.example.fashionshop.common.dto;

/**
 * DTO đại diện cho một dòng yêu cầu tác động tồn kho (trừ kho khi đặt, hoàn kho khi hủy).
 *
 * @param variantId Khóa chính định danh biến thể SKU
 * @param quantity  Số lượng hàng cần trừ hoặc hoàn trả (luôn là số nguyên dương)
 */
public record StockLine(long variantId, int quantity) {

    public StockLine {
        if (variantId <= 0) {
            throw new IllegalArgumentException("Mã biến thể sản phẩm (variantId) phải là số dương");
        }
        if (quantity <= 0) {
            throw new IllegalArgumentException("Số lượng tác động kho phải lớn hơn 0");
        }
    }
}

