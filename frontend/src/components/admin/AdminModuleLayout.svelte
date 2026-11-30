<script lang="ts">
  import type { Snippet } from 'svelte';
  import { adminSections } from '../../data/admin';
  import '../../styles/admin-operations.css';

  let { title, navigate, children, tools }: {
    title: 'Pedidos' | 'Usuarios';
    navigate: (path: string) => void;
    children: Snippet;
    tools?: Snippet;
  } = $props();
  let menuOpen = $state(false);
  let notice = $state('');

  function selectSection(section: string) {
    menuOpen = false;
    if (section === 'Resumen') navigate('/admin/dashboard');
    else if (section === 'Pedidos') navigate('/admin/pedidos');
    else if (section === 'Usuarios') navigate('/admin/usuarios');
    else notice = `${section} pertenece a otro módulo y todavía no está integrado en esta rama.`;
  }
  function logout() {
    sessionStorage.removeItem('dulcepack-admin-session');
    navigate('/admin');
  }
</script>

<svelte:head><title>{title} | Administración DulcePack</title></svelte:head>
<a class="skip-link" href="#admin-content">Saltar al contenido administrativo</a>
<div class="admin-ops module-shell">
  <aside class="sidebar" class:open={menuOpen}>
    <div class="brand"><a href="/admin/dashboard" onclick={(event) => { event.preventDefault(); navigate('/admin/dashboard'); }}>DulcePack</a><p>Panel administrativo</p></div>
    <nav id="module-nav" aria-label="Administración">
      {#each adminSections as section}
        <button type="button" class:active={section === title} aria-current={section === title ? 'page' : undefined} onclick={() => selectSection(section)}>{section}</button>
      {/each}
    </nav>
    <button class="logout" type="button" onclick={logout}>Cerrar sesión</button>
  </aside>
  <main id="admin-content" class="module-main" tabindex="-1">
    <header class="topbar">
      <div class="heading"><button class="menu-toggle" type="button" aria-label={menuOpen ? 'Cerrar menú administrativo' : 'Abrir menú administrativo'} aria-expanded={menuOpen} aria-controls="module-nav" onclick={() => menuOpen = !menuOpen}>☰</button><h1>{title}</h1>{#if tools}{@render tools()}{/if}</div>
      <div class="admin-user"><button type="button" class="bell" aria-label="Notificaciones" onclick={() => notice = 'No hay notificaciones nuevas en esta demostración.'}><span aria-hidden="true">🔔</span></button><span class="avatar" aria-hidden="true"></span><strong>Isaac · Admin</strong></div>
    </header>
    {@render children()}
  </main>
</div>
<div class="module-notice" role="status" aria-live="polite">{notice}{#if notice}<button type="button" aria-label="Cerrar aviso" onclick={() => notice = ''}>×</button>{/if}</div>

<style>
  .module-shell { min-height: 100vh; display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 32px; padding: 32px; background: var(--page-bg, #fff9fc); }
  .sidebar { position: sticky; top: 32px; display: flex; flex-direction: column; height: min(760px, calc(100vh - 64px)); min-height: 540px; padding: 30px 20px 16px; border-radius: 20px; background: var(--purple); color: white; }
  .brand a { color: white; text-decoration: none; font: 600 30px/1 'Fredoka Variable', sans-serif; }
  .brand p { font-size: 12px; margin: 12px 0 10px; }
  nav { display: grid; gap: 10px; }
  nav button, .logout { min-height: 48px; padding: 0 14px; border: 0; border-radius: 12px; background: transparent; color: white; text-align: left; font-size: 14px; font-weight: 800; }
  nav button:hover, .logout:hover { background: #ffffff20; }
  nav button.active { background: var(--yellow); color: var(--ink); }
  .logout { margin-top: auto; }
  .module-main { min-width: 0; }
  .topbar { min-height: 72px; padding: 12px 24px; border-radius: 16px; display: flex; align-items: center; justify-content: space-between; gap: 16px; background: white; box-shadow: var(--shadow); }
  .heading { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; }
  h1 { margin: 0; font: 800 22px/1.3 'Nunito Variable', sans-serif; }
  .admin-user { display: flex; align-items: center; gap: 12px; font-size: 14px; white-space: nowrap; }
  .bell { width: 38px; min-height: 44px; border: 0; background: transparent; font-size: 20px; }
  .avatar { display: block; width: 36px; height: 36px; border-radius: 50%; background: var(--pink); }
  .menu-toggle { display: none; }
  .module-notice:not(:empty) { position: fixed; z-index: 40; right: 20px; bottom: 20px; max-width: min(440px, calc(100% - 40px)); display: flex; align-items: center; gap: 20px; padding: 16px; border-radius: 12px; background: var(--ink); color: white; box-shadow: var(--shadow); }
  .module-notice button { background: transparent; color: white; border: 0; min-width: 44px; min-height: 44px; font-size: 24px; }
  @media (max-width: 1100px) { .module-shell { grid-template-columns: 220px minmax(0, 1fr); gap: 24px; padding: 24px; } .sidebar { top: 24px; } .admin-user strong { display: none; } }
  @media (max-width: 800px) {
    .module-shell { display: flex; flex-direction: column; padding: 16px; gap: 16px; }
    .sidebar { display: none; position: static; min-height: 0; height: auto; padding: 20px; }
    .sidebar.open { display: flex; }
    .logout { margin-top: 12px; }
    .module-main { width: 100%; }
    .topbar { padding: 12px; gap: 8px; }
    .heading { gap: 8px; }
    .menu-toggle { display: block; width: 40px; min-height: 44px; border: 0; border-radius: 10px; color: var(--purple); background: var(--lavender); }
    .admin-user { gap: 0; } .avatar { display: none; }
    h1 { font-size: 20px; }
  }
</style>
