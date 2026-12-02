# DulcePack 🍬

DulcePack es un proyecto académico de comercio electrónico para paquetes de dulces y snacks. Incluye una experiencia responsive para clientes, un panel administrativo y una API REST con persistencia en PostgreSQL.

## Estado actual

El estado actual conecta el frontend con el backend para los flujos principales:

- Registro, inicio y cierre de sesión con cookies HttpOnly y protección CSRF.
- Recuperación de contraseña mediante token y correo configurable.
- Catálogo, búsqueda, detalle de producto e inventario real.
- Carrito persistente mediante cookie, promociones y reservas de existencias.
- Creación de pedidos desde el carrito real con idempotencia.
- Consulta y actualización administrativa de productos, inventario, pedidos y usuarios.
- Reporte administrativo de pedidos.

El pago continúa siendo una simulación académica: no existe integración con una pasarela ni se procesan cargos reales.

## Tecnologías

| Capa | Tecnología |
| --- | --- |
| Frontend | Svelte 5, TypeScript y Vite |
| Pruebas frontend | Playwright, axe-core y svelte-check |
| Backend | Java 21 y Spring Boot 4 |
| Seguridad | Spring Security, cookies HttpOnly y CSRF |
| Persistencia | PostgreSQL, Spring Data JPA y Flyway |
| Pruebas backend | JUnit, MockMvc, H2 y Testcontainers |
| Diseño | Figma |

## Estructura

```text
DulcePack/
├── frontend/                 # Aplicación Svelte y pruebas Playwright
├── backend/                  # API Spring Boot y migraciones Flyway
├── RECOVERY_CHECKPOINT.md    # Contexto de recuperación de la rama
├── README.md
└── RESUME.md
```

## Requisitos

- Java 21.
- Node.js y npm.
- PostgreSQL.
- Docker opcional para ejecutar las pruebas PostgreSQL con Testcontainers.

## Preparar PostgreSQL

Crea una base y un usuario local. Los valores predeterminados del perfil `dev` son:

```text
Base: dulcepack
Usuario: dulcepack
Puerto: 5432
```

Puedes usar otros valores mediante `DB_URL`, `DB_USERNAME` y `DB_PASSWORD`.

## Ejecutar el backend

Desde `backend/`:

```bash
export SPRING_PROFILES_ACTIVE=dev
export DB_URL=jdbc:postgresql://localhost:5432/dulcepack
export DB_USERNAME=dulcepack
export DB_PASSWORD='contraseña-local'
export SECURE_COOKIES=false

bash ./mvnw spring-boot:run
```

La API queda disponible en `http://localhost:8080`. `SECURE_COOKIES=false` debe usarse únicamente durante el desarrollo HTTP local.

### Crear el primer administrador

En el primer arranque puedes definir:

```bash
export ADMIN_EMAIL=admin@example.com
export ADMIN_PASSWORD='una-contraseña-segura'
export ADMIN_DISPLAY_NAME='Administrador'
```

La cuenta se crea solo si no existe. No guardes estas credenciales en el repositorio; retira las variables después del bootstrap si ya no son necesarias.

## Ejecutar el frontend

Desde `frontend/`:

```bash
npm ci
export VITE_API_BASE_URL=http://localhost:8080
npm run dev -- --port 5173 --strictPort
```

Abre `http://localhost:5173/`. Usa el mismo hostname (`localhost` o `127.0.0.1`) para frontend y backend; mezclar ambos impide compartir correctamente las cookies de sesión, carrito y CSRF.

## Rutas principales

### Cliente

```text
/
/catalogo
/producto/:slug
/carrito
/checkout
/confirmacion
/iniciar-sesion
/registro
/recuperar
```

### Administración

```text
/admin
/admin/dashboard
/admin/productos
/admin/productos/nuevo
/admin/productos/:slug/editar
/admin/inventario
/admin/pedidos
/admin/usuarios
```

## Configuración relevante

| Variable | Uso |
| --- | --- |
| `VITE_API_BASE_URL` | URL de la API consumida por el frontend |
| `CORS_ALLOWED_ORIGINS` | Orígenes autorizados por el backend |
| `SECURE_COOKIES` | Cookies `Secure`; usa `false` solo en HTTP local |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Bootstrap opcional del primer administrador |
| `PASSWORD_RESET_BASE_URL` | Ruta pública para recuperación; por defecto `http://localhost:5173/recuperar` |
| `MAIL_ENABLED` | Activa el envío SMTP de recuperación |
| `CART_SHIPPING_FEE` | Costo de envío calculado por el servidor |
| `CART_DEFAULT_COUPON` | Cupón configurado por defecto |

La configuración completa del backend está documentada en `backend/README.md`.

## Verificación

Backend:

```bash
cd backend
bash ./mvnw clean verify
```

Frontend:

```bash
cd frontend
npm ci
npm run check
npm run build
```

Pruebas end-to-end, con backend y PostgreSQL activos:

```bash
export E2E_ADMIN_PASSWORD='contraseña-del-admin-de-pruebas'
export E2E_CLIENT_PASSWORD='contraseña-de-cliente-de-pruebas'
export E2E_API_URL=http://localhost:8080
export VITE_API_BASE_URL=http://localhost:8080
npm test
```

Las pruebas que utilizan Testcontainers se ejecutan contra PostgreSQL real cuando Docker está disponible; sin Docker se omiten y deben considerarse pendientes de verificación.

## Notas de desarrollo

- Ejecuta Maven con `clean` después de cambiar entre ramas que contengan migraciones Flyway diferentes. Los recursos copiados previamente en `backend/target/classes` pueden provocar falsos conflictos de versiones.
- Las migraciones publicadas no deben editarse. Agrega una nueva migración con el siguiente número disponible.
- El frontend debe enviar `FormData` sin fijar manualmente `Content-Type`; el navegador genera el `boundary` multipart.
- Los pedidos se construyen desde el carrito persistido en el servidor. El cliente no define productos, precios ni totales.
- No se deben subir cambios o ramas sin autorización explícita del propietario del repositorio.

## Limitaciones conocidas

- No existe procesamiento de pagos reales.
- La suite Playwright completa requiere servicios y credenciales E2E configurados.
- Las pruebas PostgreSQL de concurrencia y migración requieren Docker/Testcontainers.
- Parte del texto visual heredado del prototipo todavía puede mencionar datos de demostración y debe revisarse durante la estabilización final.