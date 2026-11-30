package com.dulcepack.backend.orders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.List;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import jakarta.servlet.http.Cookie;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class OrderConcurrencyPostgreSqlIntegrationTests {

    private static final String CUSTOMER = "concurrent-customer@example.com";

    @Container
    static final PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17-alpine")
            .withDatabaseName("dulcepack")
            .withUsername("dulcepack")
            .withPassword("dulcepack");

    @DynamicPropertySource
    static void postgresProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        registry.add("spring.flyway.enabled", () -> true);
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbcTemplate;

    @BeforeEach
    void resetCheckoutState() {
        jdbcTemplate.update("delete from order_items");
        jdbcTemplate.update("delete from orders");
        jdbcTemplate.update("delete from cart_items");
        jdbcTemplate.update("delete from carts");
        jdbcTemplate.update("update product_inventory set available = 50 where product_id = "
                + "(select id from products where slug = 'fiesta')");
    }

    @Test
    void concurrentRetriesReturnTheSameOrderAndCommitInventoryOnce() throws Exception {
        Cookie cart = createCart("fiesta", 1);
        String body = requestBody("Calle concurrente");
        var barrier = new CyclicBarrier(2);
        Callable<MvcResult> checkout = () -> {
            barrier.await();
            return mockMvc.perform(post("/api/orders")
                    .with(user(CUSTOMER).roles("CUSTOMER"))
                    .with(csrf())
                    .cookie(cart)
                    .header("Idempotency-Key", "concurrent-retry")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(body))
                .andReturn();
        };

        try (var executor = Executors.newFixedThreadPool(2)) {
            var results = executor.invokeAll(List.of(checkout, checkout));
            MvcResult first = results.get(0).get();
            MvcResult second = results.get(1).get();

            assertEquals(201, first.getResponse().getStatus(), first.getResponse().getContentAsString());
            assertEquals(201, second.getResponse().getStatus(), second.getResponse().getContentAsString());
            assertEquals(
                    (String) com.jayway.jsonpath.JsonPath.read(first.getResponse().getContentAsString(), "$.code"),
                    (String) com.jayway.jsonpath.JsonPath.read(second.getResponse().getContentAsString(), "$.code"));
        }

        assertEquals(1L, jdbcTemplate.queryForObject("select count(*) from orders", Long.class));
        assertEquals(49, jdbcTemplate.queryForObject("""
                select inventory.available from product_inventory inventory
                join products product on product.id = inventory.product_id
                where product.slug = 'fiesta'
                """, Integer.class));
    }

    @Test
    void concurrentReuseOfAKeyWithDifferentCartsReturnsConflictWithoutDoubleCommit() throws Exception {
        Cookie firstCart = createCart("fiesta", 1);
        Cookie secondCart = createCart("fiesta", 1);
        var barrier = new CyclicBarrier(2);
        Callable<MvcResult> firstCheckout = checkout(barrier, firstCart, "shared-key", "Calle 1");
        Callable<MvcResult> secondCheckout = checkout(barrier, secondCart, "shared-key", "Calle 2");

        try (var executor = Executors.newFixedThreadPool(2)) {
            var results = executor.invokeAll(List.of(firstCheckout, secondCheckout));
            MvcResult first = results.get(0).get();
            MvcResult second = results.get(1).get();
            assertEquals(Set.of(201, 409), Set.of(
                    first.getResponse().getStatus(), second.getResponse().getStatus()));
            MvcResult conflict = first.getResponse().getStatus() == 409 ? first : second;
            assertEquals("IDEMPOTENCY_KEY_REUSED",
                    (String) com.jayway.jsonpath.JsonPath.read(
                            conflict.getResponse().getContentAsString(), "$.code"));
        }

        assertEquals(1L, jdbcTemplate.queryForObject("select count(*) from orders", Long.class));
        assertEquals(49, jdbcTemplate.queryForObject("""
                select inventory.available from product_inventory inventory
                join products product on product.id = inventory.product_id
                where product.slug = 'fiesta'
                """, Integer.class));
    }

    @Test
    void concurrentDifferentKeysCannotCreateTwoOrdersFromTheSameCart() throws Exception {
        Cookie cart = createCart("fiesta", 1);
        var barrier = new CyclicBarrier(2);
        Callable<MvcResult> firstCheckout = checkout(barrier, cart, "same-cart-1", "Calle 1");
        Callable<MvcResult> secondCheckout = checkout(barrier, cart, "same-cart-2", "Calle 1");

        try (var executor = Executors.newFixedThreadPool(2)) {
            var results = executor.invokeAll(List.of(firstCheckout, secondCheckout));
            MvcResult first = results.get(0).get();
            MvcResult second = results.get(1).get();
            assertEquals(Set.of(201, 400), Set.of(
                    first.getResponse().getStatus(), second.getResponse().getStatus()));
            MvcResult rejected = first.getResponse().getStatus() == 400 ? first : second;
            assertEquals("EMPTY_CART", (String) com.jayway.jsonpath.JsonPath.read(
                    rejected.getResponse().getContentAsString(), "$.code"));
        }

        assertEquals(1L, jdbcTemplate.queryForObject("select count(*) from orders", Long.class));
        assertEquals(49, available("fiesta"));
    }

    @Test
    void concurrentCheckoutsCannotOversellTheLastUnit() throws Exception {
        Cookie firstCart = createCart("fiesta", 1);
        Cookie secondCart = createCart("fiesta", 1);
        jdbcTemplate.update("update product_inventory set available = 1 where product_id = "
                + "(select id from products where slug = 'fiesta')");
        jdbcTemplate.update("update carts set updated_at = current_timestamp - interval '1 day'");
        var barrier = new CyclicBarrier(2);
        Callable<MvcResult> firstCheckout = checkout(barrier, firstCart, "last-unit-1", "Calle 1");
        Callable<MvcResult> secondCheckout = checkout(barrier, secondCart, "last-unit-2", "Calle 2");

        try (var executor = Executors.newFixedThreadPool(2)) {
            var results = executor.invokeAll(List.of(firstCheckout, secondCheckout));
            MvcResult first = results.get(0).get();
            MvcResult second = results.get(1).get();
            assertEquals(Set.of(201, 409), Set.of(
                    first.getResponse().getStatus(), second.getResponse().getStatus()));
        }

        assertEquals(1L, jdbcTemplate.queryForObject("select count(*) from orders", Long.class));
        assertEquals(0, available("fiesta"));
    }

    @Test
    void concurrentCancellationRestoresInventoryOnlyOnce() throws Exception {
        Cookie cart = createCart("fiesta", 2);
        MvcResult created = mockMvc.perform(post("/api/orders")
                .with(user(CUSTOMER).roles("CUSTOMER"))
                .with(csrf()).cookie(cart)
                .header("Idempotency-Key", "cancel-concurrently")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Calle cancelación")))
            .andReturn();
        assertEquals(201, created.getResponse().getStatus(), created.getResponse().getContentAsString());
        String code = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.code");
        var barrier = new CyclicBarrier(2);
        Callable<MvcResult> cancel = () -> {
            barrier.await();
            return mockMvc.perform(patch("/api/admin/orders/{code}/status", code)
                    .with(user("admin@dulcepack.mx").roles("ADMIN"))
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"status\":\"CANCELLED\"}"))
                .andReturn();
        };

        try (var executor = Executors.newFixedThreadPool(2)) {
            var results = executor.invokeAll(List.of(cancel, cancel));
            MvcResult first = results.get(0).get();
            MvcResult second = results.get(1).get();
            assertEquals(Set.of(200, 409), Set.of(
                    first.getResponse().getStatus(), second.getResponse().getStatus()));
        }

        assertEquals(50, available("fiesta"));
    }

    private Callable<MvcResult> checkout(CyclicBarrier barrier, Cookie cart, String key, String address) {
        return () -> {
            barrier.await();
            return mockMvc.perform(post("/api/orders")
                    .with(user(CUSTOMER).roles("CUSTOMER"))
                    .with(csrf())
                    .cookie(cart)
                    .header("Idempotency-Key", key)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(requestBody(address)))
                .andReturn();
        };
    }

    private int available(String slug) {
        return jdbcTemplate.queryForObject("""
                select inventory.available from product_inventory inventory
                join products product on product.id = inventory.product_id
                where product.slug = ?
                """, Integer.class, slug);
    }

    private Cookie createCart(String productSlug, int quantity) throws Exception {
        return mockMvc.perform(post("/api/cart/items")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"productSlug\":\"%s\",\"quantity\":%d}".formatted(productSlug, quantity)))
            .andReturn().getResponse().getCookie("DP_CART");
    }

    private String requestBody(String address) {
        return """
                {
                  "customerName": "Cliente concurrente",
                  "email": "%s",
                  "deliveryAddress": "%s",
                  "couponCode": null,
                  "items": [{"productSlug": "fiesta", "quantity": 1}]
                }
                """.formatted(CUSTOMER, address);
    }
}
