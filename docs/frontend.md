# Frontend — PC Builder Ops Web

| Dato | Valor |
|------|-------|
| Tipo de trabajo | Extra, no calificado por ninguna rúbrica. Las entregas del curso tienen prioridad. |
| Carpeta | `src/Web` (proyecto de Node, fuera de `P3-PCBuilderOps.slnx`) |
| Ramas | Una por fase: `feature/web-...`; los cambios del backend que pida el frontend van en su propia rama `feature/...`. |
| Estado | ⏳ Fases 1 a 6, diseño visual y administración del catálogo con fotos hechos; falta decidir si las pantallas de notificaciones, reportes y auditoría van antes de la fase 7 (sección 9) |
| Diseño visual | `docs/diseno/README.md` (colores, letras y reglas, a partir de Google Stitch) |

> *Un cliente arma su computadora en el navegador viendo en vivo si las piezas son compatibles, la cotiza y sigue su orden hasta la entrega; el técnico y el Administrador operan el taller desde la misma aplicación.*

## 1. Principios

1. **El servidor manda.** El frontend no decide reglas de negocio: muestra lo que la API permite y explica lo que la API rechaza (RD-02). Ocultar un botón es comodidad, no seguridad (RD-06).
2. **Toda validación del cliente se repite en el servidor.** El frontend puede avisar antes (contraseña sin números, placa con otro socket), pero la decisión final siempre es la respuesta de la API.
3. **Los errores se muestran tal como llegan.** Toda respuesta de error de la API tiene la forma `{"mensaje": "..."}` (RD-07); el frontend la muestra al usuario sin inventar textos propios para reglas del negocio.
4. **El backend no se acopla al frontend.** La API sigue probándose igual con `API.http` y Postman; ninguna ruta existente cambia de forma incompatible.
5. **Las fechas llegan en UTC** (RD-11) y el frontend las muestra en la hora local del navegador.

## 2. Tecnologías

| Para qué | Herramienta |
|----------|-------------|
| Proyecto, servidor de desarrollo y compilación | Vite |
| Interfaz | React + TypeScript (modo estricto) |
| Rutas y pantallas protegidas por rol | React Router |
| Datos de la API (carga, error, caché, recarga) | TanStack Query |
| Estilos | Tailwind CSS, con los colores del diseño en `src/index.css` |
| Letras | Inter y JetBrains Mono, servidas desde la app con `@fontsource-variable` |
| Formularios y validación | React Hook Form + Zod |
| Pruebas | Vitest (cuando haya lógica que probar) |
| Calidad | oxlint (el revisor que trae la plantilla oficial de Vite) y Prettier |

Las peticiones se hacen con `fetch` envuelto en un cliente propio (`api/cliente.ts`) que agrega el token, convierte `{"mensaje"}` en un error tipado y cierra la sesión ante un `401`. Las versiones se fijan al crear el proyecto, con las estables de ese momento.

## 3. Estructura propuesta de `src/Web`

```text
src/Web/
├── src/
│   ├── api/            cliente HTTP y una función por endpoint, con sus tipos
│   ├── sesion/         token, usuario actual y rutas protegidas
│   ├── componentes/    piezas reutilizables (botones, tablas, mensajes)
│   ├── paginas/        una carpeta por pantalla
│   └── main.tsx
├── index.html
├── package.json
├── vite.config.ts      proxy de /api hacia http://localhost:5206
├── Dockerfile          compila y sirve con nginx
└── nginx.conf          sirve la aplicación y reenvía /api al servicio api
```

## 4. Conexión con la API

| Entorno | Cómo llega el frontend a la API |
|---------|---------------------------------|
| Desarrollo | `npm run dev` (Vite en `http://localhost:5173`). Vite reenvía `/api/*` a `http://localhost:5206`, así que el navegador ve un solo origen y no hace falta CORS. |
| Docker | Un tercer servicio `web` en `docker-compose.yml`: nginx sirve la aplicación compilada y reenvía `/api/*` al servicio `api`. `docker compose up --build` sigue levantando todo con un solo comando. Responde en `http://localhost:8080`; con `WEB_BASE_URL=http://localhost:8080` en `.env`, los enlaces de los correos abren sus pantallas. |

