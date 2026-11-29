using Core.Auth.Domain;
using Core.Permisos.Domain;
using Core.Tests.Soporte;
using Microsoft.EntityFrameworkCore;

namespace Core.Tests.Permisos;

// RF-GP-05, FN-02 · cambio B6 de docs/frontend.md: la lista de técnicos para asignar órdenes
public sealed class TitularesPermisoTests : IDisposable
{
    private static readonly DateTime Momento = new(2026, 11, 28, 10, 0, 0, DateTimeKind.Utc);

    private readonly BaseDeDatosEnMemoria _baseDeDatos = new();
    private readonly RelojFijo _reloj = new(Momento);
    private readonly Guid _administradorId;

    public TitularesPermisoTests()
    {
        _administradorId = _baseDeDatos.CrearUsuario(RolUsuario.Administrador, "Administradora");
    }

    public void Dispose() => _baseDeDatos.Dispose();

    private async Task<Guid> ConPermisoAsync(string nombre)
    {
        var usuarioId = _baseDeDatos.CrearUsuario(RolUsuario.Estandar, nombre);
        var solicitud = await Servicios.GestionPermisos(_baseDeDatos.NuevoContexto(), _reloj).CrearAsync(usuarioId, TipoPermiso.OperarTaller);
        await Servicios.GestionPermisos(_baseDeDatos.NuevoContexto(), _reloj).AprobarAsync(solicitud.Id, _administradorId);
        return usuarioId;
    }

    // RF-GP-05
    [Fact]
    public async Task ListarTitulares_TraeSoloQuienesTienenElPermisoOrdenadosPorNombre()
    {
        // Preparar
        var luis = await ConPermisoAsync("Luis Peña");
        var ana = await ConPermisoAsync("Ana Gómez");
        var pendiente = _baseDeDatos.CrearUsuario(RolUsuario.Estandar, "Pedro Pendiente");
        await Servicios.GestionPermisos(_baseDeDatos.NuevoContexto(), _reloj).CrearAsync(pendiente, TipoPermiso.OperarTaller);
        var rechazado = _baseDeDatos.CrearUsuario(RolUsuario.Estandar, "Rita Rechazada");
        var solicitud = await Servicios.GestionPermisos(_baseDeDatos.NuevoContexto(), _reloj).CrearAsync(rechazado, TipoPermiso.OperarTaller);
        await Servicios.GestionPermisos(_baseDeDatos.NuevoContexto(), _reloj).RechazarAsync(solicitud.Id, _administradorId, "Sin inducción");
        _baseDeDatos.CrearUsuario(RolUsuario.Estandar, "Carla Cliente");

        // Actuar
        var titulares = await Servicios.GestionPermisos(_baseDeDatos.NuevoContexto(), _reloj).ListarTitularesAsync(TipoPermiso.OperarTaller);

        // Verificar
        Assert.Equal(new[] { ana, luis }, titulares.Select(t => t.UsuarioId));
        Assert.Equal(new[] { "Ana Gómez", "Luis Peña" }, titulares.Select(t => t.Nombre));
        Assert.All(titulares, t => Assert.Equal(Momento, t.FechaOtorgadoUtc));
        Assert.All(titulares, t => Assert.EndsWith("@prueba.com", t.Correo));
    }

    // RF-CA-20, RF-GP-05
    [Fact]
    public async Task ListarTitulares_NoIncluyeAUnTecnicoDesactivado()
    {
        // Preparar
        var activo = await ConPermisoAsync("Técnico activo");
        var desactivado = await ConPermisoAsync("Técnico desactivado");
        using (var contexto = _baseDeDatos.NuevoContexto())
        {
            await contexto.Usuarios.Where(u => u.Id == desactivado).ExecuteUpdateAsync(u => u.SetProperty(x => x.EstaActivo, false));
        }

        // Actuar
        var titulares = await Servicios.GestionPermisos(_baseDeDatos.NuevoContexto(), _reloj).ListarTitularesAsync(TipoPermiso.OperarTaller);

        // Verificar
        Assert.Equal(new[] { activo }, titulares.Select(t => t.UsuarioId));
    }

    // RF-GP-05
    [Fact]
    public async Task ListarTitulares_SinTecnicos_DevuelveUnaListaVacia()
    {
        // Actuar
        var titulares = await Servicios.GestionPermisos(_baseDeDatos.NuevoContexto(), _reloj).ListarTitularesAsync(TipoPermiso.OperarTaller);

        // Verificar
        Assert.Empty(titulares);
    }
}
