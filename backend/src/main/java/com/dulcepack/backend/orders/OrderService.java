package com.dulcepack.backend.orders;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;

import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.dulcepack.backend.cart.CartProperties;
import com.dulcepack.backend.cart.CartService;
import com.dulcepack.backend.cart.domain.PromotionEntity;
import com.dulcepack.backend.cart.repository.CartItemRepository;
import com.dulcepack.backend.cart.repository.PromotionRepository;
import com.dulcepack.backend.catalog.repository.ProductRepository;
import com.dulcepack.backend.security.TokenService;
import com.dulcepack.backend.shared.error.BadRequestException;
import com.dulcepack.backend.shared.error.ConflictException;
import com.dulcepack.backend.shared.error.NotFoundException;

@Service
class OrderService {

    private final OrderRepository orderRepository;
    private final ProductRepository products;
    private final PromotionRepository promotions;
    private final CartService cartService;
    private final CartItemRepository cartItems;
    private final TokenService tokens;
    private final CartProperties cartProperties;
    private final TransactionTemplate transactions;
    private final Clock clock = Clock.systemUTC();

    OrderService(OrderRepository orderRepository, ProductRepository products, PromotionRepository promotions,
            CartService cartService, CartItemRepository cartItems, TokenService tokens,
            CartProperties cartProperties, PlatformTransactionManager transactionManager) {
        this.orderRepository = orderRepository;
        this.products = products;
        this.promotions = promotions;
        this.cartService = cartService;
        this.cartItems = cartItems;
        this.tokens = tokens;
        this.cartProperties = cartProperties;
        this.transactions = new TransactionTemplate(transactionManager);
    }

