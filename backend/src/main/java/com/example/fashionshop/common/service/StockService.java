package com.example.fashionshop.common.service;

import com.example.fashionshop.common.dto.StockLine;

import java.util.List;

/**
 * Giao diện dịch vụ kho trung gian (Module Bridge Interface).
 * Đóng vai trò ranh giới kết nối duy nhất giữa Module Order và Module Inventory,
 * bảo đảm không bao giờ inject chéo Repository giữa các module.
 */
public interface StockService {

    /**
     * Trừ tồn kho khả dụng khi tạo đơn hàng thành công (BR-01, BR-07).
     * Bắt buộc sắp xếp theo thứ tự variantId tăng dần để triệt tiêu Deadlock (BR-10).
     *
     * @param lines   Danh sách các biến thể SKU và số lượng mua
     * @param orderId ID đơn hàng vừa tạo
     * @param userId  ID khách hàng thực hiện đặt đơn
     */
    void deductForOrder(List<StockLine> lines, long orderId, long userId);

    /**
     * Hoàn trả tồn kho khả dụng khi đơn hàng bị hủy bỏ (BR-01, BR-03).
     * Bắt buộc sắp xếp theo thứ tự variantId tăng dần để triệt tiêu Deadlock (BR-10).
     *
     * @param lines   Danh sách các biến thể SKU và số lượng cần hoàn kho
     * @param orderId ID đơn hàng bị hủy
     * @param userId  ID người thực hiện hủy đơn (Khách hàng hoặc Nhân viên)
     * @param reason  Lý do hủy đơn
     */
    void restockForOrder(List<StockLine> lines, long orderId, long userId, String reason);

    /** Hoàn đơn tự hủy trong transaction caller; audit SYSTEM, không có FK người thao tác. */
    void restockForSystem(List<StockLine> lines, long orderId, String reason);

    /**
     * Lấy số lượng tồn kho khả dụng thực tế hiện tại của một biến thể
     *
     * @param variantId ID biến thể SKU
     * @return Số lượng tồn khả dụng (>= 0)
     */
    int getAvailableStock(long variantId);
}

