package com.example.fashionshop.user.dto;

import java.time.Instant;

/** Explicit allowlist: never serialize the account entity or authentication data. */
public record CustomerResponse(Long id, String fullName, String email, String phone,
                               Boolean isActive, Instant createdAt, Instant updatedAt) { }
