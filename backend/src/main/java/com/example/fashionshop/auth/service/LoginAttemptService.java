package com.example.fashionshop.auth.service;

import jakarta.servlet.http.HttpServletRequest;
import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * Dịch vụ kiểm soát tần suất đăng nhập và chống tấn công Brute-force / Credential Stuffing.
 * <p>
 * Lưu trữ bộ đếm số lần đăng nhập thất bại trong bộ nhớ (In-memory) theo cặp (email_chuẩn_hóa, client_ip).
 * Nếu một cặp (email, IP) thử sai 5 lần liên tiếp, hệ thống sẽ tạm chặn các yêu cầu đăng nhập
 * tiếp theo từ cặp đó trong vòng 15 phút.
 * <p>
 * <b>Lưu ý an ninh & kiến trúc:</b>
 * <ul>
 *   <li>Cơ chế này hoàn toàn độc lập ở tầng ứng dụng và <b>tuyệt đối không thay đổi cờ users.is_active trong CSDL</b>.</li>
 *   <li>Đăng nhập thành công sẽ xóa ngay bộ đếm về 0.</li>
 *   <li>Bộ đếm sẽ tự động được xóa sau 15 phút tính từ lần thử thất bại cuối cùng.</li>
 * </ul>
 */
@Service
public class LoginAttemptService {

    public static final int MAX_ATTEMPTS = 5;
    public static final long BLOCK_DURATION_MINUTES = 15;

    @Value("${app.security.trusted-proxy:false}")
    private boolean trustedProxy;

    private final ConcurrentMap<String, AttemptEntry> attemptsCache = new ConcurrentHashMap<>();

    @Getter
    public static class AttemptEntry {
        private final int attempts;
        private final Instant lastModified;

        public AttemptEntry(int attempts, Instant lastModified) {
            this.attempts = attempts;
            this.lastModified = lastModified;
        }
    }

    /**
     * Tạo khóa định danh duy nhất theo email và client IP.
     * Email được chuẩn hóa bằng trim() và chuyển về chữ thường với Locale.ROOT.
     */
    public String buildKey(String email, String clientIp) {
        String normalizedEmail = (email == null) ? "" : email.trim().toLowerCase(Locale.ROOT);
        String normalizedIp = (clientIp == null || clientIp.isBlank()) ? "unknown" : clientIp.trim();
        return normalizedEmail + ":" + normalizedIp;
    }

    /**
     * Kiểm tra xem cặp danh tính (email, IP) có đang nằm trong trạng thái tạm khóa hay không.
     *
     * @param email    Email người dùng nhập
     * @param clientIp Địa chỉ IP của client
     * @return true nếu đã thử sai >= 5 lần và chưa hết thời hạn 15 phút; false trong các trường hợp còn lại.
     */
    public boolean isBlocked(String email, String clientIp) {
        if (email == null || email.isBlank()) {
            return false;
        }

        String key = buildKey(email, clientIp);
        AttemptEntry entry = attemptsCache.get(key);
        if (entry == null) {
            return false;
        }

        // Kiểm tra xem đã hết thời hạn khóa 15 phút chưa
        if (Duration.between(entry.getLastModified(), Instant.now()).toMinutes() >= BLOCK_DURATION_MINUTES) {
            // Đã hết thời gian khóa -> xóa entry cũ để bắt đầu chu kỳ mới
            attemptsCache.remove(key, entry);
            return false;
        }

        return entry.getAttempts() >= MAX_ATTEMPTS;
    }

    /**
     * Ghi nhận một lần đăng nhập thất bại.
     * Tăng số lần thử lên 1 và cập nhật mốc thời gian gần nhất.
     *
     * @param email    Email người dùng nhập
     * @param clientIp Địa chỉ IP của client
     */
    public void loginFailed(String email, String clientIp) {
        if (email == null || email.isBlank()) {
            return;
        }

        String key = buildKey(email, clientIp);
        Instant now = Instant.now();

        attemptsCache.compute(key, (k, existing) -> {
            if (existing == null) {
                return new AttemptEntry(1, now);
            }

            // Nếu bản ghi cũ đã quá 15 phút, bắt đầu chu kỳ đếm mới với attempts = 1
            if (Duration.between(existing.getLastModified(), now).toMinutes() >= BLOCK_DURATION_MINUTES) {
                return new AttemptEntry(1, now);
            }

            return new AttemptEntry(existing.getAttempts() + 1, now);
        });
    }

    /**
     * Ghi nhận đăng nhập thành công.
     * Xóa ngay lập tức bộ đếm thất bại của cặp (email, IP) khỏi cache.
     *
     * @param email    Email đăng nhập thành công
     * @param clientIp Địa chỉ IP của client
     */
    public void loginSucceeded(String email, String clientIp) {
        if (email == null || email.isBlank()) {
            return;
        }
        attemptsCache.remove(buildKey(email, clientIp));
    }

    /**
     * Trích xuất địa chỉ IP của Client từ HttpServletRequest một cách an toàn.
     * Chỉ tin cậy Header X-Forwarded-For khi app.security.trusted-proxy = true.
     *
     * @param request HttpServletRequest hiện tại
     * @return Địa chỉ IP của client
     */
    public String resolveClientIp(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }

        if (trustedProxy) {
            String forwardedFor = request.getHeader("X-Forwarded-For");
            if (forwardedFor != null && !forwardedFor.isBlank()) {
                // X-Forwarded-For có thể chứa danh sách: client, proxy1, proxy2
                String[] parts = forwardedFor.split(",");
                if (parts.length > 0 && !parts[0].trim().isBlank()) {
                    return parts[0].trim();
                }
            }
        }

        String remoteAddr = request.getRemoteAddr();
        return (remoteAddr != null && !remoteAddr.isBlank()) ? remoteAddr.trim() : "unknown";
    }

    /**
     * Quét và dọn dẹp các bản ghi đã hết hạn (> 15 phút) khỏi bộ nhớ nhằm chống rò rỉ bộ nhớ (Memory Leak).
     */
    public void cleanupExpiredEntries() {
        Instant now = Instant.now();
        attemptsCache.entrySet().removeIf(entry ->
                Duration.between(entry.getValue().getLastModified(), now).toMinutes() >= BLOCK_DURATION_MINUTES);
    }

    /**
     * Lấy số lần thử hiện tại của cặp (email, IP) phục vụ kiểm tra hoặc kiểm thử.
     */
    public int getAttempts(String email, String clientIp) {
        String key = buildKey(email, clientIp);
        AttemptEntry entry = attemptsCache.get(key);
        if (entry == null) {
            return 0;
        }
        if (Duration.between(entry.getLastModified(), Instant.now()).toMinutes() >= BLOCK_DURATION_MINUTES) {
            attemptsCache.remove(key, entry);
            return 0;
        }
        return entry.getAttempts();
    }

    /**
     * Xóa sạch toàn bộ cache (chủ yếu dùng cho Reset môi trường Test).
     */
    public void resetCache() {
        attemptsCache.clear();
    }

    /**
     * Thiết lập cấu hình trustedProxy (hỗ trợ kiểm thử đơn vị).
     */
    public void setTrustedProxy(boolean trustedProxy) {
        this.trustedProxy = trustedProxy;
    }
}

