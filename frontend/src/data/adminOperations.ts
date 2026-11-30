import type { AdminOrder, AdminUser } from '../types/adminOperations';

// Registros visuales de Admin / 06 · Usuarios.png; son fixtures, no cuentas reales.
export const seedUsers: readonly AdminUser[] = [
  { id: 'u-isaac', name: 'Isaac Ortiz', email: 'isaac@email.com', role: 'Cliente', orders: 6, status: 'Activo' },
  { id: 'u-ana', name: 'Ana López', email: 'ana@email.com', role: 'Cliente', orders: 3, status: 'Activo' },
  { id: 'u-luis', name: 'Luis García', email: 'luis@email.com', role: 'Cliente', orders: 2, status: 'Activo' },
  { id: 'u-maria', name: 'María Admin', email: 'maria@dulcepack.mx', role: 'Administrador', orders: 0, status: 'Activo' },
  { id: 'u-marco', name: 'Marco Ruiz', email: 'marco@email.com', role: 'Cliente', orders: 1, status: 'Suspendido' },
];

// Datos ficticios transcritos de Admin / 05 · Pedidos.png. No provienen de clientes reales.
export const seedOrders: readonly AdminOrder[] = [
  { id: 'DP-1048', customer: 'Isaac Ortiz', total: 635, dateLabel: '6 nov', status: 'Pendiente' },
  { id: 'DP-1047', customer: 'Ana López', total: 348, dateLabel: '6 nov', status: 'Preparando' },
  { id: 'DP-1046', customer: 'Luis García', total: 219, dateLabel: '5 nov', status: 'Enviado' },
  { id: 'DP-1045', customer: 'Karla Díaz', total: 189, dateLabel: '5 nov', status: 'Entregado' },
  { id: 'DP-1044', customer: 'Marco Ruiz', total: 447, dateLabel: '4 nov', status: 'Cancelado' },
  { id: 'DP-1043', customer: 'Sofía Pérez', total: 258, dateLabel: '4 nov', status: 'Entregado' },
];
