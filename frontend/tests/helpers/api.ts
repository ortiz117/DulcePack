import { expect, type Page } from '@playwright/test';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
export const API_URL = env.E2E_API_URL ?? 'http://127.0.0.1:8080';
export const ADMIN_EMAIL = env.E2E_ADMIN_EMAIL ?? 'admin@dulcepack.mx';
export const CLIENT_EMAIL = env.E2E_CLIENT_EMAIL ?? 'e2e-client@dulcepack.test';

function requiredTestCredential(name: 'E2E_ADMIN_PASSWORD' | 'E2E_CLIENT_PASSWORD'): string {
  const value = env[name];
  if (!value) throw new Error(`${name} must be configured for API-backed end-to-end tests`);
  return value;
}

export const ADMIN_PASSWORD = requiredTestCredential('E2E_ADMIN_PASSWORD');
export const CLIENT_PASSWORD = requiredTestCredential('E2E_CLIENT_PASSWORD');

type BrowserCookie = {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'Strict' | 'Lax' | 'None';
};

export async function enableAdminSession(page: Page) {
  const response = await page.request.post(`${API_URL}/api/auth/login`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(response.ok(), `admin login failed: ${await response.text()}`).toBeTruthy();

  const setCookieHeader = response.headers()['set-cookie'];
  if (setCookieHeader) {
    const cookies = setCookieHeader.split('\n').map(line => line.trim());
    for (const cookieLine of cookies) {
      const [nameValue, ...attrs] = cookieLine.split(';').map(value => value.trim());
      const separator = nameValue.indexOf('=');
      if (separator < 1) continue;
      const cookie: BrowserCookie = {
        name: nameValue.slice(0, separator),
        value: nameValue.slice(separator + 1),
        domain: '127.0.0.1',
        path: '/',
      };
      for (const attr of attrs) {
        const lowerAttr = attr.toLowerCase();
        if (lowerAttr.startsWith('domain=')) cookie.domain = attr.substring(7);
        else if (lowerAttr.startsWith('path=')) cookie.path = attr.substring(5);
        else if (lowerAttr === 'httponly') cookie.httpOnly = true;
        else if (lowerAttr === 'secure') cookie.secure = true;
        else if (lowerAttr.startsWith('samesite=')) {
          const sameSite = attr.substring(9).trim().toLowerCase();
          if (sameSite === 'lax') cookie.sameSite = 'Lax';
          else if (sameSite === 'strict') cookie.sameSite = 'Strict';
          else if (sameSite === 'none') cookie.sameSite = 'None';
        }
        else if (lowerAttr.startsWith('expires=')) {
          cookie.expires = Math.floor(new Date(attr.substring(8)).getTime() / 1000);
        } else if (lowerAttr.startsWith('max-age=')) {
          cookie.expires = Math.floor(Date.now() / 1000) + Number.parseInt(attr.substring(8), 10);
        }
      }
      await page.context().addCookies([cookie]);
    }
  }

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

export async function csrfHeaders(page: Page): Promise<Record<string, string>> {
  const state = await page.request.storageState();
  const token = state.cookies.find(cookie => cookie.name === 'XSRF-TOKEN');
  expect(token, 'the authenticated API context must expose an XSRF-TOKEN cookie').toBeDefined();
  return { 'X-XSRF-TOKEN': decodeURIComponent(token!.value) };
}

export async function createClientOrder(page: Page, productSlug = 'fiesta') {
  await loginClient(page, CLIENT_EMAIL);
  await page.request.get(`${API_URL}/api/cart`);
  const headers = await csrfHeaders(page);
  const cartResponse = await page.request.post(`${API_URL}/api/cart/items`, {
    data: { productSlug, quantity: 1 },
    headers,
  });
  expect(cartResponse.ok(), `adding an order fixture to the real cart failed: ${await cartResponse.text()}`).toBeTruthy();

  const email = CLIENT_EMAIL;
  const orderResponse = await page.request.post(`${API_URL}/api/orders`, {
    data: { customerName: 'Cliente E2E', email, deliveryAddress: 'Calle Dulce 123' },
    headers: { ...(await csrfHeaders(page)), 'Idempotency-Key': crypto.randomUUID() },
  });
  expect(orderResponse.ok(), `creating an order fixture failed: ${await orderResponse.text()}`).toBeTruthy();
  return orderResponse.json();
}

export async function deleteAdminProduct(page: Page, slug: string) {
  const response = await page.request.delete(`${API_URL}/api/admin/products/${encodeURIComponent(slug)}`, {
    headers: await csrfHeaders(page),
  });
  expect(response.ok(), `deleting E2E product ${slug} failed: ${await response.text()}`).toBeTruthy();
}

export async function updateAdminProductViaApi(page: Page, slug: string, product: {
  name: string;
  description: string;
  price: number;
  stock: number;
  minimumStock: number;
  category: string;
  tags: string[];
}) {
  const response = await page.request.put(`${API_URL}/api/admin/products/${encodeURIComponent(slug)}`, {
    headers: await csrfHeaders(page),
    multipart: {
      product: {
        name: 'product.json',
        mimeType: 'application/json',
        buffer: (globalThis as unknown as { Buffer: { from(value: string): never } }).Buffer.from(JSON.stringify(product)),
      },
    },
  });
  expect(response.ok(), `restoring E2E product ${slug} failed: ${await response.text()}`).toBeTruthy();
  return response.json();
}
