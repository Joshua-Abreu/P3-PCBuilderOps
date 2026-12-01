# Máquina de Estados - Órdenes de Ensamble

## Flujo de Estados

```
Cotizada (1) → EnArmado (2) → EnPruebas (3) → Entregada (4)
```

## Transiciones Permitidas

| Estado Origen | Estado Destino | Quién la ejecuta | Condición / Regla |
|---------------|----------------|------------------|-------------------|
| Cotizada (1) | EnArmado (2) | Administrador | El técnico indicado tiene el permiso `OperarTaller`. |
| EnArmado (2) | EnPruebas (3) | Estándar con `OperarTaller`, o Administrador | Ensamble físico terminado. |
| EnPruebas (3) | Entregada (4) | Estándar con `OperarTaller`, o Administrador | Existe al menos una prueba de rendimiento y la más reciente está aprobada. |

Al pasar a `EnArmado` se asigna el técnico y se reserva el stock; si no alcanza, la operación se rechaza y nada cambia.

## Transiciones Prohibidas

Intentar cualquiera de estas transiciones se rechaza con `409 Conflict` y el estado no cambia.

| Estado Origen | Estado Destino | Motivo |
|---------------|----------------|--------|
| Cotizada (1) | Entregada (4) | **Prohibida explícitamente:** una orden no se entrega sin armarse ni probarse. |
| Cotizada (1) | EnPruebas (3) | No se prueba lo que no se ha armado. |
| Cotizada (1) | Cotizada (1) | No es un cambio de estado. |
| EnArmado (2) | Cotizada (1) | El flujo no retrocede. |
| EnArmado (2) | EnArmado (2) | No es un cambio de estado. |
| EnArmado (2) | Entregada (4) | No se entrega sin pruebas. |
| EnPruebas (3) | Cotizada (1) | El flujo no retrocede. |
| EnPruebas (3) | EnArmado (2) | El flujo no retrocede; una corrección se resuelve registrando otra prueba. |
| EnPruebas (3) | EnPruebas (3) | No es un cambio de estado. |
| Entregada (4) | Cotizada (1) | Estado terminal. |
| Entregada (4) | EnArmado (2) | Estado terminal. |
| Entregada (4) | EnPruebas (3) | Estado terminal. |
| Entregada (4) | Entregada (4) | Estado terminal. |

## Estado Terminal

**Entregada (4)** es el estado terminal. Ninguna transición parte de él.

## Prueba Reprobada

Una prueba reprobada no cambia el estado: la orden sigue en `EnPruebas`, el técnico corrige y registra otra prueba. La entrega depende de la prueba más reciente; las anteriores se conservan como historial.

## Historial de estados

Cada transición permitida agrega una entrada al historial de la orden con el estado anterior, el nuevo, quién la hizo y cuándo. Cotizar abre el historial con una primera entrada sin estado anterior. Una transición rechazada no deja entrada.

| Transición | Entrada en el historial |
|------------|-------------------------|
| Cotizar | `null` → `Cotizada` |
| Iniciar el armado | `Cotizada` → `EnArmado` |
| Pasar a pruebas | `EnArmado` → `EnPruebas` |
| Entregar | `EnPruebas` → `Entregada` |

La base guarda además cuánto tiempo estuvo la orden en el estado anterior; con ese dato se calcula el reporte de tiempo de ensamble. El índice único `UX_TransicionesOrden_UnaPorEstado` impide dos entradas de la misma orden hacia el mismo estado. El cliente ve el historial en el detalle de su orden y el taller en `GET /api/taller/ordenes/{id}` (ver [Historial de la orden](../README.md#historial-de-la-orden) en el README).

## Auditoría de las transiciones

Cada transición permitida, salvo cotizar, deja un registro en la auditoría del Core (RF-AUD-01) con `entidad` = `OrdenEnsamble`:

| Transición | Acción | Quién queda registrado | Valor anterior → valor nuevo |
|------------|--------|------------------------|------------------------------|
| `Cotizada` → `EnArmado` | `ArmadoIniciado` | El Administrador | `{"estado":"Cotizada","tecnicoAsignadoId":null}` → `{"estado":"EnArmado","tecnicoAsignadoId":...}` |
| `EnArmado` → `EnPruebas` | `OrdenEnPruebas` | El técnico o el Administrador | `{"estado":"EnArmado"}` → `{"estado":"EnPruebas"}` |
| `EnPruebas` → `Entregada` | `OrdenEntregada` | El técnico o el Administrador | `{"estado":"EnPruebas"}` → `{"estado":"Entregada"}` |

El estado, su entrada en el historial, su registro de auditoría y, al pasar a `EnPruebas` o `Entregada`, la notificación y el correo del cliente se guardan en una sola operación: si cualquiera falla, no se guarda nada. La orden vive en el contexto de datos del módulo y la auditoría en el del Core; `IOperacionCompartida` los guarda en la misma transacción sin que el Core conozca el módulo (RD-03). Lo comprueban `PasarAPruebas_GuardaEstadoHistorialAuditoriaYAvisoJuntos` y `TransicionesRechazadas_NoDejanHistorialAuditoriaNiAviso`.

## Dos transiciones a la vez

`OrdenEnsamble` lleva un token de concurrencia (`Version`) que cambia en cada transición (Hallazgo 1 de la Asignación 3). Si dos peticiones leen la misma orden y la mueven a la vez, por ejemplo dos técnicos que pulsan «Pasar a pruebas», la base acepta la primera y rechaza la segunda:

- La segunda recibe `409 Conflict` con el mismo mensaje que una transición prohibida, calculado con el estado ya guardado: «La orden está EnPruebas y no puede pasar a EnPruebas.».
- De la segunda no se guarda historial, auditoría ni notificación: el cliente recibe un solo aviso.

Lo comprueba `PasarAPruebasDosVecesALaVez_LaSegundaSeRechazaYElClienteRecibeUnSoloAviso`.

## Implementación

`MaquinaEstadosOrdenEnsamble`, en `src/Modules/PCBuilderOps/Domain/`, declara los estados permitidos en una sola tabla y es el único punto que resuelve las transiciones (RD-04). Es independiente de la máquina de Gestión de permisos (RF-NEG-09).
