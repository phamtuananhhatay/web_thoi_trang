package com.example.fashionshop.inventory.dto;

import java.time.OffsetDateTime;

public record InventoryItemResponse(long id, long variantId, String sku, long productId, String productName,
                                    boolean variantActive, boolean productActive, int quantityAvailable,
                                    int lowStockThreshold, boolean lowStock, OffsetDateTime updatedAt) {
}
