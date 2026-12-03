package com.example.fashionshop.auth.security;

import com.example.fashionshop.common.dto.ApiResponse;
import com.example.fashionshop.user.entity.User;
import com.example.fashionshop.user.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.http.MediaType;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * Filter bắt và giải mã Bearer Token trong header Authorization cho mỗi HTTP
 * Request.
 * Thực thi cơ chế Real-time Revocation: Truy vấn User mới nhất từ CSDL theo
 * userId,
 * kiểm tra trạng thái isActive và nạp quyền hạn Role mới nhất vào
 * SecurityContext.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtTokenProvider jwtTokenProvider;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain) throws ServletException, IOException {
        String jwt = null;
        try {
            jwt = getJwtFromRequest(request);
        } catch (Exception ex) {
            log.warn("Không thể trích xuất token từ request header");
        }

        if (StringUtils.hasText(jwt) && jwtTokenProvider.validateToken(jwt)) {
            Long userId = jwtTokenProvider.getUserIdFromToken(jwt);

            Optional<User> userOpt;
            try {
                // Nạp người dùng mới nhất trực tiếp từ CSDL
                userOpt = userRepository.findById(userId);
            } catch (DataAccessException ex) {
                // Filter chạy trước DispatcherServlet nên không đi qua GlobalExceptionHandler.
                // Khi CSDL gặp sự cố kỹ thuật (mất kết nối, lỗi hệ thống), bắt riêng lỗi
                // DataAccessException
                // và ghi phản hồi 500 chuẩn định dạng ApiResponse, không để rò rỉ chi tiết kỹ
                // thuật ra client.
                log.error("Lỗi truy vấn cơ sở dữ liệu khi xác thực người dùng (ID={})", userId);
                sendInternalServerErrorResponse(response);
                return; // Dừng filter chain ngay tại đây để bảo vệ hệ thống
            }

            if (userOpt.isPresent()) {
                User user = userOpt.get();

                // Kiểm tra trạng thái hoạt động: nếu tài khoản bị khóa, từ chối nạp quyền
                if (Boolean.TRUE.equals(user.getIsActive())) {
                    UserPrincipal principal = UserPrincipal.create(user);
                    UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                            principal, null, principal.getAuthorities());
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

                    SecurityContextHolder.getContext().setAuthentication(authentication);
                } else {
                    log.warn("Tài khoản ID={} đang bị khóa (is_active = false). Từ chối cấp quyền truy cập.", userId);
                    SecurityContextHolder.clearContext();
                }
            } else {
                log.warn("Không tìm thấy người dùng với ID={} từ JWT token.", userId);
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }

    /**
     * Ghi phản hồi lỗi 500 chuẩn định dạng ApiResponse trực tiếp vào
     * HttpServletResponse
     * khi CSDL gặp sự cố tại tầng Servlet Filter.
     */
    private void sendInternalServerErrorResponse(HttpServletResponse response) throws IOException {
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);

        ApiResponse<Void> apiResponse = ApiResponse.error(
                HttpServletResponse.SC_INTERNAL_SERVER_ERROR,
                "Đã có lỗi xảy ra trên hệ thống khi xác thực tài khoản. Vui lòng thử lại sau!");

        objectMapper.writeValue(response.getWriter(), apiResponse);
    }

    /**
     * Trích xuất JWT từ header Authorization dạng 'Bearer <token>'.
     */
    private String getJwtFromRequest(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }
        return null;
    }
}
