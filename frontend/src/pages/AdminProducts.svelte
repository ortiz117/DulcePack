<script lang="ts">
  import AdminShell from '../components/AdminShell.svelte';
  import { fetchAdminProducts } from '../lib/api/admin';
  import type { AdminProduct } from '../lib/api/admin';

  let { navigate }: { navigate: (path: string) => void } = $props();
  let query = $state('');
  let adminProducts = $state<{
    id: string;
    name: string;
    category: string;
    price: number;
    stock: number;
    minimumStock: number;
    status: 'Disponible' | 'Bajo' | 'Agotado';
  }[]>([]);
  let loadError = $state('');
  let requestSequence = 0;

  $effect(() => {
    const search = query.trim();
    const request = ++requestSequence;
    const timeout = window.setTimeout(() => fetchAdminProducts(search)
      .then((values: AdminProduct[]) => {
        if (request !== requestSequence) return;
        adminProducts = values.map(product => ({
          id: product.id,
          name: product.name,
          category: product.category.charAt(0).toUpperCase() + product.category.slice(1),
          price: product.price,
          stock: product.stock,
          minimumStock: product.minimumStock,
          status: product.status === 'OUT_OF_STOCK' || product.stock === 0
            ? 'Agotado'
            : product.status === 'LOW' || product.stock <= product.minimumStock
              ? 'Bajo'
              : 'Disponible',
        }));
        loadError = '';
      })
      .catch(error => {
        if (request === requestSequence) {
          loadError = error instanceof Error ? error.message : 'No fue posible cargar los productos.';
        }
      }), search ? 250 : 0);

    return () => window.clearTimeout(timeout);
  });

  let inventoryMetrics = $derived([
    { label: 'Unidades mostradas', value: adminProducts.reduce((sum, product) => sum + product.stock, 0), tone: 'purple' },
    { label: 'Stock bajo mostrado', value: adminProducts.filter(product => product.status === 'Bajo').length, tone: 'pink' },
    { label: 'Agotados mostrados', value: adminProducts.filter(product => product.status === 'Agotado').length, tone: 'ink' },
  ]);
</script>

<svelte:head><title>Productos e inventario | DulcePack</title></svelte:head>

