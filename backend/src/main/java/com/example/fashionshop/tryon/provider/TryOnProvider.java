package com.example.fashionshop.tryon.provider;

import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;

import java.util.Objects;

/**
 * Chỉ nhận ảnh đã được validator chuẩn hóa; ảnh người trước, áo sau.
 * Production dùng OpenAiTryOnProvider; test thay bằng provider/server HTTP giả lập.
 */
@FunctionalInterface
public interface TryOnProvider {
    GeneratedImage generate(ImageInput person, ImageInput garment);

    record ImageInput(Resource resource, MediaType mediaType) {
        public ImageInput {
            Objects.requireNonNull(resource, "resource");
            Objects.requireNonNull(mediaType, "mediaType");
        }

        @Override
        public String toString() {
            return "ImageInput[content=redacted, mediaType=" + mediaType + "]";
        }
    }

    /** Token usage có thể null nếu upstream không cung cấp. Không ghi base64 vào log. */
    record GeneratedImage(String base64Png, Long inputTokens, Long outputTokens) {
        @Override
        public String toString() {
            return "GeneratedImage[image=redacted, inputTokens=" + inputTokens
                    + ", outputTokens=" + outputTokens + "]";
        }
    }
}
