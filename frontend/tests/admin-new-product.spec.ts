import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import { API_URL, deleteAdminProduct, enableAdminSession } from './helpers/api';

test('nuevo producto exige una sesión administrativa activa', async ({ page }) => {
  await page.goto('/admin/productos/nuevo');

  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenido de nuevo' })).toBeVisible();
});

test('nuevo producto muestra el formulario con sus valores iniciales exactos', async ({ page }) => {
  await enableAdminSession(page);
  await page.goto('/admin/productos/nuevo');

  await expect(page.getByRole('heading', { level: 1, name: 'Nuevo producto' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Información del producto' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Imagen del producto' })).toBeVisible();
  await expect(page.getByLabel('Nombre')).toHaveValue('');
  await expect(page.getByLabel('Descripción')).toHaveValue('');
  await expect(page.getByLabel('Precio')).toHaveValue('1');
  await expect(page.getByLabel('Stock', { exact: true })).toHaveValue('0');
  await expect(page.getByLabel('Stock mínimo')).toHaveValue('0');
  await expect(page.getByLabel('Categoría')).toHaveValue('Dulces');
  await expect(page.getByLabel('Etiquetas')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Guardar producto' })).toBeVisible();
  await expect(page.getByText('Arrastra una imagen o haz clic para subir')).toBeVisible();
  await expect(page.locator('input[type="file"]')).toHaveAttribute('accept', 'image/*');
});

test('nuevo producto valida y persiste datos reales', async ({ page }) => {
  await enableAdminSession(page);
  await page.goto('/admin/productos/nuevo');

  const name = `Producto E2E ${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('Descripción').fill('Producto creado por Playwright contra la API real.');
  const price = page.getByLabel('Precio');
  await price.fill('0');
  await page.getByRole('button', { name: 'Guardar producto' }).click();
  await expect(price).toHaveJSProperty('validity.valid', false);
  await expect(page).toHaveURL(/\/admin\/productos\/nuevo$/);

  let created: { id: string; minimumStock: number } | undefined;
  try {
    await price.fill('125');
    await page.getByLabel('Stock', { exact: true }).fill('12');
    await page.getByLabel('Stock mínimo').fill('4');
    await page.getByLabel('Categoría').selectOption('Dulces');
    await page.getByLabel('Etiquetas').fill('E2E, Prueba');
    await page.getByRole('button', { name: 'Guardar producto' }).click();
    await expect(page).toHaveURL(/\/admin\/productos$/);
    const products = await (await page.request.get(`${API_URL}/api/admin/products`)).json();
    created = products.find((product: { name: string }) => product.name === name);
    expect(created).toBeDefined();
    expect(created!.minimumStock).toBe(4);
  } finally {
    if (created) await deleteAdminProduct(page, created.id);
  }
});

test('nuevo producto anuncia el nombre de la imagen seleccionada localmente', async ({ page }) => {
  await enableAdminSession(page);
  await page.goto('/admin/productos/nuevo');

  await page.locator('input[type="file"]').setInputFiles({
    name: 'pack-fiesta.png',
    mimeType: 'image/png',
    buffer: Buffer.from('imagen de prueba'),
  });

  await expect(page.locator('[aria-label="Archivo seleccionado"]')).toHaveText('pack-fiesta.png');
});

test('nuevo producto rechaza una selección que no es imagen y limpia el nombre', async ({ page }) => {
  await enableAdminSession(page);
  await page.goto('/admin/productos/nuevo');

  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: 'pack-fiesta.png',
    mimeType: 'image/png',
    buffer: Buffer.from('imagen de prueba'),
  });
  await expect(page.locator('[aria-label="Archivo seleccionado"]')).toHaveText('pack-fiesta.png');

  await fileInput.setInputFiles({
    name: 'notas.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('texto de prueba'),
  });

  await expect(page.locator('[aria-label="Archivo seleccionado"]')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveText('Selecciona un archivo de imagen válido.');

  await fileInput.setInputFiles({
    name: 'pack-recuperado.webp',
    mimeType: 'image/webp',
    buffer: Buffer.from('imagen válida'),
  });

  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('[aria-label="Archivo seleccionado"]')).toHaveText('pack-recuperado.webp');
});

test('nuevo producto acepta una imagen arrastrada y anuncia su nombre', async ({ page }) => {
  await enableAdminSession(page);
  await page.goto('/admin/productos/nuevo');

  const uploadZone = page.locator('.upload-zone');
  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['imagen de prueba'], 'pack-arrastrado.png', { type: 'image/png' }));
    return transfer;
  });

  await uploadZone.dispatchEvent('dragenter', { dataTransfer });
  await expect(uploadZone).toHaveClass(/is-dragging/);
  await uploadZone.dispatchEvent('dragover', { dataTransfer });
  const dropPrevented = await uploadZone.evaluate((element, transfer) => {
    const event = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer as DataTransfer });
    element.dispatchEvent(event);
    return event.defaultPrevented;
  }, dataTransfer);

  expect(dropPrevented).toBe(true);
  await expect(uploadZone).not.toHaveClass(/is-dragging/);
  await expect(page.locator('[aria-label="Archivo seleccionado"]')).toHaveText('pack-arrastrado.png');
});

test('nuevo producto rechaza un archivo arrastrado que no es imagen y limpia el nombre', async ({ page }) => {
  await enableAdminSession(page);
  await page.goto('/admin/productos/nuevo');

  await page.locator('input[type="file"]').setInputFiles({
    name: 'pack-fiesta.png',
    mimeType: 'image/png',
    buffer: Buffer.from('imagen de prueba'),
  });
  await expect(page.locator('[aria-label="Archivo seleccionado"]')).toHaveText('pack-fiesta.png');

  const uploadZone = page.locator('.upload-zone');
  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['texto de prueba'], 'notas.txt', { type: 'text/plain' }));
    return transfer;
  });
  const dropPrevented = await uploadZone.evaluate((element, transfer) => {
    const event = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer as DataTransfer });
    element.dispatchEvent(event);
    return event.defaultPrevented;
  }, dataTransfer);

  expect(dropPrevented).toBe(true);
  await expect(page.locator('[aria-label="Archivo seleccionado"]')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveText('Selecciona un archivo de imagen válido.');

  const validDataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['imagen válida'], 'pack-recuperado.png', { type: 'image/png' }));
    return transfer;
  });
  await uploadZone.dispatchEvent('drop', { dataTransfer: validDataTransfer });

  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('[aria-label="Archivo seleccionado"]')).toHaveText('pack-recuperado.png');
});

test('nuevo producto usa dos columnas en escritorio y no desborda entre 320 y 1440 píxeles', async ({ page }) => {
  await enableAdminSession(page);

  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/admin/productos/nuevo');
    await page.evaluate(() => document.fonts.ready);
    const dimensions = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: window.innerWidth }));
    expect(dimensions.content, `nuevo producto desborda a ${width}px`).toBeLessThanOrEqual(dimensions.viewport);
  }

  await page.setViewportSize({ width: 768, height: 1000 });
  await page.goto('/admin/productos/nuevo');
  const tabletFormBox = await page.getByRole('region', { name: 'Información del producto' }).boundingBox();
  const tabletImageBox = await page.getByRole('complementary', { name: 'Imagen del producto' }).boundingBox();
  expect(tabletFormBox).not.toBeNull();
  expect(tabletImageBox).not.toBeNull();
  expect(tabletImageBox!.y).toBeGreaterThan(tabletFormBox!.y + tabletFormBox!.height);

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/admin/productos/nuevo');
  const formBox = await page.getByRole('region', { name: 'Información del producto' }).boundingBox();
  const imageBox = await page.getByRole('complementary', { name: 'Imagen del producto' }).boundingBox();
  expect(formBox).not.toBeNull();
  expect(imageBox).not.toBeNull();
  expect(imageBox!.x).toBeGreaterThan(formBox!.x + formBox!.width);
});

test('nuevo producto cumple WCAG A y AA en estado inicial y con archivo seleccionado', async ({ page }) => {
  await enableAdminSession(page);
  await page.goto('/admin/productos/nuevo');

  const scan = async () => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect((await scan()).violations).toEqual([]);

  await page.locator('input[type="file"]').setInputFiles({
    name: 'pack-fiesta.png',
    mimeType: 'image/png',
    buffer: Buffer.from('imagen de prueba'),
  });
  expect((await scan()).violations).toEqual([]);
});