    OrderResponse create(CreateOrderRequest request, String ownerSubject, String rawCartToken,
            String idempotencyKey) {
        if (ownerSubject == null || ownerSubject.length() > 254) {
            throw new BadRequestException("INVALID_AUTHENTICATED_SUBJECT", "Invalid authenticated subject");
        }
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 100) {
            throw new BadRequestException("INVALID_IDEMPOTENCY_KEY",
                    "Idempotency-Key is required and must not exceed 100 characters");
        }
        String requestFingerprint = fingerprint(ownerSubject, rawCartToken, request);
        var existing = orderRepository.findByOwnerSubjectAndIdempotencyKey(ownerSubject, idempotencyKey);
        if (existing.isPresent()) {
            return resolveExisting(existing.get(), requestFingerprint);
        }
        try {
            return transactions.execute(status -> createInTransaction(request, ownerSubject, rawCartToken,
                    idempotencyKey, requestFingerprint));
        } catch (DataIntegrityViolationException exception) {
            if (isUniqueConstraintViolation(exception)) {
                var concurrent = orderRepository.findByOwnerSubjectAndIdempotencyKey(ownerSubject, idempotencyKey)
                        .orElseThrow(() -> exception);
                return resolveExisting(concurrent, requestFingerprint);
            }
            throw exception;
        }
    }

    private boolean isUniqueConstraintViolation(DataIntegrityViolationException exception) {
        Throwable cause = exception.getCause();
        while (cause != null) {
            if (cause instanceof ConstraintViolationException cve) {
                String constraintName = cve.getConstraintName();
                return constraintName != null && constraintName.contains("uk_orders_owner_idempotency");
            }
            if (cause instanceof SQLException sqlEx) {
                String sqlState = sqlEx.getSQLState();
                return "23505".equals(sqlState);
            }
            cause = cause.getCause();
        }
        return false;
    }

    private OrderResponse createInTransaction(CreateOrderRequest request, String ownerSubject, String rawCartToken,
            String idempotencyKey, String requestFingerprint) {
        var checkoutCart = cartService.requireCheckoutCart(rawCartToken);
        var existing = orderRepository.findByOwnerSubjectAndIdempotencyKey(ownerSubject, idempotencyKey);
        if (existing.isPresent()) {
            return resolveExisting(existing.get(), requestFingerprint);
        }

        Instant now = clock.instant();
        String tokenHash = rawCartToken == null || rawCartToken.isBlank() ? null : tokens.hash(rawCartToken);
        String couponCode = checkoutCart.getCouponCode();
        BigDecimal discount = discountFor(couponCode);
        BigDecimal shipping = cartProperties.shippingFee().setScale(2, RoundingMode.HALF_UP);

        List<OrderItemEntity> resolved = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO.setScale(2);
        var checkoutItems = cartItems.findByCartId(checkoutCart.getId()).stream()
                .sorted(Comparator.comparing(item -> item.getProduct().getSlug()))
                .toList();
        if (checkoutItems.isEmpty()) {
            throw new BadRequestException("EMPTY_CART", "Cart must contain at least one product");
        }
        for (var item : checkoutItems) {
            var product = products.findBySlugForUpdate(item.getProduct().getSlug())
                    .orElseThrow(() -> new NotFoundException("PRODUCT_NOT_FOUND", "Product was not found"));
            var inventory = product.getInventory();
            int reserved = cartItems.reservedQuantityActive(product.getSlug(), now,
                    now.minus(Duration.ofMinutes(cartProperties.reservationMinutes())), tokenHash);
            int available = inventory.getAvailable() - reserved;
            if (item.getQuantity() > available) {
                throw new ConflictException("INSUFFICIENT_STOCK", "Requested quantity exceeds available stock");
            }
            inventory.setAvailable(inventory.getAvailable() - item.getQuantity(), now);
            resolved.add(new OrderItemEntity(product.getSlug(), product.getName(), item.getQuantity(),
                    money(product.getPrice())));
            subtotal = subtotal.add(money(product.getPrice()).multiply(BigDecimal.valueOf(item.getQuantity())));
        }
        BigDecimal total = subtotal.add(shipping).subtract(discount).max(BigDecimal.ZERO.setScale(2));

        var order = new OrderEntity(ownerSubject, request.customerName().trim(),
                request.email().trim().toLowerCase(), request.deliveryAddress().trim(),
                subtotal, shipping, discount, total, now,
                idempotencyKey, requestFingerprint);
        resolved.forEach(order::addItem);
        OrderEntity saved = orderRepository.saveAndFlush(order);
        cartService.consumeAfterOrder(rawCartToken);
        return OrderResponse.from(saved);
    }

    private OrderResponse resolveExisting(OrderEntity existing, String requestFingerprint) {
        if (!requestFingerprint.equals(existing.getRequestFingerprint())) {
            throw new ConflictException("IDEMPOTENCY_KEY_REUSED",
                    "Idempotency key was already used with different order data");
        }
        return OrderResponse.from(existing);
    }

    private String fingerprint(String ownerSubject, String rawCartToken, CreateOrderRequest request) {
        String canonical = String.join("\n",
                ownerSubject,
                rawCartToken == null ? "" : rawCartToken,
                request.customerName().trim(),
                request.email().trim().toLowerCase(),
                request.deliveryAddress().trim());
        return tokens.hash(canonical);
    }

    @Transactional(readOnly = true)
    OrderResponse findByCode(String code, String subject, boolean administrator) {
        var order = orderRepository.findById(parseId(code))
                .orElseThrow(() -> new NotFoundException("ORDER_NOT_FOUND", "Order was not found"));
        if (!administrator && !order.getOwnerSubject().equals(subject)) {
            throw new NotFoundException("ORDER_NOT_FOUND", "Order was not found");
        }
        return OrderResponse.from(order);
    }

    @Transactional(readOnly = true)
    OrderPageResponse list(Pageable pageable) {
        var sorted = pageable.getSort().isSorted()
                ? pageable
                : org.springframework.data.domain.PageRequest.of(
                        pageable.getPageNumber(),
                        pageable.getPageSize(),
                        Sort.by(Sort.Direction.DESC, "createdAt")
                );
        return OrderPageResponse.from(orderRepository.findAll(sorted).map(OrderResponse::from));
    }

    @Transactional
    OrderResponse updateStatus(String code, OrderStatus nextStatus) {
        var order = orderRepository.findByIdForUpdate(parseId(code))
                .orElseThrow(() -> new NotFoundException("ORDER_NOT_FOUND", "Order was not found"));
        order.changeStatus(nextStatus);
        if (nextStatus == OrderStatus.CANCELLED) {
            Instant now = clock.instant();
            order.getItems().stream()
                    .sorted(Comparator.comparing(OrderItemEntity::getProductId))
                    .forEach(item -> {
                        var product = products.findBySlugForUpdate(item.getProductId())
                                .orElseThrow(() -> new NotFoundException(
                                        "PRODUCT_NOT_FOUND", "Product was not found"));
                        var inventory = product.getInventory();
                        inventory.setAvailable(inventory.getAvailable() + item.getQuantity(), now);
                    });
        }
        return OrderResponse.from(order);
    }

    @Transactional(readOnly = true)
    OrderReportResponse summarize() {
        var orders = orderRepository.findAll();
        var ordersByStatus = new EnumMap<OrderStatus, Long>(OrderStatus.class);
        for (var status : OrderStatus.values()) {
            ordersByStatus.put(status, 0L);
        }
        orders.forEach(order -> ordersByStatus.merge(order.getStatus(), 1L, Long::sum));

        var billableOrders = orders.stream()
                .filter(order -> order.getStatus() != OrderStatus.CANCELLED)
                .toList();
        var grossRevenue = billableOrders.stream()
                .map(OrderEntity::getTotal)
                .reduce(BigDecimal.ZERO.setScale(2), BigDecimal::add);
        var averageTicket = billableOrders.isEmpty()
                ? BigDecimal.ZERO.setScale(2)
                : grossRevenue.divide(BigDecimal.valueOf(billableOrders.size()), 2, RoundingMode.HALF_UP);

        return new OrderReportResponse(orders.size(), grossRevenue, averageTicket, ordersByStatus);
    }

    private long parseId(String code) {
        if (code == null || !code.matches("DP-\\d{6,}")) {
            throw new NotFoundException("ORDER_NOT_FOUND", "Order was not found");
        }
        try {
            return Long.parseLong(code.substring(3));
        } catch (NumberFormatException exception) {
            throw new NotFoundException("ORDER_NOT_FOUND", "Order was not found");
        }
    }

    private static BigDecimal money(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal discountFor(String couponCode) {
        if (couponCode == null || couponCode.isBlank()) {
            return BigDecimal.ZERO.setScale(2);
        }
        var promotion = promotions.findByCodeAndActiveTrue(PromotionEntity.normalize(couponCode))
                .orElseThrow(() -> new BadRequestException("UNKNOWN_COUPON", "Unknown coupon"));
        return promotion.getDiscountAmount().setScale(2, RoundingMode.HALF_UP);
    }
}
