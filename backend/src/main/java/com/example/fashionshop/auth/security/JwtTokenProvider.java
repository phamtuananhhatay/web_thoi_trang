package com.example.fashionshop.auth.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.UnsupportedJwtException;
import io.jsonwebtoken.security.Keys;
import io.jsonwebtoken.security.SecurityException;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

/**
 * Tiện ích khởi tạo, ký và xác thực JSON Web Token (JWT).
 * Sử dụng thư viện JJWT 0.12.x với thuật toán ký HMAC-SHA256.
 */
@Slf4j
@Component
public class JwtTokenProvider {

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @Value("${app.jwt.expiration-ms:3600000}")
    private long jwtExpirationMs;

    private SecretKey key;

    @PostConstruct
    public void init() {
        if (jwtSecret == null || jwtSecret.trim().isEmpty()) {
            throw new IllegalStateException("JWT Secret không được để trống. Hãy cấu hình APP_JWT_SECRET.");
        }
        byte[] secretBytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
        if (secretBytes.length < 32) {
            throw new IllegalStateException("JWT Secret phải có độ dài tối thiểu 32 bytes (256 bits) cho thuật toán HS256.");
        }
        this.key = Keys.hmacShaKeyFor(secretBytes);
    }

    /**
     * Sinh JWT mới dựa trên userId.
     * Token có subject là userId và thời hạn hết hạn 60 phút.
     */
    public String generateToken(Long userId) {
        Instant now = Instant.now();
        Instant expiryDate = now.plusMillis(jwtExpirationMs);

        return Jwts.builder()
                .subject(String.valueOf(userId))
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiryDate))
                .signWith(key)
                .compact();
    }

    /**
     * Trích xuất userId từ Subject của token.
     */
    public Long getUserIdFromToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        return Long.parseLong(claims.getSubject());
    }

    /**
     * Kiểm tra tính toàn vẹn, hợp lệ và thời hạn của token.
     */
    public boolean validateToken(String authToken) {
        try {
            Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(authToken);
            return true;
        } catch (SecurityException | MalformedJwtException e) {
            log.warn("Chữ ký JWT không hợp lệ hoặc token bị sai định dạng");
        } catch (ExpiredJwtException e) {
            log.warn("JWT đã hết hạn sử dụng");
        } catch (UnsupportedJwtException e) {
            log.warn("JWT không được hỗ trợ");
        } catch (IllegalArgumentException e) {
            log.warn("Chuỗi JWT claims rỗng hoặc không hợp lệ");
        }
        return false;
    }

    public long getExpirationSeconds() {
        return jwtExpirationMs / 1000;
    }
}
