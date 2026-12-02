<script lang="ts">
  import { tick } from 'svelte';
  import Header from '../components/Header.svelte';
  import Footer from '../components/Footer.svelte';
  import Button from '../components/Button.svelte';
  import ProductCard from '../components/ProductCard.svelte';
  import Icon from '../components/Icon.svelte';
  import Toast from '../components/Toast.svelte';
  import { fetchCategories, searchProducts } from '../lib/api/catalog';
  import type { Category } from '../types/product';
  import heroImage from '../assets/fiesta-hero.webp';
  import type { CategoryId, Product } from '../types/product';

  let { navigate, cartCount, addToCart, applyCouponCode }: {
    navigate: (path: string) => void;
    cartCount: number;
    addToCart: (product: Product, quantity?: number) => void;
    applyCouponCode: (code: string) => Promise<void> | void;
  } = $props();
  let categories = $state<Category[]>([]);
  let featuredProducts = $state<Product[]>([]);
  let loadError = $state('');
  $effect(() => {
    fetchCategories().then(value => categories = value).catch(error => loadError = error.message);
    searchProducts().then(value => featuredProducts = value.slice(0, 4)).catch(error => loadError = error.message);
  });

  // Estado efímero de filtros y búsqueda; el carrito se persiste mediante la API.
  let categoryFilter = $state<CategoryId | ''>('');
  let query = $state('');
  let searchOpen = $state(false);
  let searchInput: HTMLInputElement;
  const normalized = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-MX').trim();
  let searchActive = $derived(normalized(query) !== '');
  let filteredProducts = $derived(featuredProducts.filter(product =>
    (!categoryFilter || product.category === categoryFilter) &&
    normalized(`${product.name} ${product.description}`).includes(normalized(query))
  ));
  async function toggleSearch() {
    searchOpen = !searchOpen;
    await tick();
    if (searchOpen) searchInput?.focus();
    else document.getElementById('search-trigger')?.focus();
  }
  function resetFilters() {
    categoryFilter = '';
    query = '';
  }
  let notice = $state('');
  function showPending(view: string) {
     notice = `${view}: disponible en una próxima vista.`;
  }
  function addDemoProduct(product: Product) {
    addToCart(product);
  }
  async function activatePromotion() {
    if (cartCount === 0) {
      navigate('/catalogo');
      return;
    }
    await applyCouponCode('DULCE50');
    navigate('/carrito');
  }
</script>

