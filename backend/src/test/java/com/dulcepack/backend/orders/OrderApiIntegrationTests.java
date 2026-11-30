package com.dulcepack.backend.orders;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import jakarta.servlet.http.Cookie;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OrderApiIntegrationTests {

    private static final String CUSTOMER = "cliente@dulcepack.mx";
    private static final String OTHER_CUSTOMER = "otro@dulcepack.mx";
    private static final String ADMIN = "admin@dulcepack.mx";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void clearOrders() {
        orderRepository.deleteAll();
        jdbcTemplate.execute("ALTER TABLE orders ALTER COLUMN id RESTART WITH 1");
        jdbcTemplate.update("delete from cart_items");
        jdbcTemplate.update("delete from carts");
        seedProduct("20000000-0000-0000-0000-000000000001", "fiesta", "Pack Fiesta Dulce", 189.00,
                "10000000-0000-0000-0000-000000000003", "DULCE", "pack fiesta dulce");
        seedProduct("20000000-0000-0000-0000-000000000002", "picosita", "Box Picosita", 159.00,
                "10000000-0000-0000-0000-000000000002", "PICANTE", "box picosita chamoy");
        jdbcTemplate.update("update product_inventory set available = 50");
    }

    private void seedProduct(String id, String slug, String name, double price, String categoryId,
            String flavor, String searchText) {
        jdbcTemplate.update("""
                insert into products(id, slug, name, short_name, description, search_text, price, currency,
                    category_id, flavor, tags, created_at, updated_at)
                select ?, ?, ?, ?, ?, ?, ?, 'MXN', ?, ?, '[]', current_timestamp, current_timestamp
                where not exists (select 1 from products where slug = ?)
                """, java.util.UUID.fromString(id), slug, name, name, "Demo", searchText,
                java.math.BigDecimal.valueOf(price), java.util.UUID.fromString(categoryId), flavor, slug);
        jdbcTemplate.update("""
                insert into product_inventory(product_id, available, minimum_stock, version, updated_at)
                select id, 50, 5, 0, current_timestamp from products where slug = ?
                  and not exists (select 1 from product_inventory i where i.product_id = products.id)
                """, slug);
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void resolvesCatalogAndTotalsOnTheServerInsteadOfTrustingClientValues() throws Exception {
        Cookie cart = createCart("fiesta", 2);
        mockMvc.perform(post("/api/cart/items").with(csrf()).cookie(cart)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"productSlug\":\"picosita\",\"quantity\":1}"))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/orders")
                .with(csrf())
                .cookie(cart)
                .header("Idempotency-Key", "server-totals")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "customerName": "Isaac Ortiz",
                      "email": "isaac@email.com",
                      "deliveryAddress": "Av. Universidad 120, Col. Centro",
                      "shipping": 0.01,
                      "discount": 999999.99,
                      "couponCode": "DULCE50",
                      "items": [
                        {
                          "productSlug": "fiesta",
                          "productName": "Nombre manipulado",
                          "quantity": 2,
                          "unitPrice": 0.01
                        },
                        {
                          "productSlug": "picosita",
                          "productName": "Otro nombre manipulado",
                          "quantity": 1,
                          "unitPrice": 0.01
                        }
                      ]
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(header().string("Location", org.hamcrest.Matchers.matchesPattern("/api/orders/DP-\\d{6,}")))
            .andExpect(jsonPath("$.code").value(org.hamcrest.Matchers.matchesPattern("DP-\\d{6,}")))
            .andExpect(jsonPath("$.status").value("PENDING"))
            .andExpect(jsonPath("$.subtotal").value(537.00))
            .andExpect(jsonPath("$.shipping").value(79.00))
            .andExpect(jsonPath("$.discount").value(50.00))
            .andExpect(jsonPath("$.total").value(566.00))
            .andExpect(jsonPath("$.items[0].productName").value("Pack Fiesta Dulce"))
            .andExpect(jsonPath("$.items[0].unitPrice").value(189.00))
            .andExpect(jsonPath("$.items[1].productName").value("Box Picosita"))
            .andExpect(jsonPath("$.items[1].unitPrice").value(159.00));
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void rejectsCheckoutWithoutARealCartEvenWhenTheClientSuppliesItems() throws Exception {
        mockMvc.perform(post("/api/orders")
                .with(csrf())
                .header("Idempotency-Key", "checkout-without-cart")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 1, null)))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("CART_NOT_FOUND"));
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void createsTheOrderFromTheRealCartInsteadOfClientSuppliedItems() throws Exception {
        var cart = mockMvc.perform(post("/api/cart/items").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"productSlug\":\"fiesta\",\"quantity\":2}"))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getCookie("DP_CART");

        mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .header("Idempotency-Key", "checkout-real-cart")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 1", "picosita", 1, null)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].productId").value("fiesta"))
            .andExpect(jsonPath("$.items[0].quantity").value(2))
            .andExpect(jsonPath("$.subtotal").value(378.00));

        org.assertj.core.api.Assertions.assertThat(available("fiesta")).isEqualTo(48);
        org.assertj.core.api.Assertions.assertThat(available("picosita")).isEqualTo(50);
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void createsAnOrderWithoutAcceptingClientSuppliedItemsOrCoupons() throws Exception {
        Cookie cart = createCart("fiesta", 1);

        mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .header("Idempotency-Key", "server-cart-contract")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {
                          "customerName": "Isaac",
                          "email": "isaac@email.com",
                          "deliveryAddress": "Calle 1"
                        }
                        """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.items[0].productId").value("fiesta"))
            .andExpect(jsonPath("$.discount").value(50.00));
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void rejectsCheckoutWhenTheRealCartIsEmpty() throws Exception {
        Cookie cart = createCart("fiesta", 1);
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .delete("/api/cart/items/fiesta").with(csrf()).cookie(cart))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .header("Idempotency-Key", "empty-cart")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 1, null)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("EMPTY_CART"));
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void requiresAnIdempotencyKeyForCheckout() throws Exception {
        Cookie cart = createCart("fiesta", 1);

        mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 1, null)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_IDEMPOTENCY_KEY"));
    }

    @Test
    void customerCannotUseAdministrativeOrderOrReportRoutes() throws Exception {
        String code = createOrderAs(CUSTOMER);

        mockMvc.perform(get("/api/admin/orders").with(user(CUSTOMER).roles("CUSTOMER")))
            .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/admin/orders/{code}/status", code)
                .with(user(CUSTOMER).roles("CUSTOMER"))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"PREPARING\"}"))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/reports/orders/summary").with(user(CUSTOMER).roles("CUSTOMER")))
            .andExpect(status().isForbidden());
    }

    @Test
    void orderDetailIsVisibleOnlyToItsOwnerOrAnAdministrator() throws Exception {
        String code = createOrderAs(CUSTOMER);

        mockMvc.perform(get("/api/orders/{code}", code).with(user(CUSTOMER).roles("CUSTOMER")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(code));
        mockMvc.perform(get("/api/orders/{code}", code).with(user(OTHER_CUSTOMER).roles("CUSTOMER")))
            .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/orders/{code}", "DP-999999").with(user(OTHER_CUSTOMER).roles("CUSTOMER")))
            .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/orders/{code}", code).with(user(ADMIN).roles("ADMIN")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(code));
    }

    @Test
    @WithMockUser(username = ADMIN, roles = "ADMIN")
    void listsOrdersForAdministrationAndReturnsTheirDetail() throws Exception {
        String code = createOrderAs(CUSTOMER);

        mockMvc.perform(get("/api/admin/orders"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content.length()").value(1))
            .andExpect(jsonPath("$.content[0].code").value(code))
            .andExpect(jsonPath("$.content[0].customerName").value("Isaac Ortiz"));

        mockMvc.perform(get("/api/orders/{code}", code))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(code))
            .andExpect(jsonPath("$.items[0].productName").value("Pack Fiesta Dulce"));
    }

    @Test
    @WithMockUser(username = ADMIN, roles = "ADMIN")
    void advancesTheOrderStatusThroughTheAdministrativeApi() throws Exception {
        String code = createOrderAs(CUSTOMER);

        mockMvc.perform(patch("/api/admin/orders/{code}/status", code)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"PREPARING\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(code))
            .andExpect(jsonPath("$.status").value("PREPARING"));
    }

    @Test
    void cancellingAnOrderRestoresInventoryExactlyOnce() throws Exception {
        Cookie cart = createCart("fiesta", 2);
        String response = mockMvc.perform(post("/api/orders")
                .with(user(CUSTOMER).roles("CUSTOMER"))
                .with(csrf()).cookie(cart)
                .header("Idempotency-Key", "cancel-restock")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 2, null)))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        String code = com.jayway.jsonpath.JsonPath.read(response, "$.code");
        org.assertj.core.api.Assertions.assertThat(available("fiesta")).isEqualTo(48);

        mockMvc.perform(patch("/api/admin/orders/{code}/status", code)
                .with(user(ADMIN).roles("ADMIN"))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"CANCELLED\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"));
        org.assertj.core.api.Assertions.assertThat(available("fiesta")).isEqualTo(50);

        mockMvc.perform(patch("/api/admin/orders/{code}/status", code)
                .with(user(ADMIN).roles("ADMIN"))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"CANCELLED\"}"))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("INVALID_ORDER_STATUS_TRANSITION"));
        org.assertj.core.api.Assertions.assertThat(available("fiesta")).isEqualTo(50);
    }

    @Test
    @WithMockUser(username = ADMIN, roles = "ADMIN")
    void summarizesOrdersForTheAdministrativeReport() throws Exception {
        createOrderAs(CUSTOMER);

        mockMvc.perform(get("/api/admin/reports/orders/summary"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalOrders").value(1))
            .andExpect(jsonPath("$.grossRevenue").value(218.00))
            .andExpect(jsonPath("$.averageTicket").value(218.00))
            .andExpect(jsonPath("$.ordersByStatus.PENDING").value(1));
    }

    @Test
    @WithMockUser(username = ADMIN, roles = "ADMIN")
    void rejectsInvalidOrderStatusTransitions() throws Exception {
        String code = createOrderAs(CUSTOMER);

        mockMvc.perform(patch("/api/admin/orders/{code}/status", code)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"DELIVERED\"}"))
            .andExpect(status().isConflict());
    }

    @Test
    void acceptsOrderCodesWithMoreThanSixDigits() throws Exception {
        jdbcTemplate.execute("ALTER TABLE orders ALTER COLUMN id RESTART WITH 1000000");
        String code = createOrderAs(CUSTOMER);

        mockMvc.perform(get("/api/orders/{code}", code).with(user(CUSTOMER).roles("CUSTOMER")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value("DP-1000000"));
    }

    @Test
    void rejectsOrderCodesThatOverflowLongWithoutReturningServerError() throws Exception {
        mockMvc.perform(get("/api/orders/{code}", "DP-999999999999999999999999999999999999")
                .with(user(CUSTOMER).roles("CUSTOMER")))
            .andExpect(status().isNotFound());
    }

    @Test
    void rejectsRequestValuesThatExceedDatabaseColumnLimits() throws Exception {
        String longName = "x".repeat(141);
        String longAddress = "x".repeat(301);

        createExpectingBadRequest(CUSTOMER, requestBody(longName, "isaac@email.com", "Calle 1", "fiesta", 1, null));
        createExpectingBadRequest(CUSTOMER, requestBody("Isaac", "isaac@email.com", longAddress, "fiesta", 1, null));
    }

    @Test
    void rejectsAuthenticationNamesThatExceedOwnerColumnLimit() throws Exception {
        createExpectingBadRequest(
            "x".repeat(255),
            requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 1, null)
        );
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void ignoresCouponsSuppliedByTheClientAndUsesTheCartPromotion() throws Exception {
        Cookie cart = createCart("fiesta", 1);

        mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .header("Idempotency-Key", "cart-coupon-source")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 1,
                        "DESCUENTO-INVENTADO")))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.discount").value(50.00));
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void creatingAnOrderDecrementsRealInventory() throws Exception {
        Cookie cart = createCart("fiesta", 2);
        mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .header("Idempotency-Key", "inventory-decrement")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 2, null)))
            .andExpect(status().isCreated());
        org.assertj.core.api.Assertions.assertThat(available("fiesta")).isEqualTo(48);
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void idempotencyKeyReturnsTheSameOrderAndDoesNotDecrementStockTwice() throws Exception {
        String body = requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 1, null);
        Cookie cart = createCart("fiesta", 1);
        String first = mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .header("Idempotency-Key", "checkout-123")
                .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String second = mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .header("Idempotency-Key", "checkout-123")
                .contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        org.assertj.core.api.Assertions.assertThat((String)
                com.jayway.jsonpath.JsonPath.read(first, "$.code"))
            .isEqualTo(com.jayway.jsonpath.JsonPath.read(second, "$.code"));
        org.assertj.core.api.Assertions.assertThat(available("fiesta")).isEqualTo(49);
        org.assertj.core.api.Assertions.assertThat(orderRepository.count()).isEqualTo(1);
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void rejectsAnIdempotencyKeyReusedWithDifferentOrderData() throws Exception {
        Cookie cart = createCart("fiesta", 1);
        String key = "different-order-data";

        mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .header("Idempotency-Key", key)
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 1, null)))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .header("Idempotency-Key", key)
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 2", "fiesta", 1, null)))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("IDEMPOTENCY_KEY_REUSED"));

        org.assertj.core.api.Assertions.assertThat(orderRepository.count()).isEqualTo(1);
        org.assertj.core.api.Assertions.assertThat(available("fiesta")).isEqualTo(49);
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void couponStoredInTheCartIsAppliedWhenTheOrderOmitsIt() throws Exception {
        var cart = mockMvc.perform(post("/api/cart/items").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"productSlug\":\"fiesta\",\"quantity\":1}"))
            .andExpect(status().isCreated()).andReturn().getResponse().getCookie("DP_CART");
        mockMvc.perform(post("/api/cart/coupon").with(csrf()).cookie(cart)
                .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"DULCE50\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/orders").with(csrf()).cookie(cart)
                .header("Idempotency-Key", "cart-coupon")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 1, null)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.discount").value(50.00))
            .andExpect(jsonPath("$.total").value(218.00));
        mockMvc.perform(get("/api/cart").cookie(cart))
            .andExpect(jsonPath("$.itemCount").value(0));
    }

    @Test
    @WithMockUser(username = CUSTOMER, roles = "CUSTOMER")
    void reservationsInOtherCartsPreventOverselling() throws Exception {
        Cookie checkoutCart = createCart("fiesta", 1);
        createCart("fiesta", 49);
        jdbcTemplate.update("""
                update product_inventory set available = 49
                where product_id = (select id from products where slug = 'fiesta')
                """);

        mockMvc.perform(post("/api/orders").with(csrf()).cookie(checkoutCart)
                .header("Idempotency-Key", "reserved-stock")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac", "isaac@email.com", "Calle 1", "fiesta", 1, null)))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("INSUFFICIENT_STOCK"));
        org.assertj.core.api.Assertions.assertThat(available("fiesta")).isEqualTo(49);
    }

    private int available(String slug) {
        return jdbcTemplate.queryForObject("""
                select i.available from product_inventory i
                join products p on p.id = i.product_id where p.slug = ?
                """, Integer.class, slug);
    }

    private String createOrderAs(String username) throws Exception {
        Cookie cart = createCart("fiesta", 1);
        String response = mockMvc.perform(post("/api/orders")
                .with(user(username).roles("CUSTOMER"))
                .with(csrf())
                .cookie(cart)
                .header("Idempotency-Key", "test-" + java.util.UUID.randomUUID())
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody("Isaac Ortiz", "isaac@email.com", "Av. Universidad 120, Col. Centro", "fiesta", 1, null)))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
        return com.jayway.jsonpath.JsonPath.read(response, "$.code");
    }

    private Cookie createCart(String productSlug, int quantity) throws Exception {
        return mockMvc.perform(post("/api/cart/items").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"productSlug":"%s","quantity":%d}
                    """.formatted(productSlug, quantity)))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getCookie("DP_CART");
    }

    private void createExpectingBadRequest(String username, String body) throws Exception {
        Cookie cart = createCart("fiesta", 1);
        mockMvc.perform(post("/api/orders")
                .with(user(username).roles("CUSTOMER"))
                .with(csrf())
                .cookie(cart)
                .header("Idempotency-Key", "bad-request-" + java.util.UUID.randomUUID())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isBadRequest());
    }

    private static String requestBody(
        String customerName,
        String email,
        String deliveryAddress,
        String productId,
        int quantity,
        String couponCode
    ) {
        String coupon = couponCode == null ? "null" : "\"" + couponCode + "\"";
        return """
            {
              "customerName": "%s",
              "email": "%s",
              "deliveryAddress": "%s",
              "couponCode": %s,
              "items": [{
                "productSlug": "%s",
                "quantity": %d
              }]
            }
            """.formatted(customerName, email, deliveryAddress, coupon, productId, quantity);
    }
}
