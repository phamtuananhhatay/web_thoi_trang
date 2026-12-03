package com.example.fashionshop.inventory.dto;

public record InventorySnapshot(long id, long variantId, int quantityAvailable, int lowStockThreshold) {
}
