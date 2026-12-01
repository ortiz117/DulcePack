# Punto de recuperación — estabilización final

Fecha: 2026-11-30
Rama: `fix/estabilizacion-final`
Worktree: `/home/isaac/Escritorio/DulcePack/.worktrees/estabilizacion-final`
Base remota: `origin/develop` en `1cfe0b9efb4f525699f6a7375736ffb8686b0ab1`

## Estado seguro alcanzado

- Se actualizó el remoto con `git fetch origin --prune`; no había cambios posteriores a `1cfe0b9` en `origin/develop` ni `origin/main`.
- Se auditaron ramas, worktrees y la divergencia de `feature/integracion-final`.
- Se respaldaron y publicaron por separado los cambios sin commit originales:
  - `origin/backup/integracion-final-20261130` → `ad127b36fe29cdf38318a2a8751c6d4068090d45`.
  - `origin/backup/admin-pedidos-usuarios-20261130` → `1595ee0de1ca0f862e61d9313b5cea3203c41d1b`.
- Se creó `fix/estabilizacion-final` desde `origin/develop` en una worktree independiente.
- Se recuperó selectivamente el código válido de `cf11597`, `fd5bbf2` y `ad127b3` sin modificar las migraciones publicadas V1–V5.
- Se añadieron migraciones nuevas:
  - `V6__order_idempotency.sql`.
  - `V7__seed_catalog_products.sql`.
- La semilla no actualiza ni reemplaza productos o inventarios existentes.
- Las credenciales E2E administrativas y de cliente deben recibirse mediante `E2E_ADMIN_PASSWORD` y `E2E_CLIENT_PASSWORD`; no se guardaron contraseñas en esta rama.

## Verificación ejecutada antes de la pausa

- `sg docker -c 'bash ./mvnw -B -ntp clean verify'`: 92 pruebas, 0 fallos, 0 errores, 0 omitidas; PostgreSQL/Testcontainers disponible.
- `npm ci`: 53 paquetes instalados, 0 vulnerabilidades.
- `npm run check`: 0 errores, 0 advertencias.
- `npm run build`: compilación Vite aprobada.
- Prueba backend focalizada de catálogo y pedidos: 18 pruebas aprobadas.

Estas verificaciones corresponden al checkpoint recuperado. Todavía no prueban los requisitos definitivos de concurrencia, autenticación frontend ni la suite Playwright completa.

## Trabajo parcial interrumpido y conservado fuera de la rama

Los subagentes fueron detenidos antes de apagar el equipo. Sus cambios parciales no verificados se retiraron del árbol de trabajo seguro y se conservaron en:

`/home/isaac/Escritorio/DulcePack-recovery/20261130-pause/`

Contenido relevante:

- `subagent-partial-unstaged.patch`
- `subagent-partial-untracked.tar.gz`
- `SHA256SUMS`
- transcripciones parciales de backend y frontend

No aplicar ese parche completo de forma automática: contiene una prueba de concurrencia incompleta y cambios de contrato aún no compilados. Debe revisarse y reutilizarse por partes mediante TDD.

## Tareas completadas

1. FASE 1: auditoría y recuperación del estado real del repositorio.
2. FASE 2: conservación local y remota de las dos worktrees con trabajo sin publicar.
3. Creación de la rama/worktree de estabilización y recuperación selectiva inicial.
4. Verificación preliminar con Maven, Testcontainers, Svelte y Vite.

## Tareas en progreso o pendientes

- FASE 3: terminar la adaptación del código recuperado; no considerar completa hasta estabilizar contratos y realizar commits revisados.
- FASE 4: crear pruebas PostgreSQL para base vacía, actualización V1–V5 y base con usuarios/productos/carritos/pedidos existentes.
- FASE 5: pedido exclusivamente desde carrito real, idempotencia obligatoria con fingerprint, concurrencia real, orden estable de bloqueos, cancelación y restitución única de inventario.
- FASE 6: sesión frontend real, logout API, guardas por rol/estado, refresh controlado y recuperación de contraseña completa.
- FASE 7: HTTP multipart/204/errores/CSRF/cookies/CORS/imágenes y variables de entorno.
- FASE 8: integración funcional de todas las pantallas y eliminación justificada de mocks.
- FASE 9: entorno reproducible frontend+backend+PostgreSQL y actualización de Playwright.
- FASE 10: flujo integral y escenarios de error/concurrencia/permisos/sesiones.
- FASE 11: auditoría independiente final.
- FASE 12: publicación de la rama, integración y verificación en `develop`; `main` permanece prohibida.
- FASE 13: informe final y veredicto.

## Hallazgos prioritarios para reanudar

1. `OrderService.create` todavía recibe artículos del cliente y debe usar únicamente el carrito bloqueado.
2. `Idempotency-Key` sigue siendo opcional y el fingerprint aún no está conectado al modelo/servicio.
3. No debe capturarse una violación de unicidad y continuar consultando dentro de la misma transacción PostgreSQL abortada.
4. Faltan pruebas concurrentes PostgreSQL de pedido duplicado y sobreventa.
5. `frontend/src/lib/api/http.ts` todavía requiere correcciones para FormData, 204, refresh y manejo de errores.
6. Las guardas administrativas siguen dependiendo parcialmente de `sessionStorage`.
7. La confirmación y métricas administrativas requieren revisión contra datos reales.
8. No existe todavía un `docker-compose` reproducible para E2E.
9. Los módulos mock de `backup/admin-pedidos-usuarios-20261130` sirven sólo como referencia visual; no deben duplicar las pantallas API recuperadas.

## Orden recomendado al reanudar

1. Ejecutar `git fetch origin --prune` y comprobar que la rama local coincide con `origin/fix/estabilizacion-final`.
2. Ejecutar `git status`, `git branch -avv`, `git worktree list` y revisar este documento.
3. Reanudar FASE 4 y FASE 5 con pruebas RED antes de cambiar producción.
4. Después abordar frontend HTTP/auth en un ámbito separado.
5. No integrar `develop` ni tocar `main` hasta completar todas las verificaciones.
