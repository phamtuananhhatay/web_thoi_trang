package com.example.fashionshop.tryon.provider;

import com.example.fashionshop.common.exception.AppException;
import com.example.fashionshop.tryon.config.TryOnAvailability;
import com.example.fashionshop.tryon.config.TryOnProperties;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.apache.hc.client5.http.classic.methods.HttpPost;
import org.apache.hc.client5.http.DnsResolver;
import org.apache.hc.client5.http.SystemDefaultDnsResolver;
import org.apache.hc.client5.http.config.ConnectionConfig;
import org.apache.hc.client5.http.config.RequestConfig;
import org.apache.hc.client5.http.config.TlsConfig;
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManagerBuilder;
import org.apache.hc.core5.http.ClassicHttpRequest;
import org.apache.hc.core5.util.Timeout;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.*;
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.net.URI;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Duration;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/** Direct OpenAI only. No configurable external URL, automatic retry, redirect or fallback. */
@Component
@Slf4j
public class OpenAiTryOnProvider implements TryOnProvider {
    static final int MAX_RESPONSE_BYTES = 16 * 1024 * 1024;
    private static final String PROMPT = "Ảnh thứ nhất là người, ảnh thứ hai là chiếc áo cần thử. "
            + "Tạo ảnh người ở ảnh thứ nhất mặc chiếc áo từ ảnh thứ hai. Giữ tối đa khuôn mặt, tóc, "
            + "màu da, dáng người, tư thế, nền và ánh sáng ban đầu. Giữ màu, họa tiết và chi tiết áo; "
            + "thay vùng áo tự nhiên theo tư thế. Không thêm người, chữ hay phụ kiện. "
            + "Kết quả chỉ để tham khảo ngoại hình, không thay đổi cơ thể để mô phỏng size.";
    private final TryOnProperties properties;
    private final TryOnOutputValidator outputValidator;
    private final ObjectMapper mapper;
    private final URI endpoint;
    private final Duration deadline;
    private final CloseableHttpClient httpClient;
    private final ThreadLocal<Long> callDeadline = new ThreadLocal<>();
    // Native DNS may ignore interruption. Bound active/pending lookups; never queue images here.
    private final java.util.concurrent.ThreadPoolExecutor dns = new java.util.concurrent.ThreadPoolExecutor(
            1, 1, 0, TimeUnit.MILLISECONDS, new java.util.concurrent.ArrayBlockingQueue<>(1), runnable -> {
        Thread thread = new Thread(runnable, "tryon-dns");
        thread.setDaemon(true);
        return thread;
    }, new java.util.concurrent.ThreadPoolExecutor.AbortPolicy());
    private final ScheduledExecutorService deadlines = Executors.newSingleThreadScheduledExecutor(runnable -> {
        Thread thread = new Thread(runnable, "tryon-http-deadline");
        thread.setDaemon(true);
        return thread;
    });

    @Autowired
    public OpenAiTryOnProvider(TryOnProperties properties, TryOnOutputValidator validator, ObjectMapper mapper) {
        this(properties, validator, mapper, TryOnProperties.IMAGE_EDIT_ENDPOINT,
                Duration.ofSeconds(properties.getProviderTimeoutSeconds()));
    }

    // Package-private seam for loopback HTTP tests; not exposed through application configuration.
    OpenAiTryOnProvider(TryOnProperties properties, TryOnOutputValidator validator, ObjectMapper mapper,
                        URI endpoint, Duration deadline) {
        this(properties, validator, mapper, endpoint, deadline, SystemDefaultDnsResolver.INSTANCE);
    }

