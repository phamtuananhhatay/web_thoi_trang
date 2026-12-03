package com.example.fashionshop.catalog.controller;

import com.example.fashionshop.catalog.dto.CatalogFilter;
import com.example.fashionshop.catalog.dto.PublicProductResponse;
import com.example.fashionshop.catalog.service.PublicProductService;
import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.common.dto.PagedResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;

@RestController
@RequestMapping("/api/v1/products")
@RequiredArgsConstructor
public class PublicProductController {

    private final PublicProductService service;

    @GetMapping
    public ApiResponse<PagedResponse<PublicProductResponse>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String color,
            @RequestParam(required = false) String size,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        var filter = new CatalogFilter(keyword, categoryId, brandId, minPrice, maxPrice, color, size, sort, page, pageSize);
        return ApiResponse.success("Sản phẩm", service.list(filter));
    }

    @GetMapping("/{id}")
    public ApiResponse<PublicProductResponse> detail(@PathVariable long id) {
        return ApiResponse.success("Chi tiết sản phẩm", service.detail(id));
    }
}
