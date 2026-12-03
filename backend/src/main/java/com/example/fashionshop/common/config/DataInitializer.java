package com.example.fashionshop.common.config;

import com.example.fashionshop.catalog.seed.DemoCatalogSeeder;
import com.example.fashionshop.user.entity.Role;
import com.example.fashionshop.user.entity.User;
import com.example.fashionshop.user.entity.UserAddress;
import com.example.fashionshop.user.repository.UserAddressRepository;
import com.example.fashionshop.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

/**
 * Component nạp dữ liệu tài khoản và địa chỉ mẫu ban đầu cho môi trường dev và demo.
 * Sử dụng JPA Repository đồng bộ với kiến trúc thực thể của hệ thống.
 * Tuyệt đối không nạp mật khẩu băm hay tài khoản vào Flyway migration script
 * để bảo vệ an toàn thông tin theo chuẩn thiết kế.
 */
@Slf4j
@Component
@Profile("(dev | demo) & !perf")
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final UserAddressRepository userAddressRepository;
    private final PasswordEncoder passwordEncoder;
    private final JdbcTemplate jdbcTemplate;
    private final DemoCatalogSeeder catalog;
    private final Environment environment;

    @Override
    @Transactional
    public void run(String... args) {
        log.info(">>> Đang kích hoạt DataInitializer (Profile dev/demo)...");
        jdbcTemplate.execute("SELECT pg_advisory_xact_lock(5005, 13)");

        initUserIfNotExist("admin@fashionshop.com", "0901234567", environment.getProperty("APP_DEMO_ADMIN_PASSWORD", "Admin@123456"), "Quản trị viên Hệ thống", Role.ADMIN);
        User staff = initUserIfNotExist("staff@fashionshop.com", "0902345678", environment.getProperty("APP_DEMO_STAFF_PASSWORD", "Staff@123456"), "Nhân viên Vận hành", Role.STAFF);
        User customer = initUserIfNotExist("customer@fashionshop.com", "0903456789", environment.getProperty("APP_DEMO_CUSTOMER_PASSWORD", "Customer@123456"), "Nguyễn Văn Khách", Role.CUSTOMER);

        if (customer != null) {
            initCustomerCartAndAddress(customer);
        }
        userRepository.flush();
        catalog.seed(staff.getId());
        if (environment.acceptsProfiles(Profiles.of("phase6-demo"))) {
            User customerB = initUserIfNotExist("customer.b@fashionshop.com", "0904567890",
                    "CustomerB@123456", "Trần Thị Khách B", Role.CUSTOMER);
            initCustomerCartAndAddress(customerB);
            userRepository.flush();
            catalog.seedPhase6(staff.getId());
        }

        log.info("============================================================================");
        log.info(" [DataInitializer] Dữ liệu tài khoản mẫu đã sẵn sàng:");
        log.info("  Các tài khoản demo đã sẵn sàng; mật khẩu không được ghi vào log.");
        log.info("============================================================================");
    }

    /**
     * Nạp tài khoản người dùng nếu chưa tồn tại trong CSDL (Idempotent).
     * Mật khẩu được băm an toàn bằng BCrypt qua PasswordEncoder.
     */
    private User initUserIfNotExist(String email, String phone, String rawPassword, String fullName, Role role) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmailIgnoreCase(normalizedEmail).orElseGet(() -> {
            User newUser = User.builder()
                    .email(normalizedEmail)
                    .phone(phone.trim())
                    .passwordHash(passwordEncoder.encode(rawPassword))
                    .fullName(fullName.trim())
                    .role(role)
                    .isActive(true)
                    .build();
            User saved = userRepository.save(newUser);
            log.info("Đã tạo mới tài khoản mẫu [{}]: email='{}', id={}", role, normalizedEmail, saved.getId());
            return saved;
        });
    }

    /**
     * Nạp giỏ hàng và địa chỉ giao hàng mặc định cho khách hàng mẫu bằng JPA Repository.
     */
    private void initCustomerCartAndAddress(User customer) {
        // 1. Tạo giỏ hàng nếu chưa có (dùng JdbcTemplate tạm thời vì Module Cart thuộc Phase 6)
        String cartCountSql = "SELECT COUNT(*) FROM carts WHERE user_id = ?";
        Integer cartCount = jdbcTemplate.queryForObject(cartCountSql, Integer.class, customer.getId());

        if (cartCount == null || cartCount == 0) {
            String insertCartSql = "INSERT INTO carts (user_id, created_at, updated_at) VALUES (?, NOW(), NOW())";
            jdbcTemplate.update(insertCartSql, customer.getId());
            log.info("Đã tạo giỏ hàng ban đầu cho khách hàng id={}", customer.getId());
        }

        // 2. Tạo địa chỉ nhận hàng mặc định nếu chưa có bằng UserAddressRepository
        if (userAddressRepository.countByUserId(customer.getId()) == 0) {
            UserAddress defaultAddress = UserAddress.builder()
                    .user(customer)
                    .receiverName(customer.getFullName())
                    .receiverPhone(customer.getPhone())
                    .province("Hà Nội")
                    .district("Cầu Giấy")
                    .ward("Dịch Vọng Hậu")
                    .streetAddress("Số 1 Đại Cồ Việt")
                    .isDefault(true)
                    .build();

            userAddressRepository.save(defaultAddress);
            log.info("Đã tạo sổ địa chỉ mặc định bằng JPA cho khách hàng id={}", customer.getId());
        }
    }
}
