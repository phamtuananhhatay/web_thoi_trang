package com.example.fashionshop.order.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** Được parse/validate sau khi tra key, để replay không phụ thuộc dữ liệu địa chỉ hoặc giỏ mới. */
public record CheckoutRequest(@Positive Long addressId, @Valid ShippingAddress shippingAddress,
                               @Size(max = 2000) String note) { }
