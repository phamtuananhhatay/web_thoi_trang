package com.example.fashionshop.tryon.dto;

import java.util.UUID;

/** Payload bên trong ApiResponse; image là data URL PNG, không lưu ở server. */
public record TryOnResult(UUID requestId, long productId, long variantId, String image) {
    @Override
    public String toString() {
        return "TryOnResult[requestId=" + requestId + ", productId=" + productId
                + ", variantId=" + variantId + ", image=redacted]";
    }
}
