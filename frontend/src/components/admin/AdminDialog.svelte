<script lang="ts">
  import type { Snippet } from 'svelte';
  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
  const id = $props.id();
  let element: HTMLDialogElement;
  $effect(() => {
    const opener = document.activeElement as HTMLElement | null;
    element.showModal();
    return () => { element.close(); opener?.focus(); };
  });
</script>

<dialog bind:this={element} aria-labelledby={id} aria-describedby={`${id}-hint`} oncancel={(event) => { event.preventDefault(); onclose(); }}>
  <header><h2 id={id}>{title}</h2><button type="button" aria-label="Cerrar detalle" onclick={onclose}>×</button></header>
  <p id={`${id}-hint`} class="dialog-hint">Demostración local: no se modifican datos reales.</p>
  {@render children()}
</dialog>

<style>
  dialog { width: min(620px, calc(100% - 32px)); max-height: calc(100dvh - 32px); padding: 28px; overflow-y: auto; border: 0; border-radius: 20px; color: var(--ink); background: white; box-shadow: 0 24px 80px #24123a40; }
  dialog::backdrop { background: #24123a80; }
  header { display: flex; gap: 16px; align-items: center; justify-content: space-between; }
  h2 { font: 600 26px/1.3 'Fredoka Variable', sans-serif; margin: 0; }
  header button { min-width: 44px; min-height: 44px; border: 0; border-radius: 10px; background: var(--lavender); color: var(--purple); font-size: 26px; }
  .dialog-hint { color: var(--muted); font-size: 13px; line-height: 1.5; }
  @media (max-width: 600px) { dialog { padding: 20px; } h2 { font-size: 23px; } }
</style>
