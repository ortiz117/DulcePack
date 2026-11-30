import { test, expect } from '@playwright/test';

async function enableSession(page: import('@playwright/test').Page) {
  await page.addInitScript(() => sessionStorage.setItem('dulcepack-admin-session', 'active'));
}

for (const path of ['/admin/pedidos', '/admin/usuarios']) {
  test(`el módulo protege el acceso directo a ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Acceso administrativo' })).toBeVisible();
  });
}

test('el detalle permite avanzar un pedido simulado y descartar cambios sin guardarlos', async ({ page }) => {
  await enableSession(page);
  await page.goto('/admin/pedidos');
  const open = page.getByRole('button', { name: 'Ver detalle de DP-1048', exact: true });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Pedido DP-1048' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Isaac Ortiz');
  await dialog.getByLabel('Nuevo estado').selectOption('Preparando');
  await dialog.getByRole('button', { name: 'Guardar cambio simulado' }).click();
  await expect(page.getByRole('row', { name: /DP-1048/ })).toContainText('Preparando');
  await expect(dialog).toContainText('Pendiente → Preparando');
  await dialog.getByLabel('Nuevo estado').selectOption('Enviado');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page.getByRole('row', { name: /DP-1048/ })).toContainText('Preparando');
  await page.getByRole('button', { name: 'Ver detalle de DP-1044', exact: true }).click();
  await expect(page.getByRole('dialog').getByLabel('Nuevo estado')).toBeDisabled();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Guardar cambio simulado' })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('row', { name: /DP-1048/ })).toContainText('Pendiente');
});

test('los filtros de pedidos combinan búsqueda y estado y recuperan resultados vacíos', async ({ page }) => {
  await enableSession(page);
  await page.goto('/admin/pedidos');
  await page.getByRole('button', { name: 'Buscar y filtrar pedidos' }).click();
  await page.getByLabel('Buscar pedidos', { exact: true }).fill(' SOFIA ');
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('row', { name: /DP-1043/ })).toBeVisible();
  await page.getByLabel('Estado del pedido', { exact: true }).selectOption('Pendiente');
  await expect(page.getByText('No hay pedidos con esos filtros.')).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar todos los pedidos', exact: true }).click();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(7);
  await page.getByLabel('Estado del pedido', { exact: true }).selectOption('Cancelado');
  await expect(page.getByRole('row', { name: /DP-1044/ })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros de pedidos' }).click();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(7);
});

test('el dashboard conecta Pedidos y Usuarios y cerrar sesión protege el historial', async ({ page, isMobile }) => {
  await enableSession(page);
  await page.goto('/admin/dashboard');
  await page.getByRole('button', { name: 'Revisar pedidos', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/pedidos$/);
  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await page.getByRole('navigation', { name: 'Administración' }).getByRole('button', { name: 'Usuarios', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Usuarios', exact: true })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Usuarios de demostración' }).getByRole('row')).toHaveCount(6);
  await expect(page.getByRole('row', { name: /Marco Ruiz/ })).toContainText('Suspendido');
  await expect(page.getByRole('row', { name: /María Admin/ })).toContainText('Administrador');
  await page.getByRole('button', { name: 'Notificaciones' }).click();
  await expect(page.getByRole('status')).toContainText('No hay notificaciones nuevas');
  await page.getByRole('button', { name: 'Cerrar aviso' }).click();
  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await expect(page.getByRole('button', { name: 'Usuarios', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/admin$/);
});

test('Usuarios permite cambiar rol y estado solo en la demostración', async ({ page, isMobile }) => {
  await enableSession(page);
  await page.goto('/admin/usuarios');
  await page.getByRole('button', { name: 'Gestionar a Marco Ruiz', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Usuario Marco Ruiz' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Estado del usuario', { exact: true }).selectOption('Activo');
  await dialog.getByRole('button', { name: 'Guardar cambios simulados' }).click();
  await expect(page.getByRole('row', { name: /Marco Ruiz/ })).toContainText('Activo');
  await dialog.getByLabel('Estado del usuario', { exact: true }).selectOption('Suspendido');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('row', { name: /Marco Ruiz/ })).toContainText('Activo');
  await page.getByRole('button', { name: 'Gestionar a Ana López', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Rol del usuario', { exact: true }).selectOption('Administrador');
  await page.getByRole('button', { name: 'Guardar cambios simulados' }).click();
  await page.getByRole('button', { name: 'Cerrar detalle', exact: true }).click();
  await expect(page.getByRole('row', { name: /Ana López/ })).toContainText('Administrador');
  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Pedidos', exact: true }).click();
  if (isMobile) await page.getByRole('button', { name: 'Abrir menú administrativo' }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Usuarios', exact: true }).click();
  await expect(page.getByRole('row', { name: /Ana López/ })).toContainText('Administrador');
  await page.reload();
  await expect(page.getByRole('row', { name: /Ana López/ })).toContainText('Cliente');
  await expect(page.getByRole('row', { name: /Marco Ruiz/ })).toContainText('Suspendido');
});

test('no se puede suspender ni degradar al último administrador activo', async ({ page }) => {
  await enableSession(page);
  await page.goto('/admin/usuarios');
  await page.getByRole('button', { name: 'Gestionar a María Admin', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Rol del usuario', { exact: true }).selectOption('Cliente');
  await dialog.getByRole('button', { name: 'Guardar cambios simulados' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Debe quedar al menos un administrador activo.');
  await expect(page.getByRole('row', { name: /María Admin/ })).toContainText('Administrador');
  await dialog.getByLabel('Rol del usuario', { exact: true }).selectOption('Administrador');
  await dialog.getByLabel('Estado del usuario', { exact: true }).selectOption('Suspendido');
  await dialog.getByRole('button', { name: 'Guardar cambios simulados' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Debe quedar al menos un administrador activo.');
  await expect(page.getByRole('row', { name: /María Admin/ })).toContainText('Activo');
});

test('Usuarios combina búsqueda, rol y estado con recuperación del estado vacío', async ({ page }) => {
  await enableSession(page);
  await page.goto('/admin/usuarios');
  const filters = page.getByRole('button', { name: 'Buscar y filtrar usuarios' });
  await expect(filters).toBeVisible();
  await filters.click();
  await page.getByLabel('Buscar usuarios', { exact: true }).fill(' GARCIA ');
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('row', { name: /Luis García/ })).toBeVisible();
  await page.getByLabel('Filtrar por rol', { exact: true }).selectOption('Administrador');
  await expect(page.getByText('No hay usuarios con esos filtros.')).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar todos los usuarios', exact: true }).click();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(6);
  await page.getByLabel('Filtrar por estado', { exact: true }).selectOption('Suspendido');
  await expect(page.getByRole('row', { name: /Marco Ruiz/ })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros de usuarios' }).click();
  await page.getByLabel('Buscar usuarios', { exact: true }).fill('maria@dulcepack.mx');
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('row', { name: /María Admin/ })).toBeVisible();
});

test('Pedidos muestra los seis registros de Figma y la navegación activa', async ({ page }) => {
  await enableSession(page);
  await page.goto('/admin/pedidos');
  await expect(page.getByRole('heading', { level: 1, name: 'Pedidos', exact: true })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Pedidos de demostración' }).getByRole('row')).toHaveCount(7);
  await expect(page.getByRole('row', { name: /DP-1048/ })).toContainText('Isaac Ortiz');
  await expect(page.getByRole('row', { name: /DP-1048/ })).toContainText('$635');
  await expect(page.getByRole('row', { name: /DP-1044/ })).toContainText('Cancelado');
  await expect(page.getByText('Modo demostración', { exact: false })).toBeVisible();
});