<AdminShell title="Productos e inventario" active="Productos e inventario" {navigate}>
  <section class="inventory-metrics" aria-label="Resumen de resultados mostrados">
    {#each inventoryMetrics as metric}
      <article class="metric-card {metric.tone}">
        <p>{metric.label}</p>
        <strong>{metric.value}</strong>
      </article>
    {/each}
  </section>

  <section class="product-actions" aria-label="Herramientas de productos e inventario">
    <label class="search-field">
      <span class="sr-only">Buscar producto</span>
      <input type="search" aria-label="Buscar producto" placeholder="Buscar por producto o categoría..." bind:value={query} />
    </label>
    <button class="new-product" type="button" onclick={() => navigate('/admin/productos/nuevo')}>Nuevo producto</button>
  </section>

  {#if loadError}<p class="load-error" role="alert">{loadError}</p>{/if}

  <section class="products-panel" aria-label="Listado de productos e inventario">
    <p class="results-note">Se muestran hasta 100 resultados. Usa la búsqueda para localizar otros productos.</p>
    <p class="scroll-hint">Desliza horizontalmente para ver todos los datos.</p>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (región desplazable accesible por teclado) -->
    <div class="table-scroll" role="region" aria-label="Tabla desplazable de productos" tabindex="0">
      <table aria-label="Productos administrados">
        <thead>
          <tr>
            <th scope="col">Producto</th>
            <th scope="col">Categoría</th>
            <th scope="col">Precio</th>
            <th scope="col">Disponible</th>
            <th scope="col">Mínimo</th>
            <th scope="col">Estado</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {#each adminProducts as product (product.id)}
            <tr>
              <th scope="row">{product.name}</th>
              <td>{product.category}</td>
              <td>${product.price.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td>{product.stock}</td>
              <td>{product.minimumStock}</td>
              <td><span class:low={product.status === 'Bajo'} class:out={product.status === 'Agotado'} class="status-badge">{product.status}</span></td>
              <td><button class="edit-action" type="button" aria-label={`Editar ${product.name}`} onclick={() => navigate(`/admin/productos/${product.id}/editar`)}>Editar</button></td>
            </tr>
          {:else}
            <tr class="empty-row"><td colspan="7">No encontramos productos con esa búsqueda.</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>
</AdminShell>

<style>
  .inventory-metrics { margin-top: 24px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
  .metric-card { min-height: 126px; padding: 22px 20px; border-radius: 17px; background: white; box-shadow: 0 5px 20px rgba(38,22,50,.06); }
  .metric-card p { margin: 0; color: #776a83; font-size: 14px; }
  .metric-card strong { display: block; margin-top: 12px; font: 800 30px/1.1 'Fredoka Variable', sans-serif; }
  .metric-card.purple strong { color: var(--purple); }
  .metric-card.pink strong { color: #c5145f; }
  .metric-card.ink strong { color: #5c496d; }
  .product-actions { margin-top: 24px; display: flex; align-items: center; justify-content: space-between; gap: 24px; }
  .search-field { width: min(480px, 100%); }
  .search-field input { width: 100%; min-height: 48px; padding: 0 16px; border: 1px solid #e8def2; border-radius: 12px; color: var(--ink); background: white; font-size: 14px; }
  .search-field input::placeholder { color: #6b5a7a; opacity: 1; }
  .search-field input:focus { border-color: var(--purple); outline: 0; box-shadow: 0 0 0 4px rgba(109,40,217,.12); }
  .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
  .new-product { width: 180px; min-height: 48px; border: 0; border-radius: 12px; color: white; background: var(--purple); font-size: 14px; font-weight: 800; }
  .new-product:hover { background: #5d1fc3; }
  .load-error { margin: 20px 0 0; padding: 14px 16px; border-radius: 12px; color: #86184f; background: #fce7f3; font-weight: 700; }
  .products-panel { margin-top: 24px; min-height: 560px; padding: 20px; overflow: hidden; border-radius: 18px; background: white; box-shadow: 0 5px 20px rgba(38,22,50,.06); }
  .results-note { margin: 0 0 14px; color: #6b5a7a; font-size: 13px; }
  .table-scroll { width: 100%; overflow-x: auto; border-radius: 12px; scrollbar-gutter: stable; -webkit-overflow-scrolling: touch; }
  .table-scroll::-webkit-scrollbar { height: 10px; }
  .table-scroll::-webkit-scrollbar-thumb { border: 2px solid white; border-radius: 999px; background: #cdb9e8; }
  .scroll-hint { display: none; }
  table { width: 100%; min-width: 1040px; border-collapse: collapse; table-layout: fixed; color: #6b5a7a; font-size: 14px; }
  th, td { height: 66px; padding: 0 14px; border-bottom: 1px solid #e8def2; text-align: left; font-weight: 500; }
  thead th { height: 48px; border: 0; color: #6b5a7a; background: #f7f3ff; font-size: 12px; font-weight: 700; }
  thead th:first-child { border-radius: 12px 0 0 12px; }
  thead th:last-child { border-radius: 0 12px 12px 0; }
  thead th:nth-child(1), tbody th { width: 23%; }
  thead th:nth-child(2), thead th:nth-child(3) { width: 13%; }
  thead th:nth-child(4), thead th:nth-child(5) { width: 11%; }
  thead th:nth-child(6) { width: 16%; }
  thead th:nth-child(7) { width: 13%; }
  tbody th { color: var(--ink); font-weight: 700; }
  .status-badge { width: 100%; max-width: 140px; min-height: 30px; display: inline-grid; place-items: center; border-radius: 999px; color: #3f176f; background: #f1e7ff; font-size: 12px; font-weight: 800; }
  .status-badge.low { color: #9c174f; background: #fce3f0; }
  .status-badge.out { color: #8a2530; background: #ffe1e4; }
  .edit-action { min-height: 44px; padding: 0; border: 0; color: var(--purple); background: transparent; font-weight: 800; text-align: left; }
  .edit-action:hover { text-decoration: underline; }
  .empty-row td { height: 120px; color: #6b5a7a; text-align: center; }

  @media (max-width: 900px) {
    .inventory-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .metric-card:last-child { grid-column: 1 / -1; }
  }
  @media (max-width: 800px) {
    .product-actions { align-items: stretch; flex-direction: column; gap: 12px; }
    .search-field, .new-product { width: 100%; }
    .products-panel { min-height: 520px; padding: 14px; }
    .scroll-hint { display: block; margin: 0 0 10px; color: #6b5a7a; font-size: 12px; }
    .table-scroll { padding-bottom: 4px; }
  }
  @media (max-width: 520px) {
    .inventory-metrics { margin-top: 16px; grid-template-columns: 1fr; gap: 16px; }
    .metric-card:last-child { grid-column: auto; }
    .metric-card { min-height: 116px; }
    .product-actions, .products-panel { margin-top: 16px; }
  }
</style>