# Decisiones de diseño

Registro breve de decisiones y su motivo, para poder defenderlas (RD-01) y para que ningún agente las deshaga por error. Cada entrada: fecha, decisión, por qué y requisitos relacionados. Las pendientes van al final.

## Tomadas

### 2026-10-13 · Sesión JWT validada contra la base de datos (RF-CA-12, RF-CA-18)
Cada token lleva `jti` = `Id` de `SesionUsuario` y `OnTokenValidated` comprueba que la sesión exista, no esté revocada ni vencida y que el usuario siga activo.
**Por qué:** un JWT por sí solo no puede revocarse; así el cierre de sesión, el cambio de contraseña y la desactivación invalidan las credenciales al instante.

### 2026-10-13 · Cola de correos con despachador independiente (RF-NOT-08, RF-NOT-09)
Las operaciones solo insertan en `CorreosEnCola` dentro de su transacción; `src/Workers/EmailDispatcher` envía los pendientes y termina.
**Por qué:** la operación no depende de que el servidor SMTP responda, y el envío puede repetirse sin duplicar correos.

### 2026-10-15 · Administrador inicial desde variables de entorno (RF-CA-04, RD-10)
Al arrancar, si no hay ningún Administrador, la API crea (o promueve) la cuenta de `ADMIN_CORREO` / `ADMIN_PASSWORD`. Si ya existe uno, no hace nada.
**Por qué:** el registro público solo crea Estándar y el maestro necesita un Administrador para verificar el bloque de roles. Hacerlo por entorno evita credenciales en el repositorio y en las migraciones.

### 2026-10-15 · Configuración JWT en un único punto, sin valor de respaldo (RD-10)
`ConfiguracionJwt.DesdeEntorno()` lee `JWT_SECRET` (mínimo 32 bytes) y la API no arranca si falta. La emisión (`JwtService`) y la validación (`Program.cs`) usan la misma instancia.
**Por qué:** una clave por defecto escrita en el código es pública y permitiría falsificar tokens; además, dos lecturas distintas de la clave causaban errores 500 cuando no coincidían.

### 2026-10-15 · Restablecimiento forzado reutiliza el flujo de recuperación (RF-CA-13)
El Administrador invalida la contraseña (hash aleatorio), revoca sesiones y códigos previos, y se encola un código nuevo que el usuario usa en `POST /api/auth/restablecer-password`.
**Por qué:** cumple "el usuario no puede seguir usando la anterior y recibe por la cola el código", sin crear un segundo flujo de cambio de contraseña.

### 2026-10-15 · URL base de los enlaces en un único helper
`UrlBaseAplicacion.Obtener(configuration)` construye la URL absoluta de todos los enlaces de correo.
**Por qué:** había tres copias de la lógica y una generaba enlaces relativos rotos.

