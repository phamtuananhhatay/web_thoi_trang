package com.example.fashionshop.catalog.service;

import com.example.fashionshop.catalog.dto.CreateProductRequest;
import com.example.fashionshop.catalog.dto.ProductDetailResponse;
import com.example.fashionshop.catalog.dto.ProductRequest;
import com.example.fashionshop.catalog.dto.ProductResponse;
import com.example.fashionshop.catalog.dto.VariantRequest;
import com.example.fashionshop.catalog.dto.VariantResponse;
import com.example.fashionshop.catalog.entity.Product;
import com.example.fashionshop.catalog.entity.ProductVariant;
import com.example.fashionshop.catalog.repository.BrandRepository;
import com.example.fashionshop.catalog.repository.CategoryRepository;
import com.example.fashionshop.catalog.repository.ProductRepository;
import com.example.fashionshop.catalog.repository.ProductVariantRepository;
import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.inventory.dto.InventorySnapshot;
import com.example.fashionshop.inventory.service.InventoryInitializationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ProductAdminService {

    private final ProductRepository products;
    private final ProductVariantRepository variants;
    private final CategoryRepository categories;
    private final BrandRepository brands;
    private final InventoryInitializationService inventory;

    @Transactional(readOnly = true)
    public PagedResponse<ProductResponse> list(int page, int size) {
        if (page < 0 || size < 1 || size > 50 || (long) page * size > Integer.MAX_VALUE) {
            throw new BadRequestException("Trang phải không âm và kích thước trang phải từ 1 đến 50");
        }
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        return PagedResponse.from(products.findAll(pageable).map(ProductAdminService::productResponse));
    }

    @Transactional(readOnly = true)
    public ProductDetailResponse detail(long id) {
        Product product = findProduct(id);
        return detailResponse(product, variants.findByProductIdOrderByIdAsc(id));
    }

    @Transactional
    public ProductDetailResponse create(CreateProductRequest request) {
        Product product = new Product();
        applyProductDetails(product, request.product());
        products.saveAndFlush(product);

        List<ProductVariant> created = request.variants().stream()
                .map(variant -> createVariant(product, variant)).toList();
        return detailResponse(product, created);
    }

    @Transactional
    public ProductResponse update(long id, ProductRequest request) {
        Product product = findProductForUpdate(id);
        applyProductDetails(product, request);
        return productResponse(products.saveAndFlush(product));
    }

    @Transactional
    public ProductResponse updateStatus(long id, boolean active) {
        Product product = findProductForUpdate(id);
        product.setActive(active);
        return productResponse(products.saveAndFlush(product));
    }

    @Transactional
    public VariantResponse addVariant(long productId, VariantRequest request) {
        Product product = findProduct(productId);
        return variantResponse(product, createVariant(product, request));
    }

    @Transactional
    public VariantResponse updateVariant(long id, VariantRequest request) {
        ProductVariant variant = findVariantForUpdate(id);
        applyVariantDetails(variant, request);
        variants.saveAndFlush(variant);
        return variantResponse(findProduct(variant.getProductId()), variant);
    }

    @Transactional
    public VariantResponse updateVariantStatus(long id, boolean active) {
        ProductVariant variant = findVariantForUpdate(id);
        variant.setActive(active);
        variants.saveAndFlush(variant);
        return variantResponse(findProduct(variant.getProductId()), variant);
    }

    private void applyProductDetails(Product product, ProductRequest request) {
        if (!categories.existsById(request.categoryId())) {
            throw new ResourceNotFoundException("danh mục", "id", request.categoryId());
        }
        if (request.brandId() != null && !brands.existsById(request.brandId())) {
            throw new ResourceNotFoundException("thương hiệu", "id", request.brandId());
        }
        product.setCategoryId(request.categoryId());
        product.setBrandId(request.brandId());
        product.setName(request.name().strip());
        product.setSlug(request.slug());
        product.setDescription(request.description());
        product.setBasePrice(request.basePrice());
    }

    private ProductVariant createVariant(Product product, VariantRequest request) {
        ProductVariant variant = new ProductVariant();
        variant.setProductId(product.getId());
        applyVariantDetails(variant, request);
        variants.saveAndFlush(variant);
        inventory.initialize(variant.getId());
        return variant;
    }

    private static void applyVariantDetails(ProductVariant variant, VariantRequest request) {
        variant.setSku(request.sku().strip());
        variant.setColor(normalizeOptionalAttribute(request.color()));
        String size = normalizeOptionalAttribute(request.size());
        variant.setSize(size == null ? "FREESIZE" : size);
        variant.setMaterial(normalizeOptionalAttribute(request.material()));
        variant.setPriceOverride(request.priceOverride());
    }

    private static String normalizeOptionalAttribute(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private Product findProduct(long id) {
        return products.findById(id).orElseThrow(() -> new ResourceNotFoundException("sản phẩm", "id", id));
    }

    private Product findProductForUpdate(long id) {
        return products.findForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("sản phẩm", "id", id));
    }

    private ProductVariant findVariantForUpdate(long id) {
        return variants.findForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("biến thể", "id", id));
    }

    private ProductDetailResponse detailResponse(Product product, List<ProductVariant> productVariants) {
        Map<Long, InventorySnapshot> stock = inventory.findByVariantIds(
                productVariants.stream().map(ProductVariant::getId).toList());
        return new ProductDetailResponse(productResponse(product), productVariants.stream()
                .map(variant -> variantResponse(product, variant, stock.get(variant.getId()))).toList());
    }

    private VariantResponse variantResponse(Product product, ProductVariant variant) {
        InventorySnapshot stock = inventory.findByVariantIds(List.of(variant.getId())).get(variant.getId());
        return variantResponse(product, variant, stock);
    }

    private static VariantResponse variantResponse(Product product, ProductVariant variant, InventorySnapshot stock) {
        BigDecimal override = variant.getPriceOverride();
        return new VariantResponse(variant.getId(), variant.getProductId(), variant.getSku(), variant.getColor(),
                variant.getSize(), variant.getMaterial(), override, override == null ? product.getBasePrice() : override,
                variant.isActive(), stock);
    }

    private static ProductResponse productResponse(Product product) {
        return new ProductResponse(product.getId(), product.getCategoryId(), product.getBrandId(), product.getName(),
                product.getSlug(), product.getDescription(), product.getBasePrice(), product.isActive(),
                product.getCreatedAt(), product.getUpdatedAt());
    }
}
