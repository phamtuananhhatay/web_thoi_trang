package com.example.fashionshop.user.service;

import com.example.fashionshop.common.dto.PagedResponse;
import com.example.fashionshop.user.dto.CreateStaffRequest;
import com.example.fashionshop.user.dto.StaffResponse;
import com.example.fashionshop.user.dto.UpdateStaffStatusRequest;

/**
 * Giao diện dịch vụ quản lý nhân sự dành cho Quản trị viên (Admin).
 */
public interface StaffService {

    /**
     * Lấy danh sách nhân viên có tìm kiếm và phân trang (chỉ trả về tài khoản có role STAFF).
     *
     * @param keyword Từ khóa tìm kiếm (theo tên, email, sđt), có thể để null hoặc rỗng.
     * @param page    Số trang (0-indexed).
     * @param size    Kích thước trang (tối đa 50).
     * @param sortBy  Trường sắp xếp.
     * @param sortDir Hướng sắp xếp (asc hoặc desc).
     * @return Trang kết quả chứa danh sách nhân viên.
     */
    PagedResponse<StaffResponse> getStaffList(String keyword, int page, int size, String sortBy, String sortDir);

    /**
     * Khởi tạo tài khoản nhân viên mới (cố định role STAFF, mật khẩu băm BCrypt).
     *
     * @param request Dữ liệu yêu cầu tạo nhân viên.
     * @return Thông tin nhân viên vừa tạo.
     */
    StaffResponse createStaff(CreateStaffRequest request);

    /**
     * Cập nhật trạng thái hoạt động (khóa/mở khóa) của tài khoản nhân viên.
     *
     * @param targetStaffId  ID tài khoản nhân viên cần cập nhật.
     * @param request        Trạng thái hoạt động mới.
     * @param currentAdminId ID của Quản trị viên đang thực hiện thao tác (chống tự khóa).
     * @return Thông tin nhân viên sau khi cập nhật.
     */
    StaffResponse updateStaffStatus(Long targetStaffId, UpdateStaffStatusRequest request, Long currentAdminId);
}

