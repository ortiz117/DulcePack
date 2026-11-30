package com.dulcepack.backend.catalog.repository;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;
import jakarta.persistence.criteria.Predicate;

import com.dulcepack.backend.catalog.domain.ProductEntity;
import com.dulcepack.backend.catalog.domain.ProductFlavor;

public interface ProductRepository extends JpaRepository<ProductEntity, UUID>,
        JpaSpecificationExecutor<ProductEntity> {

    default List<ProductEntity> search(String query, String category, ProductFlavor flavor,
            BigDecimal minPrice, BigDecimal maxPrice) {
        var specification = (org.springframework.data.jpa.domain.Specification<ProductEntity>) (root, ignored, builder) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null && !query.isBlank()) {
                predicates.add(builder.like(root.get("searchText"), "%" + query + "%", '\\'));
            }
            if (category != null && !category.isBlank()) {
                predicates.add(builder.equal(root.get("category").get("slug"), category));
            }
            if (flavor != null) {
                predicates.add(builder.equal(root.get("flavor"), flavor));
            }
            if (minPrice != null) {
                predicates.add(builder.greaterThanOrEqualTo(root.get("price"), minPrice));
            }
            if (maxPrice != null) {
                predicates.add(builder.lessThanOrEqualTo(root.get("price"), maxPrice));
            }
            return builder.and(predicates.toArray(Predicate[]::new));
        };
        return findAll(specification, Sort.by("name"));
    }

    @EntityGraph(attributePaths = {"category", "inventory", "image"})
    Optional<ProductEntity> findBySlug(String slug);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from ProductEntity p where p.slug = :slug")
    Optional<ProductEntity> findBySlugForUpdate(@Param("slug") String slug);

    boolean existsBySlug(String slug);
}
