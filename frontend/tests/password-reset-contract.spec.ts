import { test, expect } from '@playwright/test';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const API_URL = env.E2E_API_URL ?? 'http://127.0.0.1:8080';
const emptyCart = {
  items: [], itemCount: 0, subtotal: 0, shipping: 0, discount: 0, total: 0, couponCode: null,
};

test('recuperación envía el contrato newPassword esperado por el backend', async ({ page }) => {
  let payload: Record<string, unknown> | null = null;
  await page.route(`${API_URL}/api/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (url.pathname === '/api/cart') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(emptyCart) });
      return;
    }
    if (url.pathname === '/api/users/me') {
      await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
      return;
    }
    if (url.pathname === '/api/auth/reset-password') {
      payload = request.postDataJSON() as Record<string, unknown>;
      await route.fulfill({ status: 204, body: '' });
      return;
    }

    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/recuperar?token=token-de-prueba');
  await page.getByRole('textbox', { name: 'Contraseña' }).fill('Nueva!Password2026');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();

  await expect.poll(() => payload).toEqual({
    token: 'token-de-prueba',
    newPassword: 'Nueva!Password2026',
  });
});

test('recuperación refleja la política de contraseñas del backend', async ({ page }) => {
  await page.route(`${API_URL}/api/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/cart') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(emptyCart) });
      return;
    }
    await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/recuperar?token=token-de-prueba');
  const password = page.getByRole('textbox', { name: 'Contraseña' });

  await expect(password).toHaveAttribute('minlength', '12');
  await expect(password).toHaveAttribute('maxlength', '72');
  await expect(password).toHaveAttribute('pattern');
  await expect(password).toHaveAttribute('placeholder', /mayúscula.*minúscula.*número.*especial/i);
});

test('registro refleja la misma política de contraseñas', async ({ page }) => {
  await page.route(`${API_URL}/api/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/cart') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(emptyCart) });
      return;
    }
    await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/registro');
  const password = page.getByRole('textbox', { name: 'Contraseña', exact: true });
  const confirmation = page.getByRole('textbox', { name: 'Confirmar contraseña' });

  for (const input of [password, confirmation]) {
    await expect(input).toHaveAttribute('minlength', '12');
    await expect(input).toHaveAttribute('maxlength', '72');
    await expect(input).toHaveAttribute('pattern');
  }
});
