import { apiRequest } from './http';

export interface AdminProduct {
  id: string;
  name: string;
  shortName: string;
  description: string;
  price: number;
  category: string;
  flavor: string | null;
  stock: number;
  minimumStock: number;
  status: string;
  tags: string[];
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  role: 'CLIENT' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
}

export function fetchAdminProducts(query = ''): Promise<AdminProduct[]> {
  const normalizedQuery = query.trim();
  const search = normalizedQuery ? `?query=${encodeURIComponent(normalizedQuery)}` : '';
  return apiRequest<AdminProduct[]>(`/api/admin/products${search}`);
}

export function fetchAdminProduct(slug: string): Promise<AdminProduct> {
  return apiRequest<AdminProduct>(`/api/admin/products/${encodeURIComponent(slug)}`);
}

export function createAdminProduct(form: FormData): Promise<AdminProduct> {
  return apiRequest<AdminProduct>('/api/admin/products', { method: 'POST', body: form });
}

export function updateAdminProduct(slug: string, form: FormData): Promise<AdminProduct> {
  return apiRequest<AdminProduct>(`/api/admin/products/${encodeURIComponent(slug)}`, {
    method: 'PUT',
    body: form,
  });
}

export function deleteAdminProduct(slug: string): Promise<void> {
  return apiRequest<void>(`/api/admin/products/${encodeURIComponent(slug)}`, { method: 'DELETE' });
}

export function fetchAdminUsers(): Promise<AdminUser[]> {
  return apiRequest<{ content: AdminUser[] }>('/api/admin/users?size=100')
    .then((page) => page.content);
}

export function setUserStatus(id: string, status: AdminUser['status']): Promise<AdminUser> {
  return apiRequest<AdminUser>(`/api/admin/users/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}
