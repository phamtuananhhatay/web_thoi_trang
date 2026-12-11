package com.example.fashionshop.tryon.provider;

import com.example.fashionshop.common.exception.AppException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayInputStream;
import java.util.Base64;

@Component
public class TryOnOutputValidator {
    static final int MAX_IMAGE_BYTES = 8 * 1024 * 1024;

    public String validate(String base64) {
        if (base64 == null || base64.isBlank()
                || base64.length() > 4L * ((MAX_IMAGE_BYTES + 2L) / 3L)) throw invalid();
        try {
            byte[] bytes = Base64.getDecoder().decode(base64);
            byte[] signature = {(byte) 137, 80, 78, 71, 13, 10, 26, 10};
            if (bytes.length > MAX_IMAGE_BYTES || bytes.length < 33) throw invalid();
            for (int i = 0; i < signature.length; i++) if (bytes[i] != signature[i]) throw invalid();
            // Reject animation, truncated chunks and trailing/non-PNG data before decoding.
            int offset = 8;
            boolean ended = false;
            while (offset <= bytes.length - 12) {
                long length = Integer.toUnsignedLong(java.nio.ByteBuffer.wrap(bytes, offset, 4).getInt());
                if (length > bytes.length - offset - 12L) throw invalid();
                String type = new String(bytes, offset + 4, 4, java.nio.charset.StandardCharsets.US_ASCII);
                if (type.equals("acTL") || type.equals("fcTL") || type.equals("fdAT")) throw invalid();
                offset += (int) length + 12;
                if (type.equals("IEND")) {
                    if (length != 0 || offset != bytes.length) throw invalid();
                    ended = true;
                    break;
                }
            }
            if (!ended) throw invalid();
            try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
                var readers = ImageIO.getImageReadersByFormatName("png");
                if (!readers.hasNext()) throw invalid();
                var reader = readers.next();
                try {
                    reader.setInput(stream, true, true);
                    if (reader.getWidth(0) != 1024 || reader.getHeight(0) != 1536) throw invalid();
                    var image = reader.read(0);
                    if (image == null) throw invalid();
                    image.flush();
                } finally {
                    reader.dispose();
                }
            }
            return Base64.getEncoder().encodeToString(bytes);
        } catch (AppException exception) {
            throw exception;
        } catch (Exception exception) {
            throw invalid();
        }
    }

    static AppException invalid() {
        return new AppException(HttpStatus.BAD_GATEWAY,
                "Dịch vụ AI trả ảnh không hợp lệ. Không tự gửi lại; vui lòng kiểm tra trước lượt tiếp theo.");
    }
}
