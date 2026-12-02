<script lang="ts">
  import Brand from '../components/Brand.svelte';
  import Toast from '../components/Toast.svelte';
  import { forgotPassword, resetPassword } from '../lib/api/auth';

  let { navigate, login, recover = false }: {
    navigate: (path: string) => void;
    login: (email: string, password: string) => void;
    recover?: boolean;
  } = $props();
  let email = $state('');
  let password = $state('');
  let notice = $state('');
  let noticeType = $state<'success' | 'error'>('success');
  let resetToken = $derived(new URLSearchParams(window.location.search).get('token') ?? '');
  let mode = $derived(recover ? (resetToken ? 'reset' : 'request') : 'login');

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    try {
      if (mode === 'login') await login(email, password);
      else if (mode === 'request') {
        await forgotPassword(email);
        noticeType = 'success';
        notice = 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.';
      } else {
        await resetPassword(resetToken, password);
        noticeType = 'success';
        notice = 'Contraseña actualizada. Ahora puedes iniciar sesión.';
        navigate('/iniciar-sesion');
      }
    } catch (error) {
      noticeType = 'error';
      notice = 'No pudimos completar la operación. Revisa los datos e inténtalo de nuevo.';
    }
  }
</script>

<main class="auth-page">
  <section class="auth-card">
    <aside class="brand-panel">
      <div class="brand-wrap">
        <Brand size="panel" onclick={(event) => { event.preventDefault(); navigate('/'); }} />
      </div>
      <p>Tu próxima caja de antojos está a unos pasos.</p>
    </aside>
    <section class="form-panel" aria-labelledby="login-title">
      <form onsubmit={submit}>
        <h1 id="login-title">{mode === 'login' ? 'Bienvenido de nuevo' : mode === 'reset' ? 'Nueva contraseña' : 'Recuperar contraseña'}</h1>
        <p class="intro">{mode === 'login' ? 'Inicia sesión para continuar con tus antojos.' : mode === 'reset' ? 'Elige una contraseña segura para tu cuenta.' : 'Te enviaremos un enlace para restablecer tu contraseña.'}</p>
        {#if mode !== 'reset'}
          <label>Correo electrónico<input type="email" required autocomplete="email" bind:value={email} placeholder="nombre@correo.com" /></label>
        {/if}
        {#if mode !== 'request'}
          <label>Contraseña<input
            type="password"
            required
            minlength={mode === 'reset' ? 12 : undefined}
            maxlength={mode === 'reset' ? 72 : undefined}
            pattern={mode === 'reset' ? '(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{12,72}' : undefined}
            autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
            bind:value={password}
            placeholder={mode === 'reset' ? '12-72 caracteres con mayúscula, minúscula, número y especial' : 'Tu contraseña'}
          /></label>
        {/if}
        {#if mode === 'login'}
          <button class="link forgot" type="button" onclick={() => navigate('/recuperar')}>¿Olvidaste tu contraseña?</button>
        {/if}
        <button class="primary" type="submit">{mode === 'login' ? 'Iniciar sesión' : mode === 'reset' ? 'Guardar contraseña' : 'Enviar enlace'}</button>
        <button class="link switch" type="button" onclick={() => navigate(mode === 'login' ? '/registro' : '/iniciar-sesion')}>{mode === 'login' ? '¿No tienes cuenta? Regístrate' : 'Volver al inicio de sesión'}</button>
      </form>
    </section>
  </section>
</main>
{#if notice}<Toast message={notice} type={noticeType} onclose={() => notice = ''} />{/if}

<style>
  .auth-page { min-height: 100vh; padding: 24px 5%; display: grid; place-items: start center; background: #fff9fc; }
  .auth-card { width: min(1296px, 100%); min-height: 840px; display: grid; grid-template-columns: .86fr 1.14fr; overflow: hidden; border-radius: 28px; background: white; }
  .brand-panel { padding: 72px 56px; background: var(--purple); color: white; }
  .brand-wrap { display: flex; justify-content: center; }
  .brand-wrap :global(.brand-lockup) { align-items: center; }
  .brand-panel p { margin-top: 22px; font-size: 18px; }
  .form-panel { padding: 72px 96px; }
  form { width: min(440px, 100%); }
  h1 { margin: 0 0 18px; font: 600 38px/1.1 'Fredoka Variable', sans-serif; }
  .intro { margin: 0 0 28px; color: var(--muted); font-size: 16px; }
  label { display: grid; gap: 8px; margin-bottom: 24px; color: var(--muted); font-size: 13px; }
  input { min-height: 56px; padding: 0 16px; border: 1px solid #dfd2e8; border-radius: 12px; color: var(--ink); background: white; }
  input:focus { border-color: var(--purple); }
  .primary { display: block; min-width: 180px; min-height: 48px; margin: 18px 0; border: 0; border-radius: 12px; background: var(--purple); color: white; font-weight: 800; }
  .link { display: block; border: 0; background: transparent; color: var(--purple); padding: 0; font-weight: 700; text-align: left; }
  .forgot { margin: 2px 0 16px; }
  .switch { margin-top: 22px; }

  @media (max-width: 700px) {
    .auth-page { display: block; padding: 0; }
    .auth-card { min-height: 100vh; display: block; border-radius: 0; }
    .brand-panel { padding: 28px 24px; text-align: center; }
    .brand-panel p { display: none; }
    .form-panel { padding: 44px 24px; }
    form { margin: 0 auto; }
    h1 { font-size: 32px; }
    .primary { width: 100%; }
  }
</style>
