package com.example.fashionshop.common.config;

import com.example.fashionshop.order.entity.OrderStatus;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem.HttpMethod;
import io.swagger.v3.oas.models.examples.Example;
import io.swagger.v3.oas.models.media.*;
import io.swagger.v3.oas.models.parameters.Parameter;
import io.swagger.v3.oas.models.parameters.RequestBody;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/** Public handoff contract for the fifteen Phase 6 method/path pairs. */
@Configuration
public class Phase6OpenApiConfig {
    @Bean
    OpenApiCustomizer phase6Contract() {
        return api -> api.getPaths().forEach((path, item) -> item.readOperationsMap().forEach((method, operation) -> {
            if (path.equals("/api/v1/cart") || path.startsWith("/api/v1/cart/")
                    || path.startsWith("/api/v1/orders/") || path.equals("/api/v1/admin/orders")
                    || path.startsWith("/api/v1/admin/orders/") || path.equals("/api/v1/admin/customers")
                    || path.startsWith("/api/v1/admin/customers/")) document(path, method, operation);
        }));
    }

    private void document(String path, HttpMethod method, Operation op) {
        boolean customers = path.contains("/customers");
        boolean checkout = path.endsWith("/checkout");
        boolean cart = path.contains("/cart");
        boolean list = path.endsWith("my-orders") || path.equals("/api/v1/admin/orders") || path.equals("/api/v1/admin/customers");
        boolean detail = path.endsWith("/{orderCode}") || path.endsWith("/customers/{id}");
        boolean customerLock = customers && method == HttpMethod.PATCH;
        String role = customerLock ? "Admin" : path.contains("/admin/") ? "Staff hoặc Admin"
                : detail ? "Customer chủ đơn, Staff hoặc Admin" : "Customer";
        op.setSecurity(List.of(new SecurityRequirement().addList("Bearer Authentication")));
        op.setTags(List.of("P6 · " + (customers ? "Khách hàng" : checkout ? "Checkout" : cart ? "Giỏ hàng" : "Đơn hàng")));
        op.setDescription("Quyền: " + role + ". " + (op.getDescription() == null ? "" : op.getDescription())
                + " Phản hồi JSON theo ApiResponse. Tiền VNĐ do server tính; snapshot đơn không phụ thuộc Catalog/địa chỉ sau đặt.");
        if (cart || checkout) op.setDescription(op.getDescription()
                + " Mặc định ship 30.000 VNĐ khi tiền hàng < 500.000, miễn ship từ 500.000; giỏ trống có tổng/ship 0. "
                + "Thêm/sửa giỏ không giữ kho. POST cộng dồn, PUT thay số lượng; mỗi dòng tối đa 20.");
        if (customers) {
            op.setSummary(customerLock ? "Admin khóa/mở khóa Customer" : detail ? "Staff/Admin xem hồ sơ, địa chỉ, trang đơn của Customer" : "Staff/Admin tìm kiếm Customer");
            op.setDescription(op.getDescription() + " Chỉ tài khoản CUSTOMER; ID thiếu hoặc ID Staff/Admin trả 404. "
                    + (customerLock ? "isActive bắt buộc Boolean thật. Khóa chặn JWT đã cấp và login; mở khóa cho phép JWT còn hạn theo Phase 4."
                    : "DTO profile chỉ có id/fullName/email/phone/isActive/createdAt/updatedAt, không có hash/token."));
        }
        error(op, 401, "Thiếu JWT, JWT sai/hết hạn hoặc tài khoản bị khóa");
        error(op, 403, "Sai vai trò hoặc tài nguyên không thuộc khách hàng hiện tại");
        if (method != HttpMethod.GET || list || path.endsWith("/customers/{id}")) error(op, 400, "Body, kiểu dữ liệu hoặc tham số lọc/phân trang không hợp lệ");
        if (path.contains("{") || checkout || path.endsWith("/items")) error(op, 404, "Không tìm thấy tài nguyên trong phạm vi được phép");
        if (checkout || method != HttpMethod.GET && !customers && method != HttpMethod.DELETE) error(op, 409, "Không đủ tồn/SKU không mua được, trạng thái nguồn cũ, cạnh cấm hoặc xác nhận đã tới hạn");
        if (list || path.endsWith("/customers/{id}")) pagination(op);
        if (path.equals("/api/v1/admin/customers")) {
            parameter(op, "keyword", "query", new StringSchema(), "Tìm một phần tên/email/SĐT, trim, không phân biệt hoa thường; %, _ và ! là ký tự thường", "customer");
            op.setDescription(op.getDescription() + " Bao gồm tài khoản khóa. Sắp createdAt DESC, id DESC.");
        }
        if (path.endsWith("my-orders") || path.equals("/api/v1/admin/orders")) {
            var status = new StringSchema();
            status.setEnum(Arrays.stream(OrderStatus.values()).map(Enum::name).toList());
            parameter(op, "status", "query", status, "Lọc AND; enum viết hoa", null);
            parameter(op, "from", "query", new StringSchema().format("date-time"), "ISO-8601 có offset, cận dưới bao gồm", "2026-11-14T00:00:00+07:00");
            parameter(op, "to", "query", new StringSchema().format("date-time"), "ISO-8601 có offset, cận trên loại trừ; from < to", "2026-11-15T00:00:00+07:00");
            parameter(op, "orderCode", "query", new StringSchema(), "Mã khớp chính xác sau trim", null);
            parameter(op, "receiverPhone", "query", new StringSchema(), "SĐT khớp chính xác sau trim", null);
        }
        if (checkout) checkout(op);
        else if (method != HttpMethod.GET) {
            if (cart && method != HttpMethod.DELETE) {
                var schema = new ObjectSchema().additionalProperties(false);
                schema.addProperty("quantity", new IntegerSchema().minimum(BigDecimal.ONE).maximum(BigDecimal.valueOf(20)));
                schema.addRequiredItem("quantity");
                if (method == HttpMethod.POST) {
                    schema.addProperty("variantId", new IntegerSchema().format("int64").minimum(BigDecimal.ONE));
                    schema.addRequiredItem("variantId");
                }
                body(op, schema, Map.of("Hàng trong giỏ", method == HttpMethod.POST ? Map.of("variantId", 1, "quantity", 1) : Map.of("quantity", 2)));
            } else if (customerLock) {
                var schema = new ObjectSchema().additionalProperties(false);
                schema.addProperty("isActive", new BooleanSchema()); schema.addRequiredItem("isActive");
                body(op, schema, Map.of("Khóa", Map.of("isActive", false), "Mở khóa", Map.of("isActive", true)));
            } else if (path.endsWith("/cancel")) {
                var schema = new ObjectSchema().additionalProperties(false);
                schema.addProperty("reason", new StringSchema().maxLength(1000));
                if (path.contains("/admin/")) schema.addRequiredItem("reason");
                body(op, schema, Map.of("Hủy", Map.of("reason", "Khách yêu cầu hủy")));
            } else if (path.endsWith("/status")) {
                op.setDescription(op.getDescription() + " Các cạnh: PENDING → CONFIRMED → PREPARING → SHIPPING → DELIVERED; "
                        + "SHIPPING → DELIVERY_FAILED → RETURNED. Hai cạnh giao thất bại/nhận hoàn bắt buộc reason sau trim. "
                        + "Dùng fromStatus của bản đã đọc; request cũ bị 409. Không chuyển CANCELLED qua tuyến status.");
                body(op, op.getRequestBody().getContent().get("application/json").getSchema(), Map.of(
                        "Xác nhận", Map.of("fromStatus", "PENDING", "toStatus", "CONFIRMED"),
                        "Giao thất bại", Map.of("fromStatus", "SHIPPING", "toStatus", "DELIVERY_FAILED", "reason", "Không liên lạc được khách"),
                        "Nhận hoàn", Map.of("fromStatus", "DELIVERY_FAILED", "toStatus", "RETURNED", "reason", "Đã nhận đủ hàng còn bán được")));
            }
        }
    }

