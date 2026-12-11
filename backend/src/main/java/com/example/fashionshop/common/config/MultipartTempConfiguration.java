package com.example.fashionshop.common.config;

import jakarta.annotation.PreDestroy;
import jakarta.servlet.MultipartConfigElement;
import org.springframework.boot.autoconfigure.web.servlet.MultipartProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.Comparator;

/** Servlet deletes parts per request. Each process owns a private directory for shutdown cleanup. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(MultipartProperties.class)
public class MultipartTempConfiguration {
    private Path ownedDirectory;

    @Bean
    public MultipartConfigElement multipartConfigElement(MultipartProperties properties) throws IOException {
        Path base = Path.of(properties.getLocation()).toAbsolutePath().normalize();
        Files.createDirectories(base);
        if (!Files.isDirectory(base, LinkOption.NOFOLLOW_LINKS)) {
            throw new IOException("Multipart temp base must be a directory, not a symlink");
        }
        try {
            ownedDirectory = Files.createTempDirectory(base, "servlet-", PosixFilePermissions.asFileAttribute(
                    PosixFilePermissions.fromString("rwx------")));
        } catch (UnsupportedOperationException exception) {
            ownedDirectory = Files.createTempDirectory(base, "servlet-");
        }
        MultipartConfigElement configured = properties.createMultipartConfig();
        return new MultipartConfigElement(ownedDirectory.toString(), configured.getMaxFileSize(),
                configured.getMaxRequestSize(), configured.getFileSizeThreshold());
    }

    @PreDestroy
    public void cleanup() throws IOException {
        // Only this freshly created directory; Files.walk does not follow symlinks.
        if (ownedDirectory == null || !Files.exists(ownedDirectory, LinkOption.NOFOLLOW_LINKS)) return;
        try (var paths = Files.walk(ownedDirectory)) {
            for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) Files.deleteIfExists(path);
        }
    }
}
