package com.example.fashionshop.catalog.repository;

import com.example.fashionshop.catalog.dto.ProductImageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
@RequiredArgsConstructor
public class ProductImageRepository {

    private static final String COLUMNS = "id, product_id, color, image_url, is_thumbnail, display_order";
    private static final RowMapper<ProductImageResponse> MAPPER = (row, index) -> new ProductImageResponse(
            row.getLong("id"), row.getLong("product_id"), row.getString("color"),
            row.getString("image_url"), row.getBoolean("is_thumbnail"), row.getInt("display_order"));

    private final NamedParameterJdbcTemplate jdbc;

    public List<ProductImageResponse> findByProductIds(Collection<Long> ids) {
        return jdbc.query("SELECT " + COLUMNS + """
                 FROM product_images WHERE product_id IN (:ids)
                 ORDER BY product_id, display_order, id
                """, Map.of("ids", ids), MAPPER);
    }

    public Optional<ProductImageResponse> findById(long id) {
        return jdbc.query("SELECT " + COLUMNS + " FROM product_images WHERE id = :id",
                Map.of("id", id), MAPPER).stream().findFirst();
    }

    public void clearThumbnail(long productId) {
        jdbc.update("""
                UPDATE product_images SET is_thumbnail = false
                WHERE product_id = :productId AND is_thumbnail
                """, Map.of("productId", productId));
    }

    public ProductImageResponse insert(long productId, String color, String url, boolean thumbnail) {
        var parameters = new org.springframework.jdbc.core.namedparam.MapSqlParameterSource()
                .addValue("productId", productId).addValue("color", color)
                .addValue("url", url).addValue("thumbnail", thumbnail);
        return jdbc.queryForObject("""
                INSERT INTO product_images (product_id, color, image_url, is_thumbnail)
                VALUES (:productId, :color, :url, :thumbnail)
                RETURNING
                """ + COLUMNS, parameters, MAPPER);
    }

    public boolean delete(long id) {
        return jdbc.update("DELETE FROM product_images WHERE id = :id", Map.of("id", id)) == 1;
    }
}
