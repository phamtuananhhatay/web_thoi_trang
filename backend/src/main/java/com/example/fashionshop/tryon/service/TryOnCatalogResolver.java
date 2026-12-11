package com.example.fashionshop.tryon.service;

import com.example.fashionshop.catalog.dto.ProductImageResponse;
import com.example.fashionshop.catalog.repository.CategoryRepository;
import com.example.fashionshop.catalog.repository.ProductImageRepository;
import com.example.fashionshop.catalog.repository.PublicProductRepository;
import com.example.fashionshop.catalog.service.ProductImageStorage;
import com.example.fashionshop.common.exception.AppException;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.tryon.provider.TryOnProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.io.UncheckedIOException;
import java.text.Normalizer;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class TryOnCatalogResolver {
    public static final Set<String> SUPPORTED_CATEGORY_SLUGS = Set.of("ao-thun", "ao-so-mi", "ao-khoac");
    private static final Comparator<ProductImageResponse> IMAGE_ORDER =
            Comparator.comparing(ProductImageResponse::thumbnail).reversed()
                    .thenComparingInt(ProductImageResponse::displayOrder)
                    .thenComparingLong(ProductImageResponse::id);

    private final PublicProductRepository products;
    private final CategoryRepository categories;
    private final ProductImageRepository images;
    private final ProductImageStorage storage;
    private final TryOnImageValidator validator;

    /** Chỉ đọc DB/ảnh local. Transaction kết thúc trước khi caller gọi provider. */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ResolvedGarment resolve(long productId, long variantId) {
        if (productId <= 0 || variantId <= 0) {
            throw new BadRequestException("Mã sản phẩm và biến thể phải là số nguyên dương.");
        }
        var product = products.findVisible(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm đang bán."));
        var variant = products.findActiveVariant(variantId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy biến thể đang bán."));
        if (variant.productId() != productId) {
            throw new BadRequestException("Biến thể không thuộc sản phẩm đã chọn.");
        }
        var category = categories.findById(product.categoryId())
                .filter(value -> value.isActive())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy danh mục đang bán."));
        if (!SUPPORTED_CATEGORY_SLUGS.contains(category.getSlug())) {
            throw unsupported("Tính năng hiện chỉ hỗ trợ thử áo.");
        }
        String color = normalizeColor(variant.color());
        if (color.isEmpty()) {
            throw unsupported("Biến thể chưa có màu áo rõ ràng để thử.");
        }
        List<ProductImageResponse> candidates = images.findByProductIds(List.of(productId)).stream()
                .filter(image -> image.productId() == productId).toList();
        var selected = candidates.stream().filter(image -> color.equals(normalizeColor(image.color())))
                .min(IMAGE_ORDER);
        if (selected.isEmpty()) {
            var colors = products.findActiveVariants(List.of(productId), null).stream()
                    .map(value -> normalizeColor(value.color())).collect(java.util.stream.Collectors.toSet());
            if (colors.size() == 1 && colors.contains(color)) {
                selected = candidates.stream().filter(image -> image.color() == null).min(IMAGE_ORDER);
            }
        }
        var image = selected.orElseThrow(() -> unsupported("Chưa có ảnh áo phù hợp với màu đã chọn."));
        try {
            var stored = storage.readBytes(image.imageUrl());
            var normalized = validator.normalize(stored.data(), stored.type().toString());
            return new ResolvedGarment(productId, variantId, image, normalized);
        } catch (AppException | MaxUploadSizeExceededException | UncheckedIOException ex) {
            throw unsupported("Ảnh sản phẩm chưa phù hợp để thử áo. Vui lòng chọn sản phẩm khác.");
        }
    }

    private static String normalizeColor(String value) {
        return value == null ? "" : Normalizer.normalize(value.strip(), Normalizer.Form.NFC)
                .replaceAll("(?U)\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private static AppException unsupported(String message) {
        return new AppException(HttpStatus.UNPROCESSABLE_ENTITY, message);
    }

    /** image là nguồn preview chính xác; không dùng ảnh gallery khác cho cùng request. */
    public record ResolvedGarment(long productId, long variantId, ProductImageResponse image,
                                  TryOnProvider.ImageInput input) {
    }
}
