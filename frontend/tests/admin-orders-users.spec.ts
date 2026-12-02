import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import { API_URL, CLIENT_EMAIL, createClientOrder, enableAdminSession } from './helpers/api';

test('pedidos muestra órdenes reales de la API', async ({ page }) => {
  const order = await createClientOrder(page);
  await enableAdminSession(page);
  await page.goto('/admin/pedidos');

  await expect(page.getByRole('heading', { level: 1, name: 'Pedidos' })).toBeVisible();
  const table = page.getByRole('table', { name: 'Pedidos administrados' });
  await expect(table.getByRole('row', { name: new RegExp(`${order.code} Cliente E2E`) })).toBeVisible();
});

test('usuarios muestra las cuentas reales de la API', async ({ page }) => {
  await enableAdminSession(page);
  const users = await (await page.request.get(`${API_URL}/api/admin/users?size=100`)).json();
  const client = users.content.find((user: { email: string }) => user.email === CLIENT_EMAIL);
  expect(client).toBeTruthy();
  await page.goto('/admin/usuarios');

  await expect(page.getByRole('heading', { level: 1, name: 'Usuarios' })).toBeVisible();
  const table = page.getByRole('table', { name: 'Usuarios administrados' });
  await expect(table.getByRole('row', { name: new RegExp(`Cliente E2E ${CLIENT_EMAIL} Cliente`) })).toBeVisible();
});

test('usuarios exige sesión y se abre desde la navegación administrativa', async ({ page, isMobile }) => {
  await page.goto('/admin/usuarios');
  await expect(page).toHaveURL(/\/iniciar-sesion$/);

  await enableAdminSession(page);
  await page.goto('/admin/pedidos');
  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await page.getByRole('button', { name: 'Usuarios' }).click();

  await expect(page).toHaveURL(/\/admin\/usuarios$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Usuarios' })).toBeVisible();
  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await expect(page.getByRole('button', { name: 'Usuarios' })).toHaveAttribute('aria-current', 'page');
});

test('el detalle de pedido muestra productos, cliente y total en un diálogo', async ({ page }) => {
  const order = await createClientOrder(page);
  await enableAdminSession(page);
  await page.goto('/admin/pedidos');
  await page.getByRole('button', { name: `Ver detalle de ${order.code}` }).click();

  const detail = page.getByRole('dialog', { name: `Detalle del pedido ${order.code}` });
  await expect(detail).toBeVisible();
  await expect(detail.getByText('Cliente E2E')).toBeVisible();
  await expect(detail.getByText(order.items[0].productName)).toBeVisible();
  await expect(detail.getByText(`$${order.total}`, { exact: true })).toBeVisible();
  await detail.getByRole('button', { name: 'Cerrar detalle' }).click();
  await expect(detail).not.toBeVisible();
});

test('pedidos y usuarios son responsive y cumplen WCAG AA', async ({ page }) => {
  await enableAdminSession(page);
  for (const path of ['/admin/pedidos', '/admin/usuarios']) {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const dimensions = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: window.innerWidth }));
      expect(dimensions.content, `${path} desborda a ${width}px`).toBeLessThanOrEqual(dimensions.viewport);
      if (width <= 800) {
        const table = await page.getByRole('region', { name: /Tabla desplazable de (pedidos|usuarios)/ }).evaluate(element => ({ scroll: element.scrollWidth, client: element.clientWidth }));
        expect(table.scroll).toBeGreaterThan(table.client);
        await expect(page.getByText('Desliza horizontalmente para ver todos los datos.')).toBeVisible();
      }
    }

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  }
});
