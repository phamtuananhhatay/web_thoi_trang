package com.example.fashionshop.user.service;

import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.user.dto.CustomerResponse;
import com.example.fashionshop.user.entity.Role;
import com.example.fashionshop.user.entity.User;
import com.example.fashionshop.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class CustomerAccountService {
    private final UserRepository users;

    public PagedResponse<CustomerResponse> list(String keyword, int page, int size) {
        validatePage(page, size);
        String text = keyword == null ? "" : keyword.trim().toLowerCase(Locale.ROOT);
        String pattern = "%" + text.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
        var result = users.searchCustomers(Role.CUSTOMER, pattern,
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id")));
        return PagedResponse.from(result, result.getContent().stream().map(this::response).toList());
    }

    public CustomerResponse get(long id) { return response(customer(id)); }

    @Transactional
    public CustomerResponse setActive(long id, boolean active) {
        // Update only status/time: a concurrent profile edit must not be overwritten.
        users.updateCustomerActive(id, Role.CUSTOMER, active, java.time.Instant.now());
        return get(id);
    }

    public static void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 50)
            throw new BadRequestException("Trang phải không âm và kích thước trang phải từ 1 đến 50");
    }

    private User customer(long id) {
        return users.findByIdAndRole(id, Role.CUSTOMER)
                .orElseThrow(() -> new ResourceNotFoundException("Khách hàng không tồn tại"));
    }

    private CustomerResponse response(User user) {
        return new CustomerResponse(user.getId(), user.getFullName(), user.getEmail(), user.getPhone(),
                user.getIsActive(), user.getCreatedAt(), user.getUpdatedAt());
    }
}
