package com.example.fashionshop.tryon.config;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.net.URI;

/** Cấu hình riêng của try-on; thiếu key/model chỉ làm tính năng chưa sẵn sàng. */
@Getter
@Setter
@Validated
@ConfigurationProperties(prefix = "app.tryon")
public class TryOnProperties {
    public static final URI IMAGE_EDIT_ENDPOINT = URI.create("https://api.openai.com/v1/images/edits");
    public static final String OUTPUT_FORMAT = "png";
    public static final String IMAGE_SIZE = "1024x1536";
    public static final String QUALITY = "medium";
    public static final int OUTPUT_COUNT = 1;

    private boolean enabled;

    // Không dùng @Data/@ToString: không để key xuất hiện trong log của cấu hình.
    @JsonIgnore
    private String apiKey = "";
    private String model = "gpt-image-2.6-sunburst";

    @Min(1)
    private int userHourlyLimit = 2;

    @Min(1)
    private int globalDailyLimit = 20;

    @Min(1)
    @Max(1)
    private int maxConcurrent = 1;

    @Min(1)
    @Max(120)
    private int providerTimeoutSeconds = 120;

    /** Không xác minh billing, quyền model hoặc thực hiện network request. */
    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank() && model != null && !model.isBlank();
    }
}
