<script lang="ts">
  let {
    message,
    type = 'info',
    duration = 4000,
    onclose,
  }: {
    message: string;
    type?: 'success' | 'error' | 'warning' | 'info';
    duration?: number;
    onclose: () => void;
  } = $props();

  let visible = $state(false);
  let closing = false;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;

  const title = $derived(
    type === 'success' ? 'Listo'
      : type === 'error' ? 'Algo salió mal'
        : type === 'warning' ? 'Atención'
          : 'Información',
  );

  function close() {
    if (closing) return;
    closing = true;
    visible = false;
    closeTimer = setTimeout(onclose, 220);
  }

  $effect(() => {
    message;
    closing = false;
    visible = false;
    const frame = requestAnimationFrame(() => visible = true);
    const autoClose = setTimeout(close, duration);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(autoClose);
      if (closeTimer) clearTimeout(closeTimer);
    };
  });
</script>

<div class="toast-layer" aria-live={type === 'error' ? 'assertive' : 'polite'}>
  <article class:visible class="toast {type}" role={type === 'error' ? 'alert' : 'status'} aria-atomic="true">
    <span class="toast-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        {#if type === 'success'}
          <path d="m5 12 4 4L19 6" />
        {:else if type === 'error'}
          <path d="M7 7l10 10M17 7 7 17" />
        {:else if type === 'warning'}
          <path d="M12 8v5m0 3h.01" /><path d="M10.3 4.9 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.9a2 2 0 0 0-3.4 0Z" />
        {:else}
          <circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" />
        {/if}
      </svg>
    </span>
    <div class="toast-copy">
      <strong>{title}</strong>
      <p>{message}</p>
    </div>
    <button type="button" aria-label="Cerrar notificación" onclick={close}>×</button>
  </article>
</div>

<style>
  .toast-layer { position: fixed; z-index: 1000; top: 20px; right: 20px; width: min(390px, calc(100vw - 40px)); pointer-events: none; }
  .toast { --accent: var(--purple); display: grid; grid-template-columns: 42px minmax(0, 1fr) 32px; gap: 12px; align-items: start; padding: 16px; border: 1px solid color-mix(in srgb, var(--accent) 24%, white); border-radius: 18px; background: rgba(255, 255, 255, .98); color: var(--ink); box-shadow: 0 14px 38px rgba(55, 23, 73, .16); opacity: 0; transform: translate3d(28px, -8px, 0) scale(.98); transition: opacity .22s ease, transform .22s ease; pointer-events: auto; }
  .toast.visible { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
  .toast.success { --accent: #16803c; }
  .toast.error { --accent: #b42318; }
  .toast.warning { --accent: #b86600; }
  .toast.info { --accent: var(--purple); }
  .toast-icon { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 13px; background: color-mix(in srgb, var(--accent) 12%, white); color: var(--accent); }
  .toast-icon svg { width: 23px; height: 23px; }
  .toast-copy { min-width: 0; padding-top: 1px; }
  .toast-copy strong { display: block; margin-bottom: 3px; color: var(--accent); font: 700 16px/1.2 'Fredoka Variable', sans-serif; }
  .toast-copy p { margin: 0; color: var(--ink); font: 600 14px/1.45 'Nunito Variable', sans-serif; overflow-wrap: anywhere; }
  button { width: 32px; height: 32px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 9px; background: transparent; color: var(--muted); font-size: 24px; line-height: 1; cursor: pointer; }
  button:hover { background: #f7eff9; color: var(--purple); }
  button:focus-visible { outline: 2px solid var(--purple); outline-offset: 2px; }
  @media (max-width: 600px) {
    .toast-layer { top: 12px; right: 12px; width: calc(100vw - 24px); }
    .toast { grid-template-columns: 38px minmax(0, 1fr) 30px; gap: 10px; padding: 14px; border-radius: 16px; }
    .toast-icon { width: 38px; height: 38px; border-radius: 12px; }
    .toast-copy strong { font-size: 15px; }
    .toast-copy p { font-size: 13px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .toast { transition-duration: .01ms; }
  }
</style>
