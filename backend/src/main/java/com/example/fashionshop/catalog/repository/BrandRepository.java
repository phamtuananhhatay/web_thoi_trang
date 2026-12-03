package com.example.fashionshop.catalog.repository;

import com.example.fashionshop.catalog.entity.Brand;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BrandRepository extends JpaRepository<Brand, Long> {
    List<Brand> findByActiveTrueOrderByIdAsc();
}
