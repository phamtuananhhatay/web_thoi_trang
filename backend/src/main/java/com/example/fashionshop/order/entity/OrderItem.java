package com.example.fashionshop.order.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "order_items")
@Getter
@Setter
public class OrderItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_id", nullable = false)
    private Long orderId;

    @Column(name = "product_variant_id", nullable = false)
    private Long productVariantId;

    @Column(name = "product_name_snapshot", nullable = false, length = 200, updatable = false)
    private String productNameSnapshot;

    @Column(name = "sku_snapshot", nullable = false, length = 50, updatable = false)
    private String skuSnapshot;

    @Column(name = "color_snapshot", length = 50, updatable = false)
    private String colorSnapshot;

    @Column(name = "size_snapshot", nullable = false, length = 20, updatable = false)
    private String sizeSnapshot;

    @Column(name = "material_snapshot", length = 100, updatable = false)
    private String materialSnapshot;

    @Column(name = "unit_price_snapshot", nullable = false, precision = 15, scale = 2, updatable = false)
    private BigDecimal unitPriceSnapshot;

    @Column(name = "quantity", nullable = false, updatable = false)
    private int quantity;

    @Column(name = "subtotal", nullable = false, precision = 15, scale = 2, updatable = false)
    private BigDecimal subtotal;
}
