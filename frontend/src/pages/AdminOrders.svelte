<script lang="ts">
  import AdminModuleLayout from '../components/admin/AdminModuleLayout.svelte';
  import AdminDialog from '../components/admin/AdminDialog.svelte';
  import { adminOperations, changeOrderStatus, orderTransitions } from '../stores/adminOperations.svelte';
  import type { AdminOrder, OrderStatus } from '../types/adminOperations';
  import { normalizeAdminSearch } from '../utils/adminSearch';
  let filtersOpen = $state(false);
  let query = $state('');
  let statusFilter = $state<OrderStatus | ''>('');
  const statuses = Object.keys(orderTransitions) as OrderStatus[];
  const filteredOrders = $derived(adminOperations.orders.filter(order =>
    (!statusFilter || order.status === statusFilter) &&
    normalizeAdminSearch(`${order.id} ${order.customer}`).includes(normalizeAdminSearch(query))
  ));
  function clearFilters() { query = ''; statusFilter = ''; }
  let selectedId = $state<string | null>(null);
  let nextStatus = $state<OrderStatus>('Pendiente');
  let feedback = $state('');
  const selectedOrder = $derived(adminOperations.orders.find(order => order.id === selectedId));

  function openOrder(order: AdminOrder) {
    selectedId = order.id;
    nextStatus = order.status;
    feedback = '';
  }
  function saveStatus(event: SubmitEvent) {
    event.preventDefault();
    if (!selectedOrder) return;
    feedback = changeOrderStatus(selectedOrder.id, nextStatus)
      ? 'Cambio simulado guardado. No se ha notificado al cliente ni enviado un pedido.'
      : 'La transición no está permitida. No se guardaron cambios.';
  }
  let { navigate }: { navigate: (path: string) => void } = $props();
</script>

<AdminModuleLayout title="Pedidos" {navigate}>
  {#snippet tools()}<button class="filter-toggle" type="button" aria-label="Buscar y filtrar pedidos" aria-expanded={filtersOpen} aria-controls="order-filters" onclick={() => filtersOpen = !filtersOpen}>Filtros</button>{/snippet}
  <section class="data-panel" aria-label="Listado de pedidos">
    <div class="filters" id="order-filters" hidden={!filtersOpen}>
      <label class="field">Buscar pedidos<input type="search" bind:value={query} placeholder="Número o cliente" /></label>
      <div class="field"><label for="order-status-filter">Estado del pedido</label><select id="order-status-filter" bind:value={statusFilter}><option value="">Todos los estados</option>{#each statuses as status}<option value={status}>{status}</option>{/each}</select></div>
      <button type="button" class="secondary" onclick={clearFilters}>Limpiar filtros de pedidos</button>
    </div>
    {#if query || statusFilter}<p class="result-count" aria-live="polite">Pedidos encontrados: {filteredOrders.length} de {adminOperations.orders.length}</p>{/if}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (El scroll horizontal necesita foco para usar el teclado) -->
    <div class="table-scroll" role="region" aria-label="Tabla desplazable de pedidos" tabindex="0">
      <table aria-label="Pedidos de demostración">
        <thead><tr><th scope="col">Pedido</th><th scope="col">Cliente</th><th scope="col">Total</th><th scope="col">Fecha</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
        <tbody>{#each filteredOrders as order (order.id)}<tr>
          <td>{order.id}</td><td>{order.customer}</td><td>${order.total}</td><td>{order.dateLabel}</td>
          <td><span class="state-badge" class:pending={order.status === 'Pendiente'} class:cancelled={order.status === 'Cancelado'}>{order.status}</span></td>
          <td><button type="button" class="text-action" aria-label={`Ver detalle de ${order.id}`} onclick={() => openOrder(order)}>Ver detalle</button></td>
        </tr>{:else}<tr><td colspan="6" class="empty-state"><p>No hay pedidos con esos filtros.</p><button type="button" class="secondary" onclick={clearFilters}>Mostrar todos los pedidos</button></td></tr>{/each}</tbody>
      </table>
    </div>
    <p class="demo-note">Modo demostración · Datos ficticios e importes en MXN. Ninguna acción modifica pedidos reales. Los cambios se reinician al recargar.</p>
  </section>
  {#if selectedOrder}
    <AdminDialog title={`Pedido ${selectedOrder.id}`} onclose={() => selectedId = null}>
      <dl class="detail-grid">
        <div><dt>Cliente</dt><dd>{selectedOrder.customer}</dd></div>
        <div><dt>Total en MXN</dt><dd>${selectedOrder.total}</dd></div>
        <div><dt>Fecha de referencia</dt><dd>{selectedOrder.dateLabel}</dd></div>
        <div><dt>Estado actual</dt><dd>{selectedOrder.status}</dd></div>
      </dl>
      <form onsubmit={saveStatus}>
        <label class="field">Nuevo estado<select bind:value={nextStatus} disabled={orderTransitions[selectedOrder.status].length === 0}>
          <option value={selectedOrder.status}>{selectedOrder.status}</option>
          {#each orderTransitions[selectedOrder.status] as status}<option value={status}>{status}</option>{/each}
        </select></label>
        {#if orderTransitions[selectedOrder.status].length === 0}<p class="detail-hint">Este pedido está finalizado; su estado no puede modificarse.</p>{/if}
        {#if nextStatus === 'Cancelado' && selectedOrder.status !== 'Cancelado'}<p class="detail-hint">Al guardar se cancelará solo este pedido de demostración. La cancelación no se puede revertir durante esta sesión.</p>{/if}
        <div class="form-actions"><button class="primary" type="submit" disabled={nextStatus === selectedOrder.status}>Guardar cambio simulado</button><button class="secondary" type="button" onclick={() => selectedId = null}>Cerrar sin guardar</button></div>
        <p class="feedback" role="status">{feedback}</p>
      </form>
      {#if adminOperations.history[selectedOrder.id]?.length}
        <h3 class="history-title">Cambios de esta sesión</h3><ul>{#each adminOperations.history[selectedOrder.id] as change}<li>{change}</li>{/each}</ul>
      {/if}
    </AdminDialog>
  {/if}
</AdminModuleLayout>
