import { request } from '@playwright/test';
import { API_URL, CLIENT_EMAIL, CLIENT_PASSWORD } from './helpers/api';

export default async function globalSetup() {
  const api = await request.newContext();
  try {
    const login = await api.post(`${API_URL}/api/auth/login`, {
      data: { email: CLIENT_EMAIL, password: CLIENT_PASSWORD },
    });
    if (login.ok()) return;
    if (login.status() !== 401) {
      throw new Error(`E2E client login probe failed (${login.status()}): ${await login.text()}`);
    }

    const registration = await api.post(`${API_URL}/api/auth/register`, {
      data: { email: CLIENT_EMAIL, password: CLIENT_PASSWORD, displayName: 'Cliente E2E' },
    });
    if (!registration.ok()) {
      throw new Error(`E2E client bootstrap failed (${registration.status()}): ${await registration.text()}`);
    }
  } finally {
    await api.dispose();
  }
}