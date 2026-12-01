import { test, expect } from '@playwright/test';
import { API_URL, CLIENT_EMAIL, CLIENT_PASSWORD } from './helpers/api';

const uniqueEmail = () => `cliente-${Date.now()}-${Math.floor(Math.random() * 10000)}@dulcepack.test`;

test('Mi cuenta abre el inicio de sesión y permite entrar con una cuenta real', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Mi cuenta', exact: true }).click();

  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenido de nuevo' })).toBeVisible();
  await page.getByLabel('Correo electrónico').fill(CLIENT_EMAIL);
  await page.getByLabel('Contraseña').fill(CLIENT_PASSWORD);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();

  await expect(page).toHaveURL(/\/$/);
  if (!isMobile) await expect(page.getByRole('button', { name: 'Cuenta de Cliente' })).toBeVisible();
});

test('una sesión de cliente se puede cerrar desde la cabecera', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Mi cuenta', exact: true }).click();
  await page.getByLabel('Correo electrónico').fill(CLIENT_EMAIL);
  await page.getByLabel('Contraseña').fill(CLIENT_PASSWORD);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();

  await expect(page.getByRole('button', { name: 'Mi cuenta', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('dulcepack-user-name'))).toBeNull();
});

test('una sesión conocida se renueva cuando expira la cookie de acceso', async ({ page, isMobile }) => {
  await page.goto('/iniciar-sesion');
  await page.getByLabel('Correo electrónico').fill(CLIENT_EMAIL);
  await page.getByLabel('Contraseña').fill(CLIENT_PASSWORD);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.reload();

  if (!isMobile) await expect(page.getByRole('button', { name: 'Cuenta de Cliente' })).toBeVisible();
  const me = await page.request.get(`${API_URL}/api/users/me`);
  expect(me.ok()).toBeTruthy();
});

test('el registro valida la confirmación de contraseña y crea una sesión real', async ({ page, isMobile }) => {
  const email = uniqueEmail();
  await page.goto('/iniciar-sesion');
  await page.getByRole('button', { name: '¿No tienes cuenta? Regístrate' }).click();

  await expect(page).toHaveURL(/\/registro$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Crea tu cuenta' })).toBeVisible();
  await page.getByLabel('Nombre completo').fill('Julia Ortiz');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(CLIENT_PASSWORD);
  await page.getByLabel('Confirmar contraseña').fill('otra-clave');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('status')).toContainText('Las contraseñas no coinciden');

  await page.getByLabel('Confirmar contraseña').fill(CLIENT_PASSWORD);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/$/);
  if (!isMobile) await expect(page.getByRole('button', { name: 'Cuenta de Julia' })).toBeVisible();
  const me = await page.request.get(`${API_URL}/api/users/me`);
  expect(me.ok()).toBeTruthy();
});
