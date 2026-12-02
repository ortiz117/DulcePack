import { test, expect } from '@playwright/test';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const API_URL = env.E2E_API_URL ?? 'http://127.0.0.1:8080';
const adminUser = {
  id: 'admin-id', email: 'admin@dulcepack.test', displayName: 'Administradora', role: 'ADMIN', status: 'ACTIVE',
};
const emptyCart = {
  items: [], itemCount: 0, subtotal: 0, shipping: 0, discount: 0, total: 0, couponCode: null,
};

test('productos administrativos conservan el boundary multipart generado por el navegador', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('dulcepack-admin-session', 'active'));

  let contentType = '';
  await page.route(`${API_URL}/api/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (url.pathname === '/api/cart') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(emptyCart) });
      return;
    }
    if (url.pathname === '/api/users/me') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(adminUser) });
      return;
    }
    if (url.pathname === '/api/admin/products' && request.method() === 'POST') {
      contentType = request.headers()['content-type'] ?? '';
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'nuevo-producto', name: 'Nuevo producto', shortName: 'Nuevo producto',
          description: 'Descripción', price: 25, category: 'dulces', flavor: null,
          stock: 3, minimumStock: 0, status: 'ACTIVE', tags: ['Nuevo'],
        }),
      });
      return;
    }
    if (url.pathname === '/api/admin/products') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }

    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/admin/productos/nuevo');
  await page.getByLabel('Nombre').fill('Nuevo producto');
  await page.getByLabel('Descripción').fill('Descripción');
  await page.getByLabel('Precio').fill('25');
  await page.getByLabel('Stock', { exact: true }).fill('3');
  await page.getByLabel('Categoría').selectOption({ label: 'Dulces' });
  await page.getByLabel('Etiquetas').fill('Nuevo');
  await page.getByRole('button', { name: 'Guardar producto' }).click();

  await expect.poll(() => contentType).toContain('multipart/form-data; boundary=');
  expect(contentType).not.toContain('application/json');
});
