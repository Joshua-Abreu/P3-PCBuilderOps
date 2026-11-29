import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router'
import { Cargando } from './componentes/Cargando'
import { Plantilla } from './componentes/Plantilla'
import { Inicio } from './paginas/Inicio'
import { NoEncontrada } from './paginas/NoEncontrada'
import { PaginaError } from './paginas/PaginaError'
import { RutaProtegida, SoloVisitantes } from './sesion/RutaProtegida'

const pagina =
  <M,>(importar: () => Promise<M>, elegir: (modulo: M) => ComponentType) =>
  async () => ({ Component: elegir(await importar()) })

export const enrutador = createBrowserRouter([
  {
    path: '/',
    element: <Plantilla />,
    errorElement: <PaginaError />,
    hydrateFallbackElement: <Cargando />,
    children: [
      { index: true, element: <Inicio /> },
      {
        path: 'activar',
        lazy: pagina(
          () => import('./paginas/Activar'),
          (m) => m.Activar,
        ),
      },
      {
        path: 'restablecer',
        lazy: pagina(
          () => import('./paginas/Restablecer'),
          (m) => m.Restablecer,
        ),
      },
      {
        element: <SoloVisitantes />,
        children: [
          {
            path: 'login',
            lazy: pagina(
              () => import('./paginas/Login'),
              (m) => m.Login,
            ),
          },
          {
            path: 'registro',
            lazy: pagina(
              () => import('./paginas/Registro'),
              (m) => m.Registro,
            ),
          },
          {
            path: 'reenviar-activacion',
            lazy: pagina(
              () => import('./paginas/Recuperacion'),
              (m) => m.ReenviarActivacion,
            ),
          },
          {
            path: 'olvide-password',
            lazy: pagina(
              () => import('./paginas/Recuperacion'),
              (m) => m.OlvidePassword,
            ),
          },
        ],
      },
      {
        element: <RutaProtegida />,
        children: [
          {
            path: 'cuenta',
            lazy: pagina(
              () => import('./paginas/Cuenta'),
              (m) => m.Cuenta,
            ),
          },
          {
            path: 'catalogo',
            lazy: pagina(
              () => import('./paginas/Catalogo'),
              (m) => m.Catalogo,
            ),
          },
          {
            path: 'documentos',
            lazy: pagina(
              () => import('./paginas/Documentos'),
              (m) => m.Documentos,
            ),
          },
          {
            path: 'notificaciones',
            lazy: pagina(
              () => import('./paginas/Notificaciones'),
              (m) => m.Notificaciones,
            ),
          },
          {
            path: 'reportes',
            lazy: pagina(
              () => import('./paginas/Reportes'),
              (m) => m.Reportes,
            ),
          },
        ],
      },
      {
        element: <RutaProtegida requisito="cliente" />,
        children: [
          {
            path: 'armar',
            lazy: pagina(
              () => import('./paginas/Armar'),
              (m) => m.Armar,
            ),
          },
          {
            path: 'mis-ordenes',
            lazy: pagina(
              () => import('./paginas/MisOrdenes'),
              (m) => m.MisOrdenes,
            ),
          },
          {
            path: 'mis-ordenes/:id',
            lazy: pagina(
              () => import('./paginas/DetalleOrden'),
              (m) => m.DetalleOrden,
            ),
          },
          {
            path: 'solicitudes',
            lazy: pagina(
              () => import('./paginas/Solicitudes'),
              (m) => m.Solicitudes,
            ),
          },
        ],
      },
      {
        element: <RutaProtegida requisito="taller" />,
        children: [
          {
            path: 'taller',
            lazy: pagina(
              () => import('./paginas/Taller'),
              (m) => m.Taller,
            ),
          },
          {
            path: 'taller/:id',
            lazy: pagina(
              () => import('./paginas/OrdenTaller'),
              (m) => m.OrdenTaller,
            ),
          },
        ],
      },
      {
        element: <RutaProtegida requisito="administrador" />,
        children: [
          {
            path: 'admin',
            lazy: pagina(
              () => import('./paginas/PanelAdministracion'),
              (m) => m.PanelAdministracion,
            ),
          },
          {
            path: 'admin/solicitudes',
            lazy: pagina(
              () => import('./paginas/SolicitudesPendientes'),
              (m) => m.SolicitudesPendientes,
            ),
          },
          {
            path: 'admin/usuarios',
            lazy: pagina(
              () => import('./paginas/Usuarios'),
              (m) => m.Usuarios,
            ),
          },
          {
            path: 'admin/asignar',
            lazy: pagina(
              () => import('./paginas/AsignarTecnicos'),
              (m) => m.AsignarTecnicos,
            ),
          },
          {
            path: 'admin/catalogo',
            lazy: pagina(
              () => import('./paginas/AdministrarCatalogo'),
              (m) => m.AdministrarCatalogo,
            ),
          },
          {
            path: 'admin/auditoria',
            lazy: pagina(
              () => import('./paginas/Auditoria'),
              (m) => m.Auditoria,
            ),
          },
        ],
      },
      { path: '*', element: <NoEncontrada /> },
    ],
  },
])
