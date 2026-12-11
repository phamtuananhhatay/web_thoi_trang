package com.example.fashionshop.tryon.service;

import com.drew.metadata.Metadata;
import com.drew.lang.ByteArrayReader;
import com.drew.metadata.exif.ExifIFD0Directory;
import com.drew.metadata.exif.ExifReader;
import com.example.fashionshop.common.exception.AppException;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.tryon.provider.TryOnProvider;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.stream.MemoryCacheImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.Color;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

@Component
public class TryOnImageValidator {
    public static final int MAX_BYTES = 5 * 1024 * 1024;
    public static final int MAX_EDGE = 8192;
    public static final long MAX_PIXELS = 20_000_000;
    public static final int OUTPUT_EDGE = 1536;
    private static final byte[] PNG = {(byte) 137, 80, 78, 71, 13, 10, 26, 10};

    public TryOnProvider.ImageInput normalize(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw invalid();
        }
        if (file.getSize() > MAX_BYTES) {
            throw new MaxUploadSizeExceededException(MAX_BYTES);
        }
        try (var stream = file.getInputStream()) {
            return normalize(stream.readNBytes(MAX_BYTES + 1), file.getContentType());
        } catch (IOException ex) {
            throw invalid();
        }
    }

    /** Giải mã/encode chỉ trong RAM; không dùng ImageIO disk cache hoặc lưu metadata. */
    public TryOnProvider.ImageInput normalize(byte[] bytes, String declaredType) {
        if (bytes == null || bytes.length == 0) {
            throw invalid();
        }
        if (bytes.length > MAX_BYTES) {
            throw new MaxUploadSizeExceededException(MAX_BYTES);
        }
        String type = detectType(bytes);
        if (!type.equals(declaredType)) {
            throw new BadRequestException("Ảnh phải có định dạng JPEG, PNG hoặc WebP đúng với nội dung file.");
        }
        try {
            rejectAnimation(bytes, type);
            BufferedImage source;
            try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
                var readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) {
                    throw invalid();
                }
                var reader = readers.next();
                try {
                    reader.setInput(input, false, true);
                    int width = reader.getWidth(0);
                    int height = reader.getHeight(0);
                    if (width <= 0 || height <= 0 || width > MAX_EDGE || height > MAX_EDGE
                            || (long) width * height > MAX_PIXELS) {
                        throw new BadRequestException("Ảnh vượt giới hạn kích thước hoặc số pixel cho phép.");
                    }
                    if (reader.getNumImages(true) != 1) {
                        throw new BadRequestException("Chỉ hỗ trợ ảnh tĩnh một khung hình.");
                    }
                    source = reader.read(0);
                } finally {
                    reader.dispose();
                }
            }
            if (source == null) {
                throw invalid();
            }
            try {
                int orientation = orientation(bytes, type);
                byte[] jpeg = renderJpeg(source, orientation);
                if (jpeg.length > MAX_BYTES) {
                    throw new MaxUploadSizeExceededException(MAX_BYTES);
                }
                var resource = new ByteArrayResource(jpeg) {
                    @Override
                    public String getFilename() {
                        return "normalized.jpg";
                    }
                };
                return new TryOnProvider.ImageInput(resource, MediaType.IMAGE_JPEG);
            } finally {
                source.flush();
            }
        } catch (AppException | MaxUploadSizeExceededException ex) {
            throw ex;
        } catch (IOException | RuntimeException ex) {
            throw invalid();
        }
    }

    /** Chỉ đọc EXIF thô có giới hạn, không giải nén text/XMP ngoài nhu cầu xoay ảnh. */
    private static int orientation(byte[] bytes, String type) throws IOException {
        byte[] tiff = null;
        if (type.equals("image/jpeg")) {
            for (int offset = 2; offset + 4 <= bytes.length;) {
                if ((bytes[offset] & 255) != 255) {
                    throw new IOException("Invalid JPEG marker");
                }
                int marker = bytes[offset + 1] & 255;
                if (marker == 218 || marker == 217) {
                    break;
                }
                if (marker == 255) {
                    offset++;
                    continue;
                }
                int length = ((bytes[offset + 2] & 255) << 8) | (bytes[offset + 3] & 255);
                if (length < 2 || (long) offset + 2 + length > bytes.length) {
                    throw new IOException("Invalid JPEG segment");
                }
                if (marker == 225 && length >= 8 && chunk(bytes, offset + 4).equals("Exif")
                        && bytes[offset + 8] == 0 && bytes[offset + 9] == 0) {
                    tiff = Arrays.copyOfRange(bytes, offset + 10, offset + 2 + length);
                    break;
                }
                offset += 2 + length;
            }
        } else {
            boolean png = type.equals("image/png");
            for (long position = png ? 8 : 12; position + (png ? 12 : 8) <= bytes.length;) {
                int offset = (int) position;
                long length = Integer.toUnsignedLong(ByteBuffer.wrap(bytes, offset + (png ? 0 : 4), 4)
                        .order(png ? ByteOrder.BIG_ENDIAN : ByteOrder.LITTLE_ENDIAN).getInt());
                String tag = chunk(bytes, offset + (png ? 4 : 0));
                if (length > bytes.length - position - (png ? 12 : 8)) {
                    throw new IOException("Invalid EXIF container");
                }
                if (tag.equals(png ? "eXIf" : "EXIF")) {
                    int start = offset + 8;
                    if (length >= 6 && chunk(bytes, start).equals("Exif")
                            && bytes[start + 4] == 0 && bytes[start + 5] == 0) {
                        start += 6;
                    }
                    tiff = Arrays.copyOfRange(bytes, start, offset + 8 + (int) length);
                    break;
                }
                position += length + (png ? 12 : 8 + (length & 1));
            }
        }
        if (tiff == null) {
            return 1;
        }
        var metadata = new Metadata();
        new ExifReader().extract(new ByteArrayReader(tiff), metadata);
        var exif = metadata.getFirstDirectoryOfType(ExifIFD0Directory.class);
        Integer orientation = exif == null ? null : exif.getInteger(ExifIFD0Directory.TAG_ORIENTATION);
        return orientation != null && orientation >= 1 && orientation <= 8 ? orientation : 1;
    }

    private static byte[] renderJpeg(BufferedImage source, int orientation) throws IOException {
        int width = source.getWidth();
        int height = source.getHeight();
        boolean swap = orientation >= 5;
        int orientedWidth = swap ? height : width;
        int orientedHeight = swap ? width : height;
        double scale = Math.min(1.0, (double) OUTPUT_EDGE / Math.max(orientedWidth, orientedHeight));
        int targetWidth = Math.max(1, (int) Math.round(orientedWidth * scale));
        int targetHeight = Math.max(1, (int) Math.round(orientedHeight * scale));
        var target = new BufferedImage(targetWidth, targetHeight, BufferedImage.TYPE_INT_RGB);
        try {
            var graphics = target.createGraphics();
            try {
                graphics.setColor(Color.WHITE);
                graphics.fillRect(0, 0, targetWidth, targetHeight);
                graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                // Làm tròn mỗi cạnh có thể khác scale một lượng nhỏ; dùng scale theo cạnh thật.
                graphics.scale((double) targetWidth / orientedWidth, (double) targetHeight / orientedHeight);
                graphics.drawImage(source, transform(orientation, width, height), null);
            } finally {
                graphics.dispose();
            }
            var writers = ImageIO.getImageWritersByFormatName("jpeg");
            if (!writers.hasNext()) {
                throw new IOException("JPEG encoder unavailable");
            }
            var writer = writers.next();
            var buffer = new ByteArrayOutputStream();
            try (var output = new MemoryCacheImageOutputStream(buffer)) {
                writer.setOutput(output);
                var parameters = writer.getDefaultWriteParam();
                parameters.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                parameters.setCompressionQuality(0.9f);
                writer.write(null, new IIOImage(target, null, null), parameters);
            } finally {
                writer.dispose();
            }
            return buffer.toByteArray();
        } finally {
            target.flush();
        }
    }

    private static AffineTransform transform(int orientation, int width, int height) {
        return switch (orientation) {
            case 2 -> new AffineTransform(-1, 0, 0, 1, width, 0);
            case 3 -> new AffineTransform(-1, 0, 0, -1, width, height);
            case 4 -> new AffineTransform(1, 0, 0, -1, 0, height);
            case 5 -> new AffineTransform(0, 1, 1, 0, 0, 0);
            case 6 -> new AffineTransform(0, 1, -1, 0, height, 0);
            case 7 -> new AffineTransform(0, -1, -1, 0, height, width);
            case 8 -> new AffineTransform(0, -1, 1, 0, 0, width);
            default -> new AffineTransform();
        };
    }

    private static String detectType(byte[] bytes) {
        if (bytes.length >= 8 && Arrays.equals(bytes, 0, 8, PNG, 0, 8)) {
            return "image/png";
        }
        if (bytes.length >= 3 && (bytes[0] & 255) == 255 && (bytes[1] & 255) == 216
                && (bytes[2] & 255) == 255) {
            return "image/jpeg";
        }
        if (bytes.length >= 12 && chunk(bytes, 0).equals("RIFF") && chunk(bytes, 8).equals("WEBP")) {
            return "image/webp";
        }
        throw invalid();
    }

    private static void rejectAnimation(byte[] bytes, String type) throws IOException {
        if (type.equals("image/png")) {
            for (long position = 8; position + 12 <= bytes.length;) {
                int offset = (int) position;
                long length = Integer.toUnsignedLong(ByteBuffer.wrap(bytes, offset, 4).getInt());
                String tag = chunk(bytes, offset + 4);
                if (tag.equals("acTL") || tag.equals("fcTL") || tag.equals("fdAT")) {
                    throw new BadRequestException("Chỉ hỗ trợ ảnh tĩnh một khung hình.");
                }
                if (length > bytes.length - position - 12) {
                    throw new IOException("Invalid PNG chunk");
                }
                position += length + 12;
            }
        } else if (type.equals("image/webp")) {
            long size = Integer.toUnsignedLong(ByteBuffer.wrap(bytes, 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt());
            if (size + 8 != bytes.length) {
                throw new IOException("Invalid WebP container");
            }
            for (long position = 12; position + 8 <= bytes.length;) {
                int offset = (int) position;
                long length = Integer.toUnsignedLong(ByteBuffer.wrap(bytes, offset + 4, 4)
                        .order(ByteOrder.LITTLE_ENDIAN).getInt());
                String tag = chunk(bytes, offset);
                if (length > bytes.length - position - 8) {
                    throw new IOException("Invalid WebP chunk");
                }
                if (tag.equals("ANIM") || tag.equals("ANMF")
                        || (tag.equals("VP8X") && length > 0 && (bytes[offset + 8] & 2) != 0)) {
                    throw new BadRequestException("Chỉ hỗ trợ ảnh tĩnh một khung hình.");
                }
                position += 8 + length + (length & 1);
            }
        }
    }

    private static String chunk(byte[] bytes, int offset) {
        return new String(bytes, offset, 4, StandardCharsets.US_ASCII);
    }

    private static BadRequestException invalid() {
        return new BadRequestException("Ảnh không hợp lệ. Vui lòng chọn ảnh JPEG, PNG hoặc WebP rõ ràng.");
    }
}
