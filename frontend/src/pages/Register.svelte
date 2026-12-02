<script lang="ts">
  import Brand from '../components/Brand.svelte';
  import Icon from '../components/Icon.svelte';
  import { ApiError } from '../lib/api/http';

  type FieldName = 'name' | 'email' | 'password' | 'confirmation';
  type FieldErrors = Partial<Record<FieldName, string>>;

  let { navigate, register }: {
    navigate: (path: string) => void;
    register: (name: string, email: string, password: string) => Promise<void> | void;
  } = $props();

  let name = $state('');
  let email = $state('');
  let password = $state('');
  let confirmation = $state('');
  let errors = $state<FieldErrors>({});
  let formError = $state('');
  let submitting = $state(false);
  let showPassword = $state(false);
  let showConfirmation = $state(false);
  const passwordPattern = '(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{12,72}';

  const passwordRequirements = $derived([
    { label: 'Entre 12 y 72 caracteres', met: password.length >= 12 && password.length <= 72 },
    { label: 'Una letra mayúscula', met: /[A-Z]/.test(password) },
    { label: 'Una letra minúscula', met: /[a-z]/.test(password) },
    { label: 'Un número', met: /\d/.test(password) },
    { label: 'Un carácter especial', met: /[^A-Za-z0-9]/.test(password) },
  ]);
  const metRequirements = $derived(passwordRequirements.filter(requirement => requirement.met).length);
  const passwordsMatch = $derived(confirmation.length > 0 && password === confirmation);

  function clearError(field: FieldName) {
    if (!errors[field] && !formError) return;
    errors = { ...errors, [field]: undefined };
    formError = '';
  }

  function passwordValidationMessage(value: string): string {
    if (value.length < 12 || value.length > 72) return 'La contraseña debe tener entre 12 y 72 caracteres.';
    if (!/[A-Z]/.test(value)) return 'Incluye al menos una letra mayúscula.';
    if (!/[a-z]/.test(value)) return 'Incluye al menos una letra minúscula.';
    if (!/\d/.test(value)) return 'Incluye al menos un número.';
    if (!/[^A-Za-z0-9]/.test(value)) return 'Incluye al menos un carácter especial.';
    return '';
  }

  function validate(): FieldErrors {
    const nextErrors: FieldErrors = {};
    const normalizedName = name.trim();
    const normalizedEmail = email.trim();

    if (normalizedName.length < 2 || normalizedName.length > 100) {
      nextErrors.name = 'Escribe un nombre de entre 2 y 100 caracteres.';
    }
    if (!normalizedEmail) {
      nextErrors.email = 'Escribe tu correo electrónico.';
    } else if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      nextErrors.email = 'Escribe un correo electrónico válido.';
    }

    const passwordMessage = passwordValidationMessage(password);
    if (passwordMessage) nextErrors.password = passwordMessage;

    if (!confirmation) nextErrors.confirmation = 'Confirma tu contraseña.';

    return nextErrors;
  }

  function translatedFieldError(field: string, message: string): string {
    if (field === 'password') {
      if (message.includes('must include')) {
        return 'La contraseña debe incluir mayúscula, minúscula, número y carácter especial.';
      }
      return passwordValidationMessage(password) || 'La contraseña no cumple los requisitos de seguridad.';
    }
    if (field === 'email') return 'Escribe un correo electrónico válido.';
    if (field === 'displayName') return 'Escribe un nombre de entre 2 y 100 caracteres.';
    return 'Revisa este campo.';
  }

  function applyRegistrationError(error: unknown) {
    if (error instanceof ApiError) {
      const serverErrors: FieldErrors = {};
      for (const [field, message] of Object.entries(error.fieldErrors)) {
        if (field === 'displayName') serverErrors.name = translatedFieldError(field, message);
        else if (field === 'email' || field === 'password') serverErrors[field] = translatedFieldError(field, message);
      }
      if (Object.values(serverErrors).some(Boolean)) {
        errors = { ...errors, ...serverErrors };
        return;
      }
      if (error.code === 'EMAIL_ALREADY_REGISTERED' || error.status === 409) {
        errors = { ...errors, email: 'Este correo electrónico ya está registrado.' };
        return;
      }
      if (error.code === 'REGISTRATION_RATE_LIMITED' || error.status === 429) {
        formError = 'Se alcanzó el límite de intentos. Espera unos minutos antes de volver a intentarlo.';
        return;
      }
      formError = 'No fue posible crear tu cuenta. Revisa los datos e inténtalo de nuevo.';
      return;
    }
    if (error instanceof TypeError) {
      formError = 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
      return;
    }
    formError = 'No fue posible crear tu cuenta. Inténtalo de nuevo.';
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (submitting) return;

    errors = validate();
    formError = '';
    if (Object.values(errors).some(Boolean) || password !== confirmation) return;

    submitting = true;
    try {
      await register(name.trim(), email.trim(), password);
    } catch (error) {
      applyRegistrationError(error);
    } finally {
      submitting = false;
    }
  }
