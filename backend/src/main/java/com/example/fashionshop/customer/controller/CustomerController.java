package com.example.fashionshop.customer.controller;

import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.customer.dto.CustomerDetailResponse;
import com.example.fashionshop.customer.dto.CustomerStatusRequest;
import com.example.fashionshop.customer.service.CustomerService;
import com.example.fashionshop.user.dto.CustomerResponse;
import com.example.fashionshop.user.service.CustomerAccountService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/customers")
@RequiredArgsConstructor
public class CustomerController {
    private final CustomerAccountService accounts;
    private final CustomerService customers;

    @GetMapping
    public ApiResponse<PagedResponse<CustomerResponse>> list(@RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success(accounts.list(keyword, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<CustomerDetailResponse> detail(@PathVariable long id,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success(customers.detail(id, page, size));
    }

    @PatchMapping("/{id}/status")
    public ApiResponse<CustomerResponse> status(@PathVariable long id, @Valid @RequestBody CustomerStatusRequest body) {
        return ApiResponse.success(accounts.setActive(id, body.isActive()));
    }
}
