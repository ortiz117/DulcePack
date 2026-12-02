import { test, expect } from '@playwright/test';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const API_URL = env.E2E_API_URL ?? 'http://127.0.0.1:8080';

const emptyCart = {
  items: [], itemCount: 0, subtotal: 0, shipping: 0, discount: 0, total: 0, couponCode: null,
};

const adminUser = {
  id: 'admin-id', email: 'admin@dulcepack.test', displayName: 'Administradora', role: 'ADMIN', status: 'ACTIVE',
};

const clientUser = {
  id: 'client-id', email: 'cliente@dulcepack.test', displayName: 'Julia Cliente', role: 'CLIENT', status: 'ACTIVE',
};

async function mockBaseApi(
  page: import('@playwright/test').Page,
  options: { currentUser?: typeof adminUser | typeof clientUser | null; onLogout?: () => void } = {},
) {
  const currentUser = options.currentUser === undefined ? adminUser : options.currentUser;
  let loggedOut = false;
  await page.route(`${API_URL}/api/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;

    if (path === '/api/cart') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(emptyCart) });
      return;
    }
    if (path === '/api/auth/login') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: adminUser }) });
      return;
    }
    if (path === '/api/users/me') {
      if (currentUser === null || loggedOut) {
        await route.fulfill({ status: 401, contentType: 'application/problem+json', body: JSON.stringify({ detail: 'No autenticado' }) });
      } else {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(currentUser) });
      }
      return;
    }
    if (path === '/api/auth/logout') {
      loggedOut = true;
      options.onLogout?.();
      await route.fulfill({ status: 204, body: '' });
      return;
    }
    if (path === '/api/admin/reports/orders/summary') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ totalOrders: 0, grossRevenue: 0, averageTicket: 0, ordersByStatus: {} }) });
      return;
    }
    if (path === '/api/admin/products') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }

    await route.fulfill({ status: 204, body: '' });
  });
}

test('el inicio de sesión general envía administradores directamente al dashboard', async ({ page }) => {
  await mockBaseApi(page);
  await page.goto('/iniciar-sesion');

  await page.getByLabel('Correo electrónico').fill(adminUser.email);
  await page.getByRole('textbox', { name: 'Contraseña' }).fill('Admin!Password2026');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();

  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Resumen' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('dulcepack-admin-session'))).toBe('active');
});

test('el panel administrativo permite volver a la tienda del cliente', async ({ page, isMobile }) => {
  await mockBaseApi(page);
  await page.addInitScript(() => sessionStorage.setItem('dulcepack-admin-session', 'active'));
  await page.goto('/admin/dashboard');

  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await page.getByRole('button', { name: 'Ir a la tienda' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1, name: /Antojos para/i })).toBeVisible();
});

test('un administrador puede volver al panel desde la tienda', async ({ page }) => {
  await mockBaseApi(page);
  await page.goto('/');

  const adminButton = page.getByRole('button', { name: 'Volver al panel administrativo' });
  await expect(adminButton).toBeVisible();
  await adminButton.click();

  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Resumen' })).toBeVisible();
});

test('un cliente no ve el acceso al panel administrativo', async ({ page }) => {
  await mockBaseApi(page, { currentUser: clientUser });
  await page.goto('/');

  await expect(page.getByRole('button', { name: 'Volver al panel administrativo' })).toHaveCount(0);
});

test('el acceso administrativo cabe en la tienda a tamaño tableta', async ({ page }) => {
  await page.setViewportSize({ width: 772, height: 433 });
  await mockBaseApi(page);
  await page.goto('/');

  await expect(page.getByRole('button', { name: 'Volver al panel administrativo' })).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.body.style.minHeight = '2000px';
  });
  await expect.poll(() => page.evaluate(() => {
    const header = document.querySelector('.site-header')?.getBoundingClientRect();
    const actions = document.querySelector('.header-actions')?.getBoundingClientRect();
    return Boolean(header && actions && actions.right <= header.right && document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  })).toBe(true);
});

test('el nombre del cliente es informativo y solo el botón explícito cierra sesión', async ({ page }) => {
  await mockBaseApi(page);
  await page.addInitScript(() => sessionStorage.setItem('dulcepack-user-name', 'Julia'));
  await page.goto('/');

  await expect(page.getByLabel('Cuenta de Julia')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cuenta de Julia' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
});

test('el pie de página ya no ofrece un acceso administrativo separado', async ({ page }) => {
  await mockBaseApi(page);
  await page.goto('/');

  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Administración' })).toHaveCount(0);
});

test('un marcador administrativo falsificado no autoriza rutas protegidas', async ({ page }) => {
  await mockBaseApi(page, { currentUser: null });
  await page.addInitScript(() => sessionStorage.setItem('dulcepack-admin-session', 'active'));
  await page.goto('/admin/dashboard');

  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('dulcepack-admin-session'))).toBeNull();
});

test('un cliente autenticado tampoco puede abrir el panel administrativo', async ({ page }) => {
  await mockBaseApi(page, { currentUser: clientUser });
  await page.addInitScript(() => sessionStorage.setItem('dulcepack-admin-session', 'active'));
  await page.goto('/admin/dashboard');

  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('dulcepack-admin-session'))).toBeNull();
});

test('la ruta administrativa base lleva a un administrador autenticado al dashboard', async ({ page }) => {
  await mockBaseApi(page);
  await page.goto('/admin');

  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Resumen' })).toBeVisible();
});

test('cerrar sesión desde una sección administrativa invalida la sesión completa', async ({ page, isMobile }) => {
  let logoutCalls = 0;
  await mockBaseApi(page, { onLogout: () => { logoutCalls += 1; } });
  await page.goto('/admin/productos');

  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();

  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect.poll(() => logoutCalls).toBe(1);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('dulcepack-admin-session'))).toBeNull();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('dulcepack-user-name'))).toBeNull();
});

test('cerrar sesión en la tienda tras salir del panel elimina también el acceso administrativo', async ({ page, isMobile }) => {
  let logoutCalls = 0;
  await mockBaseApi(page, { onLogout: () => { logoutCalls += 1; } });
  await page.goto('/admin/dashboard');
  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await page.getByRole('button', { name: 'Ir a la tienda' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => logoutCalls).toBe(1);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('dulcepack-admin-session'))).toBeNull();
  await page.goto('/admin/dashboard');
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
});
