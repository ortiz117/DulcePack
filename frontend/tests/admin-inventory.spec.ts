import { test, expect } from '@playwright/test';
import { enableAdminSession } from './helpers/api';

test('la ruta anterior de inventario exige sesión y se normaliza al módulo unificado', async ({ page }) => {
  await page.goto('/admin/inventario');
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenido de nuevo' })).toBeVisible();

  await enableAdminSession(page);
  await page.goto('/admin/inventario');

  await expect(page).toHaveURL(/\/admin\/productos$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Productos e inventario' })).toBeVisible();
});
