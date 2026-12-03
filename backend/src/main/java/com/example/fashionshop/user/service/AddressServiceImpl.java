package com.example.fashionshop.user.service;

import com.example.fashionshop.common.exception.AppException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import com.example.fashionshop.user.dto.AddressRequest;
import com.example.fashionshop.user.dto.AddressResponse;
import com.example.fashionshop.user.entity.User;
import com.example.fashionshop.user.entity.UserAddress;
import com.example.fashionshop.user.repository.UserAddressRepository;
import com.example.fashionshop.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Triển khai nghiệp vụ quản lý sổ địa chỉ giao hàng cá nhân của Khách hàng.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AddressServiceImpl implements AddressService {

    private final UserAddressRepository userAddressRepository;
    private final UserRepository userRepository;

    @Override
    @Transactional(readOnly = true)
    public AddressResponse getOwnedAddress(Long addressId, Long currentUserId) {
        return mapToAddressResponse(findAndVerifyOwnership(addressId, currentUserId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AddressResponse> getMyAddresses(Long currentUserId) {
        return userAddressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(currentUserId)
                .stream()
                .map(this::mapToAddressResponse)
                .toList();
    }

    @Override
    @Transactional
    public AddressResponse createAddress(Long currentUserId, AddressRequest request) {
        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại"));

        long addressCount = userAddressRepository.countByUserId(currentUserId);
        // Tự động gán làm mặc định nếu đây là địa chỉ đầu tiên hoặc request yêu cầu
        boolean shouldBeDefault = (addressCount == 0) || Boolean.TRUE.equals(request.getIsDefault());

        if (shouldBeDefault && addressCount > 0) {
            userAddressRepository.resetDefaultAddress(currentUserId);
        }

        UserAddress address = UserAddress.builder()
                .user(user)
                .receiverName(request.getReceiverName().trim())
                .receiverPhone(request.getReceiverPhone().trim())
                .province(request.getProvince().trim())
                .district(request.getDistrict().trim())
                .ward(request.getWard().trim())
                .streetAddress(request.getStreetAddress().trim())
                .isDefault(shouldBeDefault)
                .build();

        UserAddress savedAddress = userAddressRepository.save(address);
        log.info("Tạo địa chỉ mới thành công: addressId={}, userId={}, isDefault={}",
                savedAddress.getId(), currentUserId, shouldBeDefault);

        return mapToAddressResponse(savedAddress);
    }

    @Override
    @Transactional
    public AddressResponse updateAddress(Long addressId, Long currentUserId, AddressRequest request) {
        UserAddress address = findAndVerifyOwnership(addressId, currentUserId);

        boolean willBeDefault = Boolean.TRUE.equals(request.getIsDefault());
        if (willBeDefault && !Boolean.TRUE.equals(address.getIsDefault())) {
            userAddressRepository.resetDefaultAddress(currentUserId);
            address.setIsDefault(true);
        } else if (!willBeDefault) {
            address.setIsDefault(false);
        }

        address.setReceiverName(request.getReceiverName().trim());
        address.setReceiverPhone(request.getReceiverPhone().trim());
        address.setProvince(request.getProvince().trim());
        address.setDistrict(request.getDistrict().trim());
        address.setWard(request.getWard().trim());
        address.setStreetAddress(request.getStreetAddress().trim());

        UserAddress updatedAddress = userAddressRepository.save(address);
        log.info("Cập nhật địa chỉ thành công: addressId={}, userId={}", addressId, currentUserId);

        return mapToAddressResponse(updatedAddress);
    }

    @Override
    @Transactional
    public void deleteAddress(Long addressId, Long currentUserId) {
        UserAddress address = findAndVerifyOwnership(addressId, currentUserId);

        userAddressRepository.delete(address);
        log.info("Xóa địa chỉ thành công: addressId={}, userId={}", addressId, currentUserId);
    }

    @Override
    @Transactional
    public AddressResponse setDefaultAddress(Long addressId, Long currentUserId) {
        UserAddress address = findAndVerifyOwnership(addressId, currentUserId);

        // Trong cùng một transaction: reset địa chỉ mặc định cũ và gán địa chỉ mới
        userAddressRepository.resetDefaultAddress(currentUserId);
        address.setIsDefault(true);

        UserAddress updatedAddress = userAddressRepository.save(address);
        log.info("Đặt địa chỉ mặc định thành công: addressId={}, userId={}", addressId, currentUserId);

        return mapToAddressResponse(updatedAddress);
    }

    /**
     * Tra cứu địa chỉ và xác thực quyền sở hữu để phòng chống triệt để lỗ hổng IDOR.
     * Quy tắc an ninh:
     * - Địa chỉ không tồn tại -> Trả về 404 Not Found.
     * - Địa chỉ tồn tại nhưng thuộc tài khoản khác -> Trả về 403 Forbidden.
     */
    private UserAddress findAndVerifyOwnership(Long addressId, Long currentUserId) {
        UserAddress address = userAddressRepository.findById(addressId)
                .orElseThrow(() -> new ResourceNotFoundException("Địa chỉ không tồn tại"));

        if (!address.getUser().getId().equals(currentUserId)) {
            log.warn("Cố gắng thao tác trái phép trên địa chỉ người khác: addressId={}, ownerId={}, requesterId={}",
                    addressId, address.getUser().getId(), currentUserId);
            throw new AppException(HttpStatus.FORBIDDEN, "Bạn không có quyền thao tác trên địa chỉ này");
        }

        return address;
    }

    private AddressResponse mapToAddressResponse(UserAddress address) {
        return AddressResponse.builder()
                .id(address.getId())
                .receiverName(address.getReceiverName())
                .receiverPhone(address.getReceiverPhone())
                .province(address.getProvince())
                .district(address.getDistrict())
                .ward(address.getWard())
                .streetAddress(address.getStreetAddress())
                .isDefault(address.getIsDefault())
                .createdAt(address.getCreatedAt())
                .updatedAt(address.getUpdatedAt())
                .build();
    }
}

