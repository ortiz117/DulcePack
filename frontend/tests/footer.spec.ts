import { test, expect } from '@playwright/test';

test('el pie ofrece navegación de cliente sin un acceso administrativo separado', async ({ page }) => {
  await page.goto('/catalogo');
  const footer = page.getByRole('contentinfo');

  await expect(footer.getByRole('link', { name: 'Favoritos' })).toHaveAttribute('href', '/#favoritos');
  await expect(footer.getByRole('link', { name: 'Categorías' })).toHaveAttribute('href', '/#categorias');

  await footer.getByRole('link', { name: 'Carrito' }).click();
  await expect(page).toHaveURL(/\/carrito$/);
  await page.goBack();

  await expect(footer.getByRole('link', { name: 'Administración' })).toHaveCount(0);
  await expect(footer.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', '/iniciar-sesion');
});