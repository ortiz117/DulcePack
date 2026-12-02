import { test, expect } from '@playwright/test';
import { API_URL } from './helpers/api';

test('Ver todo elimina el filtro de categoría en escritorio', async ({ page, isMobile }) => {
  test.skip(isMobile, 'El diseño móvil usa el botón Mostrar todos los favoritos.');
  await page.goto('/');
  await page.locator('#categorias').getByRole('button', { name: /Dulces/ }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.getByRole('link', { name: 'Ver todo', exact: false }).click();
  await expect(page.getByRole('article')).toHaveCount(4);
});

test('la búsqueda local admite acentos y muestra un estado vacío recuperable', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Buscar antojos', exact: true }).click();
  const search = page.getByRole('searchbox', { name: 'Buscar entre favoritos' });
  await expect(search).toBeFocused();
  await search.fill(' ACIDAS ');
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Mix Gomitas', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Antojos para cada momento' })).not.toBeVisible();
  await expect(page.getByRole('heading', { name: 'Explora por antojo' })).not.toBeVisible();
  await expect(page.getByRole('complementary', { name: /Beneficios previstos/ })).not.toBeVisible();
  await search.fill('producto-inexistente');
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByText('No encontramos favoritos con esos filtros.')).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar todos los favoritos' }).click();
  await expect(page.getByRole('article')).toHaveCount(4);
  await expect(search).toHaveValue('');
  await search.press('Escape');
  await expect(search).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Buscar antojos', exact: true })).toBeFocused();
});

test('las categorías filtran los favoritos sin abrir una segunda vista', async ({ page }) => {
  await page.goto('/');
  await page.locator('#categorias').getByRole('button', { name: /Dulces/ }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'Box Picosita', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mix Gomitas', exact: true })).toBeVisible();
  await expect(page.locator('#categorias').getByRole('button', { name: /Dulces/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Mostrar todos los favoritos' }).click();
  await expect(page.getByRole('article')).toHaveCount(4);
  expect(new URL(page.url()).pathname).toBe('/');
});

test('catálogo, carrito y cuenta navegan a sus vistas', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.getByRole('button', { name: isMobile ? 'Ver catálogo' : 'Explorar catálogo', exact: true }).click();
  await expect(page).toHaveURL(/\/catalogo$/);
  await page.goBack();
  await page.getByRole('button', { name: 'Carrito: 0 productos', exact: true }).click();
  await expect(page).toHaveURL(/\/carrito$/);
  await expect(page.getByText('Tu carrito está vacío.')).toBeVisible();
  await page.goBack();
  if (!isMobile) {
    await page.getByRole('button', { name: 'Mi cuenta', exact: true }).click();
    await expect(page).toHaveURL(/\/iniciar-sesion$/);
    await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible();
  } else {
    expect(new URL(page.url()).pathname).toBe('/');
  }
});

test('agregar actualiza el carrito real y se conserva al recargar', async ({ page }) => {
  const products = await (await page.request.get(`${API_URL}/api/catalog/products`)).json();
  const product = products[0];
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Carrito: 0 productos', exact: true })).toBeVisible();
  const add = page.getByRole('button', { name: `Agregar ${product.name} al carrito`, exact: true });
  await add.click();
  await expect(page.getByRole('button', { name: 'Carrito: 1 producto', exact: true })).toBeVisible();
  await add.click();
  await expect(page.getByRole('button', { name: 'Carrito: 2 productos', exact: true })).toBeVisible();
  await expect(page.getByText(`${product.name} se agregó al carrito.`, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Carrito: 2 productos', exact: true })).toBeVisible();
});

test('inicio muestra la identidad y los cuatro primeros productos reales', async ({ page }) => {
  const products = await (await page.request.get(`${API_URL}/api/catalog/products`)).json();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Antojos para cada momento' })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(Math.min(products.length, 4));
  for (const { name } of products.slice(0, 4)) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
});
