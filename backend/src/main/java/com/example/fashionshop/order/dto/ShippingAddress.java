package com.example.fashionshop.order.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Cùng giới hạn với AddressRequest; địa chỉ nhập ở checkout chỉ chép vào đơn. */
public record ShippingAddress(
        @NotBlank @Size(max = 100) String receiverName,
        @NotBlank @Pattern(regexp = "^(0|\\+84)[35789][0-9]{8}$") String receiverPhone,
        @NotBlank @Size(max = 100) String province,
        @NotBlank @Size(max = 100) String district,
        @NotBlank @Size(max = 100) String ward,
        @NotBlank @Size(max = 255) String streetAddress) {
    public String fullAddress() {
        return String.join(", ", streetAddress.trim(), ward.trim(), district.trim(), province.trim());
    }
}
