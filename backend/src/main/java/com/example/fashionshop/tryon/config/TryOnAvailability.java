package com.example.fashionshop.tryon.config;

import com.example.fashionshop.common.exception.AppException;
import org.springframework.http.HttpStatus;

/** Guard cấu hình để controller/service của chặng sau dùng lại. */
public class TryOnAvailability {
    private final TryOnProperties properties;

    public TryOnAvailability(TryOnProperties properties) {
        this.properties = properties;
    }

    public boolean isReady() {
        return properties.isEnabled() && properties.isConfigured();
    }

    public void requireReady() {
        if (!isReady()) {
            throw new AppException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Tính năng thử áo hiện chưa sẵn sàng. Vui lòng thử lại sau.");
        }
    }
}
