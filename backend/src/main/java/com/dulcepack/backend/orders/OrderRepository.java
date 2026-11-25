package com.dulcepack.backend.orders;

import org.springframework.data.jpa.repository.JpaRepository;

interface OrderRepository extends JpaRepository<OrderEntity, Long> {
    java.util.Optional<OrderEntity> findByIdempotencyKey(String idempotencyKey);
}
