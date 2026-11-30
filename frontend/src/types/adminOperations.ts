export type UserRole = 'Cliente' | 'Administrador';
export type UserStatus = 'Activo' | 'Suspendido';
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  orders: number;
  status: UserStatus;
}

export type OrderStatus = 'Pendiente' | 'Preparando' | 'Enviado' | 'Entregado' | 'Cancelado';
export interface AdminOrder {
  id: string;
  customer: string;
  total: number;
  dateLabel: string;
  status: OrderStatus;
}
