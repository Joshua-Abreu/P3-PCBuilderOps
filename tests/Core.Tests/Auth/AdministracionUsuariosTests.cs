using Core.Auth.Domain;
using Core.Auth.Exceptions;
using Core.Auth.Services;
using Core.Tests.Soporte;

namespace Core.Tests.Auth;

// RF-CA-01, RF-CA-04, RF-CA-08, RF-CA-20, RF-CA-21 · criterios CA-ACC-22 a CA-ACC-26 y CA-ACC-28
public sealed class AdministracionUsuariosTests : IDisposable
{
    private const string CorreoAdministrador = "admin@prueba.com";
    private const string Correo = "pedro@prueba.com";

    private readonly EntornoControlAcceso _entorno = new();

    public void Dispose() => _entorno.Dispose();

    private Task<UsuarioDetalle> CrearAsync(string correo, RolUsuario rol = RolUsuario.Estandar, bool activo = true) =>
        _entorno.Administracion().CrearAsync("Usuario de prueba", correo, EntornoControlAcceso.Password, rol, activo);

    // CA-ACC-22 · RF-CA-21
    [Fact]
    public async Task Listar_DevuelveLaPaginaPedidaOrdenadaPorCorreoConElTotal()
    {
        // Preparar
        foreach (var correo in new[] { "d@prueba.com", "a@prueba.com", "c@prueba.com", "b@prueba.com", "e@prueba.com" })
            await CrearAsync(correo);

        // Actuar
        var pagina = await _entorno.Administracion().ListarAsync(2, 2, null, null);

        // Verificar
        Assert.Equal(5, pagina.Total);
        Assert.Equal(2, pagina.Pagina);
        Assert.Equal(new[] { "c@prueba.com", "d@prueba.com" }, pagina.Usuarios.Select(u => u.Correo));
    }

    // CA-ACC-22 · RF-CA-04, RF-CA-21
    [Fact]
    public async Task Listar_FiltraPorRolYEstado()
    {
        // Preparar
        await CrearAsync("admin1@prueba.com", RolUsuario.Administrador);
        await CrearAsync("activo@prueba.com");
        await CrearAsync("inactivo@prueba.com", activo: false);

        // Actuar
        var administradores = await _entorno.Administracion().ListarAsync(1, 10, RolUsuario.Administrador, null);
        var inactivos = await _entorno.Administracion().ListarAsync(1, 10, null, false);
        var estandarActivos = await _entorno.Administracion().ListarAsync(1, 10, RolUsuario.Estandar, true);

        // Verificar
        Assert.Equal("admin1@prueba.com", Assert.Single(administradores.Usuarios).Correo);
        Assert.Equal("inactivo@prueba.com", Assert.Single(inactivos.Usuarios).Correo);
        Assert.Equal("activo@prueba.com", Assert.Single(estandarActivos.Usuarios).Correo);
        Assert.All(administradores.Usuarios.Concat(inactivos.Usuarios), u => Assert.Contains(u.Rol, new[] { "Estandar", "Administrador" }));
    }

    // CA-ACC-22 · RF-CA-21, Hallazgo 3
    [Theory]
    [InlineData(0, 0, 1, 10)]
    [InlineData(-5, 500, 1, 100)]
    [InlineData(int.MaxValue, 100, int.MaxValue, 100)]
    public async Task Listar_ConPaginaOTamanoFueraDeRango_UsaValoresValidosSinFallar(int pagina, int tamano, int paginaEsperada, int tamanoEsperado)
    {
        // Preparar
        await CrearAsync(Correo);

        // Actuar
        var resultado = await _entorno.Administracion().ListarAsync(pagina, tamano, null, null);

        // Verificar
        Assert.Equal(paginaEsperada, resultado.Pagina);
        Assert.Equal(tamanoEsperado, resultado.TamanoPagina);
        Assert.Equal(1, resultado.Total);
        Assert.Equal(paginaEsperada == 1 ? 1 : 0, resultado.Usuarios.Count);
    }

    // CA-ACC-22 · RF-CA-21
    [Fact]
    public void UsuarioDetalle_NoExponeHashesNiCodigos()
    {
        // Actuar
        var propiedades = typeof(UsuarioDetalle).GetProperties().Select(p => p.Name).ToList();

        // Verificar
        Assert.Equal(["Id", "Nombre", "Correo", "Rol", "EstaActivo", "FechaCreacionUtc", "DebeCambiarPassword"], propiedades);
    }

    // CA-ACC-23 · RF-CA-01
    [Fact]
    public async Task Crear_Activado_QuedaActivoSinCorreoDeActivacionYPuedeEntrar()
    {
        // Actuar
        var creado = await CrearAsync(" Pedro@Prueba.com ");

        // Verificar
        Assert.Equal(Correo, creado.Correo);
        Assert.True(creado.EstaActivo);
        Assert.Empty(_entorno.CorreosPara(Correo));
        Assert.False(string.IsNullOrEmpty((await _entorno.IniciarSesionAsync(Correo)).Token));
    }

