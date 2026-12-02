import { test, expect, type Page } from '@playwright/test';
import { API_URL, CLIENT_EMAIL, CLIENT_PASSWORD } from './helpers/api';

const uniqueEmail = () => `cliente-${Date.now()}-${Math.floor(Math.random() * 10000)}@dulcepack.test`;

async function fillValidRegistration(page: Page, email = uniqueEmail()) {
  await page.goto('/registro');
  await page.getByLabel('Nombre completo').fill('Julia Ortiz');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill('Password123!');
  await page.getByLabel('Confirmar contraseña').fill('Password123!');
}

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

test('cada campo de contraseña se puede mostrar u ocultar de forma independiente', async ({ page }) => {
  await page.goto('/registro');
  const passwordInput = page.getByLabel('Contraseña', { exact: true });
  const confirmationInput = page.getByLabel('Confirmar contraseña');

  await passwordInput.fill('Password123!');
  await confirmationInput.fill('Password123!');
  await expect(passwordInput).toHaveAttribute('type', 'password');
  await expect(confirmationInput).toHaveAttribute('type', 'password');

  await page.getByRole('button', { name: 'Mostrar contraseña', exact: true }).click();
  await expect(passwordInput).toHaveAttribute('type', 'text');
  await expect(confirmationInput).toHaveAttribute('type', 'password');

  await page.getByRole('button', { name: 'Mostrar confirmación de contraseña' }).click();
  await expect(passwordInput).toHaveAttribute('type', 'text');
  await expect(confirmationInput).toHaveAttribute('type', 'text');

  await page.getByRole('button', { name: 'Ocultar contraseña', exact: true }).click();
  await expect(passwordInput).toHaveAttribute('type', 'password');
  await expect(confirmationInput).toHaveAttribute('type', 'text');
});

test('el registro refleja la política de contraseña y no envía datos inválidos', async ({ page }) => {
  let registrationRequests = 0;
  page.on('request', request => {
    if (request.url() === `${API_URL}/api/auth/register` && request.method() === 'POST') registrationRequests += 1;
  });

  await page.goto('/registro');
  await page.getByLabel('Nombre completo').fill('Julia Ortiz');
  await page.getByLabel('Correo electrónico').fill(uniqueEmail());

  await expect(page.getByTestId('password-character-count')).toHaveText('0/72 caracteres');
  await expect(page.getByTestId('password-requirements-count')).toHaveText('0 de 5 requisitos cumplidos');
  await expect(page.getByLabel('Entre 12 y 72 caracteres: pendiente')).toBeVisible();

  const invalidPasswords = [
    ['Aa1!short', 'La contraseña debe tener entre 12 y 72 caracteres.'],
    ['password123!', 'Incluye al menos una letra mayúscula.'],
    ['PASSWORD123!', 'Incluye al menos una letra minúscula.'],
    ['Password!!!!', 'Incluye al menos un número.'],
    ['Password1234', 'Incluye al menos un carácter especial.'],
  ] as const;

  for (const [password, message] of invalidPasswords) {
    await page.getByLabel('Contraseña', { exact: true }).fill(password);
    await page.getByLabel('Confirmar contraseña').fill(password);
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page.getByText(message, { exact: true })).toBeVisible();
  }
  expect(registrationRequests).toBe(0);

  await page.getByLabel('Contraseña', { exact: true }).fill(`Aa1!${'a'.repeat(69)}`);
  await expect(page.getByLabel('Contraseña', { exact: true })).toHaveValue(`Aa1!${'a'.repeat(68)}`);
  await expect(page.getByTestId('password-character-count')).toHaveText('72/72 caracteres');

  await page.getByLabel('Contraseña', { exact: true }).fill('Password123!');
  await expect(page.getByTestId('password-character-count')).toHaveText('12/72 caracteres');
  await expect(page.getByTestId('password-requirements-count')).toHaveText('5 de 5 requisitos cumplidos');
  await expect(page.getByLabel('Entre 12 y 72 caracteres: cumplido')).toBeVisible();
  await expect(page.getByLabel('Una letra mayúscula: cumplido')).toBeVisible();
  await expect(page.getByLabel('Una letra minúscula: cumplido')).toBeVisible();
  await expect(page.getByLabel('Un número: cumplido')).toBeVisible();
  await expect(page.getByLabel('Un carácter especial: cumplido')).toBeVisible();

  await page.getByLabel('Confirmar contraseña').fill('Password124!');
  await expect(page.getByText('Las contraseñas no coinciden.', { exact: true })).toBeVisible();
  await page.getByLabel('Confirmar contraseña').fill('Password123!');
  await expect(page.getByText('Las contraseñas coinciden.', { exact: true })).toBeVisible();
});

