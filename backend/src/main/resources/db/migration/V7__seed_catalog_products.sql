-- Catálogo demostrativo para instalaciones nuevas.
-- No actualiza ni reemplaza productos o inventarios existentes.
INSERT INTO products (id, slug, name, short_name, description, search_text, price, currency, category_id, flavor, tags, created_at, updated_at)
SELECT seed.id, seed.slug, seed.name, seed.short_name, seed.description, seed.search_text,
       seed.price, seed.currency, seed.category_id, seed.flavor, seed.tags, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
        ('20000000-0000-0000-0000-000000000001'::uuid, 'fiesta', 'Pack Fiesta Dulce', 'Pack Fiesta',
         'El favorito para compartir.', 'pack fiesta dulce el favorito para compartir', 189.00, 'MXN',
         '10000000-0000-0000-0000-000000000003'::uuid, 'DULCE', '[]'),
        ('20000000-0000-0000-0000-000000000002'::uuid, 'picosita', 'Box Picosita', 'Box Picosita',
         'Chamoy, tamarindo y chile.', 'box picosita chamoy tamarindo chile', 159.00, 'MXN',
         '10000000-0000-0000-0000-000000000002'::uuid, 'PICANTE', '[]'),
        ('20000000-0000-0000-0000-000000000003'::uuid, 'gomitas', 'Mix Gomitas', 'Mix Gomitas',
         'Suaves, ácidas y frutales.', 'mix gomitas suaves acidas frutales', 129.00, 'MXN',
         '10000000-0000-0000-0000-000000000002'::uuid, 'ACIDO', '[]'),
        ('20000000-0000-0000-0000-000000000004'::uuid, 'pelis', 'Noche de Pelis', 'Noche de Pelis',
         'Palomitas, chocolate y más.', 'noche de pelis palomitas chocolate', 219.00, 'MXN',
         '10000000-0000-0000-0000-000000000001'::uuid, 'DULCE', '[]'),
        ('20000000-0000-0000-0000-000000000005'::uuid, 'fiesta-mini', 'Pack Fiesta Mini', 'Fiesta Mini',
         'Una selección pequeña para consentirte.', 'pack fiesta mini seleccion pequena consentirte', 99.00, 'MXN',
         '10000000-0000-0000-0000-000000000003'::uuid, 'DULCE', '[]'),
        ('20000000-0000-0000-0000-000000000006'::uuid, 'botana-mix', 'Botana Mix', 'Botana Mix',
         'Crujientes, saladas y listas para compartir.', 'botana mix crujientes saladas compartir', 149.00, 'MXN',
         '10000000-0000-0000-0000-000000000001'::uuid, 'PICANTE', '[]')
) AS seed(id, slug, name, short_name, description, search_text, price, currency, category_id, flavor, tags)
WHERE NOT EXISTS (SELECT 1 FROM products product WHERE product.id = seed.id)
  AND NOT EXISTS (SELECT 1 FROM products product WHERE product.slug = seed.slug);

INSERT INTO product_inventory (product_id, available, minimum_stock, version, updated_at)
SELECT product.id, 500, 5, 0, CURRENT_TIMESTAMP
FROM (VALUES
        ('20000000-0000-0000-0000-000000000001'::uuid, 'fiesta'),
        ('20000000-0000-0000-0000-000000000002'::uuid, 'picosita'),
        ('20000000-0000-0000-0000-000000000003'::uuid, 'gomitas'),
        ('20000000-0000-0000-0000-000000000004'::uuid, 'pelis'),
        ('20000000-0000-0000-0000-000000000005'::uuid, 'fiesta-mini'),
        ('20000000-0000-0000-0000-000000000006'::uuid, 'botana-mix')
) AS seed(id, slug)
JOIN products product ON product.id = seed.id AND product.slug = seed.slug
WHERE NOT EXISTS (
    SELECT 1 FROM product_inventory inventory WHERE inventory.product_id = product.id
);