    // CA-ACC-23 · RF-CA-01, RF-CA-15
    [Fact]
    public async Task Crear_SinActivar_QuedaInactivoConSuCorreoDeActivacion()
    {
        // Actuar
        var creado = await CrearAsync(Correo, RolUsuario.Administrador, activo: false);

        // Verificar
        Assert.False(creado.EstaActivo);
        Assert.Equal("Administrador", creado.Rol);
        var correo = Assert.Single(_entorno.CorreosPara(Correo));
        Assert.True(EntornoControlAcceso.EsEnlaceAbsolutoCon(correo.Cuerpo, _entorno.TokenActivacionVigente(Correo)));
    }

    // CA-ACC-23 · RF-CA-01, RF-CA-14
    [Fact]
    public async Task Crear_ConUnCorreoRepetidoOUnaContrasenaInvalida_SeRechaza()
    {
        // Preparar
        await CrearAsync(Correo);

        // Actuar
        var repetido = await Assert.ThrowsAsync<ReglaNegocioException>(() => CrearAsync("PEDRO@prueba.com"));
        var invalida = await Assert.ThrowsAsync<ValidacionException>(() =>
            _entorno.Administracion().CrearAsync("Otro", "otro@prueba.com", "corta", RolUsuario.Estandar, true));

        // Verificar
        Assert.Equal("El correo ya está registrado.", repetido.Message);
        Assert.Equal("La contraseña debe tener al menos 8 caracteres.", invalida.Message);
        Assert.Equal(1, _entorno.Leer(c => c.Usuarios.Count()));
    }

    // CA-ACC-24 · RF-CA-01, Hallazgo 2
    [Fact]
    public async Task DosCreacionesDelMismoCorreoALaVez_LaSegundaRecibeElRechazoNormalYQuedaUnSoloUsuario()
    {
        // Preparar
        using var contexto = _entorno.BaseDeDatos.NuevoContexto(new AccionAntesDeGuardar(() => CrearAsync(Correo, activo: false)));

        // Actuar
        var segunda = () => _entorno.Administracion(contexto).CrearAsync("Usuario de prueba", Correo, EntornoControlAcceso.Password, RolUsuario.Estandar, false);

        // Verificar
        var error = await Assert.ThrowsAsync<ReglaNegocioException>(segunda);
        Assert.Equal("El correo ya está registrado.", error.Message);
        Assert.Equal(1, _entorno.Leer(c => c.Usuarios.Count(u => u.Correo == Correo)));
        Assert.Single(_entorno.CorreosPara(Correo));
    }

    // CA-ACC-25 · RF-CA-08
    [Fact]
    public async Task CambiarRol_HaceAdministradorYDevuelveAEstandar()
    {
        // Preparar
        var administradorId = await _entorno.CrearAdministradorAsync(CorreoAdministrador);
        var usuario = await CrearAsync(Correo);

        // Actuar
        await _entorno.Administracion().CambiarRolAsync(usuario.Id, RolUsuario.Administrador, administradorId);
        var comoAdministrador = _entorno.LeerUsuario(Correo).Rol;
        await _entorno.Administracion().CambiarRolAsync(usuario.Id, RolUsuario.Estandar, administradorId);

        // Verificar
        Assert.Equal(RolUsuario.Administrador, comoAdministrador);
        Assert.Equal(RolUsuario.Estandar, _entorno.LeerUsuario(Correo).Rol);
    }

    // CA-ACC-25 · RF-CA-08
    [Fact]
    public async Task CambiarRol_ElUnicoAdministradorActivoNoPuedeQuitarseSuRol()
    {
        // Preparar
        var administradorId = await _entorno.CrearAdministradorAsync(CorreoAdministrador);

        // Actuar
        var error = await Assert.ThrowsAsync<ReglaNegocioException>(() =>
            _entorno.Administracion().CambiarRolAsync(administradorId, RolUsuario.Estandar, administradorId));

        // Verificar
        Assert.Equal("No puedes remover tu rol de Administrador si eres el único admin activo.", error.Message);
        Assert.Equal(RolUsuario.Administrador, _entorno.LeerUsuario(CorreoAdministrador).Rol);
    }

    // CA-ACC-25 · RF-CA-08
    [Fact]
    public async Task CambiarRol_ConOtroAdministradorActivo_PuedeQuitarseSuRol()
    {
        // Preparar
        var administradorId = await _entorno.CrearAdministradorAsync(CorreoAdministrador);
        await _entorno.CrearAdministradorAsync("otro-admin@prueba.com");

        // Actuar
        await _entorno.Administracion().CambiarRolAsync(administradorId, RolUsuario.Estandar, administradorId);

        // Verificar
        Assert.Equal(RolUsuario.Estandar, _entorno.LeerUsuario(CorreoAdministrador).Rol);
    }

