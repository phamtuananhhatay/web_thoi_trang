package com.example.fashionshop.catalog.repository;

import com.example.fashionshop.catalog.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    List<Category> findByActiveTrueOrderByIdAsc();

    boolean existsByParentId(Long parentId);
}
