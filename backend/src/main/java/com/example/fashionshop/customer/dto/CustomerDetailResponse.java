package com.example.fashionshop.customer.dto;

import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.order.dto.OrderResponse;
import com.example.fashionshop.user.dto.AddressResponse;
import com.example.fashionshop.user.dto.CustomerResponse;
import java.util.List;

public record CustomerDetailResponse(CustomerResponse profile, List<AddressResponse> addresses,
                                     PagedResponse<OrderResponse> orders) { }
