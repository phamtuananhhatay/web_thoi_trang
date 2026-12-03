package com.example.fashionshop.common.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Cấu hình OpenAPI 3.0 / Swagger UI cho toàn bộ hệ thống.
 * Tích hợp sẵn cơ chế xác thực Bearer JWT để thử nghiệm API trực tiếp trên trình duyệt.
 */
@Configuration
public class OpenApiConfig {

    private static final String SECURITY_SCHEME_NAME = "Bearer Authentication";

    @Bean
    public OpenAPI fashionShopOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Hệ thống Quản lý Bán hàng Thời trang - API Docs")
                        .description("Tài liệu đặc tả toàn bộ RESTful API cho hệ thống bán quần áo và trang sức thời trang.\n" +
                                "Kiến trúc: Modular Monolith (Spring Boot 3.5.x, Java 21 LTS, PostgreSQL 15+, Flyway).")
                        .version("1.0.0")
                        .contact(new Contact()
                                .name("Đội ngũ Phát triển Đồ án Thời trang")
                                .email("contact@fashionshop.com"))
                        .license(new License()
                                .name("Apache 2.0")
                                .url("https://www.apache.org/licenses/LICENSE-2.0")))
                .addSecurityItem(new SecurityRequirement().addList(SECURITY_SCHEME_NAME))
                .components(new Components()
                        .addSecuritySchemes(SECURITY_SCHEME_NAME, new SecurityScheme()
                                .name(SECURITY_SCHEME_NAME)
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("Dán giá trị accessToken vào Swagger UI. Swagger tự thêm tiền tố Bearer.")));
    }
}

