package com.example.fashionshop.tryon.controller;

import com.example.fashionshop.auth.security.UserPrincipal;
import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.common.exception.AppException;
import com.example.fashionshop.tryon.dto.TryOnResult;
import com.example.fashionshop.tryon.service.TryOnService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;

import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tryon")
@RequiredArgsConstructor
public class TryOnController {
    private final TryOnService service;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<TryOnResult> generate(@AuthenticationPrincipal UserPrincipal user,
            @RequestHeader("Idempotency-Key") String key,
            @RequestParam("productId") long productId, @RequestParam("variantId") long variantId,
            @RequestPart("person") MultipartFile person, MultipartHttpServletRequest request) {
        if (user == null || user.getId() == null) {
            throw new AppException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập để thử áo.");
        }
        UUID requestId;
        try {
            requestId = UUID.fromString(key);
            if (!requestId.toString().equalsIgnoreCase(key)) throw new IllegalArgumentException();
        } catch (IllegalArgumentException exception) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Idempotency-Key phải là UUID hợp lệ.");
        }
        var allowed = Set.of("productId", "variantId");
        if (java.util.Collections.list(request.getHeaders("Idempotency-Key")).size() != 1
                || request.getParameterMap().entrySet().stream()
                .anyMatch(entry -> !allowed.contains(entry.getKey()) || entry.getValue().length != 1)
                || request.getMultiFileMap().size() != 1
                || request.getFiles("person").size() != 1) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Yêu cầu thử áo chứa trường không hợp lệ hoặc bị trùng.");
        }
        return ApiResponse.success("Đã tạo ảnh thử áo tham khảo",
                service.generate(user.getId(), requestId, productId, variantId, person));
    }
}
