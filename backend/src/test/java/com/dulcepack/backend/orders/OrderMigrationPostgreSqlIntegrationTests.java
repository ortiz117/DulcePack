package com.dulcepack.backend.orders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.DriverManager;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@Testcontainers(disabledWithoutDocker = true)
class OrderMigrationPostgreSqlIntegrationTests {

    @Container
    static final PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17-alpine")
            .withDatabaseName("dulcepack")
            .withUsername("dulcepack")
            .withPassword("dulcepack");

    private String schema;

    @BeforeEach
    void createIsolatedSchema() throws Exception {
        schema = "migration_" + UUID.randomUUID().toString().replace("-", "");
        try (var connection = connection(); var statement = connection.createStatement()) {
            statement.execute("create schema " + schema);
        }
    }

    @Test
    void migratesAnEmptyPostgreSqlDatabaseThroughTheLatestVersion() throws Exception {
        Flyway flyway = flyway();

        var result = flyway.migrate();

        assertEquals("8", result.targetSchemaVersion);
        assertEquals(6L, scalar("select count(*) from products", Long.class));
        assertEquals(6L, scalar("select count(*) from product_inventory", Long.class));
        assertTrue(columnExists("orders", "idempotency_key"));
        assertTrue(columnExists("orders", "request_fingerprint"));
    }

    @Test
    void upgradesPublishedV1ThroughV5WithoutChangingExistingOrders() throws Exception {
        migratePublishedVersions();
        execute("""
                insert into orders(id, version, owner_subject, customer_name, email, delivery_address,
                    subtotal, shipping, discount, total, status, created_at)
                values (900, 0, 'cliente@dulcepack.mx', 'Cliente previo', 'cliente@dulcepack.mx',
                    'Dirección previa', 120.00, 79.00, 0.00, 199.00, 'PENDING', current_timestamp)
                """);

        var result = flyway().migrate();

        assertEquals("8", result.targetSchemaVersion);
        assertEquals("Cliente previo", scalar("select customer_name from orders where id = 900", String.class));
        assertEquals(new BigDecimal("199.00"), scalar("select total from orders where id = 900", BigDecimal.class));
        assertNull(scalar("select idempotency_key from orders where id = 900", String.class));
        assertNull(scalar("select request_fingerprint from orders where id = 900", String.class));
    }

    @Test
    void upgradesV1ThroughV5WithoutOverwritingUsersProductsCartsOrOrders() throws Exception {
        migratePublishedVersions();
        UUID userId = UUID.fromString("30000000-0000-0000-0000-000000000001");
        UUID productId = UUID.fromString("30000000-0000-0000-0000-000000000002");
        UUID cartId = UUID.fromString("30000000-0000-0000-0000-000000000003");
        UUID cartItemId = UUID.fromString("30000000-0000-0000-0000-000000000004");

        execute("""
                insert into users(id, email, display_name, password_hash, role, status,
                    password_changed_at, created_at, updated_at)
                values ('%s', 'existente@dulcepack.mx', 'Usuario existente', 'hash-de-prueba',
                    'CLIENT', 'ACTIVE', current_timestamp, current_timestamp, current_timestamp)
                """.formatted(userId));
        execute("""
                insert into products(id, slug, name, short_name, description, search_text, price, currency,
                    category_id, flavor, tags, created_at, updated_at)
                values ('%s', 'fiesta', 'Producto real existente', 'Producto real', 'No reemplazar',
                    'producto real existente', 777.00, 'MXN',
                    '10000000-0000-0000-0000-000000000003', 'DULCE', '[]', current_timestamp, current_timestamp)
                """.formatted(productId));
        execute("""
                insert into product_inventory(product_id, available, minimum_stock, version, updated_at)
                values ('%s', 7, 2, 0, current_timestamp)
                """.formatted(productId));
        execute("""
                insert into carts(id, user_id, token_hash, coupon_code, created_at, updated_at, expires_at)
                values ('%s', '%s', '%s', 'DULCE50', current_timestamp, current_timestamp,
                    current_timestamp + interval '7 days')
                """.formatted(cartId, userId, "a".repeat(64)));
        execute("""
                insert into cart_items(id, cart_id, product_id, quantity, created_at, updated_at)
                values ('%s', '%s', '%s', 2, current_timestamp, current_timestamp)
                """.formatted(cartItemId, cartId, productId));
        execute("""
                insert into orders(id, version, owner_subject, customer_name, email, delivery_address,
                    subtotal, shipping, discount, total, status, created_at)
                values (901, 0, 'existente@dulcepack.mx', 'Usuario existente', 'existente@dulcepack.mx',
                    'Dirección existente', 1554.00, 79.00, 50.00, 1583.00, 'PENDING', current_timestamp)
                """);
        execute("""
                insert into order_items(id, order_id, product_id, product_name, quantity, unit_price)
                values (901, 901, 'fiesta', 'Producto real existente', 2, 777.00)
                """);

        flyway().migrate();

        assertEquals("Usuario existente", scalar("select display_name from users where id = '" + userId + "'", String.class));
        assertEquals("Producto real existente", scalar("select name from products where id = '" + productId + "'", String.class));
        assertEquals(new BigDecimal("777.00"), scalar("select price from products where id = '" + productId + "'", BigDecimal.class));
        assertEquals(7, scalar("select available from product_inventory where product_id = '" + productId + "'", Integer.class));
        assertEquals(2, scalar("select quantity from cart_items where id = '" + cartItemId + "'", Integer.class));
        assertEquals("PENDING", scalar("select status from orders where id = 901", String.class));
        assertEquals(6L, scalar("select count(*) from products", Long.class));
    }

    private void migratePublishedVersions() {
        Flyway.configure()
                .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .locations("classpath:db/migration")
                .schemas(schema)
                .defaultSchema(schema)
                .target(MigrationVersion.fromVersion("5"))
                .load()
                .migrate();
    }

    private Flyway flyway() {
        return Flyway.configure()
                .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .locations("classpath:db/migration")
                .schemas(schema)
                .defaultSchema(schema)
                .load();
    }

    private Connection connection() throws Exception {
        Connection connection = DriverManager.getConnection(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
        if (schema != null) {
            connection.setSchema(schema);
        }
        return connection;
    }

    private void execute(String sql) throws Exception {
        try (var connection = connection(); var statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private boolean columnExists(String table, String column) throws Exception {
        try (var connection = connection(); var statement = connection.prepareStatement("""
                select count(*) from information_schema.columns
                where table_schema = ? and table_name = ? and column_name = ?
                """)) {
            statement.setString(1, schema);
            statement.setString(2, table);
            statement.setString(3, column);
            try (var result = statement.executeQuery()) {
                result.next();
                return result.getInt(1) == 1;
            }
        }
    }

    private <T> T scalar(String sql, Class<T> type) throws Exception {
        try (var connection = connection(); var statement = connection.createStatement();
             var result = statement.executeQuery(sql)) {
            result.next();
            return result.getObject(1, type);
        }
    }
}
