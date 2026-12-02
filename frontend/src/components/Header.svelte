<script lang="ts">
  import { getContext } from 'svelte';
  import Brand from './Brand.svelte';
  import Icon from './Icon.svelte';
  let { cartCount = 0, onpending, oncatalog, oncart, onsearch, searchOpen, active = 'inicio', searchControls = 'home-search' }: {
    cartCount?: number;
    onpending: (view: string) => void;
    oncatalog?: () => void;
    oncart?: () => void;
    onsearch: () => void;
    searchOpen: boolean;
    active?: 'inicio' | 'catalogo';
    searchControls?: string;
  } = $props();
  let accountName = $state<string | null>(sessionStorage.getItem('dulcepack-user-name'));
  const logoutSession = getContext<() => Promise<void>>('dulcepack-logout');
  const hasAdminAccess = getContext<() => boolean>('dulcepack-is-admin');

  function openAccount() {
    history.pushState({}, '', '/iniciar-sesion');
    window.dispatchEvent(new PopStateEvent('popstate'));
  }

  async function logout() {
    await logoutSession();
    accountName = null;
  }

  function openAdminPanel() {
    history.pushState({}, '', '/admin/dashboard');
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
</script>

<header class="site-header container">
  <Brand href={active === 'inicio' ? '#inicio' : '/'} />
  <nav aria-label="Navegación principal">
     <a href="/" aria-current={active === 'inicio' ? 'page' : undefined}>Inicio</a>
     <button type="button" aria-current={active === 'catalogo' ? 'page' : undefined} onclick={() => oncatalog ? oncatalog() : onpending('Catálogo')}>Catálogo</button>
     <a href={active === 'inicio' ? '#promociones' : '/#promociones'}>Promociones</a>
  </nav>
  <div class="header-actions">
     <button id="search-trigger" class="search" type="button" aria-label="Buscar antojos" aria-expanded={searchOpen} aria-controls={searchControls} onclick={onsearch}><Icon name="search" /><span>Buscar antojos</span></button>
     {#if accountName}
       <span class="account account-name" aria-label={`Cuenta de ${accountName}`}><span>{accountName}</span><Icon name="user" /></span>
     {:else}
       <button class="account" type="button" aria-label="Mi cuenta" onclick={openAccount}><span>Mi cuenta</span><Icon name="user" /></button>
     {/if}
     {#if accountName}<button class="logout" type="button" onclick={logout}>Cerrar sesión</button>{/if}
     {#if hasAdminAccess()}<button class="admin-access" type="button" onclick={openAdminPanel}>Volver al panel administrativo</button>{/if}
     <button class="cart" type="button" onclick={() => oncart ? oncart() : onpending('Carrito')} aria-label={`Carrito: ${cartCount} ${cartCount === 1 ? 'producto' : 'productos'}`}><Icon name="cart" /><span class="cart-count">{cartCount}</span></button>
  </div>
</header>

<style>
  .site-header { display: flex; align-items: center; gap: 24px; min-height: 84px; padding: 16px 24px; margin-top: 24px; margin-bottom: 32px; background: white; border-radius: 16px; box-shadow: var(--shadow); }

  nav { display: flex; align-items: center; gap: 24px; }
  nav a, nav button, .account { color: var(--ink); font-size: 14px; font-weight: 600; text-decoration: none; white-space: nowrap; }
  .account-name { display: flex; align-items: center; min-height: 44px; }
  nav a[aria-current], nav button[aria-current] { color: var(--purple); }
  .header-actions { display: flex; align-items: center; gap: 20px; margin-left: auto; }
  button { border: 0; background: none; padding: 8px 0; min-height: 44px; }
  .search { display: flex; align-items: center; gap: 10px; min-width: 220px; padding: 8px 16px; border-radius: 12px; background: var(--lavender); color: var(--muted); font-size: 13px; text-align: left; }
  .account :global(svg) { display: none; }
  .logout, .admin-access { color: var(--purple); font-size: 13px; font-weight: 800; white-space: nowrap; }
  .admin-access { min-height: 40px; padding: 0 14px; border-radius: 10px; color: white; background: var(--purple); }
  .cart { display: flex; align-items: center; gap: 8px; color: var(--purple); }
  .cart-count { display: grid; place-items: center; min-width: 24px; height: 24px; padding: 0 5px; border-radius: 50px; background: var(--yellow); color: var(--ink); font-weight: 700; font-size: 12px; }
  @media (max-width: 1050px) { .search { min-width: auto; background: transparent; padding: 8px; } .search span { display: none; } nav { gap: 16px; } .site-header { gap: 20px; } }
  @media (max-width: 900px) { nav { display: none; } .header-actions { gap: 12px; } .account span { display: none; } .account :global(svg) { display: block; } }
  @media (max-width: 760px) { .account span { display: none; } .account :global(svg) { display: block; } .logout, .admin-access { font-size: 12px; } .admin-access { padding: 0 10px; } }
  @media (max-width: 600px) {
    .site-header { margin-top: 16px; margin-bottom: 20px; min-height: 64px; padding: 8px 16px; border-radius: 18px; }
    .header-actions { gap: 4px; } .search { padding: 8px; color: var(--muted); }
    .search :global(svg) { width: 18px; height: 18px; }
    .cart { gap: 4px; } .cart :global(svg) { width: 18px; height: 18px; }
    .cart-count { background: none; color: var(--purple); min-width: 12px; padding: 0; font-size: 14px; }
    .admin-access { max-width: 108px; line-height: 1.15; }
  }
</style>
