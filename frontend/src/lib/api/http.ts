import { API_BASE_URL } from './catalog';

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

function csrfHeader(): Record<string, string> {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
  return match ? { 'X-XSRF-TOKEN': decodeURIComponent(match[1]) } : {};
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  return requestWithRetry<T>(path, init, false);
}

async function requestWithRetry<T>(path: string, init: RequestInit, hasRetried: boolean): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(init.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(isMutation ? csrfHeader() : {}),
    ...((init.headers ?? {}) as Record<string, string>),
  };
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
  if (response.status === 401 && !hasRetried && path !== '/api/auth/refresh' && path !== '/api/auth/login') {
    const hasRefreshCookie = document.cookie.split(';').some(cookie => cookie.trim().startsWith('DP_REFRESH='));
    if (!hasRefreshCookie) {
      const error = new ApiError(response.status, 'UNAUTHORIZED', 'Authentication is required');
      throw error;
    }
    const refreshed = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: csrfHeader(),
    });
    if (refreshed.ok) return requestWithRetry<T>(path, init, true);
  }
  if (!response.ok) {
    let code = `HTTP_${response.status}`;
    let message = `Error ${response.status}`;
    try {
      const body = await response.json();
      code = body.code ?? code;
      message = body.message ?? message;
    } catch {
      /* respuesta sin cuerpo JSON */
    }
    throw new ApiError(response.status, code, message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export { API_BASE_URL };
