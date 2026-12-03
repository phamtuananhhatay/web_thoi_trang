package com.example.fashionshop.common.config;

import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem.HttpMethod;
import io.swagger.v3.oas.models.media.BinarySchema;
import io.swagger.v3.oas.models.media.BooleanSchema;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.IntegerSchema;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.parameters.RequestBody;
import io.swagger.v3.oas.models.responses.ApiResponse;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;
import java.util.Map;
import java.util.Set;

@Configuration
public class Phase5OpenApiConfig {

    private static final String PUBLIC_PRODUCTS = "/api/v1/products";
    private static final String PRODUCTS = "/api/v1/admin/products";
    private static final String INVENTORY = "/api/v1/admin/inventory";
    private static final String UPLOAD = PRODUCTS + "/{productId}/images";
    private static final String IMAGE = "/uploads/products/{name}";

    private static final Set<String> PUBLIC_ROUTES = Set.of(
            "/api/v1/categories", "/api/v1/brands", PUBLIC_PRODUCTS, PUBLIC_PRODUCTS + "/{id}", IMAGE);
    private static final Set<String> STAFF_READS = Set.of(
            PRODUCTS, PRODUCTS + "/{id}", INVENTORY, INVENTORY + "/transactions");
    private static final Set<String> STAFF_WRITES = Set.of(
            INVENTORY + "/import", INVENTORY + "/export", INVENTORY + "/adjust");

    @Bean
    OpenApiCustomizer phase5Contract() {
        return api -> api.getPaths().forEach((path, item) -> {
            if (!PUBLIC_ROUTES.contains(path) && !isManagementPath(path)) {
                return;
            }
            item.readOperationsMap().forEach((method, operation) -> document(path, method, operation));
        });
    }

    private static boolean isManagementPath(String path) {
        return path.startsWith(PRODUCTS) || path.startsWith(INVENTORY)
                || path.startsWith("/api/v1/admin/categories") || path.startsWith("/api/v1/admin/brands");
    }

    private static void document(String path, HttpMethod method, Operation operation) {
        boolean publicRead = PUBLIC_ROUTES.contains(path);
        boolean staffAllowed = (method == HttpMethod.GET && STAFF_READS.contains(path))
                || (method == HttpMethod.POST && STAFF_WRITES.contains(path));
        String role = publicRead ? "Công khai (Guest)" : staffAllowed ? "Staff hoặc Admin" : "Admin";
        String description = description(path, method);
        operation.setDescription("Quyền: " + role + ". " + description);
        operation.setSummary(summary(path, method));
        operation.setTags(List.of(path.startsWith(INVENTORY) ? "Inventory" : "Catalog"));

        if (publicRead) {
            operation.setSecurity(List.of());
        } else {
            addError(operation, 401, "Yêu cầu xác thực hợp lệ");
            addError(operation, 403, "Bạn không có quyền thực hiện thao tác này");
        }
        if (path.contains("{") || STAFF_WRITES.contains(path) || path.equals(INVENTORY + "/threshold")) {
            addError(operation, 404, "Tài nguyên yêu cầu không tồn tại");
        }
        if (method != HttpMethod.GET || path.contains("{") || path.equals(PUBLIC_PRODUCTS) || path.startsWith(INVENTORY)) {
            addError(operation, 400, "Dữ liệu yêu cầu không hợp lệ");
        }
        if (path.equals(INVENTORY + "/export")) {
            addError(operation, 409, "Biến thể không đủ số lượng tồn kho khả dụng");
        } else if (!publicRead && method != HttpMethod.GET && !path.startsWith(INVENTORY)) {
            addError(operation, 409, "Dữ liệu gửi lên bị xung đột hoặc vi phạm ràng buộc hệ thống");
        }
        if (path.equals(UPLOAD)) {
            documentUpload(operation);
        }
        if (path.equals(IMAGE)) {
            operation.getResponses().get("200").setContent(new Content()
                    .addMediaType("image/jpeg", new MediaType().schema(new BinarySchema()))
                    .addMediaType("image/png", new MediaType().schema(new BinarySchema()))
                    .addMediaType("image/webp", new MediaType().schema(new BinarySchema())));
        }
    }

