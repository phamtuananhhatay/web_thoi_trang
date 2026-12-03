package com.example.fashionshop.catalog.service;

import com.example.fashionshop.catalog.dto.CatalogFilter;
import com.example.fashionshop.catalog.dto.ProductImageResponse;
import com.example.fashionshop.catalog.dto.PublicProductResponse;
import com.example.fashionshop.catalog.repository.ProductImageRepository;
import com.example.fashionshop.catalog.repository.PublicProductRepository;
import com.example.fashionshop.catalog.repository.PublicProductRepository.ProductRow;
import com.example.fashionshop.catalog.repository.PublicProductRepository.VariantRow;
import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.inventory.dto.InventorySnapshot;
import com.example.fashionshop.inventory.service.InventoryInitializationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class PublicProductService {

    private final PublicProductRepository products;
    private final ProductImageRepository images;
    private final InventoryInitializationService inventory;

    public PagedResponse<PublicProductResponse> list(CatalogFilter filter) {
        var page = products.findPage(filter);
        var items = enrich(page.items(), filter);
        return PagedResponse.from(new PageImpl<>(items, PageRequest.of(filter.page(), filter.limit()), page.total()));
    }

    public PublicProductResponse detail(long id) {
        ProductRow product = products.findVisible(id)
                .orElseThrow(() -> new ResourceNotFoundException("sản phẩm", "id", id));
        return enrich(List.of(product), null).getFirst();
    }

    private List<PublicProductResponse> enrich(List<ProductRow> rows, CatalogFilter filter) {
        if (rows.isEmpty()) {
            return List.of();
        }
        var productIds = rows.stream().map(ProductRow::id).toList();
        var variants = products.findActiveVariants(productIds, filter);
        var stock = inventory.findByVariantIds(variants.stream().map(VariantRow::id).toList());
        var variantsByProduct = variants.stream().collect(Collectors.groupingBy(VariantRow::productId));
        var imagesByProduct = images.findByProductIds(productIds).stream()
                .collect(Collectors.groupingBy(ProductImageResponse::productId));
        return rows.stream().map(product -> {
            var productImages = imagesByProduct.getOrDefault(product.id(), List.of());
            var publicVariants = variantsByProduct.getOrDefault(product.id(), List.of()).stream()
                    .map(variant -> variantResponse(variant, stock, productImages)).toList();
            return new PublicProductResponse(product.id(), product.name(), product.slug(), product.description(),
                    product.categoryId(), product.brandId(), product.representativePrice(), publicVariants, productImages);
        }).toList();
    }

    private static PublicProductResponse.Variant variantResponse(VariantRow variant, Map<Long, InventorySnapshot> stock,
                                                                 List<ProductImageResponse> images) {
        var available = stock.get(variant.id());
        var matchingImages = images.stream()
                .filter(image -> image.color() == null || image.color().equalsIgnoreCase(variant.color()))
                .toList();
        return new PublicProductResponse.Variant(variant.id(), variant.sku(), variant.color(), variant.size(),
                variant.material(), variant.effectivePrice(), available != null && available.quantityAvailable() > 0,
                matchingImages);
    }
}
