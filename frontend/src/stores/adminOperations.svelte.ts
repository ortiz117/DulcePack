import { seedOrders, seedUsers } from '../data/adminOperations';
import type { AdminOrder, AdminUser, OrderStatus, UserRole, UserStatus } from '../types/adminOperations';

// Memoria de esta pestaña; no usa API, cookies ni almacenamiento persistente.
export const adminOperations = $state({
  users: seedUsers.map(user => ({ ...user })) as AdminUser[],
  orders: seedOrders.map(order => ({ ...order })) as AdminOrder[],
  history: {} as Record<string, string[]>,
});

export const orderTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  Pendiente: ['Preparando', 'Cancelado'],
  Preparando: ['Enviado', 'Cancelado'],
  Enviado: ['Entregado'],
  Entregado: [],
  Cancelado: [],
};

export function changeUser(id: string, role: UserRole, status: UserStatus): string {
  const user = adminOperations.users.find(item => item.id === id);
  if (!user) return 'El usuario ya no está disponible.';
  const removesActiveAdmin = user.role === 'Administrador' && user.status === 'Activo'
    && (role !== 'Administrador' || status !== 'Activo');
  const anotherActiveAdmin = adminOperations.users.some(item =>
    item.id !== id && item.role === 'Administrador' && item.status === 'Activo');
  if (removesActiveAdmin && !anotherActiveAdmin) return 'Debe quedar al menos un administrador activo.';
  user.role = role;
  user.status = status;
  return '';
}

export function changeOrderStatus(id: string, next: OrderStatus): boolean {
  const order = adminOperations.orders.find(item => item.id === id);
  if (!order || !orderTransitions[order.status].includes(next)) return false;
  const change = `${order.status} → ${next}`;
  order.status = next;
  adminOperations.history[id] = [...(adminOperations.history[id] ?? []), change];
  return true;
}