**Sesión:** el token JWT de `POST /api/auth/login` se guarda en `localStorage` y viaja en la cabecera `Authorization: Bearer`. Al cerrar sesión se llama a `POST /api/auth/logout` (la API revoca la sesión) y se borra el token. Ante cualquier `401` se borra el token y se vuelve al inicio de sesión: así se respeta la revocación que la API ya aplica al cambiar la contraseña o desactivar un usuario. React escapa todo el texto que muestra y no se usa HTML crudo, lo que reduce el riesgo de que un script lea el token.

## 5. Roles y navegación

| Rol en la interfaz | Cómo se reconoce | Menú |
|--------------------|------------------|------|
| Visitante | Sin sesión | Inicio, Catálogo y Armar mi PC (llevan al inicio de sesión), Iniciar sesión, Registrarse |
| Cliente | Rol `Estandar` | Catálogo, Armar mi PC, Mis órdenes, Mis documentos, Mis solicitudes de permiso, Reportes, Notificaciones, Mi cuenta |
| Técnico | Rol `Estandar` con el permiso `OperarTaller` aprobado | Lo del cliente, más Taller |
| Administrador | Rol `Administrador` | Catálogo, Taller, Asignar técnicos, Solicitudes de permiso, Usuarios, Auditoría, Documentos, Reportes, Notificaciones, Mi cuenta |

«Notificaciones» muestra en el menú cuántos avisos sin leer hay (también en el botón «Menú» del móvil) y se actualiza cada minuto.

El Administrador no cotiza (la API responde `403` a `POST /api/ordenes`), por eso no ve «Armar mi PC».

## 6. Pantallas

