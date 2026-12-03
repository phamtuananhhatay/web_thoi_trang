package com.example.fashionshop.inventory.dto;

import com.example.fashionshop.common.entity.ActorType;

import java.time.OffsetDateTime;

public record InventoryTransactionResponse(long id, long variantId, String sku, InventoryTransactionType type,
                                           int quantityChange, int quantityAfter, Long orderId, String note,
                                           Long createdBy, String createdByName, OffsetDateTime createdAt,
                                           ActorType actorType) {
}