<a class="skip-link" href="#contenido">Saltar al contenido</a>
<div id="inicio"></div>
<Header {cartCount} onpending={showPending} oncatalog={() => navigate('/catalogo')} oncart={() => navigate('/carrito')} onsearch={toggleSearch} {searchOpen} />
<main id="contenido" class="container" tabindex="-1">
  <div id="home-search" class="home-search" hidden={!searchOpen}>
    <label for="favorite-search">Buscar entre favoritos</label>
    <div class="search-row"><input id="favorite-search" bind:this={searchInput} type="search" bind:value={query} placeholder="Prueba con gomitas o chocolate" onkeydown={(event) => { if (event.key === 'Escape') void toggleSearch(); }} /><button type="button" onclick={toggleSearch}>Cerrar búsqueda</button></div>
    <p>Busca entre los productos destacados de Inicio.</p>
  </div>
  <section class="hero" aria-labelledby="hero-title" hidden={searchActive}>
    <div class="hero-copy">
      <span class="eyebrow"><span class="desktop-text">¡Sabor de la semana!</span><span class="mobile-text">Nuevo</span></span>
      <h1 id="hero-title">Antojos para<br />cada momento</h1>
      <p>Descubre combinaciones de dulces y snacks para compartir, regalar o disfrutar cuando quieras.</p>
      <Button variant="pink" onclick={() => navigate('/catalogo')}><span class="desktop-text">Explorar catálogo</span><span class="mobile-text">Ver catálogo</span></Button>
    </div>
    <img class="hero-image" src={heroImage} alt="Paquete Fiesta morado rodeado de confeti rosa y amarillo" width="590" height="334" fetchpriority="high" />
  </section>

  <section class="promotion" id="promociones" aria-labelledby="promotion-title" hidden={searchActive}>
    <div>
      <span class="promotion-label">Promoción activa</span>
      <h2 id="promotion-title">Ahorra $50 MXN con DULCE50</h2>
      <p>Aplica el código en tu carrito y recibe $50 MXN de descuento en tu pedido. El descuento se conserva mientras continúas agregando productos.</p>
    </div>
    <div class="promotion-actions">
      <button class="apply-promotion" type="button" onclick={activatePromotion}>
        {cartCount > 0 ? 'Aplicar DULCE50 al carrito' : 'Elegir productos para usar DULCE50'}
      </button>
      <button class="browse-promotion" type="button" onclick={() => navigate('/catalogo')}>Explorar productos</button>
    </div>
  </section>

  <section class="categories" id="categorias" aria-labelledby="category-title" hidden={searchActive}>
    <div class="section-heading"><h2 id="category-title"><span class="desktop-text">Explora por antojo</span><span class="mobile-text">Categorías</span></h2><a href="#favoritos" onclick={resetFilters}>Ver todo <span aria-hidden="true">→</span></a></div>
    <div class="category-list">
      {#each categories as category}
        <button class="category {category.id}" type="button" aria-pressed={categoryFilter === category.id} onclick={() => categoryFilter = categoryFilter === category.id ? '' : category.id}><span class="desktop-text">{category.name}</span><span class="mobile-text">{category.shortName}</span><small>Descubrir →</small></button>
      {/each}
    </div>
  </section>

  <section class:search-results={searchActive} class="favorites" id="favoritos" aria-labelledby="favorites-title">
    <div class="section-heading"><h2 id="favorites-title">{searchActive ? 'Resultados de búsqueda' : 'Los favoritos de la semana'}</h2></div>
    {#if categoryFilter || query}<div class="filter-summary"><span>Favoritos encontrados: {filteredProducts.length}</span><button type="button" onclick={resetFilters}>Mostrar todos los favoritos</button></div>{/if}
    <div class="product-grid">{#each filteredProducts as product (product.id)}<ProductCard {product} onadd={addDemoProduct} mobilePriority />{:else}<p class="empty-state">No encontramos favoritos con esos filtros.</p>{/each}</div>
  </section>

  <aside class="benefits" aria-label="Beneficios previstos de la tienda, sujetos a implementación" hidden={searchActive}>
    {#each ['Envío rápido 2–5 días', 'Pago seguro', 'Empaque para regalo', 'Atención cercana'] as benefit}<span><Icon name="check" />{benefit}</span>{/each}
  </aside>
</main>
<Footer />
{#if notice}<Toast message={notice} type="info" onclose={() => notice = ''} />{/if}

<style>
  .home-search { background: white; border: 1px solid #e7dcee; padding: 20px; border-radius: 16px; margin-bottom: 24px; }
  .home-search label { display: block; font-weight: 700; margin-bottom: 8px; }
  .search-row { display: flex; flex-wrap: wrap; gap: 12px; }
  .search-row input { flex: 1 1 220px; width: 100%; min-width: 0; padding: 12px; border: 1px solid var(--muted); border-radius: 10px; color: var(--ink); background: white; }
  .search-row button { border: 0; border-radius: 10px; color: white; background: var(--purple); padding: 12px; min-height: 44px; }
  .home-search p { color: var(--muted); margin-bottom: 0; font-size: 14px; }
  .empty-state { grid-column: 1 / -1; padding: 40px 20px; border: 1px dashed var(--purple); border-radius: 16px; text-align: center; }


  .hero { background: var(--purple); color: white; border-radius: 30px; padding: 48px; display: grid; grid-template-columns: 1fr 1.05fr; gap: 48px; align-items: center; min-height: 430px; }
  .hero[hidden], .promotion[hidden], .categories[hidden], .benefits[hidden] { display: none; }
  .eyebrow { display: inline-flex; background: var(--yellow); color: var(--ink); padding: 6px 12px; font-size: 12px; border-radius: 50px; }
  h1 { font: 600 clamp(32px, 3.7vw, 54px)/1.08 'Fredoka Variable', sans-serif; letter-spacing: -.02em; margin: 18px 0 14px; }
  .hero-copy > p { max-width: 460px; font-size: 16px; line-height: 1.5; margin: 0 0 20px; }
  .hero-image { display: block; width: 100%; height: auto; border-radius: 24px; }
  .promotion { margin-top: 30px; padding: 28px 32px; display: flex; align-items: center; justify-content: space-between; gap: 32px; border: 2px solid #f2c94c; border-radius: 22px; background: #fff8d7; }
  .promotion > div:first-child { max-width: 680px; }
  .promotion-label { display: inline-flex; padding: 6px 11px; border-radius: 999px; color: white; background: #a51d5e; font-size: 12px; font-weight: 800; }
  .promotion h2 { margin: 12px 0 8px; color: var(--ink); font: 700 28px/1.2 'Fredoka Variable', sans-serif; }
  .promotion p { margin: 0; color: var(--muted); line-height: 1.55; }
  .promotion-actions { min-width: 240px; display: grid; gap: 10px; }
  .promotion-actions button { min-height: 46px; padding: 0 18px; border-radius: 12px; font-weight: 800; }
  .apply-promotion { border: 0; color: white; background: var(--purple); }
  .browse-promotion { border: 1px solid var(--purple); color: var(--purple); background: white; }
  .section-heading { display: flex; justify-content: space-between; align-items: center; gap: 20px; margin-bottom: 28px; }
  .section-heading h2 { margin: 0; font: 600 28px/1.3 'Fredoka Variable', sans-serif; }
  .section-heading a { color: var(--purple); text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 0; }
  .categories { margin-top: 30px; }
  .category-list { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
  .category { background: #fce7f3; text-align: left; border: 2px solid transparent; border-radius: 20px; min-height: 120px; padding: 20px 22px; color: var(--ink); transition: border-color .18s, transform .18s; }
  .filter-summary { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin: -8px 0 20px; font-size: 14px; }
  .filter-summary button { border: 1px solid var(--purple); border-radius: 10px; padding: 10px 14px; color: var(--purple); background: white; min-height: 44px; }
  .category[aria-pressed="true"] { border-color: var(--purple); }
  .category:hover { border-color: var(--purple); transform: translateY(-2px); }
  .category > span { font: 600 22px 'Fredoka Variable', sans-serif; }
  .category small { display: block; font-size: 13px; color: var(--purple); margin-top: 6px; }
  .category.gomitas { background: #fff4c5; } .category.chocolates { background: var(--lavender); }
  .favorites { margin-top: 32px; }
  .product-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 32px; }
  .favorites.search-results .product-grid { grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 300px)); }
  .benefits { display: flex; align-items: center; gap: 36px; flex-wrap: wrap; margin-top: 32px; min-height: 96px; padding: 24px 30px; border-radius: 20px; background: #fff4c5; }
  .benefits span { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 700; }
  .benefits :global(svg) { width: 16px; height: 16px; }
  .mobile-text { display: none; }
  @media (max-width: 1050px) {
    .hero { padding: 32px; gap: 24px; min-height: 360px; }
    .product-grid { gap: 16px; } .category { padding: 18px 14px; } .category > span { font-size: 20px; }
    .benefits { gap: 20px; }
    .promotion { align-items: stretch; flex-direction: column; }
    .promotion-actions { min-width: 0; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (min-width: 601px) and (max-width: 850px) { .product-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 600px) {
    .desktop-text { display: none; } .mobile-text { display: inline; }
    .hero { display: block; border-radius: 24px; min-height: 244px; padding: 24px 20px; }
    .hero-image, .hero-copy > p { display: none; }
    .eyebrow { min-width: 124px; justify-content: center; padding: 7px 16px; font-size: 13px; }
    h1 { font-size: 36px; line-height: 1.2; margin: 14px 0 16px; letter-spacing: 0; }
    .hero-copy :global(.button) { width: auto; min-width: 150px; }
    .categories { margin-top: 20px; }
    .promotion { margin-top: 20px; padding: 22px 20px; }
    .promotion h2 { font-size: 24px; }
    .promotion-actions { grid-template-columns: 1fr; }
    .section-heading { margin-bottom: 20px; }
    .section-heading h2 { font-size: 24px; }
    .section-heading > a { display: none; }
    .category-list { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 6px; scrollbar-width: thin; }
    .category { flex: 0 0 110px; min-height: 40px; padding: 8px 12px; text-align: center; border-radius: 50px; background: #fff4c5 !important; }
    .category > span { font: 400 13px 'Nunito Variable', sans-serif; }
    .category small { display: none; }
    .favorites { margin-top: 22px; }
    .product-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
    .benefits { padding: 20px; display: grid; grid-template-columns: 1fr; margin-top: 24px; gap: 14px; }
  }
</style>