</script>

<main class="auth-page">
  <section class="auth-card">
    <aside class="brand-panel">
      <Brand size="panel" onclick={(event) => { event.preventDefault(); navigate('/'); }} />
      <p>Tu próxima caja de antojos está a unos pasos.</p>
    </aside>
    <section class="form-panel" aria-labelledby="register-title">
      <form onsubmit={submit} novalidate aria-busy={submitting}>
        <h1 id="register-title">Crea tu cuenta</h1>
        <p class="intro">Regístrate para guardar pedidos y comprar más rápido.</p>
        <label for="register-name">Nombre completo</label>
        <input
          id="register-name"
          required
          autocomplete="name"
          bind:value={name}
          placeholder="Tu nombre"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'register-name-error' : undefined}
          oninput={() => clearError('name')}
          disabled={submitting}
        />
        {#if errors.name}<p class="field-error" id="register-name-error" role="alert">{errors.name}</p>{/if}

        <label for="register-email">Correo electrónico</label>
        <input
          id="register-email"
          type="email"
          required
          autocomplete="email"
          bind:value={email}
          placeholder="nombre@correo.com"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'register-email-error' : undefined}
          oninput={() => clearError('email')}
          disabled={submitting}
        />
        {#if errors.email}<p class="field-error" id="register-email-error" role="alert">{errors.email}</p>{/if}

        <label for="register-password">Contraseña</label>
        <div class="password-field">
          <input
            id="register-password"
            type={showPassword ? 'text' : 'password'}
            required
            minlength="12"
            maxlength="72"
            pattern={passwordPattern}
            autocomplete="new-password"
            bind:value={password}
            placeholder="Entre 12 y 72 caracteres"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'password-guidance register-password-error' : 'password-guidance'}
            oninput={() => clearError('password')}
            disabled={submitting}
          />
          <button
            class="visibility-toggle"
            type="button"
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={showPassword}
            onclick={() => showPassword = !showPassword}
            disabled={submitting}
          ><Icon name={showPassword ? 'eye-off' : 'eye'} /></button>
        </div>
        <div class="password-summary" id="password-guidance" aria-live="polite">
          <span data-testid="password-character-count">{password.length}/72 caracteres</span>
          <span data-testid="password-requirements-count">{metRequirements} de 5 requisitos cumplidos</span>
        </div>
        <ul class="password-requirements" aria-label="Requisitos de contraseña">
          {#each passwordRequirements as requirement}
            <li class:met={requirement.met} aria-label={`${requirement.label}: ${requirement.met ? 'cumplido' : 'pendiente'}`}>
              <span aria-hidden="true">{requirement.met ? '✓' : '○'}</span>
              {requirement.label}
            </li>
          {/each}
        </ul>
        {#if errors.password}<p class="field-error" id="register-password-error" role="alert">{errors.password}</p>{/if}

        <label for="register-confirmation">Confirmar contraseña</label>
        <div class="password-field">
          <input
            id="register-confirmation"
            type={showConfirmation ? 'text' : 'password'}
            required
            minlength="12"
            maxlength="72"
            pattern={passwordPattern}
            autocomplete="new-password"
            bind:value={confirmation}
            placeholder="Repite tu contraseña"
            aria-invalid={Boolean(errors.confirmation) || (confirmation.length > 0 && !passwordsMatch)}
            aria-describedby={errors.confirmation
              ? `${confirmation ? 'confirmation-status ' : ''}register-confirmation-error`
              : confirmation ? 'confirmation-status' : undefined}
            oninput={() => clearError('confirmation')}
            disabled={submitting}
          />
          <button
            class="visibility-toggle"
            type="button"
            aria-label={showConfirmation ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}
            aria-pressed={showConfirmation}
            onclick={() => showConfirmation = !showConfirmation}
            disabled={submitting}
          ><Icon name={showConfirmation ? 'eye-off' : 'eye'} /></button>
        </div>
        {#if confirmation}
          <p id="confirmation-status" class:match={passwordsMatch} class:mismatch={!passwordsMatch} aria-live="polite">
            {passwordsMatch ? 'Las contraseñas coinciden.' : 'Las contraseñas no coinciden.'}
          </p>
        {/if}
        {#if errors.confirmation}<p class="field-error" id="register-confirmation-error" role="alert">{errors.confirmation}</p>{/if}

        {#if formError}<p class="form-error" role="alert">{formError}</p>{/if}
        <button class="primary" type="submit" disabled={submitting}>
          {submitting ? 'Creando cuenta...' : 'Crear cuenta'}
        </button>
        <button class="link" type="button" onclick={() => navigate('/iniciar-sesion')} disabled={submitting}>¿Ya tienes cuenta? Inicia sesión</button>
      </form>
    </section>
  </section>
</main>

<style>
  .auth-page { min-height: 100vh; padding: 24px 5%; display: grid; place-items: start center; background: #fff9fc; }
  .auth-card { width: min(1296px, 100%); min-height: 960px; display: grid; grid-template-columns: .86fr 1.14fr; overflow: hidden; border-radius: 28px; background: white; }
  .brand-panel { padding: 72px 56px; background: var(--purple); color: white; }
  .brand-panel p { margin-top: 22px; font-size: 18px; }
  .form-panel { padding: 72px 96px; }
  form { width: min(440px, 100%); }
  h1 { margin: 0 0 18px; font: 600 38px/1.1 'Fredoka Variable', sans-serif; }
  .intro { margin: 0 0 28px; color: var(--muted); font-size: 16px; }
  label { display: block; margin: 22px 0 8px; color: var(--muted); font-size: 13px; }
  input { width: 100%; min-height: 56px; padding: 0 16px; border: 1px solid #dfd2e8; border-radius: 12px; color: var(--ink); background: white; box-sizing: border-box; }
  input:focus { border-color: var(--purple); outline: 2px solid color-mix(in srgb, var(--purple) 22%, transparent); outline-offset: 1px; }
  input[aria-invalid="true"] { border-color: #b42318; }
  input:disabled { opacity: .7; cursor: wait; }
  .password-field { position: relative; }
  .password-field input { padding-right: 52px; }
  .visibility-toggle { position: absolute; top: 50%; right: 8px; width: 40px; height: 40px; display: grid; place-items: center; transform: translateY(-50%); border: 0; border-radius: 10px; background: transparent; color: var(--muted); cursor: pointer; }
  .visibility-toggle:hover { color: var(--purple); background: #f8f0fb; }
  .visibility-toggle:focus-visible { outline: 2px solid var(--purple); outline-offset: 1px; }
  .visibility-toggle:disabled { opacity: .55; cursor: wait; }
  .password-summary { display: flex; justify-content: space-between; gap: 12px; margin-top: 9px; color: var(--muted); font-size: 12px; }
  .password-requirements { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px 16px; margin: 12px 0 0; padding: 0; list-style: none; color: var(--muted); font-size: 12px; }
  .password-requirements li { display: flex; align-items: center; gap: 7px; }
  .password-requirements li span { width: 16px; color: #8c7b94; font-weight: 900; }
  .password-requirements li.met, .password-requirements li.met span, .match { color: #16803c; }
  .field-error, .form-error, .mismatch { margin: 7px 0 0; color: #b42318; font-size: 13px; font-weight: 700; }
  .match { margin: 7px 0 0; font-size: 13px; font-weight: 700; }
  .form-error { padding: 12px 14px; border-radius: 10px; background: #fff1f0; }
  .primary { display: block; min-width: 180px; min-height: 48px; margin: 24px 0; border: 0; border-radius: 12px; background: var(--purple); color: white; font-weight: 800; }
  .primary:disabled { opacity: .65; cursor: wait; }
  .link { display: block; border: 0; background: transparent; color: var(--purple); padding: 0; font-weight: 700; text-align: left; }
  .link:disabled { opacity: .65; }
  @media (max-width: 700px) {
    .auth-page { display: block; padding: 0; }
    .auth-card { min-height: 100vh; display: block; border-radius: 0; }
    .brand-panel { padding: 28px 24px; text-align: center; }
    .brand-panel p { display: none; }
    .form-panel { padding: 38px 24px; }
    form { margin: 0 auto; }
    h1 { font-size: 32px; }
    label { margin-top: 18px; }
    .password-summary { flex-direction: column; gap: 3px; }
    .password-requirements { grid-template-columns: 1fr; }
    .primary { width: 100%; }
  }
</style>
