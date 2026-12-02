<script lang="ts">
  import { setContext } from 'svelte';
  import Home from './pages/Home.svelte';
  import Catalog from './pages/Catalog.svelte';
  import ProductDetail from './pages/ProductDetail.svelte';
  import Cart from './pages/Cart.svelte';
  import Checkout from './pages/Checkout.svelte';
  import Confirmation from './pages/Confirmation.svelte';
  import Login from './pages/Login.svelte';
  import Register from './pages/Register.svelte';

  import AdminDashboard from './pages/AdminDashboard.svelte';
  import AdminProducts from './pages/AdminProducts.svelte';
  import AdminNewProduct from './pages/AdminNewProduct.svelte';
  import AdminOrders from './pages/AdminOrders.svelte';
  import AdminUsers from './pages/AdminUsers.svelte';
  import Toast from './components/Toast.svelte';
  import type { CartItem, Product } from './types/product';
  import type { CartSummary } from './lib/api/cart';
  import { fetchCart, addCartItem, updateCartItem, removeCartItem, applyCoupon, clearCoupon } from './lib/api/cart';
  import { login as loginRequest, register as registerRequest, logout as logoutRequest, currentUser } from './lib/api/auth';
  import type { SessionUser } from './lib/api/auth';
  import { createOrder, fetchOrder } from './lib/api/orders';
  import type { Order } from './lib/api/orders';
  import { ApiError } from './lib/api/http';

  type NavigationOptions = { replace?: boolean };
  type CheckoutDetails = { customerName: string; deliveryAddress: string };
  type ToastType = 'success' | 'error' | 'warning' | 'info';

  const adminProductEditPath = /^\/admin\/productos\/([^/]+)\/editar$/;
  const isProtectedAdminPath = (value: string) => value === '/admin' || value.startsWith('/admin/');

  function normalizeAdminProductPath(value: string) {
    if (value === '/admin/inventario') return '/admin/productos';
    if (
      value.startsWith('/admin/productos/')
      && value !== '/admin/productos/nuevo'
      && !adminProductEditPath.test(value)
    ) return '/admin/productos';
    return value;
  }

  const initialPath = normalizeAdminProductPath(window.location.pathname);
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
  let noticeType = $state<ToastType>('info');
  let noticeId = $state(0);
  let user = $state<SessionUser | null>(null);
  let authReady = $state(false);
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

  function showNotice(message: string, type: ToastType = 'info') {
    notice = message;
    noticeType = type;
    noticeId += 1;
  }

  function friendlyError(error: unknown): string {
    if (error instanceof ApiError) {
      if (error.code.includes('STOCK')) return 'No hay existencias suficientes para completar la operación.';
      if (error.code.includes('COUPON')) return 'El cupón no es válido o ya no está disponible.';
      if (error.code.includes('LOGIN') || error.code === 'INVALID_CREDENTIALS') {
        return error.status === 429
          ? 'Has realizado demasiados intentos. Espera unos minutos y vuelve a intentarlo.'
          : 'El correo o la contraseña no coinciden.';
      }
      if (error.status === 401) return 'Tu sesión terminó. Inicia sesión nuevamente para continuar.';
      if (error.status === 403) return 'No tienes permiso para realizar esta acción.';
      if (error.status === 404) return 'No encontramos la información solicitada.';
      if (error.status === 409) return 'La operación no pudo completarse porque los datos cambiaron. Inténtalo nuevamente.';
      if (error.status === 429) return 'Has realizado demasiadas solicitudes. Espera unos minutos y vuelve a intentarlo.';
    }
    if (error instanceof TypeError) return 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
    return 'No pudimos completar la operación. Inténtalo de nuevo.';
  }

  function fail(error: unknown) {
    showNotice(friendlyError(error), 'error');
  }

  function loadCart() {
    return fetchCart().then(applySummary).catch(fail).finally(() => loading = false);
  }

  function clearSessionState() {
    user = null;
    sessionStorage.removeItem('dulcepack-user-name');
    sessionStorage.removeItem('dulcepack-admin-session');
  }

  function resolvePath(value: string) {
    const normalized = normalizeAdminProductPath(value);
    if (!isProtectedAdminPath(normalized) || !authReady) return normalized;
    if (user?.role !== 'ADMIN') return '/iniciar-sesion';
    return normalized === '/admin' ? '/admin/dashboard' : normalized;
  }

  loadCart();
  currentUser().then(value => {
    user = value;
    sessionStorage.setItem('dulcepack-user-name', value.displayName.split(/\s+/)[0]);
    if (value.role === 'ADMIN') sessionStorage.setItem('dulcepack-admin-session', 'active');
    else sessionStorage.removeItem('dulcepack-admin-session');

    if (isProtectedAdminPath(path)) {
      updatePath(value.role === 'ADMIN' ? (path === '/admin' ? '/admin/dashboard' : path) : '/iniciar-sesion', { replace: true });
    }
  }).catch(() => {
    clearSessionState();
    if (isProtectedAdminPath(path)) updatePath('/iniciar-sesion', { replace: true });
  }).finally(() => authReady = true);

  async function addToCart(product: Product, quantity = 1) {
    try {
      applySummary(await addCartItem({ productSlug: product.id, quantity }));
      showNotice(
        quantity === 1
          ? `${product.name} se agregó al carrito.`
          : `${quantity} unidades de ${product.name} se agregaron al carrito.`,
        'success',
      );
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
      authReady = true;
      sessionStorage.setItem('dulcepack-user-name', result.user.displayName.split(/\s+/)[0]);
      await loadCart();
      if (result.user.role === 'ADMIN') {
        sessionStorage.setItem('dulcepack-admin-session', 'active');
        navigate('/admin/dashboard');
      } else {
        sessionStorage.removeItem('dulcepack-admin-session');
        navigate('/');
      }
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
    const wasAdminPath = isProtectedAdminPath(path);
    try {
      await logoutRequest();
    } catch (error) {
      fail(error);
    } finally {
      clearSessionState();
      await loadCart();
      navigate(wasAdminPath ? '/iniciar-sesion' : '/');
    }
  }

  setContext('dulcepack-logout', logout);
  setContext('dulcepack-is-admin', () => user?.role === 'ADMIN');

  async function completeOrder(details: CheckoutDetails) {
    if (!user) {
      showNotice('Inicia sesión para confirmar tu pedido.', 'warning');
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

{#if notice}
  {#key noticeId}
    <Toast message={notice} type={noticeType} onclose={() => notice = ''} />
  {/key}
{/if}
{#if isProtectedAdminPath(path) && !authReady}
  <main class="auth-loading" aria-live="polite">Validando sesión…</main>
{:else if path === '/admin/productos/nuevo'}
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
{:else if path === '/admin/dashboard'}
  <AdminDashboard {navigate} />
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
  <Home {navigate} {cartCount} {addToCart} {applyCouponCode} />
{/if}
