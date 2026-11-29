# Criterios de aceptación — Pruebas automatizadas de Control de acceso

Requisitos que cubre: la Pieza 1 del Core (`RF-CA-01` a `RF-CA-22`, sección 3 de `docs/requisitos/core.md`) con RD-02, RD-05, RD-06, RD-07, RD-11 y RD-12, y las reglas de la sección 12 de `AGENTS.md`. Cierra la desviación anotada en la sección 0 de `AGENTS.md`: Control de acceso solo tenía pruebas para los enlaces de correo y el bloqueo por intentos (RD-12).

Se escriben antes de las pruebas. Cada criterio tiene al menos una prueba en `tests/Core.Tests/Auth` que cita su ID. Si un criterio falla con el código actual, se corrige el código en un commit propio con su prueba de regresión; nunca se ajusta el criterio al código (sección 10 de `AGENTS.md`).

## 0. Cómo se comprueban

- `dotnet test P3-PCBuilderOps.slnx`, sin variables de entorno ni SQL Server: SQLite en memoria con el `AppDbContext` real (`tests/Core.Tests/Soporte/BaseDeDatosEnMemoria.cs`).
- Los servicios se crean con sus dependencias por constructor (RD-12). El hash usa un sustituto rápido salvo en CA-ACC-02, que usa BCrypt real.
- Dos peticiones simultáneas se simulan con `AccionAntesDeGuardar`, igual que en Gestión de permisos.

Formato: **Dado** · **Cuando** · **Entonces**.

## 1. Registro y activación

| ID | Requisito | Dado · Cuando · Entonces |
|----|-----------|--------------------------|
| CA-ACC-01 | RF-CA-01, RF-CA-15 | Un correo nuevo · se registra con espacios y mayúsculas · queda un usuario `Estandar`, inactivo, con el correo en minúsculas y sin espacios, y un correo de activación en la cola. |
| CA-ACC-02 | RF-CA-02, RD-05 | Dos usuarios con la misma contraseña · se calculan sus hashes con BCrypt · ninguno contiene la contraseña, son distintos y cada uno verifica la contraseña correcta y rechaza otra. |
| CA-ACC-03 | RF-CA-01 | Un correo ya registrado · se registra otra vez, también con otras mayúsculas · se rechaza con «El correo ya está registrado.» y no se crea otro usuario ni otro correo. |
| CA-ACC-04 | RF-CA-01, Hallazgo 2 | Dos registros del mismo correo a la vez · el segundo guarda después del primero · el segundo recibe el mismo rechazo que CA-ACC-03 (no un error sin manejar) y queda un solo usuario. |
| CA-ACC-05 | RF-CA-14, RD-07 | Contraseña de menos de 8 caracteres, sin letras o sin números; correo vacío o mal formado; nombre vacío, de 1 carácter o de 101 · se registra · `ValidacionException` con su mensaje y no se crea nada. Los límites válidos (8 caracteres, nombre de 2 y de 100) se aceptan. |
| CA-ACC-06 | RF-CA-15 | Un usuario registrado sin activar · inicia sesión con la contraseña correcta · se rechaza con «La cuenta no está activa.» |
| CA-ACC-07 | RF-CA-16 | El enlace del correo de activación · se usa · la cuenta queda activa, el enlace queda usado y el inicio de sesión funciona. El enlace del correo es absoluto y lleva el mismo código guardado. |
| CA-ACC-08 | RF-CA-16 | Un enlace ya usado, uno vencido, uno inexistente o uno vacío · se usa · se rechaza con su mensaje; el vencido no activa la cuenta. |
| CA-ACC-09 | RF-CA-17 | Un correo inexistente, uno ya activo y uno pendiente · se pide el reenvío · ninguno falla; solo el pendiente recibe un correo nuevo, su enlace anterior deja de servir y el nuevo activa la cuenta. |

## 2. Sesión

| ID | Requisito | Dado · Cuando · Entonces |
|----|-----------|--------------------------|
| CA-ACC-10 | RF-CA-03, RF-CA-07 | Un usuario activo · inicia sesión · recibe un JWT válido con su identificador, correo y rol, cuyo `jti` es el identificador de una sesión guardada, no revocada y con vencimiento futuro. |
| CA-ACC-11 | RF-CA-03 | Un correo inexistente y uno existente con contraseña incorrecta · se inicia sesión · los dos rechazos tienen el mismo mensaje, «Credenciales incorrectas.» |
| CA-ACC-12 | RF-CA-18 | Una sesión abierta · se cierra · queda revocada con su fecha; cerrar otra vez o con un token desconocido no falla. |
| CA-ACC-13 | RF-CA-12, RF-CA-18, RF-CA-20, sección 9 de `AGENTS.md` | El validador de sesión de la API · recibe una sesión vigente, una revocada, una vencida, una de un usuario desactivado, una inexistente o un `jti` ausente · solo acepta la vigente. |
| CA-ACC-29 | RF-CA-03, RF-CA-18 | `JWT_EXPIRACION_MINUTOS` en 30, 60 o 120 · se inicia sesión · el token, la sesión guardada y el `expiracionUtc` de la respuesta vencen en el mismo instante; con 120, la sesión sigue vigente pasada la primera hora y deja de servir al vencer. |
| CA-ACC-14 | RF-CA-07 | Un usuario existente y uno inexistente · se consulta por identificador · el existente devuelve nombre, correo y rol; el inexistente, nada. |

