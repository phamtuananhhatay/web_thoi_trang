package com.example.fashionshop.catalog.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record ProductImageResponse(long id, long productId, String color, String imageUrl,
                                   @JsonProperty("isThumbnail") boolean thumbnail, int displayOrder) {
}