    OpenAiTryOnProvider(TryOnProperties properties, TryOnOutputValidator validator, ObjectMapper mapper,
                        URI endpoint, Duration deadline, DnsResolver resolver) {
        this.properties = properties;
        this.outputValidator = validator;
        this.mapper = mapper;
        this.endpoint = endpoint;
        this.deadline = deadline;
        var connections = PoolingHttpClientConnectionManagerBuilder.create()
                .setDnsResolver(boundedDns(resolver))
                .setMaxConnTotal(1).setMaxConnPerRoute(1)
                .setDefaultConnectionConfig(ConnectionConfig.custom()
                        .setConnectTimeout(Timeout.ofSeconds(10))
                        .setSocketTimeout(Timeout.ofMilliseconds(deadline.toMillis())).build())
                .setDefaultTlsConfig(TlsConfig.custom().setHandshakeTimeout(Timeout.ofSeconds(10)).build())
                .build();
        httpClient = HttpClients.custom().setConnectionManager(connections)
                .disableAutomaticRetries().disableRedirectHandling().disableCookieManagement()
                .disableAuthCaching().disableContentCompression()
                .setDefaultRequestConfig(RequestConfig.custom()
                        .setConnectionRequestTimeout(Timeout.ofSeconds(10))
                        .setResponseTimeout(Timeout.ofMilliseconds(deadline.toMillis())).build())
                .build();
    }

    @Override
    public GeneratedImage generate(ImageInput person, ImageInput garment) {
        new TryOnAvailability(properties).requireReady();
        var parts = new LinkedMultiValueMap<String, Object>();
        parts.add("image[]", imagePart(person));
        parts.add("image[]", imagePart(garment));
        parts.add("model", properties.getModel());
        parts.add("prompt", PROMPT);
        parts.add("n", Integer.toString(TryOnProperties.OUTPUT_COUNT));
        parts.add("size", TryOnProperties.IMAGE_SIZE);
        parts.add("quality", TryOnProperties.QUALITY);
        parts.add("output_format", TryOnProperties.OUTPUT_FORMAT);
        var post = new HttpPost(endpoint);
        callDeadline.set(System.nanoTime() + deadline.toNanos());
        var timedOut = new AtomicBoolean();
        var timer = deadlines.schedule(() -> {
            timedOut.set(true);
            post.cancel();
        }, deadline.toMillis(), TimeUnit.MILLISECONDS);
        var factory = new HttpComponentsClientHttpRequestFactory(httpClient) {
            @Override protected ClassicHttpRequest createHttpUriRequest(HttpMethod method, URI uri) {
                return post;
            }
        };
        try {
            GeneratedImage result = RestClient.builder().requestFactory(factory).build().post().uri(endpoint)
                    .headers(headers -> headers.setBearerAuth(properties.getApiKey()))
                    .contentType(MediaType.MULTIPART_FORM_DATA).body(parts)
                    .exchange((request, response) -> {
                        try {
                            if (response.getHeaders().getContentLength() > MAX_RESPONSE_BYTES) {
                                throw TryOnOutputValidator.invalid();
                            }
                            byte[] body = response.getBody().readNBytes(MAX_RESPONSE_BYTES + 1);
                            if (body.length > MAX_RESPONSE_BYTES) throw TryOnOutputValidator.invalid();
                            JsonNode json;
                            try {
                                json = mapper.reader().with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
                                        .readTree(body);
                            } catch (Exception exception) {
                                throw TryOnOutputValidator.invalid();
                            }
                            if (!response.getStatusCode().is2xxSuccessful()) {
                                throw providerError(response.getStatusCode().value(), json);
                            }
                            if (json == null || !json.path("data").isArray() || json.path("data").size() != 1
                                    || !json.path("data").get(0).path("b64_json").isTextual()) {
                                throw TryOnOutputValidator.invalid();
                            }
                            String image = outputValidator.validate(json.path("data").get(0).path("b64_json").textValue());
                            return new GeneratedImage(image, tokens(json.path("usage").path("input_tokens")),
                                    tokens(json.path("usage").path("output_tokens")));
                        } finally {
                            // Abort rather than allow response.close() to drain an oversized/slow body.
                            post.cancel();
                        }
                    });
            if (timedOut.get()) throw timeout();
            return result;
        } catch (AppException exception) {
            if (timedOut.get()) throw timeout();
            throw exception;
        } catch (ResourceAccessException exception) {
            if (timedOut.get() || System.nanoTime() >= callDeadline.get()) throw timeout();
            if (connectionNotEstablished(exception)) {
                throw new AppException(HttpStatus.SERVICE_UNAVAILABLE,
                        "Chưa kết nối được đến dịch vụ AI. Không tự gửi lại; vui lòng thử sau.");
            }
            if (isTimeout(exception)) throw timeout();
            throw new AppException(HttpStatus.BAD_GATEWAY,
                    "Không nhận được kết quả từ dịch vụ AI. Không tự gửi lại; vui lòng kiểm tra trước lượt tiếp theo.");
        } finally {
            callDeadline.remove();
            timer.cancel(false);
            post.cancel();
        }
    }

