<script lang="ts">
  import AdminModuleLayout from '../components/admin/AdminModuleLayout.svelte';
  import AdminDialog from '../components/admin/AdminDialog.svelte';
  import { adminOperations, changeUser } from '../stores/adminOperations.svelte';
  import type { AdminUser, UserRole, UserStatus } from '../types/adminOperations';
  let selectedId = $state<string | null>(null);
  let role = $state<UserRole>('Cliente');
  let status = $state<UserStatus>('Activo');
  let error = $state('');
  let feedback = $state('');
  const selectedUser = $derived(adminOperations.users.find(user => user.id === selectedId));

  function openUser(user: AdminUser) {
    selectedId = user.id;
    role = user.role;
    status = user.status;
    error = '';
    feedback = '';
  }
  function saveUser(event: SubmitEvent) {
    event.preventDefault();
    if (!selectedUser) return;
    error = changeUser(selectedUser.id, role, status);
    feedback = error ? '' : 'Cambios simulados guardados. No se han modificado permisos ni cuentas reales.';
  }
  let { navigate }: { navigate: (path: string) => void } = $props();
</script>

<AdminModuleLayout title="Usuarios" {navigate}>
  <section class="data-panel users" aria-label="Listado de usuarios">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (El scroll horizontal necesita foco para usar el teclado) -->
    <div class="table-scroll" role="region" aria-label="Tabla desplazable de usuarios" tabindex="0">
      <table aria-label="Usuarios de demostración">
        <thead><tr><th scope="col">Nombre</th><th scope="col">Correo</th><th scope="col">Rol</th><th scope="col">Pedidos</th><th scope="col">Estado</th></tr></thead>
        <tbody>{#each adminOperations.users as user (user.id)}<tr>
          <td><button class="text-action user-name" type="button" aria-label={`Gestionar a ${user.name}`} onclick={() => openUser(user)}>{user.name}</button></td>
          <td>{user.email}</td><td>{user.role}</td><td>{user.orders || '—'}</td><td><span class="state-badge">{user.status}</span></td>
        </tr>{/each}</tbody>
      </table>
    </div>
    <p class="demo-note">Modo demostración · Usuarios ficticios. Ninguna acción modifica cuentas reales. Los cambios se reinician al recargar.</p>
  </section>
  {#if selectedUser}
    <AdminDialog title={`Usuario ${selectedUser.name}`} onclose={() => selectedId = null}>
      <dl class="detail-grid">
        <div><dt>Nombre</dt><dd>{selectedUser.name}</dd></div>
        <div><dt>Correo de ejemplo</dt><dd>{selectedUser.email}</dd></div>
        <div><dt>Pedidos de referencia</dt><dd>{selectedUser.orders}</dd></div>
        <div><dt>Estado actual</dt><dd>{selectedUser.status}</dd></div>
      </dl>
      <form onsubmit={saveUser}>
        <div class="edit-fields">
          <div class="field"><label for="user-role">Rol del usuario</label><select id="user-role" bind:value={role}><option>Cliente</option><option>Administrador</option></select></div>
          <div class="field"><label for="user-status">Estado del usuario</label><select id="user-status" bind:value={status}><option>Activo</option><option>Suspendido</option></select></div>
        </div>
        <p class="detail-hint">Revisa el rol y el estado antes de confirmar. Esta acción solo afecta a los datos ficticios de esta pestaña.</p>
        {#if error}<p class="form-error" role="alert">{error}</p>{/if}
        <div class="form-actions"><button class="primary" type="submit" disabled={role === selectedUser.role && status === selectedUser.status}>Guardar cambios simulados</button><button class="secondary" type="button" onclick={() => selectedId = null}>Cerrar sin guardar</button></div>
        <p class="feedback" role="status">{feedback}</p>
      </form>
    </AdminDialog>
  {/if}
</AdminModuleLayout>
