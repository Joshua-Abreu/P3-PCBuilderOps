using Core.Auth.Domain;
using PCBuilderOps.Data;
using PCBuilderOps.Services;
using PCBuilderOps.Tests.Soporte;

namespace PCBuilderOps.Tests.Services;

// FN-05 · cambio B7 de docs/frontend.md: la orden trae el nombre del cliente y del técnico
public sealed class NombresOrdenTests : IDisposable
{
    private static readonly LineaCotizacion[] PcCompatible =
    [
        new(ComponentesIniciales.CpuAm5, 1),
        new(ComponentesIniciales.PlacaAm5, 1),
        new(ComponentesIniciales.Fuente850W, 1)
    ];

    private readonly BaseDeDatosDelNegocio _bd = new();
    private readonly Guid _administradorId;
    private readonly Guid _anaId;
    private readonly Guid _luisId;

    public NombresOrdenTests()
    {
        _administradorId = _bd.CrearUsuario(RolUsuario.Administrador, "Administradora del taller");
        _anaId = _bd.CrearUsuario(RolUsuario.Estandar, "Ana Gómez");
        _luisId = _bd.CrearUsuario(RolUsuario.Estandar, "Luis Peña");
    }

    public void Dispose() => _bd.Dispose();

    private ActorTaller Administrador => new(_administradorId, true);

    // FN-05
    [Fact]
    public async Task Cotizar_TraeElNombreDelClienteYTodaviaNingunTecnico()
    {
        // Actuar
        var orden = await _bd.NuevoServicioOrdenes().CotizarAsync(_anaId, PcCompatible);

        // Verificar
        Assert.Equal("Ana Gómez", orden.ClienteNombre);
        Assert.Null(orden.TecnicoAsignadoId);
        Assert.Null(orden.TecnicoNombre);
    }

    // FN-02, FN-05
    [Fact]
    public async Task IniciarArmado_ElDetalleYLaConsultaDelClienteTraenElNombreDelTecnico()
    {
        // Preparar
        var orden = await _bd.NuevoServicioOrdenes().CotizarAsync(_anaId, PcCompatible);
        var tecnicoId = await _bd.CrearTecnicoConPermisoAsync(_administradorId, "Juan Pérez");

        // Actuar
        var armando = await _bd.NuevoServicioOrdenes().IniciarArmadoAsync(_administradorId, orden.Id, tecnicoId);
        var consultada = await _bd.NuevoServicioOrdenes().ObtenerDelClienteAsync(_anaId, orden.Id);
        var mias = await _bd.NuevoServicioOrdenes().ListarDelClienteAsync(_anaId);

        // Verificar
        Assert.Equal(("Ana Gómez", "Juan Pérez"), (armando.ClienteNombre, armando.TecnicoNombre));
        Assert.Equal(("Ana Gómez", "Juan Pérez"), (consultada.ClienteNombre, consultada.TecnicoNombre));
        Assert.Equal(("Ana Gómez", "Juan Pérez"), (mias.Single().ClienteNombre, mias.Single().TecnicoNombre));
    }

    // FN-05, RF-GP-05
    [Fact]
    public async Task ListarParaTaller_CadaOrdenTraeSusNombresConUnaSolaConsultaDeUsuarios()
    {
        // Preparar
        var tecnicoId = await _bd.CrearTecnicoConPermisoAsync(_administradorId, "Juan Pérez");
        var deAna = await _bd.NuevoServicioOrdenes().CotizarAsync(_anaId, PcCompatible);
        var deLuis = await _bd.NuevoServicioOrdenes().CotizarAsync(_luisId, PcCompatible);
        var otraDeLuis = await _bd.NuevoServicioOrdenes().CotizarAsync(_luisId, PcCompatible);
        await _bd.NuevoServicioOrdenes().IniciarArmadoAsync(_administradorId, deLuis.Id, tecnicoId);
        var sentencias = new List<string>();
        var servicio = _bd.NuevoServicioOrdenes(_bd.NuevoContextoNegocioQueRegistraSql(sentencias));

        // Actuar
        var ordenes = await servicio.ListarParaTallerAsync(Administrador);

        // Verificar
        var nombres = ordenes.ToDictionary(o => o.Id, o => (o.ClienteNombre, o.TecnicoNombre));
        Assert.Equal(("Ana Gómez", (string?)null), nombres[deAna.Id]);
        Assert.Equal(("Luis Peña", "Juan Pérez"), nombres[deLuis.Id]);
        Assert.Equal(("Luis Peña", (string?)null), nombres[otraDeLuis.Id]);
        Assert.Single(sentencias, s => s.Contains("\"Usuarios\""));
    }
}
