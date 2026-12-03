package com.example.fashionshop.catalog.controller;

import com.example.fashionshop.catalog.dto.BrandRequest;
import com.example.fashionshop.catalog.dto.BrandResponse;
import com.example.fashionshop.catalog.dto.CategoryRequest;
import com.example.fashionshop.catalog.dto.CategoryResponse;
import com.example.fashionshop.catalog.service.CategoryBrandService;
import com.example.fashionshop.common.dto.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.ResponseStatus;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class CategoryBrandController {

    private final CategoryBrandService service;

    @GetMapping("/admin/categories")
    public ApiResponse<List<CategoryResponse>> listAdminCategories() {
        return ApiResponse.success("Danh mục quản trị", service.listAdminCategories());
    }

    @GetMapping("/admin/brands")
    public ApiResponse<List<BrandResponse>> listAdminBrands() {
        return ApiResponse.success("Thương hiệu quản trị", service.listAdminBrands());
    }


    @GetMapping("/categories")
    public ApiResponse<List<CategoryResponse>> listCategories() {
        return ApiResponse.success("Danh mục", service.listPublicCategories());
    }

    @GetMapping("/brands")
    public ApiResponse<List<BrandResponse>> listBrands() {
        return ApiResponse.success("Thương hiệu", service.listPublicBrands());
    }

    @PostMapping("/admin/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CategoryResponse> createCategory(@Valid @RequestBody CategoryRequest request) {
        return ApiResponse.created("Đã tạo danh mục", service.createCategory(request));
    }

    @PutMapping("/admin/categories/{id}")
    public ApiResponse<CategoryResponse> updateCategory(@PathVariable long id,
                                                        @Valid @RequestBody CategoryRequest request) {
        return ApiResponse.success("Đã cập nhật danh mục", service.updateCategory(id, request));
    }

    @PostMapping("/admin/brands")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<BrandResponse> createBrand(@Valid @RequestBody BrandRequest request) {
        return ApiResponse.created("Đã tạo thương hiệu", service.createBrand(request));
    }

    @PutMapping("/admin/brands/{id}")
    public ApiResponse<BrandResponse> updateBrand(@PathVariable long id,
                                                  @Valid @RequestBody BrandRequest request) {
        return ApiResponse.success("Đã cập nhật thương hiệu", service.updateBrand(id, request));
    }
}
