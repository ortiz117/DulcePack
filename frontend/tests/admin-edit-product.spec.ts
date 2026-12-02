import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import { API_URL, enableAdminSession, updateAdminProductViaApi } from './helpers/api';

test('un id de producto desconocido reemplaza la ruta y atrás no vuelve a atraparse en ella', async ({ page }) => {
  await enableAdminSession(page);
  await page.goto('/admin/dashboard');
  await page.evaluate(() => {
    history.pushState({}, '', '/admin/productos/no-existe/editar');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  await expect(page).toHaveURL(/\/admin\/productos$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Productos e inventario' })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Resumen' })).toBeVisible();
});

for (const malformedPath of [
  '/admin/productos//editar',
  '/admin/productos/fiesta/editar/',
  '/admin/productos/fiesta/editar/extra',
]) {
  test(`la ruta malformada ${malformedPath} se reemplaza por el listado`, async ({ page }) => {
    await enableAdminSession(page);
    await page.goto(malformedPath);

    await expect(page).toHaveURL(/\/admin\/productos$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Productos e inventario' })).toBeVisible();
  });
}

test('editar producto exige una sesión administrativa activa', async ({ page }) => {
  await page.goto('/admin/productos/fiesta/editar');

  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenido de nuevo' })).toBeVisible();
});

test('editar otra fila precarga los datos del producto seleccionado', async ({ page }) => {
  await enableAdminSession(page);
  const product = await (await page.request.get(`${API_URL}/api/admin/products/picosita`)).json();
  await page.goto('/admin/productos');
  await page.getByRole('button', { name: 'Editar Box Picosita' }).click();

  await expect(page).toHaveURL(/\/admin\/productos\/.+\/editar$/);
  await expect(page.getByLabel('Nombre')).toHaveValue(product.name);
  await expect(page.getByLabel('Descripción')).toHaveValue(product.description);
  await expect(page.getByLabel('Precio')).toHaveValue(String(product.price));
  await expect(page.getByLabel('Stock', { exact: true })).toHaveValue(String(product.stock));
  await expect(page.getByLabel('Categoría')).toHaveValue(product.category.charAt(0).toUpperCase() + product.category.slice(1));
  await expect(page.getByLabel('Etiquetas')).toHaveValue(product.tags.join(', '));
});

test('editar carga el detalle aunque el producto no aparezca en el listado limitado', async ({ page }) => {
  await enableAdminSession(page);
  const product = await (await page.request.get(`${API_URL}/api/admin/products/fiesta`)).json();
  await page.route(`${API_URL}/api/admin/products`, route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: '[]',
  }));

  await page.goto('/admin/productos/fiesta/editar');

  await expect(page.getByLabel('Nombre')).toHaveValue(product.name);
  await expect(page.getByLabel('Stock', { exact: true })).toHaveValue(String(product.stock));
  await expect(page.getByLabel('Stock mínimo')).toHaveValue(String(product.minimumStock));
});

test('cambiar entre categorías de edición selecciona la categoría de cada producto sin estado residual', async ({ page }) => {
  await enableAdminSession(page);
  await page.goto('/admin/productos/gomitas/editar');

  const category = page.getByLabel('Categoría');
  await expect(category).toHaveValue('Dulces');
  await category.selectOption('Paquetes');

  await page.evaluate(() => {
    history.pushState({}, '', '/admin/productos/pelis/editar');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.getByLabel('Nombre')).toHaveValue('Noche de Pelis');
  await expect(page.getByLabel('Categoría')).toHaveValue('Botanas');

  await page.evaluate(() => {
    history.pushState({}, '', '/admin/productos/gomitas/editar');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.getByLabel('Nombre')).toHaveValue('Mix Gomitas');
  await expect(page.getByLabel('Categoría')).toHaveValue('Dulces');
});

test('editar valida y persiste los cambios en la API real', async ({ page }) => {
  await enableAdminSession(page);
  const original = await (await page.request.get(`${API_URL}/api/admin/products/fiesta`)).json();
  try {
    await page.goto('/admin/productos/fiesta/editar');
    const price = page.getByLabel('Precio');
    await price.fill('0');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(price).toHaveJSProperty('validity.valid', false);
    await expect(page).toHaveURL(/\/admin\/productos\/fiesta\/editar$/);

    const updatedPrice = Number(original.price) + 1;
    await price.fill(String(updatedPrice));
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page).toHaveURL(/\/admin\/productos$/);
    const updated = await (await page.request.get(`${API_URL}/api/admin/products/fiesta`)).json();
    expect(Number(updated.price)).toBe(updatedPrice);
  } finally {
    await updateAdminProductViaApi(page, 'fiesta', {
      name: original.name,
      description: original.description,
      price: Number(original.price),
      stock: original.stock,
      minimumStock: original.minimumStock,
      category: original.category,
      tags: original.tags,
    });
  }
});

test('cambiar entre ids de edición reinicia los estados transitorios de la instancia', async ({ page }) => {
  await enableAdminSession(page);
  await page.goto('/admin/productos/fiesta/editar');

  await page.locator('input[type="file"]').setInputFiles({
    name: 'fiesta.png',
    mimeType: 'image/png',
    buffer: Buffer.from('imagen fiesta'),
  });
  await page.locator('.upload-zone').dispatchEvent('dragenter');
  await expect(page.locator('[aria-label="Archivo seleccionado"]')).toHaveText('fiesta.png');
  await expect(page.locator('.upload-zone')).toHaveClass(/is-dragging/);

  await page.evaluate(() => {
    history.pushState({}, '', '/admin/productos/picosita/editar');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  await expect(page.getByLabel('Nombre')).toHaveValue('Box Picosita');
  await expect(page.locator('[aria-label="Archivo seleccionado"]')).toHaveCount(0);
  await expect(page.locator('.upload-zone')).not.toHaveClass(/is-dragging/);

  await page.locator('input[type="file"]').setInputFiles({
    name: 'not-image.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('no es imagen'),
  });
  await expect(page.getByRole('alert')).toHaveText('Selecciona un archivo de imagen válido.');

  await page.evaluate(() => {
    history.pushState({}, '', '/admin/productos/fiesta/editar');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  await expect(page.getByLabel('Nombre')).toHaveValue('Pack Fiesta Dulce');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('editar producto es responsive y cumple WCAG AA', async ({ page }) => {
  await enableAdminSession(page);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/admin/productos/fiesta/editar');
    await page.evaluate(() => document.fonts.ready);
    const dimensions = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: window.innerWidth }));
    expect(dimensions.content, `editar producto desborda a ${width}px`).toBeLessThanOrEqual(dimensions.viewport);
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/admin/productos/fiesta/editar');
  const scan = async () => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect((await scan()).violations).toEqual([]);

  await page.locator('input[type="file"]').setInputFiles({
    name: 'edicion.png',
    mimeType: 'image/png',
    buffer: Buffer.from('imagen de edición'),
  });
  expect((await scan()).violations).toEqual([]);
});