import { apiRequest } from './http';

export interface CartItem {
  productSlug: string;
  name: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  available: number;
}

export interface CartSummary {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  couponCode: string | null;
}

export interface AddCartItemPayload {
  productSlug: string;
  quantity: number;
}

export function fetchCart(): Promise<CartSummary> {
  return apiRequest<CartSummary>('/api/cart');
}

export function addCartItem(payload: AddCartItemPayload): Promise<CartSummary> {
  return apiRequest<CartSummary>('/api/cart/items', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCartItem(productSlug: string, quantity: number): Promise<CartSummary> {
  return apiRequest<CartSummary>(`/api/cart/items/${encodeURIComponent(productSlug)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
}

export function removeCartItem(productSlug: string): Promise<CartSummary> {
  return apiRequest<CartSummary>(`/api/cart/items/${encodeURIComponent(productSlug)}`, {
    method: 'DELETE',
  });
}

export function applyCoupon(code: string): Promise<CartSummary> {
  return apiRequest<CartSummary>('/api/cart/coupon', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function clearCoupon(): Promise<CartSummary> {
  return apiRequest<CartSummary>('/api/cart/coupon', { method: 'DELETE' });
}
