package com.example.fashionshop.common.controller;

import com.example.fashionshop.common.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Controller kiểm tra trạng thái hoạt động (Health Check) của hệ thống.
 */
@RestController
@RequestMapping("/api/v1/health")
@Tag(name = "00. Hệ thống - Health Check", description = "Endpoint kiểm tra tình trạng kết nối và sức khỏe hệ thống")
public class HealthController {

    @GetMapping
    @Operation(summary = "Kiểm tra trạng thái hoạt động của Backend API",
               description = "Trả về trạng thái UP, phiên bản dịch vụ và mốc thời gian UTC hiện tại")
    public ResponseEntity<ApiResponse<Map<String, Object>>> checkHealth() {
        Map<String, Object> healthInfo = new LinkedHashMap<>();
        healthInfo.put("status", "UP");
        healthInfo.put("service", "fashion-shop-api");
        healthInfo.put("version", "0.0.1-SNAPSHOT");
        healthInfo.put("timestamp", Instant.now());

        return ResponseEntity.ok(ApiResponse.success("Hệ thống đang hoạt động bình thường", healthInfo));
    }
}

