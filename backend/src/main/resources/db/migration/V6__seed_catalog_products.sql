-- Catálogo de demostración transcrito de frontend/src/data/home.ts.
-- Se siembra en PostgreSQL para que la interfaz trabaje con datos reales.
INSERT INTO products (id, slug, name, short_name, description, search_text, price, currency, category_id, flavor, tags, created_at, updated_at)
SELECT *
FROM (VALUES
    ('20000000-0000-0000-0000-000000000001'::uuid, 'fiesta', 'Pack Fiesta Dulce', 'Pack Fiesta',
     'El favorito para compartir.', 'pack fiesta dulce el favorito para compartir', 189.00, 'MXN',
     '10000000-0000-0000-0000-000000000003'::uuid, 'DULCE', '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-0000-0000-000000000002'::uuid, 'picosita', 'Box Picosita', 'Box Picosita',
     'Chamoy, tamarindo y chile.', 'box picosita chamoy tamarindo chile', 159.00, 'MXN',
     '10000000-0000-0000-0000-000000000002'::uuid, 'PICANTE', '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-0000-0000-000000000003'::uuid, 'gomitas', 'Mix Gomitas', 'Mix Gomitas',
     'Suaves, ácidas y frutales.', 'mix gomitas suaves acidas frutales', 129.00, 'MXN',
     '10000000-0000-0000-0000-000000000002'::uuid, 'ACIDO', '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-0000-0000-000000000004'::uuid, 'pelis', 'Noche de Pelis', 'Noche de Pelis',
     'Palomitas, chocolate y más.', 'noche de pelis palomitas chocolate', 219.00, 'MXN',
     '10000000-0000-0000-0000-000000000001'::uuid, 'DULCE', '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-0000-0000-000000000005'::uuid, 'fiesta-mini', 'Pack Fiesta Mini', 'Fiesta Mini',
     'Una selección pequeña para consentirte.', 'pack fiesta mini seleccion pequena consentirte', 99.00, 'MXN',
     '10000000-0000-0000-0000-000000000003'::uuid, 'DULCE', '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-0000-0000-000000000006'::uuid, 'botana-mix', 'Botana Mix', 'Botana Mix',
     'Crujientes, saladas y listas para compartir.', 'botana mix crujientes saladas compartir', 149.00, 'MXN',
     '10000000-0000-0000-0000-000000000001'::uuid, 'PICANTE', '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
) AS seed(id, slug, name, short_name, description, search_text, price, currency, category_id, flavor, tags, created_at, updated_at)
WHERE NOT EXISTS (SELECT 1 FROM products WHERE slug = seed.slug);

INSERT INTO product_inventory (product_id, available, minimum_stock, version, updated_at)
SELECT p.id, 50, 5, 0, CURRENT_TIMESTAMP
FROM products p
WHERE NOT EXISTS (SELECT 1 FROM product_inventory i WHERE i.product_id = p.id);
