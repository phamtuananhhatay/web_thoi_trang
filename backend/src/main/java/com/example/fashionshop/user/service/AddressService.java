package com.example.fashionshop.user.service;

import com.example.fashionshop.user.dto.AddressRequest;
import com.example.fashionshop.user.dto.AddressResponse;

import java.util.List;

/**
 * Giao diện dịch vụ quản lý sổ địa chỉ giao hàng của người dùng.
 */
public interface AddressService {

    /** Đọc địa chỉ đã kiểm quyền sở hữu để chụp thông tin giao hàng khi checkout. */
    AddressResponse getOwnedAddress(Long addressId, Long currentUserId);

    /**
     * Lấy toàn bộ danh sách địa chỉ giao hàng của người dùng hiện tại (ưu tiên địa chỉ mặc định).
     *
     * @param currentUserId ID người dùng đang đăng nhập.
     * @return Danh sách địa chỉ giao hàng.
     */
    List<AddressResponse> getMyAddresses(Long currentUserId);

    /**
     * Tạo mới một địa chỉ giao hàng cho người dùng hiện tại.
     *
     * @param currentUserId ID người dùng đang đăng nhập.
     * @param request       Dữ liệu địa chỉ mới.
     * @return Thông tin địa chỉ vừa tạo.
     */
    AddressResponse createAddress(Long currentUserId, AddressRequest request);

    /**
     * Cập nhật thông tin địa chỉ giao hàng (yêu cầu đúng chủ sở hữu, chống IDOR).
     *
     * @param addressId     ID địa chỉ cần cập nhật.
     * @param currentUserId ID người dùng đang đăng nhập.
     * @param request       Dữ liệu cập nhật.
     * @return Thông tin địa chỉ sau khi cập nhật.
     */
    AddressResponse updateAddress(Long addressId, Long currentUserId, AddressRequest request);

    /**
     * Xóa một địa chỉ khỏi sổ địa chỉ (yêu cầu đúng chủ sở hữu, chống IDOR).
     *
     * @param addressId     ID địa chỉ cần xóa.
     * @param currentUserId ID người dùng đang đăng nhập.
     */
    void deleteAddress(Long addressId, Long currentUserId);

    /**
     * Đặt một địa chỉ làm địa chỉ giao hàng mặc định (yêu cầu đúng chủ sở hữu, chống IDOR).
     *
     * @param addressId     ID địa chỉ cần đặt làm mặc định.
     * @param currentUserId ID người dùng đang đăng nhập.
     * @return Thông tin địa chỉ sau khi đặt mặc định.
     */
    AddressResponse setDefaultAddress(Long addressId, Long currentUserId);
}

