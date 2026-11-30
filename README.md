# PC Builder Ops

> **Sistema de Gestión de Ensamblaje y Pruebas de Computadoras Custom Para Empresas**  
> Proyecto de la asignatura **Programación III (TDS-007)** — ITLA (2026-C-3)

---

## Descripción del Proyecto
Plataforma orientada a talleres técnicos y tiendas especializadas de hardware para gestionar el ciclo operativo completo de computadoras personalizadas a pedido. El sistema valida la compatibilidad física y eléctrica de los componentes durante la cotización, coordina las etapas de montaje físico, y garantiza el control de calidad mediante el registro de pruebas de estrés térmico y estabilidad (benchmarking) antes de autorizar la entrega final al cliente.

## Stack Tecnológico
* **Lenguaje & Framework:** C# / .NET 10 (ASP.NET Core Web API)
* **Persistencia:** Entity Framework Core con base de datos relacional (SQL Server)
* **Autenticación & Seguridad:** JWT (JSON Web Tokens) con BCrypt y hashing salado
* **Arquitectura:** Diseño modular basado en componentes (C4 Nivel 3) con desacoplamiento estricto del Core
* **Frontend:** React 19 con TypeScript, Vite y Tailwind CSS (`src/Web`), servido por nginx en el contenedor
* **Contenedores:** Docker y Docker Compose (frontend, API y SQL Server con volúmenes persistentes)
* **API externa:** ExchangeRate-API para convertir el costo de una orden a otra moneda

---

## Arquitectura del Sistema (Diagrama C4 Nivel 3)
El sistema se compone de seis piezas fijas del Core y el módulo de negocio independiente:

```mermaid
flowchart TD
    subgraph Core["CORE - Especificación Fija"]
        CA["Control of Access<br/>[C# / ASP.NET Core]<br/>Authentica usuarios y provee roles"]
        GP["Gestión de Permisos<br/>[C# / ASP.NET Core]<br/>Administra solicitudes de elevación de privilegios"]
        DOC["Manejador de Documentos<br/>[C# / ASP.NET Core]<br/>Gestiona almacenamiento de archivos físicos"]
        NOTI["Notificaciones<br/>[C# / ASP.NET Core]<br/>Bandeja interna y cola de correos"]
        REP["Reportes with Agregación<br/>[C# / ASP.NET Core]<br/>Genera métricas consolidadas"]
        AUD["Auditoría<br/>[C# / ASP.NET Core]<br/>Registro inmutable de trazabilidad"]
    end

    subgraph Negocio["Módulo de Negocio"]
        MOD["PC Builder Ops<br/>[C# / ASP.NET Core]<br/>Gestiona compatibilidad, ensamblaje y benchmarking de PCs"]
    end

    GP -->|"avisa resolución"| NOTI
    GP -->|"quien autoriza"| CA
    DOC -->|"valida rol y dueño"| CA
    REP -->|"verifica rol de consulta"| CA
    REP -->|"agrega solicitudes por estado"| GP

    CA -.->|"audita cambios de rol y claves"| AUD
    GP -.->|"audita resoluciones"| AUD
    DOC -.->|"audita subidas y borrados"| AUD

    MOD -->|"quien es y que rol tiene"| CA
    MOD -->|"tiene el permiso OperarTaller"| GP
    MOD -->|"notificar cambio de fase"| NOTI
    MOD -->|"adjuntar benchmark"| DOC
    MOD -->|"solicita reporte de ensambles"| REP
    MOD -.->|"registrar eventos críticos"| AUD
```

---

## Requisitos previos