    private static void documentUpload(Operation operation) {
        var fields = new ObjectSchema();
        fields.addProperty("file", new BinarySchema().description("JPEG, PNG hoặc WebP, tối đa 5 MiB"));
        fields.addProperty("color", new StringSchema().example("Đen"));
        fields.addProperty("isThumbnail", new BooleanSchema()._default(false));
        fields.addRequiredItem("file");
        operation.setRequestBody(new RequestBody().required(true).content(new Content()
                .addMediaType("multipart/form-data", new MediaType().schema(fields))));
        if (operation.getParameters() != null) {
            operation.setParameters(operation.getParameters().stream()
                    .filter(parameter -> "path".equals(parameter.getIn())).toList());
        }
        addError(operation, 413, "Kích thước tệp tải lên vượt quá giới hạn cho phép (tối đa 5MB)");
    }

    private static void addError(Operation operation, int code, String message) {
        var schema = new ObjectSchema();
        schema.addProperty("code", new IntegerSchema());
        schema.addProperty("message", new StringSchema());
        schema.addProperty("timestamp", new StringSchema().format("date-time"));
        schema.addProperty("data", new ObjectSchema().description("Chi tiết lỗi theo trường nếu có"));
        var media = new MediaType().schema(schema)
                .example(Map.of("code", code, "message", message, "timestamp", "2026-11-11T00:00:00Z"));
        operation.getResponses().addApiResponse(Integer.toString(code),
                new ApiResponse().description(message).content(new Content().addMediaType("application/json", media)));
    }

    private static String summary(String path, HttpMethod method) {
        return switch (path) {
            case "/api/v1/categories" -> "Đọc cây danh mục đang hoạt động";
            case "/api/v1/brands" -> "Đọc thương hiệu đang hoạt động";
            case PUBLIC_PRODUCTS -> "Tìm kiếm và lọc sản phẩm công khai";
            case PUBLIC_PRODUCTS + "/{id}" -> "Xem chi tiết sản phẩm công khai";
            case PRODUCTS -> method == HttpMethod.POST ? "Tạo sản phẩm và SKU ban đầu" : "Tra cứu sản phẩm quản trị";
            case INVENTORY -> "Tra cứu tồn theo SKU hoặc tên sản phẩm";
            case INVENTORY + "/transactions" -> "Tra cứu lịch sử biến động kho";
            case INVENTORY + "/import" -> "Nhập kho";
            case INVENTORY + "/export" -> "Xuất kho";
            case INVENTORY + "/adjust" -> "Điều chỉnh tồn theo kiểm kê";
            case INVENTORY + "/threshold" -> "Đổi ngưỡng tồn thấp";
            case UPLOAD -> "Tải ảnh sản phẩm";
            case PRODUCTS + "/images/{imageId}" -> "Xóa ảnh sản phẩm";
            case IMAGE -> "Đọc ảnh sản phẩm";
            default -> method.name() + " " + path;
        };
    }

    private static String description(String path, HttpMethod method) {
        return switch (path) {
            case PUBLIC_PRODUCTS -> "Màu, cỡ và khoảng giá cùng khớp trên một SKU. "
                    + "size lọc cỡ SKU, pageSize chọn số mục (1–50). sort nhận newest, price_asc hoặc price_desc.";
            case PUBLIC_PRODUCTS + "/{id}" -> "Trả giá hiệu lực, ảnh theo màu và inStock của các SKU đang hoạt động.";
            case INVENTORY -> "keyword tìm một phần SKU hoặc tên. lowStock=true lấy tồn nhỏ hơn hoặc bằng ngưỡng.";
            case INVENTORY + "/transactions" -> "sku lọc theo mã đầy đủ. from và to là ISO 8601 có offset. "
                    + "Lấy từ from đến trước to.";
            case INVENTORY + "/import" -> "quantity là số nguyên dương. Ghi chú tùy chọn.";
            case INVENTORY + "/export" -> "quantity là số nguyên dương. Ghi chú là bắt buộc.";
            case INVENTORY + "/adjust" -> "newQuantity là số nguyên không âm. Ghi chú là bắt buộc.";
            case INVENTORY + "/threshold" -> "lowStockThreshold là số nguyên không âm.";
            case UPLOAD -> "file là JPEG, PNG hoặc WebP tối đa 5 MiB. color và isThumbnail là tùy chọn.";
            case PRODUCTS -> method == HttpMethod.POST ? "Mỗi SKU mới có tồn 0 và ngưỡng 5." : "Bao gồm sản phẩm ẩn.";
            default -> "";
        };
    }
}
