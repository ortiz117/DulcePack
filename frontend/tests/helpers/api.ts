import { expect, type Page } from '@playwright/test';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
export const API_URL = env.E2E_API_URL ?? 'http://127.0.0.1:8080';
export const ADMIN_EMAIL = env.E2E_ADMIN_EMAIL ?? 'admin@dulcepack.mx';

function requiredTestCredential(name: 'E2E_ADMIN_PASSWORD' | 'E2E_CLIENT_PASSWORD'): string {
  const value = env[name];
  if (!value) throw new Error(`${name} must be configured for API-backed end-to-end tests`);
  return value;
}

export const ADMIN_PASSWORD = requiredTestCredential('E2E_ADMIN_PASSWORD');
export const CLIENT_PASSWORD = requiredTestCredential('E2E_CLIENT_PASSWORD');

export async function enableAdminSession(page: Page) {
  const response = await page.request.post(`${API_URL}/api/auth/login`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(response.ok(), `admin login failed: ${await response.text()}`).toBeTruthy();
  const state = await page.request.storageState();
  await page.context().addCookies(state.cookies);
  await page.addInitScript(() => sessionStorage.setItem('dulcepack-admin-session', 'active'));
}

export async function registerClient(page: Page, email: string, displayName = 'Julia Ortiz') {
  const response = await page.request.post(`${API_URL}/api/auth/register`, {
    data: { email, password: CLIENT_PASSWORD, displayName },
  });
  expect(response.ok(), `client registration failed: ${await response.text()}`).toBeTruthy();
}

export async function loginClient(page: Page, email: string) {
  const response = await page.request.post(`${API_URL}/api/auth/login`, {
    data: { email, password: CLIENT_PASSWORD },
  });
  expect(response.ok(), `client login failed: ${await response.text()}`).toBeTruthy();
  const state = await page.request.storageState();
  await page.context().addCookies(state.cookies);
}