| Ruta | Rol | Qué hace | Endpoints |
|------|-----|----------|-----------|
| `/` | Todos | Presentación del taller y acceso al catálogo y al armador. | — |
| `/catalogo` | Con sesión | Componentes con filtros por categoría, fabricante, socket, búsqueda y existencias, y orden por precio; los filtros viven en la URL. El visitante va al inicio de sesión (RF-NEG-06). | `GET /api/componentes` |
| `/registro` | Visitante | Registro con nombre, correo y contraseña; indica que llegó un correo de activación. | `POST /api/auth/registro` |
| `/activar?token=` | Visitante | Destino del enlace del correo: activa la cuenta y lleva al inicio de sesión. | `GET /api/auth/activar` (**cambio B3**) |
| `/reenviar-activacion` | Visitante | Pide otro correo de activación. | `POST /api/auth/reenviar-activacion` |
| `/login` | Visitante | Inicio de sesión; muestra el bloqueo tras cinco intentos tal como lo informa la API. | `POST /api/auth/login`, `GET /api/auth/yo` |
| `/olvide-password` | Visitante | Pide el correo de recuperación; la respuesta es la misma exista o no el correo. | `POST /api/auth/olvide-password` |
| `/restablecer?token=` | Visitante | Destino del enlace del correo: valida el código y pide la contraseña nueva. | `GET` y `POST /api/auth/restablecer-password` (**cambio B3**) |
| `/armar` | Cliente | **Armador de PC** (sección 7). Termina en la cotización. | `GET /api/componentes`, `POST /api/componentes/validar` (**cambio B2**), `POST /api/ordenes` |
| `/mis-ordenes` | Cliente | Órdenes propias con estado y costo. | `GET /api/ordenes/mias` |
| `/mis-ordenes/:id` | Cliente | Componentes, línea de estados (campo `historial` del detalle), pruebas de rendimiento y costo convertido a otra moneda. | `GET /api/ordenes/{id}`, `GET /api/ordenes/{id}/costo?moneda=` |
| `/documentos` | Cliente, Administrador | Subir, listar, descargar y eliminar documentos. El Administrador ve los de todos. | `GET`, `POST`, `DELETE /api/documentos`, `GET /api/documentos/{id}/descarga` |
| `/solicitudes` | Cliente | Solicitar `OperarTaller` y ver el estado de las solicitudes propias, con el motivo si fue rechazada. | `POST /api/permisos/solicitudes`, `GET /api/permisos/solicitudes/mias` |
| `/cuenta` | Con sesión | Datos propios, cambiar contraseña y cerrar sesión. | `GET /api/auth/yo`, `POST /api/auth/cambiar-password`, `POST /api/auth/logout` |
| `/taller` | Técnico, Administrador | Órdenes del taller con filtro por estado (con la cantidad de cada uno) y, para el técnico, «Solo las asignadas a mí». | `GET /api/taller/ordenes` |
| `/taller/:id` | Técnico, Administrador | Detalle de la orden: pasar a pruebas, registrar una prueba de rendimiento y entregar. Los rechazos de la máquina de estados (`409`) se muestran con su mensaje. | `GET /api/taller/ordenes/{id}` (**cambio B5**), `POST .../pasar-a-pruebas`, `POST .../pruebas`, `POST .../entregar` |
| `/admin/catalogo` | Administrador | Lista de todos los componentes, retirados incluidos, con búsqueda y categoría. Crear y editar con el formulario (la categoría no cambia al editar; potencia solo para fuentes y memoria solo para placas base), retirar y reactivar, y subir, cambiar o quitar la foto (JPG, PNG o WebP, hasta 2 MB). La validación del navegador avisa antes; la API decide. | `GET`, `POST /api/componentes`, `PUT .../{id}`, `PATCH .../estado`, `PUT`, `DELETE` y `GET .../imagen` |
| `/admin/asignar` | Administrador | Órdenes `Cotizada` y asignación de un técnico para iniciar el armado. | `GET /api/taller/ordenes`, `GET /api/taller/tecnicos` (**cambio B6**), `POST /api/ordenes/{id}/iniciar-armado` |
| `/admin/solicitudes` | Administrador | Solicitudes pendientes: aprobar o rechazar con motivo. | `GET .../pendientes`, `POST .../{id}/aprobar`, `POST .../{id}/rechazar` |
| `/admin/usuarios` | Administrador | Listado paginado, crear usuario, cambiar rol, activar o desactivar y forzar restablecimiento. | `GET`, `POST /api/usuarios`, `PUT .../rol`, `PATCH .../estado`, `POST .../forzar-restablecimiento` |
| `/notificaciones` | Con sesión | Bandeja con todas o solo las sin leer, marcar una o todas como leídas y la preferencia de recibir también el correo (los correos de la cuenta llegan igual). | `GET /api/notificaciones`, `PATCH .../{id}/leida`, `GET` y `PUT .../preferencias` |
| `/reportes` | Con sesión | Rango de fechas obligatorio (en la URL, con atajos «Este mes», «Últimos 30 días» y «Este año»): solicitudes por estado y mes, fabricantes por piezas y valor y, para técnicos y el Administrador, tiempo de ensamble por técnico. Cada rol ve lo que la API le devuelve: el Administrador todo, el Estándar lo suyo. Una fecha imposible en la URL vuelve a los últimos 30 días. | `GET /api/reportes/solicitudes`, `.../fabricantes`, `.../tiempo-ensamble` |
| `/admin/auditoria` | Administrador | Historial paginado (20 por página) con filtros por usuario, entidad y fechas (las dos o ninguna). Cada registro muestra la acción, quién la hizo, el registro afectado y una tabla de antes y después con los valores traducidos; el nombre del autor filtra por él y una orden lleva a su detalle del taller. | `GET /api/auditoria`, `GET /api/usuarios` |

## 7. Flujo del armador de PC

1. **CPU.** El usuario elige una de las CPU del catálogo.
2. **Placa base.** Se muestran primero las placas con el mismo socket que la CPU; las demás aparecen deshabilitadas con el motivo.
3. **RAM, GPU y almacenamiento.** Opcionales, con cantidad. La RAM del tipo de memoria de la placa aparece primero y la otra deshabilitada con el motivo; la cantidad de módulos no pasa de las ranuras de la placa (**cambio B8**).
4. **Fuente de poder.** Se muestra el consumo total y se marcan las fuentes que no alcanzan.
5. **Resumen.** Lista de piezas, consumo frente a potencia, total en USD y la conversión opcional a otra moneda tras cotizar.
6. **Cotizar.** `POST /api/ordenes` crea la orden `Cotizada`. Mientras no exista el detalle de la orden (fase 5), la pantalla muestra la confirmación con el código, las piezas y el total, y lleva a «Mis órdenes».

Durante todo el armado se muestran en vivo el consumo, la potencia y el total. Cada cambio pide a la API que valide el armado (**cambio B2**), así que la regla de compatibilidad vive solo en `VerificadorCompatibilidad`: el filtrado del paso 2 y las marcas del paso 4 son ayudas visuales, y la respuesta del servidor es la que decide. La falta de existencias se informa al iniciar el armado (`409`), como hoy; el armador solo avisa que una pieza está agotada.

