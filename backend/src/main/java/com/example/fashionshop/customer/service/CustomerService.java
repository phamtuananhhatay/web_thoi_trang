package com.example.fashionshop.customer.service;

import com.example.fashionshop.customer.dto.CustomerDetailResponse;
import com.example.fashionshop.order.dto.OrderFilter;
import com.example.fashionshop.order.service.OrderReadService;
import com.example.fashionshop.user.service.AddressService;
import com.example.fashionshop.user.service.CustomerAccountService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CustomerService {
    private final CustomerAccountService accounts;
    private final AddressService addresses;
    private final OrderReadService orders;

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public CustomerDetailResponse detail(long id, int page, int size) {
        CustomerAccountService.validatePage(page, size);
        var profile = accounts.get(id);
        return new CustomerDetailResponse(profile, addresses.getMyAddresses(id),
                orders.myOrders(id, new OrderFilter(null, null, null, null, null, page, size)));
    }
}
