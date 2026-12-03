package com.example.fashionshop.catalog.service;

import com.example.fashionshop.catalog.dto.BrandRequest;
import com.example.fashionshop.catalog.dto.BrandResponse;
import com.example.fashionshop.catalog.dto.CategoryRequest;
import com.example.fashionshop.catalog.dto.CategoryResponse;
import com.example.fashionshop.catalog.entity.Brand;
import com.example.fashionshop.catalog.entity.Category;
import com.example.fashionshop.catalog.repository.BrandRepository;
import com.example.fashionshop.catalog.repository.CategoryRepository;
import com.example.fashionshop.common.exception.BadRequestException;
import com.example.fashionshop.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CategoryBrandService {

    private final CategoryRepository categories;
    private final BrandRepository brands;
    private final JdbcTemplate jdbc;

    @Transactional(readOnly = true)
    public List<CategoryResponse> listAdminCategories() {
        return categories.findAll(org.springframework.data.domain.Sort.by("id")).stream()
                .map(category -> categoryResponse(category, List.of())).toList();
    }

    @Transactional(readOnly = true)
    public List<BrandResponse> listAdminBrands() {
        return brands.findAll(org.springframework.data.domain.Sort.by("id")).stream()
                .map(CategoryBrandService::brandResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> listPublicCategories() {
        List<Category> active = categories.findByActiveTrueOrderByIdAsc();
        Map<Long, List<Category>> children = active.stream().filter(category -> category.getParentId() != null)
                .collect(Collectors.groupingBy(Category::getParentId));
        return active.stream().filter(category -> category.getParentId() == null)
                .map(root -> categoryResponse(root, children.getOrDefault(root.getId(), List.of())
                        .stream().map(child -> categoryResponse(child, List.of())).toList()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BrandResponse> listPublicBrands() {
        return brands.findByActiveTrueOrderByIdAsc().stream().map(CategoryBrandService::brandResponse).toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CategoryResponse createCategory(CategoryRequest request) {
        lockCategoryTree();
        return saveCategory(new Category(), request);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CategoryResponse updateCategory(long id, CategoryRequest request) {
        lockCategoryTree();
        return saveCategory(findCategory(id), request);
    }

    private void lockCategoryTree() {
        // Lấy khóa trước khi đọc cây để yêu cầu chờ nhìn thấy thay đổi đã commit.
        jdbc.execute("LOCK TABLE categories IN SHARE ROW EXCLUSIVE MODE");
    }

    private CategoryResponse saveCategory(Category category, CategoryRequest request) {
        Long parentId = request.parentId();
        if (parentId != null) {
            if (Objects.equals(parentId, category.getId())) {
                throw new BadRequestException("Danh mục không thể là cha của chính nó");
            }
            Category parent = findCategory(parentId);
            if (parent.getParentId() != null
                    || (category.getId() != null && categories.existsByParentId(category.getId()))) {
                throw new BadRequestException("Cây danh mục chỉ được có hai cấp");
            }
        }
        category.setParentId(parentId);
        category.setName(request.name().strip());
        category.setSlug(request.slug());
        if (request.active() != null) {
            category.setActive(request.active());
        }
        return categoryResponse(categories.saveAndFlush(category), List.of());
    }

    private Category findCategory(long id) {
        return categories.findById(id).orElseThrow(() -> new ResourceNotFoundException("danh mục", "id", id));
    }

    @Transactional
    public BrandResponse createBrand(BrandRequest request) {
        return saveBrand(new Brand(), request);
    }

    @Transactional
    public BrandResponse updateBrand(long id, BrandRequest request) {
        Brand brand = brands.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("thương hiệu", "id", id));
        return saveBrand(brand, request);
    }

    private BrandResponse saveBrand(Brand brand, BrandRequest request) {
        brand.setName(request.name().strip());
        if (request.active() != null) {
            brand.setActive(request.active());
        }
        return brandResponse(brands.saveAndFlush(brand));
    }

    private static CategoryResponse categoryResponse(Category category, List<CategoryResponse> children) {
        return new CategoryResponse(category.getId(), category.getParentId(), category.getName(),
                category.getSlug(), category.isActive(), children);
    }

    private static BrandResponse brandResponse(Brand brand) {
        return new BrandResponse(brand.getId(), brand.getName(), brand.isActive());
    }
}