Cómo quedó (`src/Web/src/paginas/Armar.tsx` y `src/Web/src/armador/`):
- Los cinco pasos se ven arriba y se puede saltar a cualquiera; el resumen va al lado en pantallas anchas y debajo en las demás.
- Cambiar a una CPU de otro socket quita la placa elegida, y elegir una placa quita la memoria de otro tipo. Lo bloqueado se muestra con su motivo.
- Cada cambio pide `POST /api/componentes/validar` y cancela la revisión anterior si todavía no terminó. «Cotizar» solo se habilita cuando la respuesta vigente dice `esCompatible`; los problemas y la advertencia de margen se muestran tal como los escribe la API.
- La lógica de selección vive en `armador/armado.ts`, con sus pruebas.

## 8. Cambios necesarios en el backend

Cada uno va en su propia rama, con pruebas, sin romper ninguna petición de `API.http` ni la guía del README.

| Id | Cambio | Por qué lo necesita el frontend | Requisito |
|----|--------|---------------------------------|-----------|
| B1 ❌ | ~~`GET /api/componentes` sin sesión~~. **Descartado:** RF-NEG-06 exige sesión en toda operación del negocio; el catálogo pide iniciar sesión (ver `docs/decisiones.md`). | — | RF-NEG-06 |
| B2 ✅ | `POST /api/componentes/validar`: recibe las líneas del armado y responde `esCompatible`, `faltantes`, todos los `problemas`, `consumoWatts`, `potenciaWatts` y `total`, sin crear la orden. Usa `VerificadorCompatibilidad.Evaluar`, el mismo que aplica `Validar` al cotizar. | Avisar en vivo sin duplicar la regla en el navegador. Un armado incompleto se informa como pendiente, no como error. | FN-01, RD-02 |
| B3 ✅ | Los enlaces de los correos apuntan a las pantallas del frontend (`/activar?token=`, `/restablecer?token=`) cuando se configura una URL del frontend; sin ella siguen apuntando a la API como hoy. Los `GET` de la API se mantienen. | Que el enlace abra una pantalla y no un JSON. | RF-CA-16, RF-CA-10, sección 8 de `AGENTS.md` |
| B4 ✅ | `GET /api/auth/yo` incluye los permisos aprobados del usuario. | Saber si mostrar el menú Taller sin provocar un `403`. | RF-GP-05 |
| B5 ✅ | `GET /api/taller/ordenes/{id}`: detalle de cualquier orden para el técnico con `OperarTaller` o el Administrador, con la misma forma que el detalle del cliente. Sin el permiso responde `403` y si la orden no existe, `404`. | Hoy el detalle solo lo ve el cliente dueño; el técnico necesita ver piezas y pruebas para trabajar. | FN-03, FN-04, RF-GP-05 |
| B6 ✅ | `GET /api/taller/tecnicos` (Administrador): usuarios activos con `OperarTaller`, ordenados por nombre, con `usuarioId`, `nombre`, `correo` y `fechaOtorgadoUtc`. Un Estándar recibe `403`. | Elegir técnico de una lista en vez de pegar un identificador. | FN-02 |
| B7 ✅ | Nombres de cliente y técnico en `OrdenResumen` y `OrdenDetalle` (`clienteNombre` y `tecnicoNombre`, `null` mientras no haya técnico), junto a sus identificadores, con una sola consulta de usuarios por respuesta. | Mostrar «Técnico: Juan Pérez» en vez de un identificador. | FN-05 |
| B9 ✅ | Administración del catálogo para el Administrador: `POST`, `PUT /api/componentes/{id}`, `PATCH .../estado` (retirar o reactivar) y foto con `PUT`/`DELETE .../imagen`; `GET .../imagen` con sesión. `GET /api/componentes` agrega `estaActivo` e `imagenUrl`, y al Administrador también le lista los retirados. | Pantalla de catálogo del Administrador y fotos en las tarjetas (la foto se pide con el token y se muestra como blob, porque `<img>` no envía la cabecera `Authorization`). | RF-NEG-01, RD-06, RD-07 |
| B8 ✅ | `TipoMemoria` y `RanurasMemoria` en las placas (también en `GET /api/componentes`); la compatibilidad revisa el tipo de RAM y las ranuras, y `POST /api/componentes/validar` agrega `advertencias` (fuente con menos del 20 % de margen). La semilla suma una plataforma AM4 con DDR4. | Que el armador filtre la RAM por la placa y avise del margen de la fuente. | FN-01, RD-02 |

