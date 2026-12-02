import { apiRequest } from './http';

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  role: 'CLIENT' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
}

export interface AuthResponse {
  user: SessionUser;
}

export function register(payload: { email: string; password: string; displayName: string }): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) });
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function logout(): Promise<void> {
  return apiRequest<void>('/api/auth/logout', { method: 'POST' });
}

export function refresh(): Promise<void> {
  return apiRequest<void>('/api/auth/refresh', { method: 'POST' });
}

export function forgotPassword(email: string): Promise<void> {
  return apiRequest<void>('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token: string, password: string): Promise<void> {
  return apiRequest<void>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword: password }),
  });
}

export function currentUser(): Promise<SessionUser> {
  return apiRequest<SessionUser>('/api/users/me');
}
