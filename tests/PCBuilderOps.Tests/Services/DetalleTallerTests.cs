using Core.Auth.Domain;
using PCBuilderOps.Data;
using PCBuilderOps.Exceptions;
using PCBuilderOps.Services;
using PCBuilderOps.Tests.Soporte;

namespace PCBuilderOps.Tests.Services;

// FN-03, FN-04, RF-GP-05 · cambio B5 de docs/frontend.md: el detalle de una orden para el taller
public sealed class DetalleTallerTests : IDisposable
{
    private static readonly LineaCotizacion[] PcCompatible =
    [
        new(ComponentesIniciales.CpuAm5, 1),
        new(ComponentesIniciales.PlacaAm5, 1),
        new(ComponentesIniciales.Fuente850W, 1)
    ];

    private readonly BaseDeDatosDelNegocio _bd = new();
    private readonly Guid _administradorId;
    private readonly Guid _clienteId;

    public DetalleTallerTests()
    {
        _administradorId = _bd.CrearUsuario(RolUsuario.Administrador, "Administradora del taller");
        _clienteId = _bd.CrearUsuario(RolUsuario.Estandar, "Ana Gómez");
    }

    public void Dispose() => _bd.Dispose();

    // FN-03, RF-GP-05
    [Fact]
    public async Task UnTecnicoConPermiso_VeElDetalleCompletoDeUnaOrdenAjena()
    {
        // Preparar
        var tecnicoId = await _bd.CrearTecnicoConPermisoAsync(_administradorId, "Juan Pérez");
        var orden = await _bd.NuevoServicioOrdenes().CotizarAsync(_clienteId, PcCompatible);
        await _bd.NuevoServicioOrdenes().IniciarArmadoAsync(_administradorId, orden.Id, tecnicoId);
        var tecnico = new ActorTaller(tecnicoId, false);
        await _bd.NuevoServicioOrdenes().PasarAPruebasAsync(tecnico, orden.Id);
        await _bd.NuevoServicioOrdenes().RegistrarPruebaAsync(tecnico, orden.Id, new DatosPrueba("Cinebench", 70m, 65m, 12000, true));

        // Actuar
        var detalle = await _bd.NuevoServicioOrdenes().ObtenerParaTallerAsync(tecnico, orden.Id);

        // Verificar
        Assert.Equal(("Ana Gómez", "Juan Pérez"), (detalle.ClienteNombre, detalle.TecnicoNombre));
        Assert.Equal("EnPruebas", detalle.Estado);
        Assert.Equal(3, detalle.Detalles.Count);
        Assert.Single(detalle.Pruebas);
        Assert.Equal(new[] { "Cotizada", "EnArmado", "EnPruebas" }, detalle.Historial.Select(h => h.EstadoNuevo));
    }

    // RF-GP-05
    [Fact]
    public async Task ElAdministrador_VeElDetalleSinTenerElPermiso()
    {
        // Preparar
        var orden = await _bd.NuevoServicioOrdenes().CotizarAsync(_clienteId, PcCompatible);

        // Actuar
        var detalle = await _bd.NuevoServicioOrdenes().ObtenerParaTallerAsync(new ActorTaller(_administradorId, true), orden.Id);

        // Verificar
        Assert.Equal(orden.Id, detalle.Id);
        Assert.Null(detalle.TecnicoNombre);
    }

    // RF-GP-05, RD-06
    [Fact]
    public async Task UnEstandarSinPermiso_NoVeElDetalle()
    {
        // Preparar
        var orden = await _bd.NuevoServicioOrdenes().CotizarAsync(_clienteId, PcCompatible);
        var otroCliente = new ActorTaller(_bd.CrearUsuario(RolUsuario.Estandar), false);

        // Actuar
        var accion = () => _bd.NuevoServicioOrdenes().ObtenerParaTallerAsync(otroCliente, orden.Id);

        // Verificar
        await Assert.ThrowsAsync<PermisoTallerRequeridoException>(accion);
    }

    // RF-GP-05
    [Fact]
    public async Task UnaOrdenQueNoExiste_SeRechaza()
    {
        // Actuar
        var accion = () => _bd.NuevoServicioOrdenes().ObtenerParaTallerAsync(new ActorTaller(_administradorId, true), Guid.NewGuid());

        // Verificar
        await Assert.ThrowsAsync<OrdenNoEncontradaException>(accion);
    }
}