test('el registro muestra errores de validación y correo duplicado dentro del formulario', async ({ page }) => {
  await page.route(`${API_URL}/api/auth/register`, async route => {
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 400,
        code: 'VALIDATION_FAILED',
        message: 'Request validation failed',
        fieldErrors: { password: 'must include upper, lower, number and special characters' },
      }),
    });
  });
  await fillValidRegistration(page);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByText('La contraseña debe incluir mayúscula, minúscula, número y carácter especial.', { exact: true })).toBeVisible();
  await expect(page.locator('.notice')).toHaveCount(0);

  await page.unroute(`${API_URL}/api/auth/register`);
  await page.route(`${API_URL}/api/auth/register`, async route => {
    await route.fulfill({
      status: 409,
      contentType: 'application/json',
      body: JSON.stringify({ status: 409, code: 'EMAIL_ALREADY_REGISTERED', message: 'Email is already registered' }),
    });
  });
  await fillValidRegistration(page, 'duplicado@dulcepack.test');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByText('Este correo electrónico ya está registrado.', { exact: true })).toBeVisible();
  await expect(page.locator('.notice')).toHaveCount(0);
});

test('el registro presenta mensajes claros para límite de solicitudes y conexión', async ({ page }) => {
  await page.route(`${API_URL}/api/auth/register`, async route => {
    await route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({ status: 429, code: 'REGISTRATION_RATE_LIMITED', message: 'Too many registration attempts; try again later' }),
    });
  });
  await fillValidRegistration(page);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByText('Se alcanzó el límite de intentos. Espera unos minutos antes de volver a intentarlo.', { exact: true })).toBeVisible();

  await page.unroute(`${API_URL}/api/auth/register`);
  await page.route(`${API_URL}/api/auth/register`, async route => route.abort('failed'));
  await fillValidRegistration(page);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('region', { name: 'Crea tu cuenta' }).getByRole('alert')).toHaveText(
    'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
  );
});

test('el registro bloquea envíos duplicados mientras la solicitud está en curso', async ({ page }) => {
  let registrationRequests = 0;
  let releaseRequest: () => void = () => {};
  const requestCanFinish = new Promise<void>(resolve => { releaseRequest = resolve; });

  await page.route(`${API_URL}/api/auth/register`, async route => {
    registrationRequests += 1;
    await requestCanFinish;
    await route.fulfill({
      status: 409,
      contentType: 'application/json',
      body: JSON.stringify({ status: 409, code: 'EMAIL_ALREADY_REGISTERED', message: 'Email is already registered' }),
    });
  });

  await fillValidRegistration(page);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  const loadingButton = page.getByRole('button', { name: 'Creando cuenta...' });
  await expect(loadingButton).toBeDisabled();
  await page.locator('form').evaluate(form => {
    form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(100);
  expect(registrationRequests).toBe(1);
  releaseRequest();
  await expect(page.getByText('Este correo electrónico ya está registrado.', { exact: true })).toBeVisible();
});

test('el formulario de registro no provoca desbordamiento horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/registro');
  await expect(page.getByRole('heading', { name: 'Crea tu cuenta' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Requisitos de contraseña' })).toBeVisible();
  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(hasHorizontalOverflow).toBeFalsy();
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
  await expect(page.getByText('Las contraseñas no coinciden.', { exact: true })).toBeVisible();

  await page.getByLabel('Confirmar contraseña').fill(CLIENT_PASSWORD);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/$/);
  if (!isMobile) await expect(page.getByRole('button', { name: 'Cuenta de Julia' })).toBeVisible();
  const me = await page.request.get(`${API_URL}/api/users/me`);
  expect(me.ok()).toBeTruthy();
});
