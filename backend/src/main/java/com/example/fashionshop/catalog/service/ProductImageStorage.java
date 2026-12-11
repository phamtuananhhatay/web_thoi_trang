package com.example.fashionshop.catalog.service;

import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Arrays;
import java.util.UUID;
import java.util.regex.Pattern;

@Component
@Slf4j
public class ProductImageStorage {

    public static final String URL_PREFIX = "/uploads/products/";
    static final int MAX_BYTES = 5 * 1024 * 1024;

    private static final Pattern NAME = Pattern.compile(
            "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp)");
    private static final byte[] PNG = {(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a};
    private static final byte[] JPEG = {(byte) 0xff, (byte) 0xd8, (byte) 0xff};
    private static final byte[] RIFF = {0x52, 0x49, 0x46, 0x46};
    private static final byte[] WEBP = {0x57, 0x45, 0x42, 0x50};

    private final Path directory;

    public ProductImageStorage(@Value("${app.upload-dir}") String uploadDirectory) {
        directory = Path.of(uploadDirectory).toAbsolutePath().normalize().resolve("products");
    }

    public String save(MultipartFile file) {
        if (file.getSize() > MAX_BYTES) {
            throw new MaxUploadSizeExceededException(MAX_BYTES);
        }
        byte[] bytes;
        try (var input = file.getInputStream()) {
            bytes = input.readNBytes(MAX_BYTES + 1);
        } catch (IOException ex) {
            throw new UncheckedIOException("Không đọc được ảnh tải lên", ex);
        }
        return save(bytes);
    }

    String save(byte[] bytes) {
        if (bytes.length > MAX_BYTES) {
            throw new MaxUploadSizeExceededException(MAX_BYTES);
        }
        String extension = detectExtension(bytes);
        try {
            Files.createDirectories(directory);
            requireRealDirectory();
            String name = UUID.randomUUID() + "." + extension;
            Path target = pathFor(name);

            // CREATE_NEW bảo vệ tệp đã có, kể cả khi trùng tên ngẫu nhiên.
            var output = Files.newOutputStream(target, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
            try (output) {
                output.write(bytes);
            } catch (IOException ex) {
                delete(URL_PREFIX + name);
                throw ex;
            }
            return URL_PREFIX + name;
        } catch (IOException ex) {
            throw new UncheckedIOException("Không lưu được ảnh sản phẩm", ex);
        }
    }

    public StoredImage read(String name) {
        Path path = pathFor(name);
        if (!Files.isDirectory(directory, LinkOption.NOFOLLOW_LINKS)
                || !Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)) {
            throw new ResourceNotFoundException("Không tìm thấy ảnh sản phẩm");
        }
        MediaType type = switch (name.substring(name.lastIndexOf('.') + 1)) {
            case "jpg" -> MediaType.IMAGE_JPEG;
            case "png" -> MediaType.IMAGE_PNG;
            default -> MediaType.parseMediaType("image/webp");
        };
        return new StoredImage(new FileSystemResource(path), type);
    }

    /** Đọc nội bộ có giới hạn; không nhận URL ngoài hoặc ghi thêm file. */
    public StoredBytes readBytes(String imageUrl) {
        if (imageUrl == null || !imageUrl.startsWith(URL_PREFIX)) {
            throw new ResourceNotFoundException("Không tìm thấy ảnh sản phẩm");
        }
        StoredImage stored = read(imageUrl.substring(URL_PREFIX.length()));
        try (var stream = Files.newInputStream(stored.resource().getFile().toPath(), LinkOption.NOFOLLOW_LINKS)) {
            byte[] bytes = stream.readNBytes(MAX_BYTES + 1);
            if (bytes.length > MAX_BYTES) {
                throw new MaxUploadSizeExceededException(MAX_BYTES);
            }
            return new StoredBytes(bytes, stored.type());
        } catch (IOException ex) {
            throw new UncheckedIOException("Không đọc được ảnh sản phẩm", ex);
        }
    }

    public void delete(String url) {
        try {
            if (!url.startsWith(URL_PREFIX)) {
                throw new IllegalArgumentException("URL ảnh không thuộc vùng lưu trữ");
            }
            Path path = pathFor(url.substring(URL_PREFIX.length()));
            requireRealDirectory();
            Files.deleteIfExists(path);
        } catch (IOException | RuntimeException ex) {
            log.error("Không dọn được ảnh sản phẩm tại {}", url, ex);
        }
    }

    private void requireRealDirectory() throws IOException {
        if (!Files.isDirectory(directory, LinkOption.NOFOLLOW_LINKS)) {
            throw new IOException("Vùng lưu trữ ảnh không hợp lệ");
        }
    }

    private Path pathFor(String name) {
        if (!NAME.matcher(name).matches()) {
            throw new ResourceNotFoundException("Không tìm thấy ảnh sản phẩm");
        }
        Path path = directory.resolve(name).normalize();
        if (!directory.equals(path.getParent())) {
            throw new ResourceNotFoundException("Không tìm thấy ảnh sản phẩm");
        }
        return path;
    }

    private static String detectExtension(byte[] bytes) {
        if (matches(bytes, 0, PNG)) {
            return "png";
        }
        if (matches(bytes, 0, JPEG)) {
            return "jpg";
        }
        if (matches(bytes, 0, RIFF) && matches(bytes, 8, WEBP)) {
            return "webp";
        }
        throw new BadRequestException("Ảnh phải là JPEG, PNG hoặc WebP hợp lệ");
    }

    private static boolean matches(byte[] data, int offset, byte[] signature) {
        return data.length >= offset + signature.length
                && Arrays.equals(data, offset, offset + signature.length, signature, 0, signature.length);
    }

    public record StoredImage(FileSystemResource resource, MediaType type) {
    }

    public record StoredBytes(byte[] data, MediaType type) {
        @Override
        public String toString() {
            return "StoredBytes[content=redacted, type=" + type + "]";
        }
    }
}
