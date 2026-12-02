# DulcePack — hoja de ruta de estabilización final

Fecha de actualización: 2026-12-01
Rama de trabajo: `fix/estabilizacion-final`
Integración autorizada: hasta `develop`; `main` permanece prohibida.

## Estado general

| Bloque | Estado | Evidencia actual |
|---|---|---|
| A — HTTP, CSRF y productos | Completado | Productos desktop/mobile y estrés 36/36; CORS admite `Idempotency-Key`; edición permite etiquetas vacías. |
| B — Autenticación y sesiones | Completado | 10 pruebas Maven y 19 Playwright aprobadas; logout real y guardas administrativas verificadas contra backend. |
| C — Pedidos e inventario | Completado | 56 pruebas Maven, incluidas PostgreSQL/concurrencia/migraciones, y 4 Playwright aprobadas. |
| D — Funcionalidades restantes | Completado | Recuperación de contraseña y usuarios: 6 Maven; pedidos/usuarios administrativos: 10 Playwright aprobadas. |
| E — Pruebas integrales | Completado | Maven `clean verify`: 108/108; frontend check/build aprobados; Playwright completo: 122 aprobadas y 4 omitidas condicionales. |
| F — Auditoría definitiva | Completado | Seguridad, CSRF/CORS, idempotencia, concurrencia, migraciones, contratos y configuración verificados. Sin secretos. 4 omisiones justificadas. |
| G — Integración a develop | Completado | `fix/estabilizacion-final` integrada a `develop` en `ad33c58`; Maven 108/108, Playwright 124/124, check y build exitosos. |
| H — Integración a main | Pendiente autorización | `develop` lista para integración a `main` tras autorización expresa del usuario. |

## Recuperación y diagnóstico inicial

- `origin` sincronizado con `git fetch origin --prune`.
- `origin/develop` y `origin/main`: `1cfe0b9`.
- rama local: `ab5e6c7`, un commit por delante de `origin/fix/estabilizacion-final`.
- cambios recuperados: 23 archivos rastreados y `frontend/tests/global-setup.ts` nuevo.
- espacio disponible al iniciar: 5.5 GB.
- Docker operativo; imágenes PostgreSQL/Testcontainers ya disponibles, sin descargas redundantes.
- no se detectaron procesos Java, Maven, Vite, Playwright o PostgreSQL duplicados antes de iniciar el entorno E2E.

## Evidencias preservadas

Antes de sobrescribir reportes se archivaron y verificaron con SHA-256:

`/home/isaac/Respaldos/DulcePack-20261130-221755/evidencias-20261201-iniciales/`

- `backend-surefire-reports-before-clean.tar.gz`
- `frontend-test-results-before-overwrite.tar.gz`
- `SHA256SUMS`

## Causa raíz de los 87 errores Maven recuperados

Los reportes históricos sumaban 107 pruebas, 0 fallos de aserción y 87 errores. La primera excepción real fue:

`Driver org.h2.Driver claims to not accept jdbcUrl, jdbc:postgresql://127.0.0.1:5432/dulcepack`

Los demás errores fueron principalmente el umbral de fallo del `ApplicationContext`. La ejecución actual sin esa mezcla de configuración aprobó el contexto H2 y las pruebas focalizadas PostgreSQL; no se tratarán como 87 defectos funcionales independientes.

## Correcciones verificadas durante los bloques A–D

- El alta de pedidos desde navegador ya supera el preflight CORS con `Idempotency-Key`.
- La navegación interna separa `pathname` de query/hash, por lo que `/confirmacion?pedido=...` renderiza la confirmación correcta.
- El formulario de edición acepta etiquetas vacías, contrato permitido por el backend.
- El bootstrap E2E reutiliza el cliente existente mediante login y no consume innecesariamente el límite de registros.
- Los fixtures E2E renuevan el encabezado CSRF después de mutar el carrito.
- La marca administrativa local no concede acceso sin sesión real y el logout de módulos revoca la sesión backend.

## Siguiente secuencia

1. Ejecutar Maven `clean verify`, `npm run check`, `npm run build` y Playwright completo desktop/mobile.
2. Auditar seguridad, integridad, migraciones, configuración de producción y defectos D1–D6 recuperables.
3. Crear commits descriptivos y publicar `fix/estabilizacion-final`.
4. Integrar a `develop`, repetir las verificaciones completas y publicar `develop`.
