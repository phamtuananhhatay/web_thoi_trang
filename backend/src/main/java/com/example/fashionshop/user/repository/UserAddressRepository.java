package com.example.fashionshop.user.repository;

import com.example.fashionshop.user.entity.UserAddress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository thao tác với thực thể UserAddress trên bảng 'user_addresses'.
 */
@Repository
public interface UserAddressRepository extends JpaRepository<UserAddress, Long> {

    /**
     * Lấy danh sách địa chỉ của người dùng theo thứ tự: địa chỉ mặc định lên đầu, sau đó theo thời gian tạo mới nhất.
     */
    List<UserAddress> findByUserIdOrderByIsDefaultDescCreatedAtDesc(Long userId);

    /**
     * Tìm địa chỉ theo ID và User ID.
     * Quy tắc bảo mật cốt lõi: Ngăn chặn lỗi IDOR (Insecure Direct Object References) ngay từ tầng Repository.
     */
    Optional<UserAddress> findByIdAndUserId(Long id, Long userId);

    /**
     * Tìm địa chỉ mặc định hiện tại của người dùng.
     */
    Optional<UserAddress> findByUserIdAndIsDefaultTrue(Long userId);

    /**
     * Đếm tổng số địa chỉ của một người dùng.
     */
    long countByUserId(Long userId);

    /**
     * Hủy trạng thái mặc định của tất cả địa chỉ thuộc về một người dùng.
     * Sử dụng clearAutomatically = true để xóa persistence context, tránh tình trạng
     * lệch trạng thái giữa bộ nhớ đệm cấp 1 (Hibernate session) và cơ sở dữ liệu.
     * Lưu ý: Trong Service, cách an toàn và tự nhiên nhất là tìm địa chỉ mặc định cũ
     * qua findByUserIdAndIsDefaultTrue và đổi cờ trực tiếp trên Entity.
     */
    @Modifying(clearAutomatically = true)
    @Query("UPDATE UserAddress a SET a.isDefault = false WHERE a.user.id = :userId AND a.isDefault = true")
    int resetDefaultAddress(@Param("userId") Long userId);
}