Opcional, más adelante: descripción e imagen de cada componente para un catálogo más visual.

## 9. Fuera de alcance por ahora

- Pagos, carrito con varias órdenes, valoraciones o cualquier funcionalidad que el backend no tenga.
- Adjuntar documentos a una orden (RF-NEG-10, opcional en el backend).
- Aplicación móvil.

## 10. Orden de trabajo

| Fase | Contenido | Depende de |
|------|-----------|------------|
| 1 | Crear `src/Web` con Vite, TypeScript, Tailwind, oxlint, Prettier y el proxy; cliente HTTP con manejo de `{"mensaje"}` y `401`; diseño base (cabecera, menú, mensajes). | — |
| 2 | Sesión: login, registro, activación, reenvío, recuperación, cambio de contraseña, cierre de sesión y rutas protegidas por rol. | B3, B4 |
| 3 | Catálogo con filtros, solo con sesión. | — |
| 4 | Armador de PC y cotización. | B2 |
| 5 | Mis órdenes con detalle, línea de estados, pruebas y conversión de moneda; Mis documentos; Mis solicitudes. | B7 |
| 6 | Taller y pantallas del Administrador. | B5, B6, B7 |
| 6b | Notificaciones, reportes y auditoría (añadida antes de la fase 7). | Piezas 4, 5 y 6 del Core |
| 7 | Servicio `web` en Docker con nginx, README y verificación desde un clon limpio. | Fases 1 a 6 |

## 11. Riesgos

- **Tiempo frente a las entregas:** el frontend se pausa cuando se habilite una práctica o asignación.
- **Cambios de la API por las Piezas 4 a 6:** se agregan endpoints nuevos; los existentes no cambian de forma incompatible, así que las pantallas hechas no se rehacen.
- **El token en `localStorage`:** aceptable para este proyecto por el escape de React y la revocación en el servidor; si se exige más, se cambia a una cookie `HttpOnly`, lo que obliga a modificar la autenticación de la API.
- **Revisión acumulada:** cada cambio del backend (B2 a B7) se verifica con las peticiones de `API.http` antes de fusionarlo.

## 12. Checklist

- [x] Ficha creada
- [x] Fase 1: base del proyecto
- [x] Fase 2: sesión (con B3 y B4)
- [x] Fase 3: catálogo (con sesión; B1 descartado)
- [x] Diseño visual: tema oscuro de Stitch afinado en Claude Design y aplicado a las pantallas hechas
- [x] Ilustración por categoría en las tarjetas del catálogo (las fotos reales llegan con la administración del catálogo)
- [x] Administración del catálogo en la API (B9)
- [x] Pantalla de administración del catálogo (`/admin/catalogo`) y fotos en las tarjetas
- [x] Fase 4: armador de PC (con B2)
- [x] Fase 5: pantallas del cliente (con B7): `/mis-ordenes`, `/mis-ordenes/:id`, `/documentos` y `/solicitudes`
- [x] Fase 6: taller y Administrador (con B5 y B6)
  - [x] Parte 1: `/taller`, `/taller/:id` (asignar en una orden cotizada, pasar a pruebas, registrar pruebas y entregar) y `/admin/asignar`. Los botones que se muestran dependen del estado, pero cada transición la decide la API; «Entregar» se bloquea mientras la prueba más reciente no esté aprobada.
  - [x] Parte 2: `/admin/solicitudes` (aprobar, o rechazar con un motivo obligatorio; el nombre del solicitante se pide con `GET /api/usuarios/{id}`), `/admin/usuarios` (lista paginada con filtros por rol y estado, crear, cambiar rol, activar o desactivar y restablecer la contraseña con confirmación; la cuenta propia no se cambia desde ahí) y `/admin` como panel con lo pendiente.
- [x] Fase 6b: `/notificaciones` (con el contador de sin leer en el menú), `/reportes` y `/admin/auditoria`
- [x] Pendientes de la sección 13 corregidos o comprobados (1 y 4 por el agente; 2 y 3 por el usuario a mano el 2026-11-30)
- [x] Fase 7: servicio `web` en `docker-compose.yml` (`src/Web/Dockerfile` y `nginx.conf`, puerto 8080), README y verificación desde un clon limpio: registro, correo de activación con enlace al frontend, activación, inicio de sesión y catálogo a través de nginx; recarga de rutas internas; subidas de 9,5 MB (aceptada) y 12 MB (mensaje de la API); y la API recreada con otra dirección interna sin reiniciar nginx.

