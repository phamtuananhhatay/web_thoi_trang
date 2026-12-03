package com.example.fashionshop.common.service;

import com.example.fashionshop.common.dto.PricingLine;
import com.example.fashionshop.common.dto.PricingResult;
import com.example.fashionshop.common.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/** Tính tiền theo BR-04, dùng chung cho giỏ và checkout, không ghi dữ liệu. */
@Service
public class PricingService {
    private static final BigDecimal MAX_MONEY = new BigDecimal("9999999999999.99");
    private static final BigDecimal ZERO_MONEY = new BigDecimal("0.00");

    private final BigDecimal flatFee;
    private final BigDecimal freeThreshold;

    public PricingService(@Value("${app.shipping.flat-fee}") BigDecimal flatFee,
                          @Value("${app.shipping.free-threshold}") BigDecimal freeThreshold) {
        this.flatFee = money(flatFee, "Phí vận chuyển");
        this.freeThreshold = money(freeThreshold, "Ngưỡng miễn phí vận chuyển");
    }

    public PricingResult calculate(List<PricingLine> lines) {
        if (lines == null) {
            throw new BadRequestException("Danh sách tính tiền không được null");
        }

        var items = new ArrayList<PricingResult.LinePrice>(lines.size());
        BigDecimal subtotal = ZERO_MONEY;
        for (PricingLine line : lines) {
            if (line == null || line.quantity() <= 0) {
                throw new BadRequestException("Dòng tính tiền phải có số lượng nguyên dương");
            }
            BigDecimal basePrice = money(line.basePrice(), "Giá gốc");
            BigDecimal unitPrice = line.priceOverride() == null
                    ? basePrice : money(line.priceOverride(), "Giá biến thể");
            BigDecimal lineSubtotal = money(unitPrice.multiply(BigDecimal.valueOf(line.quantity())), "Tiền dòng");
            subtotal = money(subtotal.add(lineSubtotal), "Tổng tiền hàng");
            items.add(new PricingResult.LinePrice(unitPrice, line.quantity(), lineSubtotal));
        }

        BigDecimal shippingFee = ZERO_MONEY;
        if (!items.isEmpty() && subtotal.compareTo(freeThreshold) < 0) {
            shippingFee = flatFee;
        }
        BigDecimal total = money(subtotal.add(shippingFee), "Tổng thanh toán");
        return new PricingResult(items, subtotal, shippingFee, total);
    }

    private static BigDecimal money(BigDecimal value, String field) {
        if (value == null || value.signum() < 0 || value.compareTo(MAX_MONEY) > 0) {
            throw new BadRequestException(field + " phải nằm trong khoảng 0 đến " + MAX_MONEY.toPlainString());
        }
        try {
            return value.setScale(2, RoundingMode.UNNECESSARY);
        } catch (ArithmeticException invalidScale) {
            throw new BadRequestException(field + " chỉ được có tối đa hai chữ số thập phân có nghĩa");
        }
    }
}
