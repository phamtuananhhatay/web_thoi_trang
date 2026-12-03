package com.example.fashionshop.inventory.controller;

import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.common.dto.StockLine;
import com.example.fashionshop.inventory.dto.InventoryItemResponse;
import com.example.fashionshop.inventory.dto.InventoryRequests;
import com.example.fashionshop.inventory.dto.InventoryTransactionResponse;
import com.example.fashionshop.inventory.dto.InventoryTransactionType;
import com.example.fashionshop.inventory.service.InventoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;

@RestController
@RequestMapping("/api/v1/admin/inventory")
@RequiredArgsConstructor
public class InventoryController {

    private final InventoryService service;

    @PostMapping("/import")
    public ApiResponse<InventoryTransactionResponse> importStock(@Valid @RequestBody InventoryRequests.Import request,
                                                                 @AuthenticationPrincipal UserPrincipal actor) {
        return ApiResponse.success("Đã nhập kho", service.importStock(
                new StockLine(request.variantId(), request.quantity()), actor.getId(), request.note()));
    }

    @PostMapping("/export")
    public ApiResponse<InventoryTransactionResponse> exportStock(@Valid @RequestBody InventoryRequests.Export request,
                                                                 @AuthenticationPrincipal UserPrincipal actor) {
        return ApiResponse.success("Đã xuất kho", service.exportStock(
                new StockLine(request.variantId(), request.quantity()), actor.getId(), request.note()));
    }

    @PostMapping("/adjust")
    public ApiResponse<InventoryTransactionResponse> adjust(@Valid @RequestBody InventoryRequests.Adjust request,
                                                            @AuthenticationPrincipal UserPrincipal actor) {
        return ApiResponse.success("Đã cập nhật tồn kiểm kê",
                service.adjust(request.variantId(), request.newQuantity(), actor.getId(), request.note()));
    }

    @GetMapping
    public ApiResponse<PagedResponse<InventoryItemResponse>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "false") boolean lowStock,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success("Tồn kho", service.list(keyword, lowStock, page, size));
    }

    @GetMapping("/transactions")
    public ApiResponse<PagedResponse<InventoryTransactionResponse>> history(
            @RequestParam(required = false) String sku,
            @RequestParam(required = false) InventoryTransactionType type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success("Lịch sử kho", service.history(sku, type, from, to, page, size));
    }

    @PatchMapping("/threshold")
    public ApiResponse<InventoryItemResponse> threshold(@Valid @RequestBody InventoryRequests.Threshold request) {
        return ApiResponse.success("Đã đổi ngưỡng tồn thấp",
                service.updateThreshold(request.variantId(), request.lowStockThreshold()));
    }
}
