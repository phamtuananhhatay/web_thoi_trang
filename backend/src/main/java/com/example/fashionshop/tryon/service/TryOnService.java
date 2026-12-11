package com.example.fashionshop.tryon.service;

import com.example.fashionshop.common.exception.AppException;
import com.example.fashionshop.tryon.config.TryOnAvailability;
import com.example.fashionshop.tryon.dto.TryOnResult;
import com.example.fashionshop.tryon.provider.TryOnProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class TryOnService {
    private final TryOnAvailability availability;
    private final TryOnGuard guard;
    private final TryOnImageValidator validator;
    private final TryOnCatalogResolver catalog;
    private final TryOnProvider provider;

    // Deliberately not transactional: catalog's read transaction ends before the paid dispatch.
    public TryOnResult generate(long userId, UUID requestId, long productId, long variantId, MultipartFile person) {
        availability.requireReady();
        if (productId <= 0 || variantId <= 0 || person == null || person.isEmpty()) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Vui lòng chọn ảnh người, sản phẩm và biến thể hợp lệ.");
        }
        if (person.getSize() > TryOnImageValidator.MAX_BYTES) {
            throw new org.springframework.web.multipart.MaxUploadSizeExceededException(TryOnImageValidator.MAX_BYTES);
        }
        return guard.execute(userId, requestId, () -> {
            var garment = catalog.resolve(productId, variantId);
            var normalizedPerson = validator.normalize(person);
            return new Inputs(normalizedPerson, garment.input());
        }, inputs -> {
            var result = provider.generate(inputs.person(), inputs.garment());
            log.info("tryon_usage requestId={} inputTokens={} outputTokens={}",
                    requestId, result.inputTokens(), result.outputTokens());
            return new TryOnResult(requestId, productId, variantId, "data:image/png;base64," + result.base64Png());
        });
    }

    private record Inputs(TryOnProvider.ImageInput person, TryOnProvider.ImageInput garment) {
        @Override public String toString() { return "Inputs[images=redacted]"; }
    }
}
