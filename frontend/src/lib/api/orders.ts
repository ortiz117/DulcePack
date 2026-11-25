import { apiRequest } from './http';

export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  code: string;
  customerName: string;
  email: string;
  deliveryAddress: string;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  status: 'PENDING' | 'PREPARING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  createdAt: string;
}

export interface OrderPage {
  content: Order[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface OrderReport {
  totalOrders: number;
  grossRevenue: number;
  averageTicket: number;
  ordersByStatus: Record<string, number>;
}

export interface CreateOrderPayload {
  customerName: string;
  email: string;
  deliveryAddress: string;
  couponCode: string | null;
  items: { productSlug: string; quantity: number }[];
}

export function createOrder(payload: CreateOrderPayload, idempotencyKey: string): Promise<Order> {
  return apiRequest<Order>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export function fetchOrder(code: string): Promise<Order> {
  return apiRequest<Order>(`/api/orders/${encodeURIComponent(code)}`);
}

export function fetchAdminOrders(page = 0, size = 20): Promise<OrderPage> {
  return apiRequest<OrderPage>(`/api/admin/orders?page=${page}&size=${size}`);
}

export function updateOrderStatus(code: string, status: Order['status']): Promise<Order> {
  return apiRequest<Order>(`/api/admin/orders/${encodeURIComponent(code)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function fetchOrderReport(): Promise<OrderReport> {
  return apiRequest<OrderReport>('/api/admin/reports/orders/summary');
}
