package com.dulcepack.backend.cart.repository;

import java.util.Optional;
import java.util.UUID;
import java.time.Instant;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.dulcepack.backend.cart.domain.CartEntity;

import jakarta.persistence.LockModeType;

public interface CartRepository extends JpaRepository<CartEntity, UUID> {
    Optional<CartEntity> findByTokenHash(String tokenHash);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select cart from CartEntity cart where cart.tokenHash = :tokenHash")
    Optional<CartEntity> findByTokenHashForUpdate(@Param("tokenHash") String tokenHash);

    void deleteByExpiresAtBefore(Instant instant);
}
