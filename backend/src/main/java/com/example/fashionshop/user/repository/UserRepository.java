package com.example.fashionshop.user.repository;

import com.example.fashionshop.user.entity.Role;
import com.example.fashionshop.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * Repository thao tác với thực thể User trên bảng 'users'.
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByIdAndRole(Long id, Role role);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        UPDATE User u SET u.isActive = :active, u.updatedAt = :now
        WHERE u.id = :id AND u.role = :role AND u.isActive <> :active
        """)
    int updateCustomerActive(@Param("id") long id, @Param("role") Role role,
                             @Param("active") boolean active, @Param("now") java.time.Instant now);

    @Query("""
        SELECT u FROM User u WHERE u.role = :role AND
        (lower(u.fullName) LIKE :pattern ESCAPE '!' OR lower(u.email) LIKE :pattern ESCAPE '!'
         OR lower(u.phone) LIKE :pattern ESCAPE '!')
        """)
    Page<User> searchCustomers(@Param("role") Role role, @Param("pattern") String pattern, Pageable pageable);

    /**
     * Tìm người dùng theo email chính xác (sau khi đã chuẩn hóa chữ thường).
     */
    Optional<User> findByEmail(String email);

    /**
     * Tìm người dùng theo email không phân biệt hoa thường.
     */
    Optional<User> findByEmailIgnoreCase(String email);

    /**
     * Kiểm tra sự tồn tại của email (không phân biệt hoa thường).
     */
    boolean existsByEmailIgnoreCase(String email);

    /**
     * Kiểm tra sự tồn tại của số điện thoại.
     */
    boolean existsByPhone(String phone);

    /**
     * Kiểm tra sự tồn tại của số điện thoại ngoại trừ người dùng hiện tại (dùng khi cập nhật hồ sơ).
     */
    boolean existsByPhoneAndIdNot(String phone, Long id);

    /**
     * Lấy danh sách người dùng theo vai trò (Role), hỗ trợ phân trang.
     */
    Page<User> findByRole(Role role, Pageable pageable);

    /**
     * Tìm kiếm nhân sự theo role STAFF kết hợp từ khóa (họ tên, email, số điện thoại).
     */
    @Query("""
        SELECT u FROM User u 
        WHERE u.role = :role 
          AND (:keyword IS NULL OR :keyword = '' 
               OR lower(u.fullName) LIKE lower(concat('%', :keyword, '%')) 
               OR lower(u.email) LIKE lower(concat('%', :keyword, '%'))
               OR (:keyword IS NOT NULL AND u.phone LIKE concat('%', :keyword, '%')))
    """)
    Page<User> searchStaff(@Param("role") Role role, @Param("keyword") String keyword, Pageable pageable);
}