### 2026-10-15 · La etiqueta `practica-1` no se mueve
Los arreglos posteriores están en `main` (PR #16), no en la etiqueta.
**Por qué:** la entrega ya fue calificada.

### 2026-10-15 · Funcionalidades del dominio con prefijo `FN-`
Las funcionalidades propias de PC Builder Ops se identifican como FN-01 a FN-05 en `docs/SRS.md` y `docs/requisitos/negocio.md`. `RF-NEG-01` a `RF-NEG-10` quedan reservados para los requisitos del maestro.
**Por qué:** el SRS usaba RF-NEG-01 a 05 con otro significado; los IDs del maestro mandan porque son los que se citan en commits, PRs y en la calificación.

### 2026-10-15 · Instrucciones del agente en `AGENTS.md`
`CLAUDE.md` solo importa `AGENTS.md`; los requisitos viven en `docs/requisitos/` y cada entrega tiene su archivo en `docs/entregas/`.
**Por qué:** una sola fuente compartida por Claude Code y opencode, y contexto completo sin depender de los PDFs.

### 2026-10-15 · `Usuario.Nombre` obligatorio (atributo mínimo del Core, RD-07)
Entre 2 y 100 caracteres (`LongitudesUsuario`), sin espacios al inicio ni al final. Lo exigen el registro, el alta por Administrador y el Administrador inicial (`ADMIN_NOMBRE` obligatoria, igual que `ADMIN_CORREO` y `ADMIN_PASSWORD`). La migración `AddNombreUsuario` asigna a los usuarios existentes la parte del correo antes de la `@`, recortada a 100 caracteres.
**Por qué:** es un atributo mínimo de `Usuario` en los Requerimientos del Core. Rellenar con la parte del correo deja a cada usuario existente con un nombre identificable sin pedir datos a mano.

### 2026-10-15 · Errores de validación siempre en formato `{"mensaje"}` (RD-07, RD-08)
`RespuestaModeloInvalido` reemplaza la respuesta automática de ASP.NET (`ProblemDetails`) por `"Datos de entrada inválidos. Revisa: <campos>."`, nombrando solo los campos que fallaron.
**Por qué:** controlar el formato de todos los errores y no exponer `traceId` ni nombres de tipos internos como `API.DTOs.CrearUsuarioRequest`.

### 2026-10-15 · Migraciones sin arrancar la API y cadena de conexión en un único punto (RD-09, RD-10)
`AppDbContextFactory` crea el `DbContext` en tiempo de diseño solo con `CadenaConexion.Obtener()`; la API, el despachador y las migraciones comparten esa resolución.
**Por qué:** `dotnet ef` no lee `launchSettings.json` y, al arrancar la API, exigía `JWT_SECRET` sin necesitarlo. Cada herramienta pide solo lo que usa. Costo: la configuración de `UseSqlServer` vive en dos lugares (`Program.cs` y la fábrica); ambos tienen un comentario que lo recuerda, como excepción aprobada a la regla de no comentar.

### 2026-10-18 · Permisos específicos; los técnicos son Estándar con `OperarTaller` (RF-GP-05, RF-CA-04)
Gestión de permisos otorga permisos de un catálogo (inicialmente `OperarTaller`), guardados en una tabla de permisos por usuario. Aplicar una solicitud aprobada = otorgar ese permiso al solicitante. Los técnicos tienen rol Estándar y obtienen `OperarTaller` mediante una solicitud aprobada.
**Por qué:** ascender a Administrador daría al solicitante todo el poder del sistema (cambiar roles, resolver solicitudes ajenas). Un permiso concreto otorga solo lo pedido y da a RF-GP-05 un caso real del dominio. Resuelve el pendiente sobre el rol de los técnicos.

### 2026-10-18 · Los permisos se comprueban contra la base de datos en cada petición (RF-GP-05)
Las operaciones que exigen un permiso consultan la tabla de permisos del usuario en cada petición; el permiso no viaja dentro del JWT.
**Por qué:** si el permiso estuviera en el token, tras la aprobación el usuario tendría que cerrar sesión y volver a entrar, y eso es la "intervención manual" que RF-GP-05 prohíbe. Sigue el mismo criterio que la validación de sesiones contra la base de datos.

### 2026-10-18 · `GET /api/taller/ordenes` como operación protegida por `OperarTaller`
Listado de solo lectura de las órdenes (hoy `OrdenesEnsamble`; en esa fecha, `OrdenesServicio`), protegido por el permiso. Sirve para demostrar RF-GP-05: `403` antes de la aprobación y `200` después, sin volver a iniciar sesión.
**Por qué:** es la operación mínima del dominio que un técnico necesita y no adelanta el trabajo del negocio de la semana 8; el endpoint se mueve con el negocio cuando este pase al módulo.

### 2026-10-18 · Reglas y códigos de respuesta de Gestión de permisos (RF-GP-04, RF-GP-06, RF-GP-07, RD-07)
- Aprobar ejecuta `Pendiente → Aprobada → Aplicada` en una sola transacción: si aplicar falla, no queda nada a medias.
- Transición fuera de la tabla → `409 Conflict`. Resolver la propia solicitud → `403`. Rechazo sin motivo o permiso inexistente → `400`. Siempre con `{"mensaje"}`.
- Se rechaza crear una solicitud de un permiso que el usuario ya tiene o que ya tiene pendiente.
**Por qué:** `409` distingue "petición válida que choca con el estado actual" de un error de datos (`400`) o de autorización (`403`). Rechazar duplicados evita aprobaciones sin efecto.

### 2026-10-18 · Pruebas con xUnit, SQLite en memoria y reloj inyectado (RD-11, RD-12)
Proyecto de pruebas en `tests/`, incluido en la solución, ejecutable con `dotnet test` sin variables de entorno. La máquina de estados se prueba sin base de datos; el servicio, con SQLite en memoria (una base nueva por prueba). Los servicios reciben `TimeProvider` en lugar de usar `DateTime.UtcNow` directamente.
**Por qué:** SQLite es relacional y permite verificar lo que realmente quedó guardado (estado, aprobador, fecha, motivo), cosa que EF Core InMemory no garantiza. Una base por prueba las hace independientes del orden. El reloj inyectado permite comprobar el "cuándo" exacto que exige RF-GP-03.

### 2026-10-18 · Comentarios `// Preparar`, `// Actuar`, `// Verificar` en las pruebas
Cada prueba marca sus tres fases con esos comentarios, como excepción a la regla de no comentar el código.
**Por qué:** la rúbrica de la Asignación 2 exige que cada prueba tenga "tres fases identificables (preparar, actuar, verificar)". Los marcadores lo hacen explícito sin depender de la lectura de quien califica.

### 2026-10-31 · Sin retrabajo: la entrega depende de la prueba más reciente (RF-NEG-03, FN-04)
No existe `EnPruebas → EnArmado`. Una prueba reprobada deja la orden en `EnPruebas`; el técnico corrige y registra otra. Se entrega si hay al menos una prueba y la más reciente está aprobada. Las anteriores se conservan como historial.
**Por qué:** con la regla anterior («todas aprobadas»), una sola prueba reprobada bloqueaba la orden para siempre. Este cambio lo resuelve sin alterar los estados ni las transiciones de la propuesta aprobada. Costo aceptado: mientras se corrige, la orden aparece en `EnPruebas`.

### 2026-10-31 · El permiso del negocio se consulta en el servicio del módulo (RF-GP-05, RF-NEG-06)
Las operaciones del taller consultan `IVerificadorPermisos` dentro del servicio del módulo y rechazan con `403`. Reemplaza a la política `OperarTaller` de `src/API`. El Administrador pasa sin el permiso, igual que con la política.
**Por qué:** la Práctica 3 exige detectar la falta de la consulta con una prueba de integración sin HTTP, y esa prueba nunca pasaría por una política. Con la política activa, quitar la consulta tampoco permitiría la operación en la aplicación real. Sigue comprobándose contra la base de datos en cada petición.

### 2026-10-31 · El módulo de negocio tiene su propio `DbContext` y migraciones (RD-03, RD-09)
Las entidades del negocio viven en `src/Modules/PCBuilderOps`, con su `DbContext` y su historial de migraciones, en la misma base de SQL Server. `src/Core/Ordenes/` se elimina y una migración del Core borra la tabla `OrdenesServicio`.
**Por qué:** si el `DbContext` del Core conociera las entidades del negocio, el Core dependería del módulo. Costo: aplicar las migraciones requiere un comando por contexto, y el README lo documenta.

### 2026-10-31 · Errores sin cuerpo y `415` también en formato `{"mensaje"}` (RD-07, RD-08)
`SuppressMapClientErrors` desactiva el `ProblemDetails` automático de ASP.NET y `RespuestaEstadoHttp` escribe el mensaje de `404`, `405` y `415` cuando nadie más respondió. `401` y `403` se escriben en los eventos de JWT.
**Por qué:** la auditoría de la Práctica 3 encontró que una petición sin `Content-Type` devolvía `traceId` y el enlace de la especificación, y que las rutas inexistentes respondían sin cuerpo.

### 2026-10-31 · Códigos de respuesta del negocio (RD-07)
Compatibilidad o datos inválidos → `400`. Sin rol o sin permiso → `403`. Orden que no existe o de otro cliente → `404`. Transición fuera de la tabla o stock insuficiente → `409`. Siempre con `{"mensaje"}`.
**Por qué:** mantiene el criterio de Gestión de permisos, y `404` en órdenes ajenas no revela que existen.

### 2026-11-07 · Tasa de cambio como API externa, en una operación aparte (RD-07, RD-10)
`GET /api/ordenes/{id}/costo?moneda=XXX` convierte el costo total de una orden con la tasa de ExchangeRate-API. La clave se lee de `TASA_CAMBIO_API_KEY`, que llega desde `.env`. Sin clave o con la API caída responde un rechazo controlado.
**Por qué:** encaja con la cotización (FN-01) y calcula con datos del negocio en lugar de reenviar la respuesta. Va aparte de cotizar para que el negocio siga funcionando si la API externa falla.

### 2026-11-07 · Contenedores: puerto 5206, migraciones al arrancar y envío automático de correos (RD-09)
La aplicación publica el puerto 5206 (el mismo de `API.http` y `APP_BASE_URL`); SQL Server no publica ninguno. La API aplica las migraciones de los dos contextos al arrancar, con reintentos, y registra el `EmailQueueWorker` existente para enviar la cola cada 30 s.
**Por qué:** la Práctica 4 exige levantar el proyecto con `docker compose up --build` sin pasos manuales. Sin SMTP real, el README explica cómo leer los enlaces con `docker compose exec`, porque la base no es accesible desde fuera.

### 2026-11-07 · Documentos: nombre generado, cualquier tipo, 10 MB y `403` a otros usuarios (RF-DOC-01 a 05, RD-06, RD-07)
El archivo se guarda con un nombre generado en la carpeta del volumen; el nombre original solo vive en el registro. Se acepta cualquier tipo hasta 10 MB y la descarga se entrega como adjunto. Descargar o eliminar un documento ajeno responde `403`; uno inexistente o eliminado, `404`.
**Por qué:** el nombre generado impide escribir fuera de la carpeta. No limitar el tipo evita rechazar el archivo con el que se pruebe. `403` deja claro el rechazo que revisa la rúbrica.

### 2026-11-07 · `launchSettings.json` en el historial temprano, sin reescribirlo (RD-10)
El commit `6b7f304` (2 de octubre) versionó `src/API/Properties/launchSettings.json` con un `JWT_SECRET` de desarrollo y una cadena de conexión con autenticación de Windows, sin contraseña. El commit `554480a` lo retiró y lo excluyó con `.gitignore`. Ese `JWT_SECRET` ya no se usa en ningún entorno; ningún commit contiene un `.env`, la clave de la API externa ni las contraseñas actuales.
**Por qué:** reescribir el historial cambiaría los commits de las etiquetas ya evaluadas (`practica-1` a `practica-3`). El secreto expuesto se retiró de uso, que es lo que lo deja sin efecto.

### 2026-11-14 · Frontend en React con TypeScript, como proyecto aparte en `src/Web` (RD-02, RD-06)
Se agrega un frontend web con Vite, React, TypeScript, React Router, TanStack Query, Tailwind CSS y React Hook Form con Zod. Vive en `src/Web`, fuera de la solución de .NET, y solo consume la API: en desarrollo por el proxy de Vite y en Docker por nginx, ambos en el mismo origen, sin CORS. El diseño, las pantallas y los cambios que pide al backend están en `docs/frontend.md`.
**Por qué:** el proyecto debe poder usarse como un sistema completo, no solo por Postman. React con TypeScript se elige para aprender ese lenguaje en vez de Blazor. Ser un proyecto aparte demuestra RD-02 (cambiar la interfaz no toca las reglas) y mantiene RD-06 (la autorización sigue en el servidor). No lo califica ninguna rúbrica, así que se trabaja en ramas propias y cede ante cualquier entrega.

### 2026-11-14 · Enlaces de correo hacia el frontend con `WEB_BASE_URL` opcional y permisos en `GET /api/auth/yo` (RF-CA-07, RF-CA-10, RF-CA-16, RF-GP-05)
Los enlaces de activación y recuperación se generan solo en `UrlBaseAplicacion`. Si existe `WEB_BASE_URL`, abren las pantallas `/activar` y `/restablecer` del frontend, que llaman a la API; si no, apuntan a la API como antes y los `GET` siguen funcionando. `GET /api/auth/yo` agrega `permisos` con los permisos aprobados como texto (`["OperarTaller"]`); al Administrador no se le agregan permisos implícitos: el frontend decide el menú del taller con el rol o el permiso.
**Por qué:** sin el frontend levantado, el enlace del correo debe seguir sirviendo (revisión acumulada y guía del README), por eso la variable es opcional y no está en `.env.example` hasta que el frontend entre en Docker. Los permisos en `yo` evitan que el frontend tenga que provocar un `403` para saber si muestra el taller.

### 2026-11-14 · El bloqueo indica los minutos y se quita al restablecer o cambiar la contraseña; `DebeCambiarPassword` marca el restablecimiento pendiente (RF-CA-11, RF-CA-13, RF-CA-19, RF-CA-22)
El rechazo por bloqueo dice cuántos minutos faltan («Intenta de nuevo en 15 minutos.»), como promete la guía del README para RF-CA-19. Restablecer la contraseña con el enlace del correo o cambiarla con sesión limpia `BloqueadoHastaUtc` además de `IntentosFallidos`. `DebeCambiarPassword` se mantiene como indicador de restablecimiento forzado pendiente, visible en el listado de usuarios del Administrador: ningún flujo lo devuelve en `true` al iniciar sesión, porque el restablecimiento forzado cambia la contraseña por una aleatoria y el enlace del correo lo apaga.
**Por qué:** el bloqueo frena a quien adivina contraseñas; quien usa el enlace demostró que controla el correo, que es una prueba más fuerte. El código ya reiniciaba los intentos al restablecer y olvidaba la fecha de bloqueo, así que el usuario no podía entrar con su contraseña nueva durante 15 minutos. Activar `DebeCambiarPassword` al crear usuarios desde el Administrador cambiaría las peticiones de `API.http` que usa la revisión acumulada, por eso queda para más adelante.

### 2026-11-14 · El catálogo del frontend exige sesión; se descarta el cambio B1 (RF-NEG-06, FN-01)
`GET /api/componentes` sigue respondiendo `401` sin sesión y la pantalla `/catalogo` del frontend lleva al inicio de sesión. La portada invita al visitante a crear una cuenta para ver el catálogo.
**Por qué:** RF-NEG-06 exige que ninguna operación del módulo de negocio se ejecute sin sesión válida, y el catálogo es parte de FN-01. Un catálogo público, como el de una tienda, podría leerse como incumplimiento en la revisión acumulada o el proyecto final. Si el profesor confirma que un catálogo público no rompe RF-NEG-06, basta con `[AllowAnonymous]` en ese endpoint y quitar la ruta protegida en el frontend.

### 2026-11-16 · Validar un armado sin cotizar con `VerificadorCompatibilidad.Evaluar` (FN-01, RD-02, RF-NEG-06)
`VerificadorCompatibilidad.Evaluar` devuelve un diagnóstico completo (faltantes, todos los problemas, consumo y potencia) sin lanzar excepción, y `Validar` lo usa para lanzar el primer error con el mismo mensaje y en el mismo orden que antes. `POST /api/componentes/validar` expone ese diagnóstico más el total, exige sesión como el resto del negocio y no crea órdenes ni reserva existencias. Un armado incompleto se informa en `faltantes`, no como error.
**Por qué:** el armador del frontend necesita avisar mientras el usuario elige piezas sin duplicar la regla de compatibilidad en el navegador (RD-02). Una sola fuente de la regla evita que la validación previa y la cotización digan cosas distintas; una prueba de caracterización fija los mensajes de `Validar` para que la cotización no cambie.

### 2026-11-16 · Diseño visual oscuro a partir de Google Stitch, solo con datos de la API (RD-02, RF-NEG-06)
El frontend usa un solo tema oscuro (azul marino con acento cian), Inter para el texto y JetBrains Mono para cifras y códigos, ambas servidas desde la aplicación. Con sesión, la navegación es un menú lateral que en el teléfono se abre con un botón; sin sesión, una cabecera. Los colores viven solo en el `@theme` de `src/Web/src/index.css`, y `docs/diseno/README.md` explica qué se tomó de Stitch y qué se descartó.
**Por qué:** el usuario eligió el estilo de Stitch y lo revisó afinado en Claude Design. Stitch inventa datos que la API no tiene (telemetría, fotos, elegir rol, rastreo sin sesión); dibujarlos crearía pantallas que el backend no respalda o que contradicen RF-NEG-06, así que se quitaron. Un solo tema evita mantener dos paletas en un trabajo que no se califica; las fuentes propias evitan depender de un servicio externo dentro de Docker.

### 2026-11-16 · Compatibilidad de memoria en la placa y advertencias sin bloqueo (FN-01, RD-02)
La placa base guarda `TipoMemoria` y `RanurasMemoria` (columnas opcionales; las demás categorías las dejan vacías). `VerificadorCompatibilidad` rechaza la RAM de otro tipo y más módulos que ranuras, después de las reglas de socket y antes de la de potencia, y agrega `Advertencias`: hoy solo la fuente con menos del 20 % de margen, que no impide cotizar. Si la placa no tiene datos de memoria, esas reglas no se aplican. La semilla suma Ryzen 5 5600, B550M DS3H y una RAM DDR4 para tener una plataforma que choque con DDR5.
**Por qué:** sin estos datos el sistema aceptaba RAM DDR4 en una placa DDR5. Se agregan solo los atributos que usa una regla, en vez de una ficha técnica completa. Las reglas siguen en un solo servicio de dominio (RD-02); los datos pueden venir después de un importador o de una pantalla del Administrador. El cuello de botella CPU-gráfica no se valida: depende del uso y la resolución, y haría falta un puntaje de rendimiento que el catálogo no tiene; una advertencia inventada confundiría al cliente.

### 2026-11-16 · El Administrador administra el catálogo; los componentes se retiran, no se borran, y la foto se valida por su firma (RF-NEG-01, RD-06, RD-07, RF-DOC-05)
`CatalogoService` crea, edita, retira y reactiva componentes y maneja su foto; solo el Administrador lo usa (`403` al resto). La validación vive en el dominio (`ValidadorComponente`) con un mensaje por regla. La categoría no se puede cambiar. Retirar pone `EstaActivo = false`: el cliente deja de verlo, cotizar o validar con él responde `400`, y las órdenes existentes lo conservan con su precio. La foto acepta JPG, PNG o WebP de hasta 2 MB, reconocidos por los primeros bytes; se copia con ese límite aunque el tamaño declarado sea menor, se guarda con `IAlmacenamientoArchivos` del Core con un nombre generado y la anterior se borra al reemplazarla. `GET /api/componentes/{id}/imagen` exige sesión, responde con `nosniff` y la URL incluye el nombre del archivo para que el navegador no muestre una foto vieja.
**Por qué:** borrar un componente rompería las órdenes que lo referencian y la trazabilidad de FN-05. Cambiar la categoría alteraría el significado de órdenes viejas. Confiar en la extensión o en el `Content-Type` del navegador permitiría subir un HTML o un SVG con script disfrazado de imagen. Reutilizar el almacenamiento del Core evita un segundo volumen y respeta RD-03 (el módulo usa el Core, no al revés). La foto exige sesión como el resto del catálogo (RF-NEG-06); por eso el frontend la descarga con el token.

### 2026-11-19 · Cola con reintentos limitados, reserva atómica y servidor de correo de pruebas (RF-NOT-08 a 13, RD-01, RD-12)
Cada correo guarda `Intentos`, `UltimoError`, `FechaUltimoIntentoUtc` y `ReservadoHastaUtc`, y su estado pasa a `Fallido` al llegar a `CORREO_MAX_INTENTOS` (3 por defecto). Cada pasada cuenta como un intento, también la que envía. Antes de enviar, el procesador reserva el correo con un `UPDATE ... WHERE Estado = 'Pendiente' AND la reserva venció` (`ExecuteUpdateAsync`): solo uno de los dos procesadores (el de la API y el despachador) logra la fila. Si un procesador se cae después de reservar, la reserva vence a los 5 minutos y el correo vuelve a la cola. Control de acceso ya no escribe en `CorreosEnCola`: encola con `IEncoladorCorreos`, que agrega el correo al mismo `DbContext` para que se guarde en el mismo `SaveChanges` que el usuario o el token. `SmtpEmailSender` recibe `ConfiguracionSmtp` por constructor y no se autentica si `SMTP_USER` está vacío. `docker-compose.yml` suma Mailpit (bandeja en `http://localhost:8025`) y el servicio `despachador` (perfil `herramientas`, misma imagen que la API), que se ejecuta con `docker compose run --rm despachador`. `GET /api/correos` es solo para el Administrador y no devuelve el cuerpo.
**Por qué:** sin límite, un correo a un servidor caído se reintentaba para siempre y nadie sabía qué pasó con él. Sin reserva, el procesador de la API y el despachador podían leer el mismo pendiente y enviarlo dos veces. La cola es una tabla interna de Notificaciones (RD-01) y el encolador es su interfaz pública. Con el SMTP de ejemplo, ningún correo llegaba: no se podía comprobar el envío, los duplicados ni el contraste entre envío y fallo sin poner credenciales reales en el repositorio (RD-10); Mailpit no las necesita y apagarlo simula el fallo. El cuerpo se oculta porque lleva enlaces de activación y recuperación de un solo uso. Un correo que se envió pero cuya marca no se pudo guardar se reenviará al vencer la reserva: se prefiere un duplicado raro antes que perder un correo.

### 2026-11-19 · Bandeja interna con preferencia de correo, guardada en la misma operación que la origina (RF-NOT-01 a 07, RD-01, RD-11)
`Notificaciones` guarda cada notificación (`UsuarioId`, `Asunto`, `Mensaje`, `FechaCreacionUtc`, `FechaLecturaUtc`); está leída cuando tiene fecha de lectura, y marcarla otra vez no cambia esa fecha. `PreferenciasNotificacion` guarda solo los usuarios que tocaron su preferencia; sin fila, el correo está activo. Quien origina el evento usa `INotificador`: crea la notificación interna de cada destinatario y, si su correo está activo, encola el correo con el mismo asunto y contenido. Lo agrega al `DbContext` sin guardar, así que la notificación, el correo y el cambio que la provocó se guardan en el mismo `SaveChanges`. `NotificarAdministradoresAsync` toma solo los Administradores activos y omite al solicitante. Marcar la notificación de otro usuario responde `404` con el mismo mensaje que un id inexistente. Las fechas de la bandeja salen siempre marcadas como UTC.
**Por qué:** guardar en el mismo `SaveChanges` evita una solicitud sin aviso o un aviso de una solicitud que no se guardó: si la transición se rechaza, no se registra nada. La preferencia vive en Notificaciones y no en `Usuario` para que Control de acceso no conozca los canales (RD-01). Los correos de activación y recuperación siguen por `IEncoladorCorreos` y no por `INotificador`: son de seguridad, un usuario sin activar no tiene sesión para verlos en la bandeja y apagar el correo no debe impedir recuperar la cuenta. Un `403` confirmaría que el id existe. La fecha de lectura salía con `Z` al marcarla y sin ella al leerla de SQL Server; marcarla como UTC hace que repetir la petición devuelva exactamente el mismo valor (ver «Fechas leídas de la base sin `Z`» en Pendientes, que sigue abierto para el resto de la API).

### 2026-11-19 · El módulo notifica después de guardar la transición (RF-NOT-03, RF-NEG-07, RD-03)
`OrdenesService` recibe `INotificador` del Core. Al pasar la orden a `EnPruebas` o `Entregada`, primero guarda la transición en `PCBuilderOpsDbContext` y luego llama a `NotificarYGuardarAsync`, que crea la notificación del cliente, encola su correo si lo tiene activo y guarda en `AppDbContext`. Si la transición se rechaza (prohibida, sin pruebas aprobadas o sin permiso de taller), la excepción sale antes de notificar. Cotizar e iniciar el armado no notifican.
**Por qué:** el módulo y el Core usan contextos distintos sobre la misma base, así que no comparten un `SaveChanges`. Unirlos en una transacción exigiría compartir la conexión o una transacción distribuida, que SQL Server en Linux no admite. Notificar después de guardar garantiza lo que pide CA-NOT-05: nunca hay aviso de un cambio que no ocurrió. El caso contrario, un cambio guardado cuyo aviso falla porque la base cayó entre los dos guardados, se acepta como riesgo menor. El módulo usa la interfaz pública del Core y el Core sigue sin conocer el módulo (RD-03).

### 2026-11-19 · Reportes agregados en SQL, con el rango obligatorio y el alcance sacado de la sesión (RF-REP-01 a 05, RF-NEG-08, RD-03, RD-06)
El reporte del Core (`ReportesService`) agrupa `SolicitudesPermiso` por año, mes y estado. El del negocio (`ReporteFabricantesService`, en el módulo) une detalles, órdenes y componentes, agrupa por fabricante y suma cantidades y cantidad × precio unitario del detalle, con `COUNT(DISTINCT)` de órdenes. Los dos ejecutan el `GROUP BY` en la base; en memoria solo se da formato al período y se arman las filas ya agregadas. `RangoFechas` vive en el Core y lo usan los dos: `desde` y `hasta` son obligatorios en `yyyy-MM-dd`, en UTC, e incluyen el día completo de `hasta` (`< hasta + 1 día`). El controlador decide el alcance con el rol de la sesión: `null` para el Administrador y el id del token para el Estándar. No existe ningún parámetro de usuario en la URL.
**Por qué:** agrupar en la base es lo que pide RF-REP-03 y escala con el volumen; cargar los registros para contarlos en C# no lo haría. Un rango obligatorio evita reportes sin límite y hace explícito qué período se mira. Sacar el alcance de la sesión, y no de un parámetro, hace imposible que un Estándar pida datos de otro (RD-06). El valor usa el precio guardado en el detalle porque es lo que se cotizó; el del catálogo puede cambiar después. Una solicitud aprobada se reporta como `Aplicada`, su estado real, porque aprobar otorga el permiso en la misma operación (RF-GP-05). El tiempo promedio de ensamble por técnico queda para la Auditoría, que guardará la fecha de cada transición.
### 2026-11-26 · Concurrencia y unicidad garantizadas por la base, rango inclusivo y fechas UTC en un solo lugar (Asignación 3, Hallazgos 1 a 4; RF-NOT-01, 02, 07, RF-REP-05, RD-07, RD-11)
- `SolicitudPermiso` y `OrdenEnsamble` llevan un token de concurrencia `Version`, un `Guid` que cambia en cada transición. Una resolución o transición que leyó la fila antes de que otra la cambiara recibe `409`, y no guarda ni notifica nada (Hallazgo 1).
- Un índice único filtrado garantiza una sola solicitud pendiente por usuario y permiso. La preferencia de correo maneja el choque de su clave actualizando la fila existente (Hallazgo 2).
- `RangoFechas` compara con el último instante del día de `hasta` en vez de sumar un día (Hallazgo 3).
- `ConvencionFechasUtc` marca como UTC toda fecha de los dos contextos (Hallazgo 4).

**Por qué:**
- Las comprobaciones en memoria (leer, validar, guardar) dejan pasar dos peticiones simultáneas. Solo la base puede decidir cuál llega primero.
- Se eligió un `Guid` y no `rowversion` porque SQLite, que usan las pruebas, no genera `rowversion`. Con un `Guid` que asigna el dominio, la misma regla funciona en SQL Server y en las pruebas.
- El índice filtrado deja volver a solicitar un permiso tras un rechazo.
- Sumar un día a la fecha del usuario se desborda con `9999-12-31`; comparar con el último instante del día no.
- Corregir las fechas en cada servicio dejaba otras piezas sin corregir. Una convención del modelo cubre también las propiedades que se agreguen después.
### 2026-11-27 · Historial de auditoría escrito en la misma operación, con valores JSON e inmutable en cuatro capas (RF-AUD-01 a 07, RD-03, RD-06, RD-09, RD-11)
- **Cuándo se escribe:** `IAuditor` agrega el `RegistroAuditoria` al mismo `AppDbContext` de la operación, sin guardar, y se guarda en el mismo `SaveChanges` que el cambio. No hay cambio sin registro ni registro sin cambio, y una operación rechazada (`400`, `403`, `409`, o la perdedora de una resolución simultánea, Hallazgo 1 de la Asignación 3) no deja nada.
- **Formato de los valores:** el anterior y el nuevo son objetos JSON con solo los campos que cambian. En una creación, el anterior es `{"estado":"NoExistia"}`. Un cambio que no cambia nada (el mismo rol, activar a un usuario activo) no se registra.
- **Entidades como texto:** la entidad y su id se guardan como texto, así el Core no conoce tipos del módulo (RD-03), y las entidades válidas para filtrar se pasan por constructor (`EntidadesAuditables`).
- **Restablecimientos:** `TokenRecuperacion.IniciadoPorAdministrador` recuerda quién pidió el código, y el restablecimiento forzado recibe el Administrador que lo hizo.
- **Inmutabilidad:**
  - interfaces que solo registran y consultan;
  - la entidad sin setters públicos;
  - `AppDbContext` rechaza guardar un registro modificado o borrado;
  - el disparador `TR_RegistrosAuditoria_Inmutable` de SQL Server rechaza `UPDATE` y `DELETE` (declarado con `HasTrigger` para que EF no use `OUTPUT`).
- **Consulta:** solo el Administrador, con el atributo del controlador y una segunda comprobación en el servicio. El rango de fechas reutiliza `RangoFechas` (Hallazgo 3).
- **Pruebas:** el proyecto `tests/API.Tests` revisa por reflexión la superficie HTTP del controlador sin levantar la aplicación.

**Por qué:**
- Escribir el registro en un paso aparte dejaría ventanas en que el cambio se guarda sin su registro, o al revés.
- Guardar solo lo que cambió hace el registro legible y evita copiar datos sensibles de la entidad completa.
- Cada capa de inmutabilidad cubre una vía distinta: la API, el código de la aplicación y quien entre directo a la base. RF-AUD-06 pide que no exista ninguna operación de edición, ni oculta.
- La comprobación del rol en el servicio protege la consulta aunque otro controlador la use sin el atributo.

### 2026-11-28 · Historial de la orden y una sola transacción entre el contexto del Core y el del módulo (RF-AUD-01, RF-NEG-08, RF-NOT-03, RD-03, RD-04)
- **Historial de la orden:** la tabla `TransicionesOrden` del módulo guarda cada cambio de estado con el estado anterior y el nuevo, quién lo hizo, la fecha y los segundos que la orden estuvo en el estado anterior. Cotizar crea la primera entrada. Las entradas nacen en `OrdenEnsamble.TransicionarA`, el mismo método que valida la transición (RD-04). El índice único `UX_TransicionesOrden_UnaPorEstado` impide dos entradas de una orden hacia el mismo estado (Hallazgo 2 de la Asignación 3).
- **Auditoría de las transiciones:** iniciar el armado, pasar a pruebas y entregar se auditan con la entidad `OrdenEnsamble` y las acciones `ArmadoIniciado`, `OrdenEnPruebas` y `OrdenEntregada`. El módulo declara sus nombres en `AuditoriaOrden`, y la API los une a los del Core en `EntidadesAuditables`.
- **Una sola operación:** el Core ofrece `IOperacionCompartida.EjecutarAsync(DbContext, cambio)`.
  - abre la transacción en `AppDbContext` y hace que el otro contexto la use;
  - ejecuta el cambio, que guarda en ese contexto;
  - guarda lo que quedó registrado en el Core (auditoría, notificación, correo en cola) y confirma.
  
  Si algo falla, se deshace todo. La API crea una `SqlConnection` por petición y la comparte entre los dos contextos. Si el contexto no comparte la conexión del Core, la operación se rechaza antes de guardar (`ConexionNoCompartidaException`), en vez de guardar a medias.
- **Notificaciones de la orden:** ahora se guardan dentro de esa misma operación. Esto reemplaza lo de la decisión del 2026-11-19, donde la transición se guardaba primero y la notificación después, con su propio `SaveChanges`, y quita `INotificador.NotificarYGuardarAsync`, que ya no usa nadie.
- **Reporte de tiempo de ensamble:** `GET /api/reportes/tiempo-ensamble` promedia, por técnico asignado, los segundos que cada orden estuvo en `EnArmado`, contando cada orden en el día en que pasó a `EnPruebas`. El alcance es el de los otros reportes: el Administrador ve todo y un Estándar solo su fila.
- **Órdenes anteriores:** la migración `AgregarHistorialOrden` crea la entrada de creación de cada orden existente. No inventa las demás transiciones, así que una orden cuyo armado empezó antes de la migración no entra en el reporte.

**Por qué:**
- La auditoría exige guardar el registro en la misma operación que el cambio. Con dos contextos y dos conexiones eso no es posible sin una transacción distribuida, que .NET no admite en el contenedor Linux. Con una conexión compartida, una transacción local basta.
- Que la operación reciba un `DbContext` cualquiera mantiene RD-03: el Core no conoce el contexto ni los tipos del módulo.
- Guardar la duración en la propia entrada deja que la base agregue con `SUM`, `MIN` y `MAX` sin funciones de fecha propias de SQL Server, así la misma consulta corre en SQLite en las pruebas.
- El historial es un dato del negocio, que el cliente consulta y que alimenta un reporte. La auditoría es el registro inmutable del Core de quién hizo qué. Por eso son dos tablas: una no reemplaza a la otra.

### 2026-11-29 · Pruebas de Control de acceso y validador de sesión en el Core (RF-CA-01 a RF-CA-22, RD-12)
- **Validador de sesión:** lo que `OnTokenValidated` comprobaba dentro de `Program.cs` (sesión existente, no revocada, no vencida y usuario activo) pasa a `ValidadorSesion` en el Core, con los mismos mensajes y el mismo orden. `Program.cs` solo lo llama.
- **Registro y creación de usuarios simultáneos:** `AuthService.RegistrarAsync` y `UsuarioAdminService.CrearAsync` guardan con un solo `SaveChanges`, sin la transacción explícita que lo envolvía, y si el índice único del correo rechaza el guardado responden como un correo repetido.
- **Correo con espacios alrededor:** `InputValidator.ValidarCorreo` revisa el formato sin los espacios de los extremos, que los servicios ya quitaban antes de guardar.
- **Páginas extremas:** el listado de usuarios y la consulta de auditoría devuelven una página vacía cuando empieza después del último registro, sin calcular `(pagina - 1) * tamanoPagina` en un `int`.

**Por qué:**
- RD-12 pide probar cada componente sin levantar la API. Con la validación dentro de `Program.cs`, la revocación de sesiones (RF-CA-12, RF-CA-18, RF-CA-20) solo se podía comprobar a mano.
- Un solo `SaveChanges` ya es atómico, y así el choque del índice único llega al servicio como en Gestión de permisos (Hallazgo 2 de la Asignación 3). Antes, tres registros del mismo correo a la vez respondían `201`, `500` y `500` contra SQL Server.
- Los espacios: el registro rechazaba `" ana@correo.com "` con «El formato del correo no es válido.» aunque el servicio estaba escrito para recortarlo.
- Las páginas: con `pagina=2147483647` la multiplicación se desbordaba a un número negativo y SQL Server respondía `500` (Hallazgo 3). SQLite acepta un `OFFSET` negativo, por eso las pruebas comprueban que la página llegue vacía.

### 2026-11-29 · La sesión vence con su token (RF-CA-03, RF-CA-18)
- `JwtService.GenerarToken` devuelve `TokenEmitido`: el token y el vencimiento que firmó en él (`exp`). `AuthService.LoginAsync` guarda la sesión con ese mismo instante y lo devuelve en `expiracionUtc`.

**Por qué:**
- La sesión vencía siempre a la hora, fija en el código, y el token según `JWT_EXPIRACION_MINUTOS`. Como la API exige las dos, la sesión duraba lo que venciera primero: por encima de 60 minutos la variable no tenía efecto, y por debajo el inicio de sesión informaba un vencimiento falso.
- Tomar el vencimiento del propio token deja un solo lugar que decide la duración y evita diferencias de fracciones de segundo entre los dos.

## Pendientes

- ~~**Fechas leídas de la base sin `Z` (RD-11).**~~ Resuelto en la Asignación 3 (Hallazgo 4): `ConvencionFechasUtc` marca como UTC toda fecha que leen `AppDbContext` y `PCBuilderOpsDbContext`.
