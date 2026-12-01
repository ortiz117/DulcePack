# DulcePack — reanudación de estabilización final

Fecha de actualización: 2026-12-01
Rama: `fix/estabilizacion-final`
Worktree: `/home/isaac/Escritorio/DulcePack/.worktrees/estabilizacion-final`

## Estado actual

La fuente de verdad es el código actual y las pruebas reales. La documentación histórica del prototipo quedó obsoleta después de integrar el backend, PostgreSQL y las APIs reales.

La rama local está en `ab5e6c7`, un commit por delante de `origin/fix/estabilizacion-final` (`091da49`). `origin/develop` y `origin/main` permanecen en `1cfe0b9`.

Existen cambios recuperados sin commit en 23 archivos rastreados y el archivo nuevo `frontend/tests/global-setup.ts`. No se reaplicó ningún respaldo.

## Recuperación completada el 1 de diciembre

- Se ejecutó `git fetch origin --prune`.
- Se verificaron estado, ramas, commits y worktrees.
- Se comprobó Docker, Java 21, Node, npm, dependencias instaladas, procesos y espacio disponible.
- Maven se ejecuta mediante `backend/mvnw`; no existe Maven global.
- Se preservaron los reportes Maven y Playwright anteriores en:
  `/home/isaac/Respaldos/DulcePack-20261130-221755/evidencias-20261201-iniciales/`.
- Los archivos archivados aprobaron verificación SHA-256.

## Diagnóstico de reportes recuperados

Los reportes Maven históricos contienen 107 pruebas: 20 aprobadas, 87 errores, 0 fallos de aserción y 0 omitidas.

La causa original fue una mezcla de configuración: `org.h2.Driver` recibió la URL PostgreSQL `jdbc:postgresql://127.0.0.1:5432/dulcepack`. Después del primer fallo, Spring omitió cargas posteriores por el umbral del `ApplicationContext`.

La reproducción actual, sin variables de entorno contaminantes, aprobó `DulcePackBackendApplicationTests` con H2 y validó las ocho migraciones. Las pruebas PostgreSQL mediante Testcontainers también iniciaron correctamente.

El fallo Playwright histórico de `admin-new-product` mostraba `Access is denied` al crear un producto. Con un entorno PostgreSQL aislado, backend actual y credenciales E2E efímeras, el caso ya no se reproduce.

## Verificación actual de los Bloques A–D

- Bloque A: productos desktop/mobile aprobados; estrés de edición y compra 36/36.
- Bloque B: `AuthApiIntegrationTests` y `AdminBootstrapIntegrationTests`, 10/10; autenticación y administración Playwright, 19 aprobadas y 1 omitida por diseño de proyecto.
- Bloque C: pedidos y carrito, 56/56 Maven, incluidas pruebas PostgreSQL, migraciones, concurrencia, idempotencia, cancelación y restitución; compra Playwright 4/4.
- Bloque D: recuperación de contraseña y administración de usuarios, 6/6 Maven; pedidos y usuarios administrativos Playwright 10/10.
- `npm run check`: 0 errores y 0 advertencias.
- `git diff --check`: aprobado después de corregir espacios finales.

Correcciones verificadas:

- CORS permite `Idempotency-Key` y existe una regresión MockMvc específica.
- La ruta de confirmación conserva el query pero enruta por `pathname`.
- El editor de productos admite una lista de etiquetas vacía.
- `global-setup.ts` inicia sesión primero y solo registra cuando el cliente no existe.
- Los fixtures E2E obtienen un token CSRF nuevo después de modificar el carrito.
- El acceso administrativo y el logout se validan contra la sesión real del backend.

## Entorno E2E actual

- PostgreSQL aislado: contenedor `dulcepack-final-e2e`, puerto local `55432`, estado saludable.
- Backend: proceso Spring Boot activo en `127.0.0.1:8080`, con límites públicos ampliados únicamente para evitar contaminación entre repeticiones E2E; las pruebas Maven conservan y verifican los límites de producción.
- Credenciales efímeras fuera del repositorio, almacenadas con permisos restrictivos en el directorio temporal de Hermes.
- No se eliminaron bases, volúmenes, respaldos ni contenedores preexistentes.

## Pendientes inmediatos

1. Detener temporalmente el backend E2E y ejecutar Maven `clean verify`.
2. Reiniciar el backend real y ejecutar `npm run check`, `npm run build` y Playwright completo desktop/mobile.
3. Auditar el diff completo, seguridad, configuración de producción y defectos D1–D6 recuperables.
4. Crear commits descriptivos, publicar la rama e integrar exclusivamente a `develop` si todo queda verde.
5. Repetir verificaciones desde `develop` y publicar `develop`.
6. No modificar `main` sin autorización expresa.

## Delegación

- Una revisión Cloudflare fue interrumpida y otra agotó su cuota gratuita con HTTP 429; sus salidas parciales no se usan como evidencia.
- Las decisiones, cambios, commits, pushes e integración permanecen bajo control del agente principal.
