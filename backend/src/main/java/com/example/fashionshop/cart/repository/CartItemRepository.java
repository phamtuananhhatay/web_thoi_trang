package com.example.fashionshop.cart.repository;

import com.example.fashionshop.cart.entity.CartItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CartItemRepository extends JpaRepository<CartItem, Long> {
    List<CartItem> findByCartIdOrderByProductVariantIdAsc(long cartId);

    Optional<CartItem> findByCartIdAndProductVariantId(long cartId, long productVariantId);

    @Query("select i from CartItem i where i.id = :id and i.cartId in "
            + "(select c.id from Cart c where c.userId = :userId)")
    Optional<CartItem> findByIdAndUserId(@Param("id") long id, @Param("userId") long userId);

    // Caller must hold the cart lock until commit.
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from CartItem i where i.cartId = :cartId")
    int deleteItemsByCartId(@Param("cartId") long cartId);
}
