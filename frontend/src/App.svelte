<script lang="ts">
  import Home from './pages/Home.svelte';
  import Catalog from './pages/Catalog.svelte';
  import ProductDetail from './pages/ProductDetail.svelte';
  import Cart from './pages/Cart.svelte';
  import Checkout from './pages/Checkout.svelte';
  import Confirmation from './pages/Confirmation.svelte';
  import Login from './pages/Login.svelte';
  import Register from './pages/Register.svelte';
  import AdminLogin from './pages/AdminLogin.svelte';
  import AdminDashboard from './pages/AdminDashboard.svelte';
  import AdminProducts from './pages/AdminProducts.svelte';
  import AdminInventory from './pages/AdminInventory.svelte';
  import AdminNewProduct from './pages/AdminNewProduct.svelte';
  import AdminOrders from './pages/AdminOrders.svelte';
  import AdminUsers from './pages/AdminUsers.svelte';
  import type { CartItem, Product } from './types/product';
  import type { CartSummary } from './lib/api/cart';
  import { fetchCart, addCartItem, updateCartItem, removeCartItem, applyCoupon, clearCoupon } from './lib/api/cart';
  import { login as loginRequest, register as registerRequest, logout as logoutRequest, currentUser } from './lib/api/auth';
  import type { SessionUser } from './lib/api/auth';
  import { createOrder, fetchOrder } from './lib/api/orders';
  import type { Order } from './lib/api/orders';

  type NavigationOptions = { replace?: boolean };
  type CheckoutDetails = { customerName: string; deliveryAddress: string };

  const adminProductEditPath = /^\/admin\/productos\/([^/]+)\/editar$/;
  const isProtectedAdminPath = (value: string) => value.startsWith('/admin/');

  function normalizeAdminProductPath(value: string) {
    if (
      value.startsWith('/admin/productos/')
      && value !== '/admin/productos/nuevo'
      && !adminProductEditPath.test(value)
    ) return '/admin/productos';
    return value;
  }

  function resolvePath(value: string) {
    if (isProtectedAdminPath(value) && sessionStorage.getItem('dulcepack-admin-session') !== 'active') return '/admin';
    return normalizeAdminProductPath(value);
  }

  const initialPath = resolvePath(window.location.pathname);
  if (initialPath !== window.location.pathname) history.replaceState({}, '', initialPath);
  let path = $state(initialPath);
  let editProductId = $derived(path.match(adminProductEditPath)?.[1] ?? '');
  let cart = $state<CartItem[]>([]);
  let summary = $state<CartSummary>({
    items: [], itemCount: 0, subtotal: 0, shipping: 0, discount: 0, total: 0, couponCode: null,
  });
  let coupon = $state('DULCE50');
  let cartCount = $derived(summary.itemCount);
  let subtotal = $derived(summary.subtotal);
  let shipping = $derived(summary.shipping);
  let discount = $derived(summary.discount);
  let orderTotal = $derived(summary.total);
  let loading = $state(true);
  let notice = $state('');
  let user = $state<SessionUser | null>(null);
  let orderCode = $state('');
  let lastOrder = $state<Order | null>(null);

  function applySummary(value: CartSummary) {
    summary = value;
    cart = value.items.map(item => ({
      product: {
        id: item.productSlug,
        name: item.name,
        shortName: item.name,
        description: '',
        price: item.unitPrice,
        currency: 'MXN' as const,
        category: 'dulces' as const,
        image: item.imageUrl ?? '',
        available: item.available,
      },
      quantity: item.quantity,
    }));
    coupon = value.couponCode ?? '';
  }

  function fail(error: unknown) {
    notice = error instanceof Error ? error.message : 'No fue posible completar la operación.';
  }

  function loadCart() {
    return fetchCart().then(applySummary).catch(fail).finally(() => loading = false);
  }

  loadCart();
  currentUser().then(value => {
    user = value;
    sessionStorage.setItem('dulcepack-user-name', value.displayName.split(/\s+/)[0]);
    if (isProtectedAdminPath(path) && value.role !== 'ADMIN') updatePath('/admin', { replace: true });
  }).catch(() => {
    user = null;
    sessionStorage.removeItem('dulcepack-admin-session');
    if (isProtectedAdminPath(path)) updatePath('/admin', { replace: true });
  });

  async function addToCart(product: Product, quantity = 1) {
    try {
      applySummary(await addCartItem({ productSlug: product.id, quantity }));
      notice = `${quantity} ${product.name} agregados al carrito.`;
    } catch (error) { fail(error); }
  }

  async function updateCart(productId: string, quantity: number) {
    try { applySummary(await updateCartItem(productId, quantity)); } catch (error) { fail(error); }
  }

  async function removeFromCart(productId: string) {
    try { applySummary(await removeCartItem(productId)); } catch (error) { fail(error); }
  }

  async function applyCouponCode(code: string) {
    try {
      applySummary(code.trim() ? await applyCoupon(code) : await clearCoupon());
    } catch (error) { fail(error); }
  }

  async function login(email: string, password: string) {
    try {
      const result = await loginRequest(email, password);
      user = result.user;
      sessionStorage.setItem('dulcepack-user-name', result.user.displayName.split(/\s+/)[0]);
      await loadCart();
      navigate('/');
    } catch (error) { fail(error); }
  }

  async function register(name: string, email: string, password: string) {
    await registerRequest({ displayName: name, email, password });
    const result = await loginRequest(email, password);
    user = result.user;
    sessionStorage.setItem('dulcepack-user-name', result.user.displayName.split(/\s+/)[0]);
    await loadCart();
    navigate('/');
  }

  async function logout() {
    try {
      await logoutRequest();
      user = null;
      sessionStorage.removeItem('dulcepack-user-name');
      await loadCart();
      navigate('/');
    } catch (error) { fail(error); }
  }

  async function completeOrder(details: CheckoutDetails) {
    if (!user) {
      notice = 'Inicia sesión para confirmar tu pedido.';
      navigate('/iniciar-sesion');
      return;
    }
    try {
      const key = sessionStorage.getItem('dulcepack-checkout-key') ?? crypto.randomUUID();
      sessionStorage.setItem('dulcepack-checkout-key', key);
      const result = await createOrder({
        customerName: details.customerName,
        email: user?.email ?? '',
        deliveryAddress: details.deliveryAddress,
      }, key);
      orderCode = result.code;
      lastOrder = await fetchOrder(result.code);
      sessionStorage.removeItem('dulcepack-checkout-key');
      await loadCart();
      navigate(`/confirmacion?pedido=${encodeURIComponent(result.code)}`);
    } catch (error) { fail(error); }
  }

  function updatePath(nextPath: string, options: NavigationOptions = {}) {
    const target = new URL(nextPath, window.location.origin);
    const allowedPath = resolvePath(target.pathname);
    const targetLocation = allowedPath === target.pathname
      ? `${allowedPath}${target.search}${target.hash}`
      : allowedPath;
    const currentLocation = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (targetLocation !== currentLocation) {
      if (options.replace) history.replaceState({}, '', targetLocation);
      else history.pushState({}, '', targetLocation);
    }
    path = allowedPath;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  const navigate = (nextPath: string) => updatePath(nextPath);
  const replaceNavigate = (nextPath: string) => updatePath(nextPath, { replace: true });

  window.addEventListener('popstate', () => {
    const nextPath = resolvePath(window.location.pathname);
    if (nextPath !== window.location.pathname) history.replaceState({}, '', nextPath);
    path = nextPath;
  });
</script>

{#if notice}<div class="notice" role="status">{notice}</div>{/if}
{#if path === '/admin/productos/nuevo'}
  <AdminNewProduct {navigate} {replaceNavigate} />
{:else if editProductId}
  {#key editProductId}
    <AdminNewProduct productId={editProductId} {navigate} {replaceNavigate} />
  {/key}
{:else if path === '/admin/usuarios'}
  <AdminUsers {navigate} />
{:else if path === '/admin/pedidos'}
  <AdminOrders {navigate} />
{:else if path === '/admin/productos'}
  <AdminProducts {navigate} />
{:else if path === '/admin/inventario'}
  <AdminInventory {navigate} />
{:else if path === '/admin/dashboard'}
  <AdminDashboard {navigate} />
{:else if path === '/admin'}
  <AdminLogin {navigate} />
{:else if path === '/registro'}
  <Register {navigate} {register} />
{:else if path === '/recuperar'}
  <Login {navigate} {login} recover />
{:else if path === '/iniciar-sesion'}
  <Login {navigate} {login} />
{:else if path === '/confirmacion'}
  <Confirmation {navigate} {cartCount} {lastOrder} {orderCode} />
{:else if path === '/checkout'}
  <Checkout {cart} {cartCount} {subtotal} {shipping} {discount} {orderTotal} {navigate} {completeOrder} />
{:else if path === '/carrito'}
  <Cart {cart} {cartCount} {subtotal} {shipping} {discount} total={orderTotal} {navigate} {updateCart} {removeFromCart} {applyCouponCode} bind:coupon />
{:else if path.startsWith('/producto/')}
  <ProductDetail productId={path.split('/').pop() ?? ''} {navigate} {cartCount} {addToCart} />
{:else if path === '/catalogo'}
  <Catalog {navigate} {cartCount} {addToCart} />
{:else}
  <Home {navigate} {cartCount} {addToCart} />
{/if}
