package com.example.fashionshop.catalog.service;

import com.example.fashionshop.catalog.dto.ProductImageResponse;
import com.example.fashionshop.catalog.repository.ProductImageRepository;
import com.example.fashionshop.catalog.repository.ProductRepository;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.util.function.Supplier;

@Service
@RequiredArgsConstructor
public class ProductImageService {

    private final ProductRepository products;
    private final ProductImageRepository images;
    private final ProductImageStorage storage;

    @Transactional(readOnly = true)
    public java.util.List<ProductImageResponse> list(long productId) {
        if (!products.existsById(productId)) {
            throw new ResourceNotFoundException("sản phẩm", "id", productId);
        }
        return images.findByProductIds(java.util.List.of(productId));
    }

    @Transactional
    public ProductImageResponse upload(long productId, MultipartFile file, String color, boolean thumbnail) {
        return save(productId, color, thumbnail, () -> storage.save(file));
    }

    @Transactional
    public ProductImageResponse upload(long productId, byte[] bytes, String color, boolean thumbnail) {
        return save(productId, color, thumbnail, () -> storage.save(bytes));
    }

    private ProductImageResponse save(long productId, String color, boolean thumbnail, Supplier<String> store) {
        String normalizedColor = color == null || color.isBlank() ? null : color.strip();
        if (normalizedColor != null && normalizedColor.length() > 50) {
            throw new BadRequestException("Màu ảnh tối đa 50 ký tự");
        }
        products.findForUpdate(productId)
                .orElseThrow(() -> new ResourceNotFoundException("sản phẩm", "id", productId));

        String url = store.get();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) {
                    storage.delete(url);
                }
            }
        });
        if (thumbnail) {
            images.clearThumbnail(productId);
        }
        return images.insert(productId, normalizedColor, url, thumbnail);
    }

    @Transactional
    public void delete(long imageId) {
        ProductImageResponse image = images.findById(imageId)
                .orElseThrow(() -> new ResourceNotFoundException("ảnh", "id", imageId));
        if (!images.delete(imageId)) {
            throw new ResourceNotFoundException("ảnh", "id", imageId);
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                storage.delete(image.imageUrl());
            }
        });
    }
}
