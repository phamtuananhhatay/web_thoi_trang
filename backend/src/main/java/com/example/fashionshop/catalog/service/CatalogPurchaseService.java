package com.example.fashionshop.catalog.service;

import com.example.fashionshop.catalog.dto.PurchasableVariant;
import com.example.fashionshop.catalog.repository.PurchasableVariantRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Ranh giới đọc Catalog cho các module mua hàng, không lấy khóa kho hoặc giỏ. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CatalogPurchaseService {
    private final PurchasableVariantRepository variants;

    public Map<Long, PurchasableVariant> findByIds(Collection<Long> ids) {
        return variants.findByIds(ids).stream()
                .collect(Collectors.toMap(PurchasableVariant::id, Function.identity()));
    }
}