## 3. Contraseñas

| ID | Requisito | Dado · Cuando · Entonces |
|----|-----------|--------------------------|
| CA-ACC-15 | RF-CA-09 | Un correo inexistente, uno de una cuenta inactiva y uno vacío · se pide la recuperación · ninguno falla ni encola correo. |
| CA-ACC-16 | RF-CA-10 | Un usuario activo · pide la recuperación · se encola un correo con enlace absoluto cuyo código vence en 2 horas y se puede validar. |
| CA-ACC-17 | RF-CA-11, RF-CA-12 | Un código de recuperación vigente y una sesión abierta · se restablece la contraseña · la anterior deja de servir, la nueva sí, el código queda usado y la sesión, revocada. |
| CA-ACC-18 | RF-CA-10 | Un código usado, uno vencido o uno inexistente · se valida o se usa · se rechaza con su mensaje y la contraseña no cambia. |
| CA-ACC-19 | RF-CA-11, RF-CA-14 | Un código vigente · se restablece con una contraseña que no cumple la política · se rechaza y el código sigue sirviendo. |
| CA-ACC-20 | RF-CA-13 | Un usuario con sesión y un código de recuperación pendiente · el Administrador fuerza el restablecimiento · la contraseña anterior deja de servir, la sesión se revoca, el código anterior se invalida, se encola un correo con uno nuevo y el usuario queda marcado para cambiar la contraseña. |
| CA-ACC-21 | RF-CA-22, RF-CA-12 | Un usuario con sesión · cambia su contraseña con la actual incorrecta · se rechaza y nada cambia; con la correcta y una nueva válida · la nueva sirve y las sesiones se revocan; con una nueva que no cumple la política · se rechaza. |

## 4. Roles y administración de usuarios

| ID | Requisito | Dado · Cuando · Entonces |
|----|-----------|--------------------------|
| CA-ACC-22 | RF-CA-04, RF-CA-21 | Usuarios de los dos roles, activos e inactivos · el Administrador lista · ve la página pedida ordenada por correo, con el total, filtrada por rol y estado; el tamaño de página se limita a 100 y la respuesta no trae hashes ni códigos. |
| CA-ACC-23 | RF-CA-01, RF-CA-14 | El Administrador · crea un usuario activado · queda activo y sin correo de activación; sin activar · queda inactivo con su correo; con un correo repetido · se rechaza. |
| CA-ACC-24 | RF-CA-01, Hallazgo 2 | Dos creaciones del mismo correo a la vez · la segunda guarda después · recibe el mismo rechazo que un correo repetido y queda un solo usuario. |
| CA-ACC-25 | RF-CA-08 | Un usuario `Estandar` · el Administrador le cambia el rol · queda `Administrador`; el único Administrador activo no puede quitarse su propio rol; un usuario inexistente se rechaza. |
| CA-ACC-26 | RF-CA-20 | Un usuario con sesión · el Administrador lo desactiva · queda inactivo, su sesión se revoca y no puede iniciar sesión; al reactivarlo vuelve a entrar. El Administrador no puede desactivarse a sí mismo. |
| CA-ACC-27 | RF-CA-06, RD-06 | Los controladores de usuarios y de solicitudes pendientes · se revisan sus atributos · toda acción exige el rol `Administrador`; los de sesión propia exigen sesión. |
| CA-ACC-28 | RF-CA-04 | Una base sin Administrador · arranca con `ADMIN_*` · se crea un Administrador activo; si ya existe uno, no se toca; sin configuración, no se crea nada. |

## 5. Lo que encontraron las pruebas

Comprobado contra SQL Server con `main` antes de corregir. Cada defecto se corrigió en su causa, con su prueba de regresión.

| Criterio | Antes | Corrección |
|----------|-------|------------|
| CA-ACC-04 y CA-ACC-24 | Tres registros simultáneos del mismo correo respondían `201`, `500` y `500`: el índice único rechazaba el guardado, pero nadie atrapaba el choque. | Un solo `SaveChanges` (ya es atómico) y, si el índice lo rechaza, el mismo mensaje que un correo repetido. |
| CA-ACC-01 | `" Ana@Prueba.com "` se rechazaba con «El formato del correo no es válido.», aunque el servicio estaba escrito para recortar los espacios. | `InputValidator.ValidarCorreo` revisa el formato sin los espacios de los extremos. |
| CA-ACC-22 (y CA-AUD-14) | `GET /api/usuarios?pagina=2147483647` y `GET /api/auditoria?pagina=2147483647` respondían `500`: `(pagina - 1) * tamanoPagina` se desbordaba a un número negativo (Hallazgo 3). | Si la página empieza después del último registro, se devuelve vacía sin consultar. |
| CA-ACC-29 | La sesión guardada vencía siempre a la hora, sin importar `JWT_EXPIRACION_MINUTOS`. Con 120, la API rechazaba el token a los 60 minutos; con 30, el inicio de sesión respondía un `expiracionUtc` de 60 minutos aunque el token vencía a los 30. Encontrado después de fusionar las demás pruebas. | `JwtService.GenerarToken` devuelve el vencimiento que firmó en el token (`TokenEmitido`) y la sesión se guarda con ese mismo instante. |
| CA-ACC-13 | La validación de la sesión estaba dentro de `Program.cs` y no se podía probar sin la API (RD-12). | `ValidadorSesion` en el Core, con los mismos mensajes; `Program.cs` solo lo llama. |