## 13. Pendientes y detalles por revisar

Lo que se notó al verificar las fases y quedó sin resolver. Se corrige o se comprueba antes de cerrar la fase 7. Al resolver uno, se tacha aquí y se anota cómo quedó.

| # | Detalle | Dónde | Qué se observó | Qué falta |
|---|---------|-------|----------------|-----------|
| 1 | ~~**Sesión vencida al abrir el inicio de sesión**~~ ✅ No era un defecto | Fase 2: `sesion/ProveedorSesion.tsx` y `SoloVisitantes` en `sesion/RutaProtegida.tsx` | El 2026-11-28 el navegador guardaba el token de una sesión de una base de prueba que ya no existía. Al abrir `/login`, la pestaña quedó en el inicio (`/`) en vez de mostrar el formulario; poco después la API rechazó el token con `401` y la sesión se cerró sola. | **Revisado el 2026-11-28.** No se reprodujo en cuatro intentos, en desarrollo y con la aplicación compilada: con la base borrada, con la sesión cerrada en el servidor, abriendo `/login` después de `/` y justo después de arrancar Vite. En todos, `/api/auth/yo` responde `401`, la sesión se cierra y `/login` muestra el formulario. El código tampoco lo permite: con un token rechazado la sesión nunca recibe usuario, y `SoloVisitantes` solo redirige cuando hay usuario. La pestaña se quedó en `/` porque el panel del navegador del agente estaba cargando `/` al arrancar el servidor y perdió el salto a `/login`; no fue la aplicación. |
| 2 | ~~**Conversión de moneda con una clave real**~~ ✅ Comprobado | Fase 5: detalle de la orden (`paginas/DetalleOrden.tsx`) | Solo se probó con la clave falsa de `.env.example`: la API responde `503` y la pantalla muestra su mensaje. La vista de una conversión exitosa se revisó con una respuesta de ejemplo con la misma forma que la real. | **Comprobado por el usuario el 2026-11-30** con su clave real, en Docker (`http://localhost:8080`): la conversión funciona. Pasos seguidos: con la `TASA_CAMBIO_API_KEY` real en `.env`: `docker compose up --build`, entrar como cliente, abrir una orden en «Mis órdenes», elegir `DOP` en «Costo» y pulsar «Convertir». Debe mostrar el monto en pesos, la tasa («1 USD = … DOP») y la fecha de la tasa. |
| 3 | ~~**Botón «Descargar» de los documentos**~~ ✅ Comprobado | Fase 5: `paginas/Documentos.tsx` | No se hizo clic en las pruebas del agente para no guardar archivos en el equipo. Se comprobó la petición que usa: con sesión devuelve el archivo con su nombre y sin sesión responde `401`. | **Comprobado por el usuario el 2026-11-30** en Docker (`http://localhost:8080`): la descarga funciona. Pasos seguidos: en «Documentos», subir un PDF o una imagen, pulsar «Descargar» y comprobar que el archivo baja con su nombre original y que se abre bien. |
| 4 | ~~**Tamaño del paquete al compilar**~~ ✅ Corregido | `src/Web/src/rutas.tsx` | `npm run build` avisaba en cada compilación que el archivo principal pasaba de 500 kB (560 kB, 168 kB comprimido). Vite avisa cuando un archivo de JavaScript supera ese tamaño: toda la aplicación (React, el enrutador, los formularios, Zod y las quince pantallas) iba en uno solo, y quien abría el inicio bajaba también el armador y la administración. | **Corregido el 2026-11-28.** Cada pantalla, salvo la plantilla, el inicio y las de error, se carga al abrirla con `lazy` de React Router, y la raíz muestra `Cargando` mientras llega. El archivo inicial bajó a 359 kB (112 kB comprimido), Zod (118 kB) solo baja con las pantallas que tienen formularios y el aviso ya no aparece. Comprobado con la aplicación compilada (`vite preview`): el inicio solo baja el archivo principal y dos piezas pequeñas, y cada pantalla trae su pieza al abrirla. |
