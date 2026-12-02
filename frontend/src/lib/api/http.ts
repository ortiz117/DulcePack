import { API_BASE_URL } from './catalog';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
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
  const headers = new Headers(init.headers);
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (init.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (isMutation) {
    for (const [name, value] of Object.entries(csrfHeader())) headers.set(name, value);
  }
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
    let fieldErrors: Record<string, string> = {};
    try {
      const body = await response.json() as {
        code?: string;
        message?: string;
        fieldErrors?: Record<string, unknown>;
      };
      code = body.code ?? code;
      message = body.message ?? message;
      if (body.fieldErrors && typeof body.fieldErrors === 'object') {
        fieldErrors = Object.fromEntries(
          Object.entries(body.fieldErrors).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
        );
      }
    } catch {
      /* respuesta sin cuerpo JSON */
    }
    throw new ApiError(response.status, code, message, fieldErrors);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export { API_BASE_URL };
