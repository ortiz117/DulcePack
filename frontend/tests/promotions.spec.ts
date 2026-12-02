import { test, expect } from '@playwright/test';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const API_URL = env.E2E_API_URL ?? 'http://127.0.0.1:8080';
const emptyCart = {
  items: [], itemCount: 0, subtotal: 0, shipping: 0, discount: 0, total: 0, couponCode: null,
};
const cartWithItem = {
  items: [{ productSlug: 'gomitas-ositos', name: 'Gomitas ositos', imageUrl: null, unitPrice: 80, quantity: 1, lineTotal: 80, available: true }],
  itemCount: 1, subtotal: 80, shipping: 0, discount: 0, total: 80, couponCode: null,
};

test('Promociones muestra una oferta real y permite aplicarla al carrito', async ({ page, isMobile }) => {
  let couponPayload: Record<string, unknown> | null = null;
  await page.route(`${API_URL}/api/**`, async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;

    if (path === '/api/cart' && request.method() === 'GET') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(cartWithItem) });
      return;
    }
    if (path === '/api/cart/coupon' && request.method() === 'POST') {
      couponPayload = request.postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...cartWithItem, discount: 50, total: 30, couponCode: 'DULCE50' }),
      });
      return;
    }
    if (path === '/api/users/me') {
      await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
      return;
    }
    if (path === '/api/catalog/categories' || path === '/api/catalog/products') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/');
  if (isMobile) {
    await page.locator('#promociones').scrollIntoViewIfNeeded();
  } else {
    await page.getByRole('link', { name: 'Promociones' }).click();
    await expect(page).toHaveURL(/\/#promociones$/);
  }
  await expect(page.getByRole('heading', { name: 'Ahorra $50 MXN con DULCE50' })).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar DULCE50 al carrito' }).click();

  await expect.poll(() => couponPayload).toEqual({ code: 'DULCE50' });
  await expect(page).toHaveURL(/\/carrito$/);
});

test('Promociones lleva al catálogo sin aplicar un cupón a un carrito vacío', async ({ page }) => {
  let couponRequests = 0;
  await page.route(`${API_URL}/api/**`, async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;

    if (path === '/api/cart' && request.method() === 'GET') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(emptyCart) });
      return;
    }
    if (path === '/api/cart/coupon' && request.method() === 'POST') {
      couponRequests += 1;
      await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
      return;
    }
    if (path === '/api/users/me') {
      await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
      return;
    }
    if (path === '/api/catalog/categories' || path === '/api/catalog/products') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Elegir productos para usar DULCE50' }).click();

  await expect(page).toHaveURL(/\/catalogo$/);
  expect(couponRequests).toBe(0);
});