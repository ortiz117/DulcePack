import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { API_URL } from './helpers/api';

import { enableAdminSession } from './helpers/api';

test('productos administrativos exige una sesión activa', async ({ page }) => {
  await page.goto('/admin/productos');
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenido de nuevo' })).toBeVisible();
});

test('productos e inventario reúne métricas, existencias y gestión esencial', async ({ page }) => {
  await enableAdminSession(page);
  const products = await (await page.request.get(`${API_URL}/api/admin/products`)).json();
  expect(products.length).toBeGreaterThan(0);
  const product = products[0];
  await page.goto('/admin/productos');

  await expect(page.getByRole('heading', { level: 1, name: 'Productos e inventario' })).toBeVisible();
  const metrics = page.getByRole('region', { name: 'Resumen de resultados mostrados' });
  await expect(metrics.getByText('Unidades mostradas')).toBeVisible();
  await expect(metrics.getByText('Stock bajo mostrado')).toBeVisible();
  await expect(metrics.getByText('Agotados mostrados')).toBeVisible();
  await expect(page.getByText('Se muestran hasta 100 resultados. Usa la búsqueda para localizar otros productos.')).toBeVisible();

  const table = page.getByRole('table', { name: 'Productos administrados' });
  await expect(table.getByRole('columnheader')).toHaveText([
    'Producto', 'Categoría', 'Precio', 'Disponible', 'Mínimo', 'Estado', 'Acciones',
  ]);
  await expect(table.getByText(product.name, { exact: true }).first()).toBeVisible();
  const productRow = table.getByRole('row', { name: new RegExp(product.name) });
  await expect(productRow.getByText(String(product.stock), { exact: true })).toBeVisible();
  await expect(productRow.getByText(String(product.minimumStock), { exact: true })).toBeVisible();
  await expect(productRow.getByRole('button', { name: `Editar ${product.name}` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nuevo producto' })).toBeVisible();

  const searchResponse = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/api/admin/products' && url.searchParams.get('query') === product.name;
  });
  await page.getByRole('searchbox', { name: 'Buscar producto' }).fill(product.name);
  await searchResponse;
  await expect(table.getByRole('row')).toHaveCount(2);
  await expect(table.getByText(product.name, { exact: true })).toBeVisible();
});

test('nuevo producto y editar navegan a sus formularios correspondientes', async ({ page, isMobile }) => {
  await enableAdminSession(page);
  const product = await (await page.request.get(`${API_URL}/api/admin/products/fiesta`)).json();
  await page.goto('/admin/productos');

  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await expect(page.getByRole('button', { name: 'Productos e inventario' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: 'Inventario', exact: true })).toHaveCount(0);
  if (isMobile) await page.getByRole('button', { name: 'Cerrar menú administrativo', exact: true }).click();
  await page.getByRole('button', { name: 'Nuevo producto' }).click();
  await expect(page).toHaveURL(/\/admin\/productos\/nuevo$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Nuevo producto' })).toBeVisible();

  await page.goto('/admin/productos');
  await page.getByRole('button', { name: 'Editar Pack Fiesta Dulce' }).click();
  await expect(page).toHaveURL(/\/admin\/productos\/.+\/editar$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Editar producto' })).toBeVisible();
  await expect(page).toHaveTitle('Editar producto | DulcePack');
  await expect(page.getByLabel('Nombre')).toHaveValue(product.name);
  await expect(page.getByLabel('Descripción')).toHaveValue(product.description);
  await expect(page.getByLabel('Precio')).toHaveValue(String(product.price));
  await expect(page.getByLabel('Stock', { exact: true })).toHaveValue(String(product.stock));
  await expect(page.getByLabel('Stock mínimo')).toHaveValue(String(product.minimumStock));
  await expect(page.getByLabel('Categoría')).toHaveValue(product.category.charAt(0).toUpperCase() + product.category.slice(1));
  await expect(page.getByLabel('Etiquetas')).toHaveValue(product.tags.join(', '));
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
});

test('productos e inventario es responsive y cumple las comprobaciones automáticas WCAG AA', async ({ page }) => {
  await enableAdminSession(page);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/admin/productos');
    await page.evaluate(() => document.fonts.ready);
    const dimensions = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: window.innerWidth }));
    expect(dimensions.content, `productos desborda a ${width}px`).toBeLessThanOrEqual(dimensions.viewport);
    if (width <= 800) {
      const tableScroll = await page.getByRole('region', { name: 'Tabla desplazable de productos' }).evaluate(element => ({ scroll: element.scrollWidth, client: element.clientWidth }));
      expect(tableScroll.scroll).toBeGreaterThan(tableScroll.client);
    }
  }

  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/admin/productos');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(results.violations).toEqual([]);
});