    private DnsResolver boundedDns(DnsResolver delegate) {
        return new DnsResolver() {
            @Override public InetAddress[] resolve(String host) throws UnknownHostException {
                java.util.concurrent.Future<InetAddress[]> lookup = null;
                try {
                    Long end = callDeadline.get();
                    long remaining = end == null ? TimeUnit.SECONDS.toNanos(10) : end - System.nanoTime();
                    if (remaining <= 0) throw new java.util.concurrent.TimeoutException();
                    lookup = dns.submit(() -> delegate.resolve(host));
                    return lookup.get(Math.min(remaining, TimeUnit.SECONDS.toNanos(10)), TimeUnit.NANOSECONDS);
                } catch (Exception exception) {
                    if (exception instanceof InterruptedException) Thread.currentThread().interrupt();
                    var failure = new UnknownHostException("Try-on DNS unavailable");
                    failure.initCause(exception);
                    throw failure;
                } finally {
                    if (lookup != null) {
                        lookup.cancel(true);
                        dns.remove((Runnable) lookup);
                    }
                }
            }
            @Override public String resolveCanonicalHostname(String host) { return host; }
        };
    }

    private static HttpEntity<org.springframework.core.io.Resource> imagePart(ImageInput input) {
        var headers = new HttpHeaders();
        headers.setContentType(input.mediaType());
        return new HttpEntity<>(input.resource(), headers);
    }

    private static Long tokens(JsonNode node) {
        return node.isIntegralNumber() && node.canConvertToLong() && node.longValue() >= 0 ? node.longValue() : null;
    }

    private static AppException providerError(int status, JsonNode json) {
        String code = json == null ? "" : json.path("error").path("code").asText("");
        String category = switch (code) {
            case "content_policy_violation", "moderation_blocked" -> "content_rejected";
            case "insufficient_quota" -> "provider_quota";
            default -> "provider_error";
        };
        log.warn("tryon_provider status={} category={}", status, category);
        if (code.equals("content_policy_violation") || code.equals("moderation_blocked")) {
            return new AppException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Dịch vụ AI từ chối nội dung ảnh. Vui lòng chọn ảnh phù hợp khác.");
        }
        if ((status == 429 && !code.equals("insufficient_quota")) || status == 503) {
            return new AppException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Dịch vụ AI hiện chưa sẵn sàng. Không tự gửi lại; vui lòng thử sau.");
        }
        return new AppException(HttpStatus.BAD_GATEWAY,
                "Dịch vụ AI chưa xử lý được yêu cầu. Vui lòng liên hệ người vận hành trước lượt tiếp theo.");
    }

    private static boolean isTimeout(Throwable exception) {
        for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
            if (cause instanceof java.net.SocketTimeoutException
                    || cause instanceof java.util.concurrent.TimeoutException) return true;
        }
        return false;
    }

    private static boolean connectionNotEstablished(Throwable exception) {
        for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
            if (cause instanceof UnknownHostException || cause instanceof java.net.ConnectException
                    || cause instanceof org.apache.hc.client5.http.ConnectTimeoutException) return true;
        }
        return false;
    }

    private static AppException timeout() {
        return new AppException(HttpStatus.GATEWAY_TIMEOUT,
                "Đã hết thời gian chờ AI; kết quả chưa xác định và yêu cầu có thể đã phát sinh phí. Không tự gửi lại.");
    }

    @PreDestroy
    public void close() {
        deadlines.shutdownNow();
        dns.shutdownNow();
        try { httpClient.close(); } catch (java.io.IOException ignored) { /* No payload/secret logging. */ }
    }
}
