import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ADMIN_EMAIL as adminEmail, ADMIN_PASSWORD as adminPassword, API_URL } from './helpers/api';

import { enableAdminSession } from './helpers/api';

test('el dashboard redirige al login cuando no existe una sesión administrativa', async ({ page }) => {
  await page.goto('/admin/dashboard');
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenido de nuevo' })).toBeVisible();
});

test('una marca local falsificada no concede acceso administrativo', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('dulcepack-admin-session', 'active'));
  await page.goto('/admin/dashboard');

  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenido de nuevo' })).toBeVisible();
});

test('el acceso general reconoce credenciales administrativas y abre el dashboard', async ({ page }) => {
  await page.goto('/iniciar-sesion');

  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenido de nuevo' })).toBeVisible();
  await page.getByLabel('Correo electrónico').fill('otro@dulcepack.mx');
  await page.getByLabel('Contraseña').fill('incorrecta');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('status')).toBeVisible();
  await expect(page).toHaveURL(/\/iniciar-sesion$/);

  await page.getByLabel('Correo electrónico').fill(adminEmail);
  await page.getByLabel('Contraseña').fill(adminPassword);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();

  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Resumen' })).toBeVisible();
  const report = await (await page.request.get(`${API_URL}/api/admin/reports/orders/summary`)).json();
  await expect(page.getByText(`$${Number(report.grossRevenue).toLocaleString('es-MX')}`, { exact: true })).toBeVisible();
  await expect(page.getByText(String(report.totalOrders), { exact: true }).first()).toBeVisible();
});

test('volver tras pulsar Resumen en el dashboard regresa a la ruta anterior', async ({ page, isMobile }) => {
  await enableAdminSession(page);
  await page.goto('/catalogo');
  await page.evaluate(() => {
    history.pushState({}, '', '/admin/dashboard');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.getByRole('heading', { level: 1, name: 'Resumen' })).toBeVisible();

  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await page.getByRole('button', { name: 'Resumen', exact: true }).click();
  await page.goBack();

  await expect(page).toHaveURL(/\/catalogo$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Catálogo' })).toBeVisible();
});

test('el dashboard navega a todos los módulos administrativos reales', async ({ page, isMobile }) => {
  await enableAdminSession(page);
  await page.goto('/admin/dashboard');

  await expect(page.getByRole('heading', { name: 'Ventas semanales' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Gráfica de ventas semanales' })).toBeVisible();

  for (const [section, path] of [
    ['Productos', '/admin/productos'],
    ['Inventario', '/admin/inventario'],
    ['Pedidos', '/admin/pedidos'],
    ['Usuarios', '/admin/usuarios'],
    ['Resumen', '/admin/dashboard'],
  ] as const) {
    await page.goto('/admin/dashboard');
    if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
    await page.getByRole('button', { name: section, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  }

  await page.goto('/admin/dashboard');
  await page.getByRole('button', { name: 'Revisar pedidos' }).click();
  await expect(page).toHaveURL(/\/admin\/pedidos$/);

  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('dulcepack-admin-session'))).toBeNull();
  const me = await page.request.get(`${API_URL}/api/users/me`);
  expect(me.status()).toBe(401);
});

test('la navegación administrativa móvil se abre y cierra', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Interacción exclusiva del menú móvil');
  await enableAdminSession(page);
  await page.goto('/admin/dashboard');

  const menu = page.getByRole('navigation', { name: 'Administración' });
  await expect(menu).toBeHidden();
  await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await expect(menu).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar menú administrativo', exact: true }).click();
  await expect(menu).toBeHidden();
});

test('login y dashboard administrativos son accesibles y no desbordan', async ({ page }) => {
  await enableAdminSession(page);
  for (const path of ['/admin', '/admin/dashboard']) {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const dimensions = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: window.innerWidth }));
      expect(dimensions.content, `${path} desborda a ${width}px`).toBeLessThanOrEqual(dimensions.viewport);
    }

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  }
});
