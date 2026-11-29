# PC Builder Ops Web

Frontend en React con TypeScript que consume la API de PC Builder Ops. El diseño, las pantallas y las fases están en [`docs/frontend.md`](../../docs/frontend.md).

## Requisitos

- Node.js 24 o superior (incluye npm).
- La API corriendo en `http://localhost:5206`, con `docker compose up` o `dotnet run --project src/API`.

## Comandos

Desde `src/Web`:

| Comando          | Qué hace                                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm install`    | Instala las dependencias (la primera vez).                                                                                                                                    |
| `npm run dev`    | Abre el frontend en `http://localhost:5173`. Las peticiones a `/api` se reenvían a `http://localhost:5206`, sin CORS. Con la variable `API_URL` se reenvían a otra dirección. |
| `npm test`       | Ejecuta las pruebas con Vitest.                                                                                                                                               |
| `npm run lint`   | Revisa el código con oxlint.                                                                                                                                                  |
| `npm run format` | Da formato al código con Prettier (`npm run format:check` solo lo revisa).                                                                                                    |
| `npm run build`  | Comprueba los tipos y genera la versión de producción en `dist/`.                                                                                                             |

Para que los enlaces de los correos de activación y recuperación abran las pantallas del frontend, la API necesita `WEB_BASE_URL=http://localhost:5173` en su configuración (`.env` o `launchSettings.json`).

## En el contenedor

`docker compose up --build`, desde la raíz del proyecto, también levanta el servicio `web` en `http://localhost:8080` (ver la sección «Frontend web» del [README principal](../../README.md#frontend-web)):

| Archivo         | Qué hace                                                                                                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Dockerfile`    | Instala las dependencias con `npm ci`, compila con `npm run build` (Node 24) y copia `dist/` a `nginx:1.28-alpine`.                                                                                                      |
| `nginx.conf`    | Sirve la aplicación, carga `index.html` en las rutas de React Router, guarda los archivos de `/assets` sin vencimiento, reenvía `/api` al servicio `api` y acepta subidas de hasta 20 MB (la API decide el máximo real). |
| `.dockerignore` | Deja fuera `node_modules`, `dist` y cualquier `.env`.                                                                                                                                                                    |

En el contenedor, los enlaces de los correos abren el frontend con `WEB_BASE_URL=http://localhost:8080` en el `.env` de la raíz.

## Estructura

| Carpeta           | Contenido                                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/api`         | Cliente HTTP (`pedir`) y los errores de la API (`ErrorApi`).                                                |
| `src/sesion`      | Token, contexto de la sesión, reglas de acceso por rol, rutas protegidas y validaciones de los formularios. |
| `src/componentes` | Piezas reutilizables: plantilla, cabecera, pie y mensajes.                                                  |
| `src/catalogo`    | Filtros del catálogo (en la URL), categorías, formato de precios y tarjeta de componente.                   |
| `src/paginas`     | Una pantalla por archivo.                                                                                   |
| `src/rutas.tsx`   | Rutas de la aplicación.                                                                                     |
