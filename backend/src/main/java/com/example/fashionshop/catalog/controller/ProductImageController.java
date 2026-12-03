package com.example.fashionshop.catalog.controller;

import com.example.fashionshop.catalog.dto.ProductImageResponse;
import com.example.fashionshop.catalog.service.ProductImageService;
import com.example.fashionshop.catalog.service.ProductImageStorage;
import com.example.fashionshop.common.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequiredArgsConstructor
public class ProductImageController {

    private final ProductImageService images;
    private final ProductImageStorage storage;

    @GetMapping("/api/v1/admin/products/{productId}/images")
    public ApiResponse<java.util.List<ProductImageResponse>> list(@PathVariable long productId) {
        return ApiResponse.success("Ảnh sản phẩm", images.list(productId));
    }

    @PostMapping(path = "/api/v1/admin/products/{productId}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ProductImageResponse> upload(@PathVariable long productId,
                                                     @RequestParam MultipartFile file,
                                                     @RequestParam(required = false) String color,
                                                     @RequestParam(defaultValue = "false") boolean isThumbnail) {
        return ApiResponse.created("Đã tải ảnh sản phẩm", images.upload(productId, file, color, isThumbnail));
    }

    @DeleteMapping("/api/v1/admin/products/images/{imageId}")
    public ApiResponse<Void> delete(@PathVariable long imageId) {
        images.delete(imageId);
        return ApiResponse.success("Đã xóa ảnh sản phẩm", null);
    }

    @GetMapping(ProductImageStorage.URL_PREFIX + "{name}")
    public ResponseEntity<Resource> read(@PathVariable String name) {
        var image = storage.read(name);
        return ResponseEntity.ok().contentType(image.type()).body(image.resource());
    }
}