**Con contenedor (recomendado):** solo [Docker Desktop](https://www.docker.com/products/docker-desktop/) (o Docker Engine con Compose), en ejecución y con al menos 2 GB de memoria disponibles para SQL Server. No hace falta instalar .NET ni SQL Server. Ver [Contenedor](#contenedor).

**Sin contenedor:**

* [SDK de .NET 10](https://dotnet.microsoft.com/download/dotnet/10.0).
* SQL Server accesible desde la máquina. Sin `CONNECTION_STRING`, se usa la instancia local con autenticación de Windows.
* Herramienta de migraciones de Entity Framework (opcional: la API aplica las migraciones al arrancar):

```bash
dotnet tool install --global dotnet-ef --version 10.0.12
```

---

## Contenedor

El proyecto completo (frontend, API y SQL Server) se levanta con un solo comando. Desde un clon limpio:

```bash
git clone https://github.com/Joshua-Abreu/P3-PCBuilderOps.git
```
```bash
cd P3-PCBuilderOps
```

El clon queda en la rama `main`, que tiene el proyecto completo. Las etiquetas de las entregas anteriores se describen en [Cómo ejecutar el proyecto sin contenedor](#cómo-ejecutar-el-proyecto-sin-contenedor).

### 1. Copiar el archivo de variables

`.env.example` trae todas las variables con un valor de ejemplo que funciona tal cual. Cópielo a `.env` (este archivo está excluido de Git y nunca se versiona):

```bash
cp .env.example .env
```

En PowerShell: `Copy-Item .env.example .env`. Para usar la API externa con una clave real, o enviar correos a una bandeja real, edite esos valores en `.env` (ver [API externa](#api-externa) y [Credenciales SMTP](#credenciales-smtp)).

### 2. Levantar el proyecto

```bash
docker compose up --build
```

La primera vez descarga las imágenes de .NET y SQL Server (unos 2 GB) y tarda unos minutos. El proyecto está listo cuando la consola muestra `Now listening on: http://[::]:8080`. Al arrancar, la API espera a que SQL Server esté sano, **aplica las migraciones** del Core y del módulo, y crea el Administrador inicial con `ADMIN_CORREO` y `ADMIN_PASSWORD` del `.env` (con el ejemplo: `admin@pcbuilderops.com` / `Admin12345`). No hay pasos manuales.

La API responde en **`http://localhost:5206`**. Por ejemplo, `POST http://localhost:5206/api/auth/login`. `src/API/API.http` ya apunta a esa dirección y trae las credenciales del Administrador de `.env.example`.

| Servicio | Imagen | Puerto | Volumen |
|----------|--------|--------|---------|
| `web` | Construida con `src/Web/Dockerfile`: compila el frontend con Node 24 y lo sirve con `nginx:1.28-alpine` | `8080` en la máquina → `80` en el contenedor | Ninguno |
| `api` | Construida con el `Dockerfile` (.NET 10, usuario sin privilegios) | `5206` en la máquina → `8080` en el contenedor | `documentos` → `/app/documentos` (archivos subidos) |
| `db` | `mcr.microsoft.com/mssql/server:2022-latest` | Ninguno: solo la API lo alcanza, por el nombre `db` | `sqldata` → `/var/opt/mssql` (base de datos) |
| `mailpit` | `axllent/mailpit:v1.27.11` (servidor de correo de pruebas) | `8025`: bandeja web en `http://localhost:8025` | Ninguno |
| `despachador` | La misma imagen que `api` | Ninguno. No arranca con `up`: se ejecuta aparte (ver [Notificaciones](#notificaciones)) | Ninguno |

> **Windows con Docker Desktop:** si `http://localhost:5206` se queda cargando sin responder (suele pasar tras recrear el contenedor varias veces), use `http://127.0.0.1:5206`. Es un fallo conocido del reenvío de puertos de WSL. Para corregirlo, cierre Docker Desktop, ejecute `wsl --shutdown` y vuelva a abrirlo.

### Frontend web

El frontend (`src/Web`, desde la rama `main`; las etiquetas de las entregas no lo traen) se abre en **`http://localhost:8080`**. nginx sirve la aplicación compilada y reenvía todo lo que empieza por `/api` al servicio `api`, así que el navegador y la API comparten dirección y no hace falta CORS. Las rutas de la aplicación (`/catalogo`, `/mis-ordenes/...`) cargan `index.html` y se pueden recargar o abrir directamente. Los archivos compilados llevan un hash en el nombre y se guardan en el navegador; `index.html` nunca, así que una versión nueva se ve al recargar.

Se inicia sesión con el mismo Administrador del `.env`, o con una cuenta creada en «Crear cuenta». Por defecto, los enlaces de los correos de activación y recuperación apuntan a la API, como describe la [Guía de Verificación](#guía-de-verificación-de-criterios-de-aceptación). Para que abran las pantallas del frontend, quite el `#` de la línea `WEB_BASE_URL=http://localhost:8080` en `.env` y vuelva a ejecutar `docker compose up`.

Mientras la API arranca (aplica las migraciones y crea el Administrador), el frontend ya responde y avisa que no puede conectarse con el servidor; basta esperar unos segundos y reintentar. Para trabajar en el frontend con recarga en vivo, ver [`src/Web/README.md`](src/Web/README.md).

### 3. Detener el proyecto

`Ctrl+C` en la terminal donde corre, o desde otra terminal en la carpeta del proyecto:

```bash
docker compose down
```

`docker compose down` elimina los contenedores pero **conserva los volúmenes**: al volver a ejecutar `docker compose up`, los usuarios, órdenes, solicitudes y documentos siguen ahí. Para borrar también todos los datos y empezar de cero:

```bash
docker compose down -v
```

### Correos dentro del contenedor

Con `.env.example`, todos los correos van al servidor de pruebas **Mailpit**, que los recibe sin enviarlos a internet. Para leerlos, abra **`http://localhost:8025`** en el navegador: ahí llegan los correos de activación y de recuperación, con su enlace absoluto (`http://localhost:5206/api/auth/...`) listo para abrir. La API envía la cola por sí sola cada 30 segundos (`EMAIL_WORKER_INTERVALO_SEGUNDOS`), así que un correo tarda hasta medio minuto en aparecer. Para no esperar, ejecute el procesador de la cola (ver [Notificaciones](#notificaciones)).

También se puede ver la cola directamente en la base de datos, con el proyecto levantado:

```bash
docker compose exec db bash /scripts/ver-correos.sh
```

Muestra los últimos 10 correos con su destinatario, asunto, estado, intentos y enlace. Para filtrar por destinatario, agregue el correo al final del comando: `docker compose exec db bash /scripts/ver-correos.sh usuario@correo.com`.

---

## Notificaciones

### Bandeja interna y canal de correo

Cada evento crea una notificación en la bandeja interna del destinatario y, además, encola un correo con el mismo asunto y el mismo contenido (RF-NOT-06). Cada usuario puede apagar el canal de correo: la notificación interna sigue llegando y no se encola correo (RF-NOT-07). Los correos de activación y recuperación de contraseña no son notificaciones: se envían siempre y no aparecen en la bandeja.

| Endpoint (todos con sesión; sin ella, `401`) | Qué hace |
|----------|----------|
| `GET /api/notificaciones` | Las notificaciones propias, de la más reciente a la más antigua, cada una con `esLeida`, y el total `noLeidas`. Con `?soloNoLeidas=true`, solo las no leídas (RF-NOT-04). |
| `PATCH /api/notificaciones/{id}/leida` | Marca como leída una notificación propia. La de otro usuario responde `404` «La notificación no existe.», igual que un id inexistente (RF-NOT-05). |
| `GET /api/notificaciones/preferencias` | `{"correoActivo": true}` por defecto. |
| `PUT /api/notificaciones/preferencias` | `{"correoActivo": false}` apaga el canal de correo; `true` lo vuelve a encender (RF-NOT-07). |

**Eventos que notifican y cómo provocarlos** (peticiones 106 a 118 de `src/API/API.http`, después de la 16 a la 18 y la 35 a la 36):

| Evento | Quién recibe | Cómo provocarlo |
|--------|--------------|-----------------|
| Se crea una solicitud de permiso (RF-NOT-01) | Todos los Administradores activos, salvo el propio solicitante. Nadie más. | Un Estándar ejecuta `POST /api/permisos/solicitudes` con `{"permiso": "OperarTaller"}` (petición 106). La notificación nombra al solicitante y el permiso (petición 107). |
| Se aprueba una solicitud (RF-NOT-02) | El solicitante. | Un Administrador ejecuta `POST /api/permisos/solicitudes/{id}/aprobar` (petición 30; el técnico lo ve en la petición 108). El mensaje dice que fue **aprobada** y nombra el permiso. |
| Se rechaza una solicitud (RF-NOT-02) | El solicitante. | Un Administrador ejecuta `POST /api/permisos/solicitudes/{id}/rechazar` con `{"motivo": "..."}` (petición 111). El mensaje dice que fue **rechazada** e incluye el motivo (petición 112). |
| La orden pasa a `EnPruebas` (RF-NOT-03, RF-NEG-07) | El cliente dueño de la orden. | Con una orden en `EnArmado`, el técnico ejecuta `POST /api/taller/ordenes/{id}/pasar-a-pruebas` (petición 51). El mensaje trae el código de seguimiento y el estado `EnPruebas`. |
| La orden queda `Entregada` (RF-NOT-03, RF-NEG-07) | El cliente dueño de la orden. | El técnico registra una prueba aprobada y ejecuta `POST /api/taller/ordenes/{id}/entregar` (peticiones 55 y 56). El mensaje trae el código de seguimiento y el estado `Entregada`. |

**Evento del negocio paso a paso** (las peticiones 16 a 18, 35 a 36 y 39 a 58 de `src/API/API.http` ya lo recorren):

1. El cliente cotiza una orden (`POST /api/ordenes`, petición 39).
2. Intentar entregarla directamente (`POST /api/taller/ordenes/{id}/entregar`, petición 46) responde `409`, la orden sigue `Cotizada` y el cliente no recibe nada.
3. El Administrador inicia el armado con el técnico (`POST /api/ordenes/{id}/iniciar-armado`, petición 50).
4. El técnico la pasa a pruebas (petición 51): el cliente recibe la primera notificación.
5. El técnico registra una prueba aprobada y la entrega (peticiones 55 y 56): el cliente recibe la segunda.
6. El cliente consulta su bandeja (petición 119) y el Administrador, la cola (petición 120). Con `docker compose run --rm despachador` los dos correos llegan a `http://localhost:8025`.

Las transiciones rechazadas (entregar sin pruebas o con la última reprobada, salir de `Entregada`) no notifican.

Para comprobar el canal de correo, consultar `GET /api/correos?destinatario=<correo>` como Administrador y ejecutar `docker compose run --rm despachador`: el correo de la notificación llega a `http://localhost:8025`. Con el canal apagado (petición 109), el rechazo aparece en la bandeja y no se encola correo (petición 113).

### Cola de correos

Ningún correo se envía dentro de la operación que lo origina (RF-NOT-08): el registro, la recuperación de contraseña y demás operaciones guardan el correo en la cola, en estado `Pendiente`, y responden de inmediato. Un procesador aparte lo envía después (RF-NOT-09). Cada correo registra su estado (`Pendiente`, `Enviado` o `Fallido`), sus intentos, sus fechas y el último error (RF-NOT-11).

| Dato | Valor |
|------|-------|
| **Máximo de intentos** | **3** (`CORREO_MAX_INTENTOS`). Cada pasada del procesador que no logra enviar un correo suma un intento y guarda el error. Al tercer intento fallido el correo queda `Fallido` y no se vuelve a intentar (RF-NOT-10). |
| Procesador automático | La API procesa la cola cada 30 segundos (`EMAIL_WORKER_INTERVALO_SEGUNDOS`). |
| Procesador independiente | `docker compose run --rm despachador`. Procesa la cola una vez, informa `Enviados: N. Con error: M.` y termina. Sin contenedor: `dotnet run --project src/Workers/EmailDispatcher`. |
| Sin duplicados | Antes de enviar un correo, el procesador lo reserva en la base de datos. Si los dos procesadores corren a la vez, solo uno lo envía, y un correo `Enviado` no se vuelve a tomar (RF-NOT-12). |
| Consulta de la cola | `GET /api/correos`, solo para el Administrador; un Estándar recibe `403`. Filtros opcionales: `?estado=Pendiente\|Enviado\|Fallido` y `?destinatario=correo`. No muestra el cuerpo del correo, porque contiene enlaces de activación y recuperación. |

**Ejecutar el procesador** con el proyecto levantado, desde otra terminal en la carpeta del proyecto:

```bash
docker compose run --rm despachador
```

Ejecutarlo dos veces seguidas no duplica envíos: la segunda vez informa `Enviados: 0` y Mailpit no recibe copias (RF-NOT-12).

**Provocar un fallo de envío** apagando el servidor de correo:

1. Apagar Mailpit:
   ```bash
   docker compose stop mailpit
   ```
2. Registrar un usuario (`POST /api/auth/registro`, petición 100 de `src/API/API.http`). Responde `201` aunque el servidor de correo esté caído (RF-NOT-08).
3. Ejecutar `docker compose run --rm despachador` varias veces y consultar `GET /api/correos?estado=Fallido` como Administrador (petición 102). Cada pasada informa `Con error: 1` y suma un intento, con el último error («Name or service not known»). Al tercer intento el correo queda `Fallido`, y las pasadas siguientes ya no lo tocan. La pasada automática de la API también cuenta, así que entre dos ejecuciones manuales el número de intentos puede subir de dos en dos; nunca pasa de 3.
4. Volver a encender Mailpit:
   ```bash
   docker compose start mailpit
   ```
   Los correos `Pendiente` que todavía no llegaron a 3 intentos se envían en la siguiente pasada. Los `Fallido` quedan como registro de lo que pasó.

---

## Reportes

Los tres reportes exigen sesión (sin ella, `401`) y un rango de fechas obligatorio: `desde` y `hasta` en formato `yyyy-MM-dd`, en UTC, con los dos días completos incluidos (RF-REP-05). Sin alguna de las fechas, con una fecha mal escrita o con `desde` posterior a `hasta`, responden `400` con `{"mensaje": "..."}`. La agrupación y las sumas se calculan en SQL Server con `GROUP BY` y no se cargan los registros para resumirlos en memoria (RF-REP-03).

**Quién ve qué (RF-REP-04):** el Administrador ve los datos de todos. Un Estándar ve solo los suyos: sus solicitudes y los componentes de sus órdenes. El filtro sale de su sesión, así que agregar a la URL el id de otro usuario no cambia el resultado.

### Reporte del Core: solicitudes de permiso por estado y mes (RF-REP-01)

**Pregunta:** ¿cuántas solicitudes de permiso hay en cada estado, mes por mes? Cada solicitud cuenta en el mes de su fecha de creación.

```http
GET http://localhost:5206/api/reportes/solicitudes?desde=2026-11-01&hasta=2026-11-30
Authorization: Bearer <token>
```

```json
{
  "desde": "2026-11-01",
  "hasta": "2026-11-30",
  "total": 5,
  "filas": [
    { "periodo": "2026-11", "estado": "Pendiente", "cantidad": 2 },
    { "periodo": "2026-11", "estado": "Aplicada", "cantidad": 2 },
    { "periodo": "2026-11", "estado": "Rechazada", "cantidad": 1 }
  ]
}
```

Una solicitud aprobada aparece como `Aplicada`, porque aprobarla otorga el permiso en la misma operación (RF-GP-05).

### Reporte del negocio: fabricantes por piezas y valor (RF-REP-02, RF-NEG-08)

**Pregunta:** ¿qué fabricantes concentran más piezas y más valor en las órdenes del período? Sirve para decidir con qué marcas negociar existencias. Cada orden cuenta según su fecha de creación, en cualquier estado.

```http
GET http://localhost:5206/api/reportes/fabricantes?desde=2026-11-01&hasta=2026-11-30
Authorization: Bearer <token>
```

```json
{
  "desde": "2026-11-01",
  "hasta": "2026-11-30",
  "totalUnidades": 14,
  "totalValorUsd": 2996.00,
  "filas": [
    { "fabricante": "Corsair", "unidades": 5, "valorUsd": 635.00, "ordenes": 3 },
    { "fabricante": "AMD", "unidades": 3, "valorUsd": 897.00, "ordenes": 3 }
  ]
}
```

| Campo | Cálculo |
|-------|---------|
| `unidades` | Suma de las cantidades de sus componentes. |
| `valorUsd` | Suma de cantidad × precio unitario guardado en la orden al cotizarla, aunque el catálogo cambie después. |
| `ordenes` | Órdenes distintas en las que aparece. |

Las filas van de más a menos unidades; si empatan, primero el que aparece en más órdenes y luego por nombre.

**Cómo consultar ambos con dos rangos** (peticiones 121 a 130 de `src/API/API.http`, después de la 16 a la 62 y la 106):

1. Como Administrador, consultar los dos reportes con un rango que incluya hoy (peticiones 121 y 122): devuelven filas.
2. Repetirlos con un rango que termine antes de los datos (123 y 124): no devuelven filas y los totales son `0`.
3. Repetirlos como cliente (125 y 126): solo sus solicitudes y sus órdenes. Con `?usuarioId=` o `?clienteId=` de otro usuario (127) el resultado no cambia.
4. Sin fechas (128), con `desde` posterior a `hasta` (129) y sin token (130): `400`, `400` y `401`.

### Reporte del negocio: tiempo promedio de ensamble por técnico (RF-REP-02, RF-NEG-08)

**Pregunta:** ¿cuánto tarda cada técnico en armar un equipo? Sirve para repartir el trabajo del taller y prometer fechas de entrega realistas. El tiempo de una orden es el que pasó en `EnArmado`, desde que el Administrador inició el armado hasta que el técnico la pasó a pruebas. Cada orden cuenta en el día en que terminó su armado. Se calcula con el [historial de la orden](#historial-de-la-orden).

```http
GET http://localhost:5206/api/reportes/tiempo-ensamble?desde=2026-11-01&hasta=2026-11-30
Authorization: Bearer <token>
```

```json
{
  "desde": "2026-11-01",
  "hasta": "2026-11-30",
  "totalOrdenes": 3,
  "promedioGeneralMinutos": 140.0,
  "filas": [
    { "tecnicoId": "…", "tecnico": "Juan Pérez", "ordenes": 2, "promedioMinutos": 180.0, "minimoMinutos": 120.0, "maximoMinutos": 240.0 },
    { "tecnicoId": "…", "tecnico": "Ana Gómez", "ordenes": 1, "promedioMinutos": 60.0, "minimoMinutos": 60.0, "maximoMinutos": 60.0 }
  ]
}
```

- **Agrupación:** las filas van del promedio más alto al más bajo. Los minutos llevan un decimal.
- **Alcance:** el Administrador ve a todos los técnicos. Un técnico ve solo su fila, y un cliente que no arma equipos recibe la lista vacía.
- **Órdenes que no cuentan:** las que se armaron antes de que existiera el historial, porque no se sabe cuándo empezó su armado. No se cuentan con tiempo cero ni desde la cotización.

Peticiones 154 a 161 de `src/API/API.http`. Los criterios están en [`docs/criterios-historial-orden.md`](docs/criterios-historial-orden.md), sección 4.

---

## Historial de la orden

Cada orden de ensamble guarda la lista de sus cambios de estado. El cliente la ve en el detalle de su orden (`GET /api/ordenes/{id}`, campo `historial`) y alimenta el reporte de tiempo de ensamble.

El detalle y las listas de órdenes (`/api/ordenes/mias`, `/api/taller/ordenes`) traen también el nombre del cliente y del técnico junto a sus identificadores: `clienteNombre` y `tecnicoNombre`, que es `null` hasta que el Administrador inicia el armado.

Para el taller hay dos consultas más:

| Consulta | Quién | Qué devuelve | Petición |
|----------|-------|--------------|----------|
| `GET /api/taller/ordenes/{id}` | Técnico con `OperarTaller` o Administrador | El detalle de cualquier orden, igual al del cliente: piezas, pruebas, historial y nombres. Sin el permiso, `403`; si no existe, `404`. | 162 a 164 |
| `GET /api/taller/tecnicos` | Solo el Administrador | Los usuarios activos con `OperarTaller`, por nombre, para elegir a quién asignar el armado. Un Estándar recibe `403`. | 165 y 166 |

```json
"historial": [
  { "estadoAnterior": null, "estadoNuevo": "Cotizada", "fechaUtc": "2026-11-28T03:31:18.2269317Z" },
  { "estadoAnterior": "Cotizada", "estadoNuevo": "EnArmado", "fechaUtc": "2026-11-28T03:31:18.2942187Z" },
  { "estadoAnterior": "EnArmado", "estadoNuevo": "EnPruebas", "fechaUtc": "2026-11-28T03:31:21.4471087Z" },
  { "estadoAnterior": "EnPruebas", "estadoNuevo": "Entregada", "fechaUtc": "2026-11-28T03:31:22.6546402Z" }
]
```

- **Dónde nace cada entrada:** en el mismo método de la orden que valida la transición (RD-04). Cotizar abre el historial con la primera entrada, sin estado anterior.
- **Qué guarda además la base:** quién hizo cada cambio y cuánto tiempo estuvo la orden en el estado anterior. Un índice único impide dos entradas de una orden hacia el mismo estado.
- **Una sola operación:** cada transición guarda junto el estado, su entrada en el historial, su [registro de auditoría](#auditoría) y, al pasar a `EnPruebas` o `Entregada`, la notificación y el correo del cliente. Si cualquiera falla, no se guarda nada. La orden vive en el contexto de datos del módulo y la auditoría en el del Core, así que la API les da una sola conexión por petición. El Core ofrece `IOperacionCompartida`, que recibe cualquier `DbContext`, sin conocer el del módulo (RD-03), y lo hace guardar en su propia transacción.
- **Órdenes anteriores:** la migración `AgregarHistorialOrden` le da a cada orden existente su entrada de creación con su fecha. No inventa las transiciones que no se registraron.

---

## Auditoría

El historial de auditoría (Pieza 6) guarda quién cambió qué, cuándo y qué había antes, como `git log` hace con el repositorio. Cada registro trae los ocho datos de RF-AUD-01: el usuario que actuó (`usuarioId` y `usuarioNombre`), la `accion`, la `entidad` y su `entidadId`, la `fechaUtc` (UTC, con `Z`), el `valorAnterior` y el `valorNuevo`.

- **Cuándo se guarda:** en la misma operación que el cambio. Si la operación se rechaza (`400`, `403`, `409`), no queda registro; si se guarda, su registro también.
- **Formato de los valores:** son objetos JSON con solo los campos que cambiaron. Nunca están vacíos: al crear algo, el valor anterior es `{"estado":"NoExistia"}`.
- **Secretos:** nunca se guardan contraseñas, hashes ni códigos de recuperación.

### Eventos y cómo provocarlos

Las peticiones son de `src/API/API.http`. Los criterios completos están en [`docs/criterios-auditoria.md`](docs/criterios-auditoria.md).

| Evento | `accion` | Quién queda como `usuarioId` | Valor anterior → nuevo | Cómo provocarlo |
|--------|----------|------------------------------|------------------------|-----------------|
| Aprobar una solicitud (RF-AUD-02) | `SolicitudAprobada` | El Administrador que aprobó | `{"estado":"Pendiente"}` → `{"estado":"Aplicada","permiso":...,"solicitanteId":...}` | `POST /api/permisos/solicitudes/{id}/aprobar` (petición 30) |
| Rechazar una solicitud (RF-AUD-02) | `SolicitudRechazada` | El Administrador que rechazó | `{"estado":"Pendiente"}` → `{"estado":"Rechazada",...,"motivo":...}` | `POST /api/permisos/solicitudes/{id}/rechazar` con `{"motivo": "..."}` (peticiones 27 y 111) |
| Subir un documento (RF-AUD-03) | `DocumentoSubido` | Quien lo subió | `{"estado":"NoExistia"}` → `{"estado":"Activo","nombre":...,"tipoContenido":...,"tamanoBytes":...}` | `POST /api/documentos` con el archivo en `archivo` (petición 63) |
| Eliminar un documento (RF-AUD-03) | `DocumentoEliminado` | El dueño o el Administrador que lo eliminó | `{"estado":"Activo",...}` → `{"estado":"Eliminado",...}` | `DELETE /api/documentos/{id}` (petición 75) |
| Cambiar un rol (RF-AUD-04) | `RolCambiado` | El Administrador | `{"rol":"Estandar"}` → `{"rol":"Administrador"}` | `PUT /api/usuarios/{id}/rol` (peticiones 7 y 132) |
| Desactivar o reactivar un usuario (RF-CA-20) | `UsuarioDesactivado` / `UsuarioReactivado` | El Administrador | `{"estaActivo":true}` → `{"estaActivo":false}`, y al revés | `PATCH /api/usuarios/{id}/estado` (peticiones 8 y 131) |
| Restablecimiento forzado (RF-AUD-05, RF-CA-13) | `RestablecimientoForzado` | El Administrador | `{"debeCambiarPassword":false}` → `{"debeCambiarPassword":true,"iniciadoPor":"Administrador"}` | `POST /api/usuarios/{id}/forzar-restablecimiento` (petición 14) |
| Restablecer con el código del correo (RF-AUD-05) | `ContrasenaRestablecida` | El propio usuario | `{"debeCambiarPassword":...}` → `{"debeCambiarPassword":false,"iniciadoPor":"Usuario"}`, o `"Administrador"` si el código vino de un restablecimiento forzado | `POST /api/auth/olvide-password` (petición 133), abrir el enlace en `http://localhost:8025` y `POST /api/auth/restablecer-password` con su código (petición 134) |
| Cambiar la propia contraseña (RF-AUD-05) | `ContrasenaCambiada` | El propio usuario | `{"debeCambiarPassword":...}` → `{"debeCambiarPassword":false,"iniciadoPor":"Usuario"}` | `POST /api/auth/cambiar-password` (petición 12) |
| Iniciar el armado de una orden | `ArmadoIniciado` | El Administrador | `{"estado":"Cotizada","tecnicoAsignadoId":null}` → `{"estado":"EnArmado","tecnicoAsignadoId":...}` | `POST /api/ordenes/{id}/iniciar-armado` (petición 50) |
| Pasar una orden a pruebas | `OrdenEnPruebas` | El técnico o el Administrador | `{"estado":"EnArmado"}` → `{"estado":"EnPruebas"}` | `POST /api/taller/ordenes/{id}/pasar-a-pruebas` (petición 51) |
| Entregar una orden | `OrdenEntregada` | El técnico o el Administrador | `{"estado":"EnPruebas"}` → `{"estado":"Entregada"}` | `POST /api/taller/ordenes/{id}/entregar` (petición 56) |

Las tres últimas son las transiciones de la orden de ensamble, con `entidad` = `OrdenEnsamble`. Se guardan en la misma operación que la transición aunque la orden viva en el contexto de datos del módulo (ver [Historial de la orden](#historial-de-la-orden)). Cotizar y registrar una prueba de rendimiento no son transiciones y no se auditan.

Un cambio que no cambia nada (asignar el rol que ya tiene, activar a un usuario activo) no genera registro.

### Consultar el historial

`GET /api/auditoria`, solo para el Administrador. Un Estándar recibe `403` y una petición sin sesión, `401`.

| Filtro | Ejemplo | Petición |
|--------|---------|----------|
| Ninguno | `GET /api/auditoria` | 135 |
| Por entidad: `SolicitudPermiso`, `Documento`, `Usuario` u `OrdenEnsamble` | `GET /api/auditoria?entidad=Documento` | 136 a 138 y 152 |
| Por usuario que actuó | `GET /api/auditoria?usuarioId=<id>` | 139 |
| Combinados | `GET /api/auditoria?usuarioId=<id>&entidad=Usuario` | 140 |
| Rango de fechas (`yyyy-MM-dd`, UTC, juntos; `hasta` incluye el día completo) | `GET /api/auditoria?desde=2026-11-01&hasta=2026-11-30` | 141 y 142 |
| Paginación (`pagina` desde 1; `tamanoPagina` de 1 a 100, por defecto 50) | `GET /api/auditoria?pagina=2&tamanoPagina=10` | — |

La respuesta trae `total`, `pagina`, `tamanoPagina` y los `registros`, del más reciente al más antiguo. Un registro real:

```json
{
  "id": "7bf38b0b-7986-4868-9532-ceeb5c018258",
  "usuarioId": "e36f3c2d-9685-480d-96c8-0e5b02d3d93e",
  "usuarioNombre": "Administrador PCBuilderOps",
  "accion": "RestablecimientoForzado",
  "entidad": "Usuario",
  "entidadId": "75a34933-5ed8-4aec-8288-aeff4ce7b62b",
  "fechaUtc": "2026-11-27T17:42:40.6781058Z",
  "valorAnterior": { "debeCambiarPassword": false },
  "valorNuevo": { "debeCambiarPassword": true, "iniciadoPor": "Administrador" }
}
```

Un filtro inválido responde `400` con `{"mensaje": "..."}` que dice cuál está mal (peticiones 145 a 147):
- un `usuarioId` que no es un identificador;
- una entidad desconocida;
- una fecha mal escrita;
- una sola fecha del rango;
- `desde` posterior a `hasta`;
- una página menor que 1;
- un tamaño fuera de 1 a 100.

### El historial no se edita ni se borra (RF-AUD-06)

- **HTTP:** no existe ninguna operación de edición ni de borrado. `PUT`, `PATCH` o `DELETE` sobre `/api/auditoria` responden `405` (peticiones 148 y 149).
- **Código:** las interfaces públicas solo registran (`IAuditor`) y consultan (`IHistorialAuditoria`), y la entidad no tiene propiedades modificables desde afuera.
- **Aplicación:** si un código interno intenta modificar o borrar un registro a través del `DbContext`, el guardado se rechaza.
- **Base de datos:** el disparador `TR_RegistrosAuditoria_Inmutable` de SQL Server rechaza cualquier `UPDATE` o `DELETE` sobre la tabla. Para comprobarlo con el proyecto levantado:

```bash
docker compose exec db bash -c '/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -d PCBuilderOps -Q "DELETE FROM RegistrosAuditoria;"'
```

Responde `Msg 50001 ... El historial de auditoria no se puede modificar ni borrar.` y el historial queda igual.

**Persistencia (RD-09):** el historial vive en SQL Server, en el volumen `sqldata`. Después de `docker compose down` (sin `-v`) y `docker compose up`, `GET /api/auditoria` devuelve los mismos registros.

---

## API externa

| Dato | Valor |
|------|-------|
| API | [ExchangeRate-API](https://www.exchangerate-api.com/) (tasas de cambio, plan gratuito con clave) |
| Operación que la usa | `GET /api/ordenes/{id}/costo?moneda=DOP` |
| Variable de la clave | `TASA_CAMBIO_API_KEY` |
| Quién puede usarla | El cliente dueño de la orden o un Administrador |

La operación toma el costo total de la orden, guardado en dólares, consulta la tasa del día de USD a la moneda indicada (código ISO de tres letras: `DOP`, `EUR`, `MXN`...) y devuelve el costo convertido, redondeado a dos decimales. Es una operación aparte de cotizar: si la API externa falla, el resto del negocio sigue funcionando.

**La clave es un secreto.** Se lee únicamente de la variable de entorno `TASA_CAMBIO_API_KEY`, que llega al contenedor desde `.env` (excluido de Git). No aparece en el código, el `Dockerfile`, `docker-compose.yml`, la imagen ni ningún commit. Se envía a ExchangeRate-API en la cabecera `Authorization: Bearer`, no en la URL, para que no quede escrita en los registros. Para obtener una clave, regístrese gratis en exchangerate-api.com y colóquela en `.env`:

```text
TASA_CAMBIO_API_KEY=su-clave
```

Después de cambiar `.env`, vuelva a crear el contenedor de la API con `docker compose up -d`.

**Ejemplo real de respuesta** (`200 OK`, orden de 627 USD convertida a pesos dominicanos):

```json
{
  "ordenId": "43c7dc38-c620-4d8a-832d-d3484892689e",
  "codigoSeguimiento": "ORD-43C7DC38",
  "monedaOrigen": "USD",
  "costoOriginal": 627,
  "monedaDestino": "DOP",
  "tasa": 60.5238,
  "costoEnMonedaDestino": 37948.42,
  "tasaActualizadaUtc": "2026-11-07T00:00:01Z",
  "fuente": "ExchangeRate-API"
}
```

**Rechazos controlados.** Siempre con el formato `{"mensaje": "..."}`, sin detalles internos ni la clave:

| Situación | Respuesta |
|-----------|-----------|
| Clave de ejemplo de `.env.example` o clave inválida | `503`: "El servicio de tasa de cambio rechazó la clave configurada en TASA_CAMBIO_API_KEY." |
| `TASA_CAMBIO_API_KEY` vacía o ausente | `503`: "La conversión de moneda no está configurada: define TASA_CAMBIO_API_KEY en el archivo .env." No se llama a la API. |
| La API externa no responde (caída, sin red, más de 8 s) | `503`: "El servicio de tasa de cambio no responde. Intenta más tarde." |
| Cuota del plan agotada | `503` con un mensaje que lo indica. |
| Moneda ausente o mal escrita (`?moneda=DO`) | `400`: "Indica la moneda con su código de tres letras, por ejemplo ?moneda=DOP." |
| Moneda que ExchangeRate-API no admite (`?moneda=XYZ`) | `400` |
| Orden de otro cliente o inexistente | `404` |

En los casos `503`, la API sigue en pie y el resto de las operaciones (cotizar, avanzar órdenes, documentos, permisos) funciona con normalidad. `TASA_CAMBIO_URL_BASE` (opcional, por defecto `https://v6.exchangerate-api.com/v6/`) permite apuntar a otra dirección, por ejemplo para simular la API caída.

---

## Variables de Entorno Requeridas

Conforme a las directivas de seguridad **RF-NOT-13** y **RD-10**, ninguna credencial ni secreto se encuentra versionado en el código fuente.

* **Con contenedor:** todas las variables se definen en `.env`, copiado de `.env.example` (ver [Contenedor](#contenedor)). `docker-compose.yml` arma `CONNECTION_STRING` a partir de `SQL_SA_PASSWORD`.
* **Sin contenedor:** configure las variables en la misma terminal donde ejecutará la API y el despachador. `launchSettings.json` es un archivo local excluido de Git, por lo que **no viene al clonar**. Como mínimo se necesitan `JWT_SECRET`, `ADMIN_NOMBRE`, `ADMIN_CORREO` y `ADMIN_PASSWORD`.

Las `SMTP_*` solo hacen falta para que los correos lleguen a una bandeja real, y `TASA_CAMBIO_API_KEY` solo para la conversión de moneda.

### Contenedor, documentos y API externa

| Variable | Obligatoria | Propósito |
|----------|-------------|-----------|
| `SQL_SA_PASSWORD` | Sí, con contenedor | Contraseña del usuario `sa` de SQL Server dentro de la composición (mínimo 8 caracteres con mayúsculas, minúsculas y números). Sin ella, `docker compose up` se detiene y pide copiar `.env.example`. |
| `TASA_CAMBIO_API_KEY` | No | Clave de ExchangeRate-API. Sin ella, la conversión de moneda responde `503` controlado (ver [API externa](#api-externa)). |
| `TASA_CAMBIO_URL_BASE` | No (`https://v6.exchangerate-api.com/v6/`) | Dirección base de ExchangeRate-API. |
| `DOCUMENTOS_RUTA` | No | Carpeta donde se guardan los archivos subidos. En el contenedor es `/app/documentos` (volumen `documentos`); sin contenedor, `src/API/almacenamiento/documentos`. |
| `EMAIL_WORKER_INTERVALO_SEGUNDOS` | No (`30`) | Cada cuántos segundos la API envía los correos pendientes de la cola. |
| `CORREO_MAX_INTENTOS` | No (`3`) | Intentos de envío por correo antes de marcarlo `Fallido` (RF-NOT-10). Debe ser un entero mayor que cero. |

### URL pública de los enlaces

| Variable | Obligatoria | Propósito |
|----------|-------------|-----------|
| `APP_BASE_URL` | No (`http://localhost:5206`) | Base de los enlaces absolutos de activación y recuperación que se envían por correo. |
| `WEB_BASE_URL` | No | Dirección del frontend (`src/Web`): `http://localhost:8080` con el contenedor o `http://localhost:5173` con `npm run dev`. Si se define, los enlaces de los correos abren sus pantallas (`/activar?token=...` y `/restablecer?token=...`); si no, apuntan a la API (`/api/auth/activar` y `/api/auth/restablecer-password`) como siempre. |

### Cadena de conexión a base de datos

La API, el despachador de correos y las migraciones resuelven la cadena de conexión en un solo punto (`CadenaConexion`), en este orden:

1. `CONNECTION_STRING` (variable de entorno directa)
2. `ConnectionStrings__DefaultConnection` (formato doble guion bajo para variables de entorno)
3. `ConnectionStrings:DefaultConnection` en la configuración de la API (solo la API)
4. Valor local por defecto, sin credenciales: `Server=localhost;Database=PCBuilderOps;Trusted_Connection=True;TrustServerCertificate=True`

### Clave secreta para JWT

La configuración de tokens se lee únicamente de variables de entorno, en un solo punto del código (`ConfiguracionJwt`), y la usan tanto la emisión como la validación de tokens. **No existe ninguna clave por defecto:** si `JWT_SECRET` falta o es demasiado corta, la API no arranca y lo indica en la consola.

| Variable | Obligatoria | Propósito |
|----------|-------------|-----------|
| `JWT_SECRET` | Sí | Clave de firma HMAC-SHA256 de los tokens. Mínimo 32 caracteres; use un valor aleatorio propio. |
| `JWT_ISSUER` | No (`PCBuilderOps`) | Emisor esperado del token. |
| `JWT_AUDIENCE` | No (`PCBuilderOps`) | Audiencia esperada del token. |
| `JWT_EXPIRACION_MINUTOS` | No (`60`) | Duración de la sesión en minutos: el token y la sesión guardada vencen en el mismo instante, que el inicio de sesión devuelve en `expiracionUtc`. |

Un valor adecuado para `JWT_SECRET` puede generarse en PowerShell con:

```powershell
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

> Las migraciones (`dotnet ef`) no arrancan la API: usan `AppDbContextFactory` y `PCBuilderOpsDbContextFactory`, y solo necesitan la cadena de conexión, no `JWT_SECRET`.

### Credenciales SMTP

| Variable | Alternativa | Propósito |
|----------|-------------|-----------|
| `SMTP_HOST` | — | Host del servidor SMTP. En el contenedor, `mailpit` (servidor de pruebas); para bandejas reales, por ejemplo, `smtp.gmail.com`. |
| `SMTP_PORT` | — | Puerto de conexión al servidor SMTP (1025 para Mailpit, 465 para SSL, 587 para STARTTLS). |
| `SMTP_USER` | — | Usuario o cuenta de correo autenticada ante el servidor SMTP. Vacío: se envía sin autenticarse, como lo acepta Mailpit. |
| `SMTP_PASS` | `SMTP_PASSWORD` | Contraseña de aplicación o token de autenticación SMTP. |
| `SMTP_FROM` | — | Dirección de remitente que figurará en el encabezado de los correos salientes. |

### Administrador inicial

El registro público siempre crea usuarios **Estándar**. Para disponer del primer **Administrador**, defina estas variables antes de ejecutar la API:

| Variable | Propósito |
|----------|-----------|
| `ADMIN_NOMBRE` | Nombre del primer Administrador (entre 2 y 100 caracteres). |
| `ADMIN_CORREO` | Correo del primer Administrador. |
| `ADMIN_PASSWORD` | Contraseña del primer Administrador (mínimo 8 caracteres, con letras y números). |

Al arrancar, si la base de datos **no tiene ningún Administrador**, la API crea esa cuenta ya activa y con rol Administrador (si el correo ya estaba registrado, lo promueve y le asigna esa contraseña). Si ya existe algún Administrador, las variables se ignoran, por lo que reiniciar la aplicación no duplica ni modifica cuentas. Las tres variables son obligatorias: si falta alguna, no se crea el Administrador. La consola indica si fue `Creado` o `Promovido`, o advierte si faltan variables.

Para usar `src/API/API.http`, complete al inicio del archivo `@adminCorreo` y `@adminPassword` con los mismos valores de `ADMIN_CORREO` y `ADMIN_PASSWORD`.

---

## Cómo ejecutar el proyecto sin contenedor

La forma recomendada es la de [Contenedor](#contenedor). Estos pasos sirven para ejecutar la API directamente con el SDK de .NET y un SQL Server propio.

### 1. Clonar y preparar

```bash
git clone https://github.com/Joshua-Abreu/P3-PCBuilderOps.git
cd P3-PCBuilderOps
```

La rama `main` tiene el proyecto completo: las seis piezas del Core, el módulo de negocio con su historial y el frontend. Para revisar una entrega anterior, cámbiese a su etiqueta con `git checkout <etiqueta>` (`practica-1`, `asignacion-2`, `practica-2`, `practica-3`, `practica-4`, `practica-5`, `asignacion-3`, `asignacion-4`). El módulo de negocio funcionando y su suite existen a partir de `practica-3`; el contenedor, los documentos y la API externa, a partir de `practica-4`; las notificaciones, la cola con reintentos, Mailpit y los reportes, a partir de `practica-5`.

### 2. Restaurar dependencias

```bash
dotnet restore
```

### 3. Aplicar migraciones de base de datos

La API aplica las migraciones pendientes al arrancar, así que este paso es opcional. Para aplicarlas a mano: el Core y el módulo de negocio tienen cada uno su `DbContext` y sus migraciones, en la misma base de datos. Aplique los dos comandos **en este orden**, porque las tablas del negocio referencian a `Usuarios`. `dotnet ef` **no lee** `launchSettings.json`: si su base no es la local por defecto, defina `CONNECTION_STRING` en la terminal antes de ejecutarlos (en PowerShell: `$env:CONNECTION_STRING = "..."`).

```bash
dotnet ef database update --project src/Core --startup-project src/API --context AppDbContext
```

```bash
dotnet ef database update --project src/Modules/PCBuilderOps --startup-project src/API --context PCBuilderOpsDbContext
```

Para generar una nueva migración después de cambios en el modelo del Core:

```bash
dotnet ef migrations add <NombreMigracion> --project src/Core --startup-project src/API --output-dir Data/Migrations --context AppDbContext
```

Y en el módulo de negocio:

```bash
dotnet ef migrations add <NombreMigracion> --project src/Modules/PCBuilderOps --startup-project src/API --output-dir Data/Migrations --context PCBuilderOpsDbContext
```

### 4. Compilar

```bash
dotnet build P3-PCBuilderOps.slnx
```

### 5. Ejecutar

**API Web:**
```bash
dotnet run --project src/API --urls http://localhost:5206
```

La API quedará escuchando en `http://localhost:5206`, la dirección que usan `src/API/API.http` y los enlaces de los correos. Mientras corre, envía los correos pendientes de la cola cada 30 segundos.

**Despachador independiente de correos:**
```bash
dotnet run --project src/Workers/EmailDispatcher
```

Este proceso independiente lee los correos pendientes de la cola, los envía vía SMTP y termina su ejecución limpiamente. Sirve para vaciar la cola sin tener la API levantada.

---

## Pruebas

Desde la raíz del repositorio, con el SDK de .NET 10 instalado:

```bash
dotnet test P3-PCBuilderOps.slnx
```

Ejecuta las tres suites (xUnit): `tests/Core.Tests` para Control de acceso, Gestión de permisos, el Manejador de documentos, las Notificaciones, los Reportes y la Auditoría; `tests/PCBuilderOps.Tests` para el módulo de negocio y la API externa; y `tests/API.Tests` para la autorización de los controladores de cuenta, usuarios, solicitudes y auditoría. **No requiere variables de entorno, SQL Server, Docker, red ni levantar la API** (RD-12): las máquinas de estados se prueban en memoria, los servicios usan una base SQLite en memoria nueva por cada prueba, los documentos se guardan en una carpeta temporal y ExchangeRate-API se reemplaza por respuestas fijas. Las pruebas son independientes entre sí y del orden de ejecución.

### Control de acceso

Cada prueba cita en un comentario el criterio de [`docs/criterios-control-acceso.md`](docs/criterios-control-acceso.md) que verifica. Usan los servicios reales sobre SQLite en memoria; solo el hash se reemplaza por uno rápido, salvo en la prueba de BCrypt.

| Archivo | Qué verifica |
|---------|--------------|
| `tests/Core.Tests/Auth/RegistroActivacionTests.cs` | Registro con el correo normalizado, cuenta inactiva y correo de activación; hash con sal de BCrypt; correo repetido, también **dos registros simultáneos** (uno gana, el otro recibe el mismo `400`); la política de contraseña, correo y nombre con sus límites; activación de un solo uso, vencida o inexistente; y el reenvío neutro (CA-ACC-01 a 09). |
| `tests/Core.Tests/Auth/SesionTests.cs` | El JWT del inicio de sesión y su sesión guardada (`jti`), un token firmado con otra clave, el mismo mensaje para correo inexistente y contraseña incorrecta, el cierre de sesión y **el validador de sesión de la API**: solo acepta una sesión vigente de un usuario activo (CA-ACC-10 a 14 y 29). |
| `tests/Core.Tests/Auth/ContrasenasTests.cs` | Recuperación neutra, código absoluto de 2 horas, restablecer (la anterior deja de servir, el código se gasta, las sesiones se revocan), códigos vencidos o usados, política en el restablecimiento, restablecimiento forzado por el Administrador y cambio de la propia contraseña (CA-ACC-15 a 21). |
| `tests/Core.Tests/Auth/AdministracionUsuariosTests.cs` | Listado paginado y filtrado, incluida la página `2147483647`; creación activada o no, repetida y simultánea; cambio de rol, con el último Administrador protegido; desactivar (revoca sesiones e impide entrar) y reactivar; y el Administrador inicial (CA-ACC-22 a 26 y 28). |
| `tests/Core.Tests/Auth/BloqueoCuentaTests.cs` | El bloqueo tras cinco intentos fallidos (RF-CA-19). |
| `tests/API.Tests/ControlAccesoControllersTests.cs` | Toda acción de `/api/usuarios` exige el rol Administrador; en `/api/auth` solo `yo`, `logout` y `cambiar-password` exigen sesión; resolver solicitudes exige Administrador (CA-ACC-27). |

### Auditoría

Además de `tests/Core.Tests` y `tests/PCBuilderOps.Tests`, el mismo comando ejecuta `tests/API.Tests`, que revisa la superficie HTTP del controlador de auditoría por reflexión, sin levantar la aplicación (RD-12). Cada prueba cita en un comentario el criterio de [`docs/criterios-auditoria.md`](docs/criterios-auditoria.md) que verifica.

| Archivo | Qué verifica |
|---------|--------------|
| `tests/Core.Tests/Auditoria/EventosAuditadosTests.cs` | **Una prueba por cada tipo de evento** (aprobar, rechazar, subir, eliminar, cambiar rol, desactivar y reactivar, restablecimiento forzado, restablecer con el código propio o del forzado, cambiar la propia contraseña). Cada una revisa los ocho campos del registro, incluidos el valor anterior y el nuevo. Además, que ninguno guarda contraseñas, hashes ni códigos, y que una operación rechazada no deja registro (CA-AUD-01 a 12). |
| `tests/Core.Tests/Auditoria/ConsultaAuditoriaTests.cs` | Filtros por usuario, por entidad y combinados, con resultados distintos. El rango incluye el último segundo del día y nada del siguiente, y acepta los bordes del calendario. También la paginación, que **un Estándar no consulta el historial** y cada filtro inválido con su mensaje (CA-AUD-14 a 17). |
| `tests/Core.Tests/Auditoria/InmutabilidadAuditoriaTests.cs` | **Nada modifica ni borra el historial:** las interfaces solo registran y consultan, la entidad no tiene setters públicos, y modificar o borrar un registro guardado se rechaza sin cambiarlo (CA-AUD-13). |
| `tests/API.Tests/AuditoriaControllerTests.cs` | El controlador solo expone `GET`, ningún controlador expone escritura sobre `/api/auditoria`, y la consulta exige el rol Administrador sin acciones anónimas (CA-AUD-13, 16). |

### Historial de la orden

Cada prueba cita en un comentario el criterio de [`docs/criterios-historial-orden.md`](docs/criterios-historial-orden.md) que verifica.

| Archivo | Qué verifica |
|---------|--------------|
| `tests/Core.Tests/Data/OperacionCompartidaTests.cs` | La operación compartida guarda junto lo de otro contexto y lo del Core. Si falla el guardado del Core o el cambio después de guardar, no queda nada. Rechaza un contexto de otra conexión sin ejecutar el cambio, y recibe cualquier `DbContext` sin conocer el módulo (CA-HIS-01, 02, 05). |
| `tests/PCBuilderOps.Tests/Services/HistorialOrdenTests.cs` | Cotizar abre el historial. El flujo completo deja cuatro entradas con su responsable, su fecha y el tiempo en el estado anterior, y otro cliente no las ve. La base rechaza una entrada repetida. Una transición guarda junto estado, historial, auditoría y aviso, y si el notificador falla después de guardar la orden, no queda nada. Ninguna transición rechazada deja rastro, y cotizar o registrar una prueba no se auditan (CA-HIS-01 a 03, 06 a 09, 13). |
| `tests/PCBuilderOps.Tests/Services/AuditoriaOrdenTests.cs` | **Una prueba por cada transición auditada** (`ArmadoIniciado`, `OrdenEnPruebas`, `OrdenEntregada`) que revisa los ocho campos, incluidos el valor anterior y el nuevo. Además, la consulta por la entidad `OrdenEnsamble` y el mensaje que la lista entre las válidas (CA-HIS-11, 12). |
| `tests/PCBuilderOps.Tests/Services/ReporteTiempoEnsambleServiceTests.cs` | Promedio, mínimo y máximo por técnico con el reloj controlado, y la consulta con `GROUP BY`. El rango por el día en que terminó el armado, incluido el último día y los bordes del calendario. Un técnico ve solo su fila y un cliente ninguna, y una orden sin inicio del armado registrado no cuenta (CA-HIS-14 a 17). |
| `tests/PCBuilderOps.Tests/Services/TransicionSimultaneaOrdenTests.cs` | Dos pases simultáneos a pruebas dejan una sola entrada de historial y un solo registro de auditoría (CA-HIS-04). |

### Regresión de la Asignación 3

Cada hallazgo de `docs/bitacora-asignacion-3.md` tiene pruebas que citan su número en un comentario. Fallan sobre el código anterior a su corrección y pasan desde su commit.

| Hallazgo | Commit | Pruebas | Filtro |
|----------|--------|---------|--------|
| 1 · Resolución o transición simultánea | `5725f13` | `ResolucionSimultaneaTests`, `TransicionSimultaneaOrdenTests` | `FullyQualifiedName~ResolucionSimultanea\|FullyQualifiedName~TransicionSimultaneaOrden` |
| 2 · Solicitudes y preferencias simultáneas | `8cc50a0` | `CreacionSimultaneaTests`, `PreferenciaSimultaneaTests` | `FullyQualifiedName~CreacionSimultanea\|FullyQualifiedName~PreferenciaSimultanea` |
| 3 · Fechas de los bordes del calendario | `13ea487` | `*_ConLasFechasDeLosBordesDelCalendario_Responde` | `FullyQualifiedName~BordesDelCalendario` |
| 4 · Fechas UTC con `Z` | `262770e` | `FechasUtcTests` (Core y módulo) | `FullyQualifiedName~FechasUtc` |

Para ver que una prueba falla sin la corrección, se arma una copia con el código del commit anterior y las pruebas de la etiqueta (ejemplo con el Hallazgo 3):

```bash
git worktree add ../antes-hallazgo-3 13ea487~1
```
```bash
cp -r tests ../antes-hallazgo-3/
```
```bash
dotnet test ../antes-hallazgo-3/P3-PCBuilderOps.slnx --filter "FullyQualifiedName~BordesDelCalendario"
```

Falla. El mismo filtro sobre la etiqueta (`dotnet test P3-PCBuilderOps.slnx --filter ...`) pasa. Para borrar la copia: `git worktree remove --force ../antes-hallazgo-3`.

### API externa

| Archivo | Qué verifica |
|---------|--------------|
| `tests/PCBuilderOps.Tests/TasaCambio/ExchangeRateApiProveedorTests.cs` | Cómo se interpreta ExchangeRate-API: respuesta correcta, la clave viaja en la cabecera y nunca en la URL, sin clave no se llama a la API, errores de la API sin mostrar la clave, moneda no admitida, red caída, tiempo agotado y respuesta que no es JSON (RD-07, RD-08, RD-10). |
| `tests/PCBuilderOps.Tests/Services/ConversionCostoServiceTests.cs` | El cálculo con la tasa y el redondeo a dos decimales, el acceso del dueño y del Administrador, el rechazo de una orden ajena o una moneda inválida sin consultar la API, y que con la API caída la orden no cambia (FN-01, RF-NEG-06). |

### Manejador de documentos

| Archivo | Qué verifica |
|---------|--------------|
| `tests/Core.Tests/Documentos/DocumentosServiceTests.cs` | Subir guarda nombre, tipo, tamaño, fecha y quién lo subió, con el archivo bajo un nombre generado (RF-DOC-01); sin archivo, vacío o mayor de 10 MB se rechaza sin guardar nada (RD-07); el listado excluye eliminados y ajenos salvo para el Administrador (RF-DOC-02); solo el dueño o un Administrador consulta, descarga o elimina (RF-DOC-03, RD-06); eliminar marca el registro y conserva registro y archivo (RF-DOC-04). |

### Módulo de negocio

| Archivo | Qué verifica |
|---------|--------------|
| `tests/PCBuilderOps.Tests/Domain/MaquinaEstadosOrdenEnsambleTests.cs` | Una prueba por cada fila de las tablas de [`docs/maquina-de-estados.md`](docs/maquina-de-estados.md): 3 permitidas y 13 prohibidas (rechazo y estado sin cambiar), más la prueba de que del estado terminal no se sale (RD-04, RF-NEG-03, 04, 05). |
| `tests/PCBuilderOps.Tests/Domain/OrdenEnsambleTests.cs` | Reglas de la orden: costo, reserva de stock, regla de la prueba más reciente y datos inválidos (FN-01 a 04). |
| `tests/PCBuilderOps.Tests/Domain/VerificadorCompatibilidadTests.cs` | Compatibilidad de socket, tipo de memoria, ranuras y potencia, y la advertencia por poco margen de la fuente, incluidos los límites (FN-01). |
| `tests/PCBuilderOps.Tests/Services/CatalogoServiceTests.cs` | Administración del catálogo: datos inválidos con su mensaje, edición sin cambiar órdenes ya cotizadas, categoría fija, retiro y reactivación, y la foto (tipo por firma, límite de 2 MB aunque el tamaño declarado mienta, reemplazo y borrado del archivo) (RF-NEG-01, RD-07). |
| `tests/PCBuilderOps.Tests/Services/DetectorImagenTests.cs` | Reconoce JPG, PNG y WebP por su firma y rechaza GIF, SVG y otros archivos (RD-07). |
| `tests/PCBuilderOps.Tests/Services/OrdenesServiceTests.cs` | Cada funcionalidad por separado, verificada sobre lo **guardado** en la base (RF-NEG-02, FN-01 a 05). |
| `tests/PCBuilderOps.Tests/Integracion/OperarTallerIntegracionTests.cs` | **Prueba de integración:** Gestión de permisos y el módulo reales, sin dobles y sin levantar la aplicación. `RegistrarPrueba_SeRechazaAntesDeAprobarLaSolicitudYSePermiteDespues` verifica las dos caras (RF-GP-05, FN-03). |

### Reportes

| Archivo | Qué verifica |
|---------|--------------|
| `tests/Core.Tests/Reportes/ReportesServiceTests.cs` | Solicitudes agrupadas por mes y estado en menos filas que las solicitudes (CA-REP-01); la consulta ejecutada lleva `GROUP BY` (CA-REP-03); un Estándar solo cuenta las suyas (CA-REP-04); un rango que termina antes no da filas, dos meses dan resultados distintos y `hasta` incluye el día completo (CA-REP-05). |
| `tests/PCBuilderOps.Tests/Services/ReporteFabricantesServiceTests.cs` | Unidades, valor y órdenes por fabricante con su orden (CA-REP-02); la consulta lleva `GROUP BY` y `COUNT(DISTINCT` (CA-REP-03); un cliente solo resume sus órdenes (CA-REP-04); rangos sin datos y dos meses distintos (CA-REP-05). |
| `tests/Core.Tests/Reportes/RangoFechasTests.cs` | El rango obligatorio, el formato `yyyy-MM-dd`, fechas imposibles y `desde` posterior a `hasta`, con su mensaje (CA-REP-06). |

### Notificaciones y cola de correos

Cada prueba cita en un comentario el criterio de `docs/criterios-notificaciones-reportes.md` que verifica.

| Archivo | Qué verifica |
|---------|--------------|
| `tests/Core.Tests/Notifications/NotificacionesTests.cs` | Crear una solicitud notifica solo a los Administradores activos (CA-NOT-01); aprobar y rechazar notifican al solicitante con el resultado y el motivo (CA-NOT-02, 03); cada usuario ve solo las suyas, con `noLeidas` y el filtro de no leídas (CA-NOT-06); marcar la propia guarda la fecha una sola vez y la de otro se rechaza como inexistente (CA-NOT-07, 08); cada notificación encola un correo igual (CA-NOT-10); con el correo apagado queda la interna sin correo, la preferencia es personal y la recuperación de contraseña se encola igual (CA-NOT-11, 12, 13). |
| `tests/PCBuilderOps.Tests/Services/NotificacionesOrdenTests.cs` | Pasar a `EnPruebas` y entregar notifican solo al cliente, con el código y el estado, y encolan su correo salvo que lo haya apagado (CA-NOT-04, 10, 11). Entregar desde `Cotizada`, con la última prueba reprobada o sin permiso de taller se rechaza sin notificar (CA-NOT-05). |
| `tests/Core.Tests/Notifications/ColaCorreoServiceTests.cs` | Reintentos hasta `Fallido` con el último error, sin duplicados con uno o dos procesadores a la vez, y la consulta con filtros (CA-COLA-01 a 08). |

### Gestión de permisos

| Archivo | Qué verifica |
|---------|--------------|
| `tests/Core.Tests/Permisos/MaquinaEstadosSolicitudTests.cs` | Las 3 transiciones de la tabla son válidas y las 13 combinaciones restantes se rechazan (RD-04, RF-GP-06). |
| `tests/Core.Tests/Permisos/SolicitudPermisoTests.cs` | Reglas de la solicitud: nace Pendiente, aprobar registra quién y cuándo, rechazar exige motivo, transiciones prohibidas no cambian el estado, nadie resuelve la propia (RF-GP-01, 03, 04, 05, 06, 07). |
| `tests/Core.Tests/Permisos/GestionPermisosServiceTests.cs` | Lo mismo verificado sobre lo **guardado** en la base, más duplicados, otorgamiento del permiso y listados (RF-GP-01 a 07). |

Pruebas que piden expresamente la Asignación 2:
- **Transición válida:** `Aprobar_SolicitudPendiente_QuedaAplicadaYGuardaAprobadorYFecha` y `Rechazar_SolicitudPendienteConMotivo_QuedaRechazadaYGuardaMotivoAprobadorYFecha`.
- **Transición prohibida:** `Aprobar_DosVecesLaMismaSolicitud_SeRechazaYLoGuardadoNoCambia` y `Aprobar_SolicitudRechazada_SeRechazaYNoOtorgaElPermiso`.

Cada prueba indica en un comentario `// RF-GP-0N` el requisito que verifica. Pruebas representativas por requisito:

| Requisito | Prueba |
|-----------|--------|
| RF-GP-01 | `Crear_NuevaSolicitud_NaceEnPendienteSinResolucion`, `Crear_SolicitudNueva_SeGuardaEnPendienteConSolicitanteYFecha` |
| RF-GP-02 | `ListarPendientes_ConSolicitudesResueltas_DevuelveSoloLasPendientes`, `ListarDelSolicitante_ConSolicitudesDeOtros_DevuelveSoloLasPropias` |
| RF-GP-03 | `Aprobar_SolicitudPendiente_QuedaAplicadaYGuardaAprobadorYFecha` |
| RF-GP-04 | `Rechazar_SinMotivo_SeRechazaYLaSolicitudSigueIntacta` (motivo ausente, vacío o en blanco), `Rechazar_SolicitudAprobada_SeRechazaYElEstadoNoCambia` |
| RF-GP-05 | `Aprobar_SolicitudPendiente_OtorgaElPermisoAlSolicitante` |
| RF-GP-06 | `Aprobar_DosVecesLaMismaSolicitud_SeRechazaYLoGuardadoNoCambia`, `Aplicar_SolicitudRechazada_SeRechazaYElEstadoNoCambia`, `ValidarTransicion_TransicionFueraDeLaTabla_LanzaTransicionNoPermitida` |
| RF-GP-07 | `Aprobar_SolicitudPropiaDelAdministrador_SeRechazaYNoOtorgaElPermiso`, `Rechazar_PorElPropioSolicitante_SeRechazaYLaSolicitudSigueEnPendiente` |

---

## Defectos

Práctica 3. Las líneas indicadas corresponden a la etiqueta `practica-3`. Cada defecto está plantado en un commit cuyo padre es `practica-3`, que modifica solo código de producción (ningún archivo de pruebas), y está etiquetado como `practica-3-defecto-N`. Para comprobarlo:

```bash
git checkout practica-3-defecto-N
```
```bash
dotnet test P3-PCBuilderOps.slnx
```

| N | Defecto plantado (archivo y línea) | Prueba que lo detecta | Comportamiento que comprueba |
|---|------------------------------------|-----------------------|------------------------------|
| 1 | `src/Modules/PCBuilderOps/Domain/MaquinaEstadosOrdenEnsamble.cs`, línea 10: se agrega `Cotizada → Entregada`, la primera transición de la tabla de prohibidas. | `TransicionarA_FilaProhibida_SeRechazaYElEstadoNoCambia(desde: Cotizada, hacia: Entregada)` | Pasar de Cotizada a Entregada se rechaza y la orden sigue Cotizada. |
| 2 | `src/Modules/PCBuilderOps/Domain/MaquinaEstadosOrdenEnsamble.cs`, línea 13: se agrega `Entregada → Cotizada`, una transición que parte del estado terminal. | `EstadoTerminal_DesdeEntregadaNoSaleNingunaTransicion` | Ninguna transición parte de Entregada. |
| 3 | `src/Modules/PCBuilderOps/Services/OrdenesService.cs`, líneas 67 y 68: se elimina la verificación de que el técnico tiene `OperarTaller`, condición de `Cotizada → EnArmado`, la primera fila que declara una. | `IniciarArmado_TecnicoSinPermiso_SeRechazaYLaOrdenSigueCotizada` | Con un técnico sin el permiso, el armado se rechaza y la orden sigue Cotizada, sin reservar stock. |
| 4 | `src/Modules/PCBuilderOps/Services/OrdenesService.cs`, línea 92: en `RegistrarPruebaAsync` se elimina la consulta a Gestión de permisos. | `RegistrarPrueba_SeRechazaAntesDeAprobarLaSolicitudYSePermiteDespues` (prueba de integración) | Registrar una prueba se rechaza mientras la solicitud no está aprobada y se permite después de que un Administrador la aprueba. |

Los defectos de la Práctica 2 se describen en el README de la etiqueta `practica-2`.

---

## Guía de Verificación de Criterios de Aceptación

Para reproducir los criterios se provee `src/API/API.http`, que puede ejecutarse desde Visual Studio Code (extensión REST Client) o importarse en Postman. Sirve igual con el contenedor que sin él: en ambos casos la API responde en `http://localhost:5206`. Los enlaces de activación y recuperación llegan por correo: en el contenedor se leen en la bandeja de Mailpit, `http://localhost:8025` (ver [Correos dentro del contenedor](#correos-dentro-del-contenedor)), y, sin contenedor ni SMTP real, en la tabla `CorreosEnCola`.

### 1. Registro y activación (Bloque 1.1)

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RF-CA-01** (Correo único) | `POST /api/auth/registro` con cuerpo `{"nombre": "...", "correo": "...", "password": "..."}` y repetirlo con el mismo correo. | El primero retorna `201 Created`; el segundo, `400 Bad Request` con mensaje controlado. |
| **RF-CA-02** (Hash con sal) | Registrar dos usuarios con la misma contraseña y ejecutar `SELECT Correo, PasswordHash FROM Usuarios`. | La contraseña no aparece en texto plano y los dos valores almacenados son distintos (BCrypt con sal aleatoria). |
| **RF-CA-14** (Política de contraseña) y **RD-07** | Registrar con una contraseña de 5 caracteres, sin números o sin letras, con un correo mal formado o vacío, y sin nombre o con un nombre de 1 carácter. Repetir la contraseña inválida en `POST /api/auth/cambiar-password` y en `POST /api/auth/restablecer-password`. | `400 Bad Request` con mensaje controlado en todos los casos, nunca una excepción sin manejar. |
| **RF-CA-15** (Cuenta inactiva hasta activar) | Iniciar sesión justo después de registrarse. | `401` con el mensaje "La cuenta no está activa." El correo de activación queda en la cola (`GET /api/correos` como Administrador) y, en el contenedor, llega a `http://localhost:8025` en la siguiente pasada del procesador. |
| **RF-CA-16** (Enlace de un solo uso con vencimiento) | Abrir el enlace recibido (`GET /api/auth/activar?token=...`), abrirlo otra vez e iniciar sesión. | Primera apertura `200 OK`; segunda `400` sin cambiar el estado. El inicio de sesión funciona tras activar. El enlace vence a las 24 horas. |
| **RF-CA-17** (Reenvío neutro) | `POST /api/auth/reenviar-activacion` con un correo inexistente y con uno pendiente de activar. | Respuesta idéntica (`200 OK`) en ambos casos. El enlace anterior deja de servir. |

### 2. Sesión (Bloque 1.2)

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RF-CA-03** (Inicio de sesión) | `POST /api/auth/login` con credenciales correctas, con contraseña incorrecta y con un correo inexistente. | Correctas: `200 OK` con token. Los dos rechazos son idénticos: `401` "Credenciales incorrectas." |
| **RF-CA-07** (Usuario autenticado) | `GET /api/auth/yo` con y sin cabecera `Authorization: Bearer <TOKEN>`. | Con token: identificador, nombre, correo, rol y permisos aprobados (por ejemplo `["OperarTaller"]`). Sin token: `401`. |
| **RF-CA-18** (Cierre de sesión) | `POST /api/auth/logout` y volver a usar el mismo token en `GET /api/auth/yo`. | El token cerrado se rechaza con `401`. |
| **RF-CA-19** (Bloqueo por intentos) | Fallar la contraseña cinco veces seguidas y en el sexto intento usar la correcta. | El sexto intento se rechaza con `401` "La cuenta está bloqueada temporalmente. Intenta de nuevo en 15 minutos." (el número son los minutos que faltan). Un inicio de sesión correcto antes del bloqueo pone el contador en cero. Restablecer la contraseña con el enlace del correo (RF-CA-11) o cambiarla con sesión (RF-CA-22) quita el bloqueo. |

### 3. Roles y administración de usuarios (Bloque 1.3)

> **Requisito previo:** iniciar sesión con el Administrador definido en `ADMIN_CORREO` / `ADMIN_PASSWORD` (ver [Administrador inicial](#administrador-inicial)) y usar su token en las peticiones de esta sección.

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RF-CA-04** (Dos roles) | `GET /api/usuarios` como Administrador. | Cada usuario tiene exactamente un rol: `Estandar` o `Administrador`. |
| **RF-CA-05** (Exigencia de rol en un punto) | Revisar `src/API/Controllers`. | Cada controlador declara su exigencia con `[Authorize]` o `[Authorize(Roles = "Administrador")]`. |
| **RF-CA-06** y **RD-06** (Rechazo a Estándar) | Con token de un usuario Estándar, invocar a mano `GET /api/usuarios` o `PUT /api/usuarios/{id}/rol`. | `403 Forbidden`. Sin token: `401`. |
| **RF-CA-08** (Cambio de rol) | Como Administrador, `PUT /api/usuarios/{id}/rol`. Como Estándar, intentar cambiar el rol propio. | Administrador: `200 OK`. Estándar: `403`, incluso sobre su propio rol. |
| **RF-CA-20** (Desactivar y reactivar) | `PATCH /api/usuarios/{id}/estado` con `{"activar": false}` sobre un usuario con sesión abierta; probar su token e iniciar sesión. Intentar desactivarse a sí mismo. | El token del usuario desactivado responde `401` y no puede iniciar sesión. La autodesactivación se rechaza con `403`. `{"activar": true}` lo reactiva. |
| **RF-CA-21** (Listado de usuarios) | `GET /api/usuarios?pagina=1&tamanoPagina=10` como Administrador y como Estándar. | Administrador: correo, rol y estado, sin hashes ni tokens. Estándar: `403`. |

### 4. Contraseñas: recuperación, cambio y restablecimiento (Bloque 1.4)

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RF-CA-09** (Inicio de la recuperación) | `POST /api/auth/olvide-password` con un correo inexistente y con uno registrado. | Respuesta idéntica (`200 OK`) en ambos casos. |
| **RF-CA-10** (Código de un solo uso por la cola) | Abrir el correo de recuperación en `http://localhost:8025` (o consultar `GET /api/correos`) tras el paso anterior y usar el código dos veces. | El correo sale por la cola con un enlace absoluto. El código vence a las 2 horas; el segundo uso se rechaza y la contraseña no cambia. |
| **RF-CA-11** (Nueva contraseña con el código) | `POST /api/auth/restablecer-password` con el código y una contraseña nueva; luego iniciar sesión con la anterior y con la nueva. | La anterior responde `401`; la nueva, `200 OK`. |
| **RF-CA-12** (Sesiones anteriores invalidadas) | Usar un token emitido antes del restablecimiento. | `401`. |
| **RF-CA-13** (Restablecimiento forzado por Administrador) | Con sesión de Administrador, `POST /api/usuarios/{id}/forzar-restablecimiento` (petición 14 de `API.http`). Luego iniciar sesión con la contraseña anterior (petición 15) y ejecutar el despachador de correos. | `200 OK`. La contraseña anterior deja de servir (`401`), las sesiones del usuario se revocan, los códigos previos se invalidan y se encola un correo con un código nuevo para definir la contraseña. Un Estándar recibe `403`. |
| **RF-CA-22** (Cambio de la propia contraseña) | Con sesión, `POST /api/auth/cambiar-password` con la contraseña actual incorrecta y luego con la correcta. | Incorrecta: `400`. Correcta: `200 OK`, se aplica la política (RF-CA-14) y se cierran las sesiones abiertas (RF-CA-12). |

### 5. Correo saliente por cola (Bloque 1.5)

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RF-NOT-08** (La operación no depende del SMTP) | `docker compose stop mailpit` y registrar un usuario. | El registro responde `201` y el correo queda `Pendiente` con `intentos: 0` en `GET /api/correos` (peticiones 100 y 103). |
| **RF-NOT-09** (Proceso independiente) | Con Mailpit encendido, `docker compose run --rm despachador`. | Informa `Enviados: N`, marca los correos `Enviado` con `fechaEnvioUtc` y termina. El correo aparece en `http://localhost:8025`. |
| **RF-NOT-10** (Reintentos limitados) | Con Mailpit apagado, ejecutar el despachador tres veces (ver [Notificaciones](#notificaciones)). | El correo suma un intento por pasada con su `ultimoError` y al tercero queda `Fallido`; las pasadas siguientes no lo tocan. |
| **RF-NOT-11** (Consulta de la cola) | `GET /api/correos` como Administrador (peticiones 101 a 103) y como Estándar (104). | El Administrador ve estado, intentos, fechas y último error de cada correo; el Estándar recibe `403`. |
| **RF-NOT-12** (Sin duplicados) | Ejecutar el despachador dos veces seguidas. | La segunda ejecución informa `Enviados: 0` y Mailpit no recibe copias. |
| **RF-NOT-13** y **RD-10** (Credenciales fuera del repositorio) | Revisar el código y `git log -p`. | SMTP, JWT, cadena de conexión y Administrador inicial se leen solo de variables de entorno. |

### 6. Persistencia (RD-09)

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RD-09** (Los datos sobreviven al reinicio) | Registrar un usuario, detener la API con `Ctrl+C`, volver a ejecutarla e iniciar sesión con ese usuario. Con contenedor, ver la sección 11. | El usuario sigue existiendo: la información vive en SQL Server, fuera del proceso. |

### 7. Estructura de la máquina de estados de negocio (Bloque 1.6)

| Criterio | Dónde verlo | Resultado esperado |
|----------|-------------|--------------------|
| **RF-NEG-03 / RD-04** | `src/Modules/PCBuilderOps/Domain/`: la entidad `OrdenEnsamble`, sus estados (`EstadoOrdenEnsamble`) y la clase `MaquinaEstadosOrdenEnsamble`. | Estados y transiciones declarados en un solo lugar. |
| **RF-NEG-04 / RF-NEG-05** | `MaquinaEstadosOrdenEnsamble`. | Cuatro estados (Cotizada, EnArmado, EnPruebas, Entregada); Entregada es terminal y el salto directo Cotizada → Entregada se rechaza. |

Las tablas completas de transiciones permitidas y prohibidas están en [`docs/maquina-de-estados.md`](docs/maquina-de-estados.md).

### 8. Gestión de permisos (Asignación 2)

**Transiciones:** `Pendiente → Aprobada → Aplicada` (aprobar aplica el permiso automáticamente) y `Pendiente → Rechazada`. Cualquier otra se rechaza con `409 Conflict` y el estado no cambia. El único permiso del catálogo es `OperarTaller`, que da acceso a las operaciones de `/api/taller/ordenes` (sección 9).

**Preparación:** iniciar sesión como Administrador (`ADMIN_CORREO` / `ADMIN_PASSWORD`) y registrar y activar un usuario Estándar (sección 1). Las peticiones 16 a 34 de `src/API/API.http` siguen este mismo orden (la 17 crea el técnico ya activo).

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RF-GP-05** (antes de aprobar) | Con el token del Estándar, `GET /api/taller/ordenes`. | `403`: todavía no tiene el permiso. |
| **RF-GP-01** (Crear solicitud) | Con el token del Estándar, `POST /api/permisos/solicitudes` con `{"permiso": "OperarTaller"}`. Repetir la misma petición. | `201` con `"estado": "Pendiente"`. La repetición responde `409` (ya hay una pendiente). Un permiso inexistente responde `400`. |
| **RF-GP-02** (Consultar) | Con el token del Estándar, `GET /api/permisos/solicitudes/pendientes` y `GET /api/permisos/solicitudes/mias`. Con el del Administrador, `GET /api/permisos/solicitudes/pendientes`. | El Estándar recibe `403` en pendientes y en `mias` solo ve las suyas. El Administrador ve todas las pendientes. |
| **RF-GP-04** (Rechazar con motivo) | Como Administrador, `POST /api/permisos/solicitudes/{id}/rechazar` con `{}` y luego con `{"motivo": "No trabaja en el taller."}`. | Sin motivo: `400` y la solicitud sigue `Pendiente`. Con motivo: `200`, `"estado": "Rechazada"`, el motivo, el `aprobadorId` y la `fechaResolucionUtc`. |
| **RF-GP-06** (Rechazada → Aplicada) | Como Administrador, `POST /api/permisos/solicitudes/{id}/aprobar` sobre la solicitud rechazada. | `409` y la solicitud sigue `Rechazada`. |
| **RF-GP-03** (Aprobar) | El Estándar crea una solicitud nueva y el Administrador la aprueba con `POST /api/permisos/solicitudes/{id}/aprobar`. | `200` con `"estado": "Aplicada"`, el `aprobadorId` del Administrador y la `fechaResolucionUtc`. |
| **RF-GP-05** (Aplicación automática) | Con el **mismo token** del Estándar, sin volver a iniciar sesión, `GET /api/taller/ordenes`. | `200`: el permiso se aplicó al aprobar y se comprueba contra la base de datos en cada petición. |
| **RF-GP-06** (Aprobar dos veces) | Repetir `POST /api/permisos/solicitudes/{id}/aprobar` sobre la solicitud aplicada. | `409` y la solicitud sigue `Aplicada` con el mismo aprobador y la misma fecha. |
| **RF-GP-07** (Nadie resuelve la suya) | Con el token del Administrador, crear una solicitud (`POST /api/permisos/solicitudes`) y aprobarla o rechazarla él mismo. | `403` con el mensaje "No puedes resolver una solicitud creada por ti mismo." y la solicitud sigue `Pendiente`. |
| **RD-06** | Con el token del Estándar, `POST /api/permisos/solicitudes/{id}/aprobar`. | `403`. |
| **RD-09** | Detener y volver a ejecutar la API; repetir `GET /api/permisos/solicitudes/mias`. | Las solicitudes y el permiso otorgado siguen ahí. |

### 9. Módulo de negocio (Práctica 3)

**Estados:** `Cotizada → EnArmado → EnPruebas → Entregada`. Las transiciones permitidas y prohibidas, quién las ejecuta y sus condiciones están en [`docs/maquina-de-estados.md`](docs/maquina-de-estados.md). Toda respuesta de error usa el formato `{"mensaje": "..."}`.

**Preparación:** ejecutar antes las peticiones 16 a 30 de `src/API/API.http` (técnico con `OperarTaller` aprobado). Las peticiones 35 a 62 siguen el mismo orden de esta tabla. Se necesita un token de Administrador, uno de cliente (Estándar) y uno de técnico (Estándar con `OperarTaller`).

**Componentes de ejemplo** (`GET /api/componentes`; se cargan con la migración del módulo):

| Id | Componente | Uso en las pruebas |
|----|------------|--------------------|
| `a1000000-0000-0000-0000-000000000001` | CPU Ryzen 7 7700X (AM5, 105 W) | |
| `a1000000-0000-0000-0000-000000000002` | CPU Core i5-13600K (LGA1700, 125 W) | Provoca un socket incompatible con la placa AM5. |
| `a2000000-0000-0000-0000-000000000001` | Placa TUF Gaming B650-Plus (AM5, 40 W) | |
| `a3000000-0000-0000-0000-000000000001` | GPU RTX 4060 (115 W) | |
| `a3000000-0000-0000-0000-000000000002` | GPU RTX 4090 (450 W, **stock 1**) | Provoca falta de potencia y falta de stock. |
| `a6000000-0000-0000-0000-000000000001` | Fuente RM850x (850 W) | |
| `a6000000-0000-0000-0000-000000000002` | Fuente 450 BR (450 W) | No alcanza para la RTX 4090. |

| Funcionalidad | Cómo provocarla | Resultado esperado |
|---------------|-----------------|--------------------|
| **RF-NEG-06** (Sin sesión) | Sin token, `GET /api/ordenes/mias`. | `401`. |
| **FN-01** (Cotizar) | Como cliente, `POST /api/ordenes` con `{"componentes": [{"componenteId": "...", "cantidad": 1}]}`, incluyendo CPU, placa y fuente compatibles. | `201` con `"estado": "Cotizada"`, el código de seguimiento y el costo total. |
| **FN-01** (Incompatible) | Repetir con la CPU LGA1700 y la placa AM5; luego con la RTX 4090 y la fuente de 450 W; luego con la RAM DDR5 en la placa AM4, que es DDR4 (petición 88 de `API.http`). | `400` que indica el socket, la potencia o la memoria. No se crea ninguna orden. |
| **RF-NEG-01** (Catálogo del Administrador) | Como Administrador, `POST /api/componentes`, `PUT /api/componentes/{id}`, `PATCH /api/componentes/{id}/estado` y `PUT`/`DELETE /api/componentes/{id}/imagen` (peticiones 89 a 99 de `API.http`). Repetir el `POST` como cliente. | Crear: `201`; editar, retirar, reactivar y la foto: `200`. Datos inválidos: `400` con el motivo. Cliente: `403`. Un componente retirado no aparece en `GET /api/componentes` para el cliente y cotizarlo responde `400`; las órdenes ya cotizadas conservan su precio. La foto solo acepta JPG, PNG o WebP de hasta 2 MB (un texto con extensión `.png` responde `400`) y se descarga con sesión en `GET /api/componentes/{id}/imagen`. |
| **FN-01** (Validar sin cotizar) | Como cliente, `POST /api/componentes/validar` con el mismo cuerpo que la cotización (peticiones 81 a 87 de `API.http`). | `200` con `esCompatible`, `faltantes` (por ejemplo `["PlacaBase","Fuente"]`), todos los `problemas` a la vez (socket, memoria de otro tipo, más módulos que ranuras, potencia), `advertencias` (fuente con menos del 20 % de margen, sin bloquear), `consumoWatts`, `potenciaWatts` y `total`. No crea órdenes ni reserva existencias. Sin sesión: `401`. |
| **RF-NEG-06** (Rol) | Como Administrador, `POST /api/ordenes`. Como cliente, `POST /api/ordenes/{id}/iniciar-armado`. | `403` en ambos casos. |
| **FN-05** (Consultar) | Como cliente, `GET /api/ordenes/mias` y `GET /api/ordenes/{id}`. Con el token de otro usuario, `GET /api/ordenes/{id}`. | El cliente ve sus órdenes con componentes y pruebas. El otro usuario recibe `404`. |
| **RF-NEG-04** (Transición prohibida) | Como Administrador, `POST /api/taller/ordenes/{id}/entregar` sobre la orden Cotizada. | `409` y la orden sigue `Cotizada`. |
| **FN-02** (Sin permiso) | Como Administrador, `POST /api/ordenes/{id}/iniciar-armado` con `{"tecnicoId": "..."}` y el id de un usuario sin `OperarTaller`. | `400` y la orden sigue `Cotizada`, sin técnico. |
| **FN-03** (Sin permiso) | Con el token de un Estándar sin el permiso, `POST /api/taller/ordenes/{id}/pruebas`. | `403`: la operación exige un permiso aprobado en Gestión de permisos. |
| **FN-02** (Iniciar armado) | Como Administrador, `POST /api/ordenes/{id}/iniciar-armado` con el id del técnico. | `200` con `"estado": "EnArmado"` y el técnico asignado. El stock de sus componentes baja en `GET /api/componentes`. |
| **FN-04** (Pasar a pruebas) | Como técnico, `POST /api/taller/ordenes/{id}/pasar-a-pruebas`. | `200` con `"estado": "EnPruebas"`. |
| **FN-04** (Entrega sin pruebas) | Como técnico, `POST /api/taller/ordenes/{id}/entregar`. | `409` y la orden sigue `EnPruebas`. |
| **FN-03** (Registrar prueba) | Como técnico, `POST /api/taller/ordenes/{id}/pruebas` con `{"tipoSoftwarePrueba": "Cinebench", "temperaturaMaximaCpu": 98, "temperaturaMaximaGpu": 65, "puntajeBenchmark": 12000, "esAprobada": false}`. | `201` con la prueba en la orden. Sin `esAprobada`, con temperatura fuera del rango de 0 a 150 °C o sin software: `400`. |
| **FN-04** (Última reprobada) | Como técnico, `POST /api/taller/ordenes/{id}/entregar`. | `409` y la orden sigue `EnPruebas`. |
| **FN-04** (Entregar) | Registrar otra prueba con `"esAprobada": true` y repetir `POST /api/taller/ordenes/{id}/entregar`. | `200` con `"estado": "Entregada"`. Decide la prueba más reciente; la reprobada queda como historial. |
| **RF-NEG-05** (Estado terminal) | Repetir `POST /api/taller/ordenes/{id}/entregar`. | `409` y la orden sigue `Entregada`. |
| **FN-02** (Sin stock) | Cotizar dos órdenes con la RTX 4090 e iniciar el armado de ambas. | La primera `200`; la segunda `409`, sigue `Cotizada` y no se descuenta nada. |
| **RF-NEG-09** (Independencia) | Revisar `src/Modules/PCBuilderOps/Domain/MaquinaEstadosOrdenEnsamble.cs`. | Tiene sus propios estados y su propia excepción, sin nada de Gestión de permisos. El módulo solo le consulta si el usuario tiene el permiso, desde `OrdenesService`. |
| **RD-09** | Detener y volver a ejecutar la API; repetir `GET /api/ordenes/mias`. | Las órdenes siguen ahí. |

### 10. Manejador de documentos (Práctica 4)

**Preparación:** iniciar sesión como Administrador y crear dos usuarios Estándar: el dueño de los documentos y "otro Estándar". Las peticiones 16 a 18 y 35 a 36 de `src/API/API.http` lo hacen (cliente y técnico); las peticiones 63 a 77 siguen el orden de esta tabla. Todas las operaciones exigen sesión.

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RF-DOC-01** (Subir) | Como cliente, `POST /api/documentos` con un formulario `multipart/form-data` y el archivo en el campo `archivo`. En Postman: Body → form-data, clave `archivo` de tipo File. Luego `GET /api/documentos/{id}`. | `201` con `id`, `nombre`, `tipoContenido`, `tamanoBytes`, `fechaSubidaUtc` (UTC), `subidoPorId` y `subidoPor`. El mismo registro se consulta después. |
| **RD-07** (Subida inválida) | Subir sin el campo `archivo`, con un archivo vacío y con uno de más de 10 MB. | `400` con mensaje controlado en los tres casos; no se guarda nada. |
| **RF-DOC-02** (Listar) | `GET /api/documentos` como el dueño, como otro Estándar y como Administrador. | El dueño ve los suyos; el otro Estándar no ve los ajenos; el Administrador ve los de todos. |
| **RF-DOC-03** (Descargar) | `GET /api/documentos/{id}/descarga` como el dueño, como Administrador y como otro Estándar. | Dueño y Administrador: `200` con el archivo y su nombre original. Otro Estándar: `403`. |
| **RF-DOC-04** (Eliminar) | `DELETE /api/documentos/{id}` como otro Estándar y luego como el dueño. Después, listar y descargar. | Otro Estándar: `403`. Dueño: `200`. El documento deja de aparecer en el listado y la descarga responde `404`, pero el registro sigue en la tabla `Documentos` (`EstaEliminado = 1`, con fecha y quién lo eliminó) y el archivo sigue en disco. |
| **Sin sesión** | `GET /api/documentos` sin token. | `401`. |

### 11. Contenedor y volúmenes persistentes (Práctica 4)

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **Un solo comando** | Desde un clon limpio, `cp .env.example .env` y `docker compose up --build` (sección [Contenedor](#contenedor)). | El proyecto arranca sin pasos manuales: migraciones aplicadas y Administrador creado. `POST http://localhost:5206/api/auth/login` con `admin@pcbuilderops.com` / `Admin12345` responde `200`. |
| **Base no expuesta** | `docker compose ps`. | `api` publica el `5206` y `mailpit` el `8025` (su bandeja web); `db` no publica ninguno. |
| **RF-DOC-05** y **RD-09** (Los datos sobreviven) | Subir un documento, `docker compose down` (sin `-v`) y `docker compose up`. Iniciar sesión con el usuario, listar y descargar el documento. | El usuario inicia sesión y el documento se lista y se descarga con el mismo contenido. Los archivos viven en el volumen `documentos` y la base en `sqldata`, no en la imagen (`docker volume ls`). |
| **RD-10** (Secretos fuera del repositorio) | `git log --all -p` en busca de un `.env` o de la clave; revisar `Dockerfile`, `docker-compose.yml` y `.dockerignore`. | `.env` está en `.gitignore` y no existe en ningún commit. Ni el código, ni el `Dockerfile`, ni `docker-compose.yml` contienen secretos: todo llega desde `.env`. `.dockerignore` deja fuera `.env`, `launchSettings.json`, `bin/`, `obj/` y `.git/`. |

### 12. API externa (Práctica 4)

Ver la sección [API externa](#api-externa). Las peticiones 78 a 80 de `src/API/API.http` usan la orden cotizada en la petición 39.

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **Con la clave de ejemplo** | Como cliente, `GET /api/ordenes/{id}/costo?moneda=DOP` con el `.env` copiado tal cual de `.env.example`. | `503` "El servicio de tasa de cambio rechazó la clave configurada en TASA_CAMBIO_API_KEY." La API sigue en pie y cotizar u operar órdenes funciona igual. |
| **Sin clave** | Dejar `TASA_CAMBIO_API_KEY=` vacía en `.env`, `docker compose up -d` y repetir. | `503` "La conversión de moneda no está configurada: define TASA_CAMBIO_API_KEY en el archivo .env." |
| **API caída** | Poner `TASA_CAMBIO_URL_BASE=http://127.0.0.1:9/` en `.env`, `docker compose up -d` y repetir. | `503` "El servicio de tasa de cambio no responde. Intenta más tarde." |
| **Con una clave real** | Colocar una clave propia en `TASA_CAMBIO_API_KEY`, `docker compose up -d` y repetir. | `200` con el costo convertido, como el ejemplo real de la sección API externa. |
| **Validación y acceso** | Sin `?moneda`, con `?moneda=DO`, y con el token de otro Estándar. | `400`, `400` y `404`. |

### 13. Notificaciones (Práctica 5)

**Preparación:** peticiones 16 a 18 y 35 a 36 de `src/API/API.http` (Administrador, técnico y cliente). Las peticiones 106 a 118 siguen el orden de esta tabla. Los criterios completos están en [`docs/criterios-notificaciones-reportes.md`](docs/criterios-notificaciones-reportes.md).

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RF-NOT-01** (Solicitud nueva) | El cliente crea una solicitud (106). Consultar la bandeja del Administrador (107) y la del técnico (108). | El Administrador tiene una notificación sin leer que nombra a «Cliente de Prueba» y `OperarTaller`. El técnico, que es Estándar, no la recibe. Un Administrador desactivado tampoco. |
| **RF-NOT-02** (Resolución) | El Administrador rechaza con un motivo (111) y el cliente consulta su bandeja (112). La aprobación se ve con el técnico (30 y 108). | Una notificación «rechazada» con el motivo, o «aprobada» con el permiso, solo para el solicitante. |
| **RF-NOT-03** (Evento del negocio) | Peticiones 39 a 58 y luego la 119 (ver [Notificaciones](#notificaciones)). | El cliente tiene dos notificaciones con el código de seguimiento: `EnPruebas` y `Entregada`. La entrega directa desde `Cotizada` (46) responde `409` y no notifica. Ningún otro cliente recibe nada. |
| **RF-NOT-04** (Solo las propias) | `GET /api/notificaciones` con cada token, y `?soloNoLeidas=true`. | Cada usuario ve solo las suyas, de la más reciente a la más antigua, con `esLeida` y `noLeidas`. |
| **RF-NOT-05** (Marcar como leída) | El cliente marca la suya (114) y el técnico intenta marcar la del cliente (115). | `200` con `esLeida: true` y `fechaLecturaUtc`; repetirlo no cambia la fecha. El técnico recibe `404` «La notificación no existe.» y la del cliente no cambia. |
| **RF-NOT-06** (Dos canales) | Con el correo activo, provocar cualquier evento, consultar `GET /api/correos?destinatario=` y ejecutar `docker compose run --rm despachador`. | La notificación está en la bandeja y su correo, con el mismo asunto y contenido, llega a `http://localhost:8025`. |
| **RF-NOT-07** (Apagar el correo) | El cliente apaga el correo (109 y 110) antes del rechazo (111) y luego se consulta la cola (113). Reactivarlo con la 118. | El rechazo aparece en la bandeja y no hay correo nuevo para el cliente. La recuperación de contraseña se encola igual. |
| **RD-06** y **RD-07** | Sin token (116), con un token cerrado con `logout` y con `{}` en la preferencia (117). | `401`, `401` y `400` con `{"mensaje": "..."}`. |

### 14. Reportes (Práctica 5)

**Preparación:** peticiones 16 a 62 y 106 de `src/API/API.http`, que crean solicitudes y órdenes. Las peticiones 121 a 130 siguen el orden de esta tabla. Ver la sección [Reportes](#reportes).

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RF-REP-01** y **RF-REP-03** (Core agrupado) | Como Administrador, `GET /api/reportes/solicitudes` con un rango que incluya hoy (121). | Una fila por mes y estado con su `cantidad`, y el `total`. Hay menos filas que solicitudes y ninguna trae ids. |
| **RF-REP-02** y **RF-REP-03** (Negocio agrupado) | Como Administrador, `GET /api/reportes/fabricantes` con el mismo rango (122). | Una fila por fabricante con `unidades`, `valorUsd` y `ordenes`, de más a menos unidades. Hay menos filas que componentes en las órdenes. |
| **RF-REP-05** (Rango de fechas) | Los dos reportes con un rango que termina ayer (123 y 124). | Sin filas y con los totales en `0`; con el rango de hoy sí hay filas. |
| **RF-REP-04** (Rol) | Los dos reportes como cliente (125 y 126) y con `?usuarioId=` y `?clienteId=` de otro usuario (127). | Solo sus solicitudes y los componentes de sus órdenes; el parámetro extra no cambia nada. |
| **RD-07** y **RD-06** | Sin fechas, con `desde` posterior a `hasta` (128 y 129) y sin token (130). | `400` con `{"mensaje": "..."}` que explica el problema, y `401`. |

### 15. Auditoría (Asignación 4)

**Preparación:** las peticiones 1 a 77 y 106 a 111 de `src/API/API.http` ya provocan la mayoría de los eventos; las peticiones 131 a 149 completan los que faltan y consultan el historial. Ver la sección [Auditoría](#auditoría) y [`docs/criterios-auditoria.md`](docs/criterios-auditoria.md).

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **RF-AUD-01** (Ocho datos) | `GET /api/auditoria` como Administrador (135). | Cada registro trae `usuarioId`, `usuarioNombre`, `accion`, `entidad`, `entidadId`, `fechaUtc` con `Z`, `valorAnterior` y `valorNuevo`, ninguno vacío. |
| **RF-AUD-02** (Solicitudes) | Aprobar (30) y rechazar con motivo (27, 111); luego `?entidad=SolicitudPermiso` (136). | `SolicitudAprobada` y `SolicitudRechazada` con el Administrador que resolvió, de `Pendiente` a `Aplicada` o `Rechazada` y con el motivo. Aprobar dos veces (32) responde `409` sin registro nuevo. |
| **RF-AUD-03** (Documentos) | Subir (63) y eliminar (75); luego `?entidad=Documento` (137). | `DocumentoSubido` de `NoExistia` a `Activo` con nombre, tipo y tamaño, y `DocumentoEliminado` de `Activo` a `Eliminado`, cada uno con quien actuó. El intento de otro Estándar (74) no deja registro. |
| **RF-AUD-04** (Rol y estado) | Cambiar rol (7 y 132), desactivar (8) y reactivar (131); luego `?entidad=Usuario` (138). | `RolCambiado` con el rol anterior y el nuevo, y `UsuarioDesactivado` y `UsuarioReactivado` con `estaActivo` anterior y nuevo. La auto-desactivación (10) responde `403` sin registro. |
| **RF-AUD-05** (Contraseñas) | Cambiar la propia (12), forzar (14), y pedir y usar un código propio (133 y 134). | `ContrasenaCambiada`, `RestablecimientoForzado` (`iniciadoPor: Administrador`) y `ContrasenaRestablecida` (`iniciadoPor: Usuario`, o `Administrador` si el código vino del forzado). Ningún registro contiene contraseñas, hashes ni el código. |
| **RF-AUD-06** (Inmutable) | `DELETE` y `PUT` sobre `/api/auditoria/{id}` (148 y 149), y el `DELETE` en SQL Server de la sección Auditoría. | `405`, y el disparador responde `El historial de auditoria no se puede modificar ni borrar.`; el historial no cambia. |
| **RF-AUD-07** (Consulta) | Los filtros de las peticiones 136 a 142; como cliente (143) y sin sesión (144). | Cada filtro devuelve solo lo que cumple, con resultados distintos; el rango que termina antes da `total: 0`. Cliente: `403`; sin sesión: `401`. |
| **RD-07** | Filtros inválidos (145 a 147). | `400` con `{"mensaje": "..."}` que dice qué filtro está mal. |
| **RD-09** | `docker compose down` (sin `-v`), `docker compose up` y repetir la 135. | Los mismos registros con los mismos valores. |

### 16. Historial de la orden y tiempo de ensamble

**Preparación:** las peticiones 39 a 62 de `src/API/API.http` llevan una orden de la cotización a la entrega; las peticiones 150 a 161 consultan su historial, su auditoría y el reporte. Ver [Historial de la orden](#historial-de-la-orden) y [`docs/criterios-historial-orden.md`](docs/criterios-historial-orden.md).

| Criterio | Cómo provocarlo | Resultado esperado |
|----------|-----------------|--------------------|
| **CA-HIS-06** y **CA-HIS-07** (Historial) | El cliente consulta su orden entregada (150). | Cuatro entradas en orden, de `Cotizada` a `Entregada`, cada una con su `fechaUtc` con `Z`. |
| **CA-HIS-08** (Solo el dueño) | Otro Estándar pide la misma orden (151). | `404`, sin historial. |
| **CA-HIS-11** (Auditoría de la orden) | `GET /api/auditoria?entidad=OrdenEnsamble` como Administrador (152). | `ArmadoIniciado` del Administrador con el técnico asignado, y `OrdenEnPruebas` y `OrdenEntregada` del técnico, con el estado anterior y el nuevo. |
| **CA-HIS-12** (Entidad nueva) | La entidad en minúsculas (153) y una desconocida (145). | El mismo resultado que la 152, y `400` con un mensaje que lista `OrdenEnsamble` entre las válidas. |
| **CA-HIS-14** (Tiempo de ensamble) | El reporte como Administrador con un rango que incluya hoy (154). | Una fila por técnico con `ordenes`, `promedioMinutos`, `minimoMinutos` y `maximoMinutos`, más el total y el promedio general. |
| **CA-HIS-15** (Rango) | Un rango que termina antes (155), sin fechas (158), invertido (159) y los bordes del calendario (160). | Sin filas, `400`, `400` y `200`. |
| **CA-HIS-16** (Rol) | Como técnico (156), como cliente (157) y sin token (161). | Solo la fila del técnico, la lista vacía y `401`. |
| **CA-HIS-03** (Rechazos sin rastro) | Las transiciones rechazadas de las peticiones 46, 47, 48, 52, 54, 57 y 62. | El error de siempre, y ni el historial ni la auditoría de esa orden cambian. |
| **CA-HIS-18** (Persistencia) | `docker compose down` (sin `-v`), `docker compose up` y repetir la 150, la 152 y la 154. | Las mismas respuestas. |
