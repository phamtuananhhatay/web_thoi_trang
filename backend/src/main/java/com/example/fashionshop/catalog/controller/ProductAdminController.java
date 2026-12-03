package com.example.fashionshop.catalog.controller;

import com.example.fashionshop.catalog.dto.CatalogStatusRequest;
import com.example.fashionshop.catalog.dto.CreateProductRequest;
import com.example.fashionshop.catalog.dto.ProductDetailResponse;
import com.example.fashionshop.catalog.dto.ProductRequest;
import com.example.fashionshop.catalog.dto.ProductResponse;
import com.example.fashionshop.catalog.dto.VariantRequest;
import com.example.fashionshop.catalog.dto.VariantResponse;
import com.example.fashionshop.catalog.service.ProductAdminService;
import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.common.dto.PagedResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;

@RestController
@RequestMapping("/api/v1/admin/products")
@RequiredArgsConstructor
public class ProductAdminController {

    private final ProductAdminService service;


    @GetMapping
    public ApiResponse<PagedResponse<ProductResponse>> list(@RequestParam(defaultValue = "0") int page,
                                                           @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success("Sản phẩm", service.list(page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<ProductDetailResponse> detail(@PathVariable long id) {
        return ApiResponse.success("Chi tiết sản phẩm", service.detail(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ProductDetailResponse> create(@Valid @RequestBody CreateProductRequest request) {
        return ApiResponse.created("Đã tạo sản phẩm", service.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<ProductResponse> update(@PathVariable long id, @Valid @RequestBody ProductRequest request) {
        return ApiResponse.success("Đã cập nhật sản phẩm", service.update(id, request));
    }

    @PatchMapping("/{id}/status")
    public ApiResponse<ProductResponse> updateStatus(@PathVariable long id,
                                                     @Valid @RequestBody CatalogStatusRequest request) {
        return ApiResponse.success("Đã cập nhật trạng thái sản phẩm", service.updateStatus(id, request.active()));
    }

    @PostMapping("/{productId}/variants")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<VariantResponse> addVariant(@PathVariable long productId,
                                                   @Valid @RequestBody VariantRequest request) {
        return ApiResponse.created("Đã tạo biến thể", service.addVariant(productId, request));
    }

    @PutMapping("/variants/{variantId}")
    public ApiResponse<VariantResponse> updateVariant(@PathVariable long variantId,
                                                      @Valid @RequestBody VariantRequest request) {
        return ApiResponse.success("Đã cập nhật biến thể", service.updateVariant(variantId, request));
    }

    @PatchMapping("/variants/{variantId}/status")
    public ApiResponse<VariantResponse> updateVariantStatus(@PathVariable long variantId,
                                                            @Valid @RequestBody CatalogStatusRequest request) {
        return ApiResponse.success("Đã cập nhật trạng thái biến thể",
                service.updateVariantStatus(variantId, request.active()));
    }
}