    private void checkout(Operation op) {
        parameter(op, "Idempotency-Key", "header", new StringSchema().format("uuid").minLength(36).maxLength(36),
                "UUID chuẩn; cùng khách/key trả đơn cũ 200 trước validation nghiệp vụ của checkout mới", "123e4567-e89b-42d3-a456-426614174000");
        op.getParameters().stream().filter(p -> p.getName().equals("Idempotency-Key")).forEach(p -> p.setRequired(true));
        var address = new ObjectSchema().additionalProperties(false);
        for (String name : List.of("receiverName", "receiverPhone", "province", "district", "ward", "streetAddress")) {
            var field = new StringSchema().minLength(1).maxLength(name.equals("streetAddress") ? 255 : name.equals("receiverPhone") ? 12 : 100);
            if (name.equals("receiverPhone")) field.pattern("^(0|\\+84)[35789][0-9]{8}$");
            address.addProperty(name, field); address.addRequiredItem(name);
        }
        var schema = new ObjectSchema().additionalProperties(false);
        schema.addProperty("addressId", new IntegerSchema().format("int64").minimum(BigDecimal.ONE));
        schema.addProperty("shippingAddress", address);
        schema.addProperty("note", new StringSchema().maxLength(2000));
        schema.setOneOf(List.of(new ObjectSchema().required(List.of("addressId")).not(new ObjectSchema().required(List.of("shippingAddress"))),
                new ObjectSchema().required(List.of("shippingAddress")).not(new ObjectSchema().required(List.of("addressId")))));
        body(op, schema, Map.of("Địa chỉ đã lưu", Map.of("addressId", 1, "note", "Giao giờ hành chính"),
                "Địa chỉ nhập mới", Map.of("shippingAddress", Map.of("receiverName", "Nguyễn Văn Khách", "receiverPhone", "0903456789",
                        "province", "Hà Nội", "district", "Cầu Giấy", "ward", "Dịch Vọng Hậu", "streetAddress", "Số 1 Đại Cồ Việt"))));
        var response = op.getResponses().get("200");
        op.getResponses().addApiResponse("201", new ApiResponse().description("Tạo đơn mới PENDING/UNPAID/COD, hạn 24 giờ; trừ kho và dọn giỏ cùng transaction").content(response.getContent()));
        response.setDescription("Replay cùng khách/key: cùng đơn đã lưu, không trừ kho hoặc tạo lịch sử lần nữa, kể cả đơn đã tự hủy");
    }
    private void pagination(Operation op) {
        parameter(op, "page", "query", new IntegerSchema().minimum(BigDecimal.ZERO)._default(0), "Trang từ 0", null);
        parameter(op, "size", "query", new IntegerSchema().minimum(BigDecimal.ONE).maximum(BigDecimal.valueOf(50))._default(20), "Số mục 1–50; chi tiết khách áp dụng cho orders", null);
    }
    private void parameter(Operation op, String name, String in, Schema<?> schema, String description, Object example) {
        if (op.getParameters() == null) op.setParameters(new java.util.ArrayList<>());
        var p = op.getParameters().stream().filter(value -> name.equals(value.getName()) && in.equals(value.getIn())).findFirst().orElseGet(() -> {
            var created = new Parameter().name(name).in(in); op.addParametersItem(created); return created;
        });
        p.setSchema(schema); p.setDescription(description); p.setExample(example);
    }
    private void body(Operation op, Schema<?> schema, Map<String, ?> examples) {
        var media = new MediaType().schema(schema);
        examples.forEach((name, value) -> media.addExamples(name, new Example().value(value)));
        op.setRequestBody(new RequestBody().required(true).content(new Content().addMediaType("application/json", media)));
    }
    private void error(Operation op, int code, String message) {
        var schema = new ObjectSchema();
        schema.addProperty("code", new IntegerSchema()); schema.addProperty("message", new StringSchema());
        schema.addProperty("timestamp", new StringSchema().format("date-time"));
        schema.addProperty("data", new ObjectSchema().description("Chi tiết validation theo trường nếu có"));
        op.getResponses().addApiResponse("" + code, new ApiResponse().description(message).content(new Content().addMediaType("application/json",
                new MediaType().schema(schema).example(Map.of("code", code, "message", message, "timestamp", "2026-11-14T00:00:00Z")))));
    }
}