    // CA-ACC-25 · RF-CA-08
    [Fact]
    public async Task CambiarRolOEstado_DeUnUsuarioInexistente_SeRechaza()
    {
        // Preparar
        var administradorId = await _entorno.CrearAdministradorAsync(CorreoAdministrador);

        // Actuar
        var rol = await Assert.ThrowsAsync<AutenticacionException>(() =>
            _entorno.Administracion().CambiarRolAsync(Guid.NewGuid(), RolUsuario.Administrador, administradorId));
        var estado = await Assert.ThrowsAsync<AutenticacionException>(() =>
            _entorno.Administracion().CambiarEstadoAsync(Guid.NewGuid(), false, administradorId));

        // Verificar
        Assert.Equal("Usuario no encontrado.", rol.Message);
        Assert.Equal("Usuario no encontrado.", estado.Message);
    }

    // CA-ACC-26 · RF-CA-20
    [Fact]
    public async Task Desactivar_RevocaLaSesionEImpideEntrarYReactivarLoDevuelve()
    {
        // Preparar
        var administradorId = await _entorno.CrearAdministradorAsync(CorreoAdministrador);
        var usuario = await CrearAsync(Correo);
        var jwt = (await _entorno.IniciarSesionAsync(Correo)).Token;

        // Actuar
        await _entorno.Administracion().CambiarEstadoAsync(usuario.Id, false, administradorId);

        // Verificar
        Assert.False(_entorno.LeerUsuario(Correo).EstaActivo);
        Assert.True(_entorno.Sesion(EntornoControlAcceso.SesionDe(jwt)).EstaRevocada);
        var error = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.IniciarSesionAsync(Correo));
        Assert.Equal("La cuenta no está activa.", error.Message);

        await _entorno.Administracion().CambiarEstadoAsync(usuario.Id, true, administradorId);
        Assert.False(string.IsNullOrEmpty((await _entorno.IniciarSesionAsync(Correo)).Token));
    }

    // CA-ACC-26 · RF-CA-20
    [Fact]
    public async Task Desactivar_ElAdministradorNoPuedeDesactivarseASiMismo()
    {
        // Preparar
        var administradorId = await _entorno.CrearAdministradorAsync(CorreoAdministrador);

        // Actuar
        var error = await Assert.ThrowsAsync<ReglaNegocioException>(() =>
            _entorno.Administracion().CambiarEstadoAsync(administradorId, false, administradorId));

        // Verificar
        Assert.Equal("No puedes desactivarte a ti mismo.", error.Message);
        Assert.True(_entorno.LeerUsuario(CorreoAdministrador).EstaActivo);
    }

    // CA-ACC-28 · RF-CA-04
    [Fact]
    public async Task AdministradorInicial_SeCreaUnaVezYNoSeTocaSiYaExisteUno()
    {
        // Preparar
        var servicio = () => new AdministradorInicialService(_entorno.BaseDeDatos.NuevoContexto(), new HashDePrueba(), new InputValidator());

        // Actuar
        var primero = await servicio().AsegurarAsync("Administrador", " Jefe@Prueba.com ", EntornoControlAcceso.Password);
        var segundo = await servicio().AsegurarAsync("Otro", "otro@prueba.com", "Otra12345");

        // Verificar
        Assert.Equal(ResultadoAdministradorInicial.Creado, primero);
        Assert.Equal(ResultadoAdministradorInicial.YaExisteAdministrador, segundo);
        var administrador = _entorno.LeerUsuario("jefe@prueba.com");
        Assert.Equal(RolUsuario.Administrador, administrador.Rol);
        Assert.True(administrador.EstaActivo);
        Assert.Equal(1, _entorno.Leer(c => c.Usuarios.Count()));
        Assert.False(string.IsNullOrEmpty((await _entorno.IniciarSesionAsync("jefe@prueba.com")).Token));
    }

    // CA-ACC-28 · RF-CA-04, RD-10
    [Fact]
    public async Task AdministradorInicial_SinConfiguracion_NoCreaNada()
    {
        // Actuar
        var resultado = await new AdministradorInicialService(_entorno.BaseDeDatos.NuevoContexto(), new HashDePrueba(), new InputValidator())
            .AsegurarAsync(null, "", " ");

        // Verificar
        Assert.Equal(ResultadoAdministradorInicial.SinConfiguracion, resultado);
        Assert.Equal(0, _entorno.Leer(c => c.Usuarios.Count()));
    }
}
