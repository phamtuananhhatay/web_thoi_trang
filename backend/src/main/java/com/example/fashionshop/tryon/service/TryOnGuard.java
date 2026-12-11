package com.example.fashionshop.tryon.service;

import com.example.fashionshop.common.exception.AppException;
import com.example.fashionshop.tryon.config.TryOnAvailability;
import com.example.fashionshop.tryon.config.TryOnProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.function.Function;
import java.util.function.Supplier;

/** Single-instance demo guard. Stores identifiers/timestamps only; never inputs or results. */
@Service
public class TryOnGuard {
    static final int MAX_ENTRIES = 1_000;
    private static final Duration DUPLICATE_TTL = Duration.ofMinutes(10);
    private static final Duration USER_WINDOW = Duration.ofHours(1);
    private static final ZoneId DAILY_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final TryOnProperties properties;
    private final TryOnAvailability availability;
    private final Clock clock;
    private final Semaphore processing = new Semaphore(1);
    private final Map<RequestKey, Admission> duplicates = new HashMap<>();
    private final ArrayDeque<Usage> hourlyUsage = new ArrayDeque<>();
    private LocalDate dailyDate;
    private long dailyCount;

    @Autowired
    public TryOnGuard(TryOnProperties properties, TryOnAvailability availability) {
        this(properties, availability, Clock.systemUTC());
    }

    TryOnGuard(TryOnProperties properties, TryOnAvailability availability, Clock clock) {
        this.properties = Objects.requireNonNull(properties);
        this.availability = Objects.requireNonNull(availability);
        this.clock = Objects.requireNonNull(clock);
    }

    /**
     * Caller supplies a user ID from verified authentication, after cheap request/byte checks.
     * Preparation validates/normalizes both images. Dispatch is invoked once, outside the lock,
     * after quota is charged. Callbacks must finish synchronously, including HTTP cancellation
     * at its deadline: returning a Future here would release the permit prematurely.
     * No refund or retry follows dispatch failure, including a provider timeout.
     */
    public <T, R> R execute(long authenticatedUserId, UUID requestId,
                            Supplier<T> prepare, Function<T, R> dispatch) {
        availability.requireReady();
        if (authenticatedUserId <= 0 || requestId == null) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Thông tin yêu cầu thử áo không hợp lệ.");
        }
        Objects.requireNonNull(prepare);
        Objects.requireNonNull(dispatch);
        RequestKey key = new RequestKey(authenticatedUserId, requestId);
        synchronized (this) {
            cleanup(clock.instant());
            rejectDuplicate(key);
        }
        if (!processing.tryAcquire()) {
            throw limited("Hệ thống đang xử lý một lượt thử áo. Vui lòng thử lại sau.");
        }
        Admission admission = null;
        try {
            // Recheck after acquisition: an earlier request may have just released its permit.
            synchronized (this) {
                cleanup(clock.instant());
                rejectDuplicate(key);
            }
            availability.requireReady();
            T input = prepare.get();
            synchronized (this) {
                availability.requireReady();
                Instant now = clock.instant();
                cleanup(now);
                rejectDuplicate(key);
                LocalDate today = now.atZone(DAILY_ZONE).toLocalDate();
                if (dailyDate == null || today.isAfter(dailyDate)) {
                    dailyDate = today;
                    dailyCount = 0;
                }
                long userCount = hourlyUsage.stream()
                        .filter(usage -> usage.userId() == authenticatedUserId).count();
                if (userCount >= properties.getUserHourlyLimit()) {
                    throw limited("Bạn đã dùng hết lượt thử áo trong 60 phút. Vui lòng thử lại sau.");
                }
                if (dailyCount >= properties.getGlobalDailyLimit()) {
                    throw limited("Hệ thống đã hết lượt thử áo hôm nay. Vui lòng thử lại ngày mai.");
                }
                if (duplicates.size() >= MAX_ENTRIES || hourlyUsage.size() >= MAX_ENTRIES) {
                    throw limited("Hệ thống đang đủ hạn mức xử lý. Vui lòng thử lại sau.");
                }
                admission = new Admission(now.plus(DUPLICATE_TTL));
                duplicates.put(key, admission);
                hourlyUsage.addLast(new Usage(authenticatedUserId, now));
                dailyCount++;
            }
            return dispatch.apply(input);
        } finally {
            try {
                synchronized (this) {
                    if (admission != null) {
                        admission.active = false;
                    }
                    cleanup(clock.instant());
                }
            } finally {
                processing.release();
            }
        }
    }

    private void rejectDuplicate(RequestKey key) {
        if (duplicates.containsKey(key)) {
            throw new AppException(HttpStatus.CONFLICT,
                    "Yêu cầu thử áo này đã được gửi. Không gửi lại tự động; vui lòng kiểm tra kết quả.");
        }
    }

    // Called only under this monitor. An in-flight key survives TTL until local completion.
    private void cleanup(Instant now) {
        duplicates.values().removeIf(entry -> !entry.active && !now.isBefore(entry.expiresAt));
        Instant cutoff = now.minus(USER_WINDOW);
        hourlyUsage.removeIf(usage -> !usage.at().isAfter(cutoff));
    }

    private static AppException limited(String message) {
        return new AppException(HttpStatus.TOO_MANY_REQUESTS, message);
    }

    private record RequestKey(long userId, UUID requestId) { }
    private record Usage(long userId, Instant at) { }
    private static final class Admission {
        private final Instant expiresAt;
        private boolean active = true;

        private Admission(Instant expiresAt) {
            this.expiresAt = expiresAt;
        }
    }
}
