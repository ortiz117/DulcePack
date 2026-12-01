import { test, expect } from '@playwright/test';
import { API_URL, CLIENT_EMAIL, loginClient } from './helpers/api';

test('los productos agregados llegan al carrito y permiten cambiar cantidades', async ({ page }) => {
  const product = await (await page.request.get(`${API_URL}/api/catalog/products/fiesta`)).json();
  await page.goto('/producto/fiesta');
  await page.getByRole('button', { name: 'Agregar 1 Pack Fiesta Dulce al carrito' }).click();
  await page.getByRole('button', { name: /Carrito: 1 producto/ }).click();

  await expect(page).toHaveURL(/\/carrito$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Tu carrito' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Pack Fiesta Dulce' })).toContainText(`$${product.price} MXN`);

  await page.getByRole('button', { name: 'Aumentar Pack Fiesta Dulce', exact: true }).click();
  await expect(page.getByRole('article', { name: 'Pack Fiesta Dulce' })).toContainText(`$${product.price * 2} MXN`);
  await page.getByRole('button', { name: 'Disminuir Pack Fiesta Dulce', exact: true }).click();
  await expect(page.getByRole('article', { name: 'Pack Fiesta Dulce' })).toContainText(`$${product.price} MXN`);
  await page.getByRole('button', { name: 'Eliminar Pack Fiesta Dulce' }).click();
  await expect(page.getByText('Tu carrito está vacío.')).toBeVisible();
});

test('el checkout valida los datos y confirma un pedido real', async ({ page, isMobile }) => {
  await loginClient(page, CLIENT_EMAIL);
  await page.goto('/producto/fiesta');
  await page.getByRole('button', { name: 'Agregar 1 Pack Fiesta Dulce al carrito' }).click();
  await page.getByRole('button', { name: 'Carrito: 0 productos' }).click();
  await page.getByRole('button', { name: 'Continuar al pago' }).click();

  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Finalizar pedido' })).toBeVisible();
  await page.getByLabel('Nombre completo').fill('Julia Ortiz');
  await page.getByLabel('Dirección').fill('Calle Dulce 123');
  await page.getByLabel('Número de tarjeta').fill('4242 4242 4242 4242');
  if (!isMobile) {
    await page.getByLabel('Ciudad').fill('Ciudad de México');
    await page.getByLabel('Código postal').fill('01000');
    await page.getByLabel('Vencimiento').fill('12/30');
    await page.getByLabel('CVV').fill('123');
  }
  await page.getByRole('button', { name: /^Pagar \$[\d.,]+ MXN$/ }).click();

  await expect(page).toHaveURL(/\/confirmacion\?pedido=DP-\d{6,}$/);
  await expect(page.getByRole('heading', { level: 1, name: isMobile ? '¡Pedido listo!' : '¡Pedido confirmado!' })).toBeVisible();
  await expect(page.getByText(/DP-\d{6,}/).first()).toBeAttached();
});
