using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Core.Auth.Domain;
using Core.Auth.Exceptions;
using Core.Auth.Services;
using Core.Tests.Soporte;

namespace Core.Tests.Auth;

// RF-CA-03, RF-CA-07, RF-CA-12, RF-CA-18, RF-CA-20 · criterios CA-ACC-10 a CA-ACC-14
public sealed class SesionTests : IDisposable
{
    private const string Correo = "luis@prueba.com";

    private static readonly DateTime Ahora = new(2026, 11, 29, 12, 0, 0, DateTimeKind.Utc);

    private readonly EntornoControlAcceso _entorno = new();
    private readonly RelojFijo _reloj = new(Ahora);

    public void Dispose() => _entorno.Dispose();

    private ValidadorSesion Validador() => new(_entorno.BaseDeDatos.NuevoContexto(), _reloj);

    private Guid GuardarSesion(Guid usuarioId, DateTime expiracionUtc, bool revocada = false)
    {
        var sesion = new SesionUsuario
        {
            Id = Guid.NewGuid(),
            UsuarioId = usuarioId,
            TokenJwt = "jwt",
            FechaCreacionUtc = Ahora.AddMinutes(-5),
            ExpiracionUtc = expiracionUtc,
            EstaRevocada = revocada
        };
        _entorno.Modificar(c => c.SesionesUsuario.Add(sesion));
        return sesion.Id;
    }

    // CA-ACC-10 · RF-CA-03, RF-CA-07
    [Fact]
    public async Task IniciarSesion_DevuelveUnJwtValidoLigadoAUnaSesionGuardada()
    {
        // Preparar
        var usuarioId = await _entorno.RegistrarActivoAsync(Correo, "Luis Peña");

        // Actuar
        var resultado = await _entorno.IniciarSesionAsync("  LUIS@prueba.com ");

        // Verificar
        var principal = new JwtService(EntornoControlAcceso.Jwt).ValidarToken(resultado.Token);
        Assert.NotNull(principal);
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(resultado.Token);
        Assert.Equal(usuarioId.ToString(), jwt.Subject);
        Assert.Equal(Correo, jwt.Claims.Single(c => c.Type == JwtRegisteredClaimNames.Email).Value);
        Assert.Equal("Estandar", jwt.Claims.Single(c => c.Type is ClaimTypes.Role or "role").Value);
        var sesion = _entorno.Sesion(EntornoControlAcceso.SesionDe(resultado.Token));
        Assert.Equal(usuarioId, sesion.UsuarioId);
        Assert.False(sesion.EstaRevocada);
        Assert.True(sesion.ExpiracionUtc > DateTime.UtcNow);
        Assert.Equal(sesion.ExpiracionUtc, resultado.ExpiracionUtc);
        Assert.False(resultado.DebeCambiarPassword);
    }

    // CA-ACC-29 · RF-CA-03, RF-CA-18
    [Theory]
    [InlineData(30)]
    [InlineData(60)]
    [InlineData(120)]
    public async Task IniciarSesion_LaSesionElTokenYLaRespuestaVencenEnElMismoInstante(int minutos)
    {
        // Preparar
        await _entorno.RegistrarActivoAsync(Correo);
        var configuracion = EntornoControlAcceso.Jwt with { ExpiracionMinutos = minutos };
        var antes = DateTime.UtcNow;

        // Actuar
        var resultado = await _entorno.Auth(jwt: configuracion).LoginAsync(Correo, EntornoControlAcceso.Password);

        // Verificar
        var vencimientoDelToken = new JwtSecurityTokenHandler().ReadJwtToken(resultado.Token).ValidTo;
        var sesion = _entorno.Sesion(EntornoControlAcceso.SesionDe(resultado.Token));
        Assert.Equal(vencimientoDelToken, sesion.ExpiracionUtc);
        Assert.Equal(vencimientoDelToken, resultado.ExpiracionUtc);
        Assert.InRange(sesion.ExpiracionUtc, antes.AddMinutes(minutos).AddSeconds(-1), DateTime.UtcNow.AddMinutes(minutos));
    }

    // CA-ACC-29 · RF-CA-03, RF-CA-18
    [Fact]
    public async Task IniciarSesion_ConDosHoras_LaSesionSigueVigentePasadaLaPrimeraHora()
    {
        // Preparar
        await _entorno.RegistrarActivoAsync(Correo);
        var resultado = await _entorno.Auth(jwt: EntornoControlAcceso.Jwt with { ExpiracionMinutos = 120 }).LoginAsync(Correo, EntornoControlAcceso.Password);
        var sesionId = EntornoControlAcceso.SesionDe(resultado.Token).ToString();
        var reloj = new RelojFijo(DateTime.UtcNow.AddMinutes(90));

        // Actuar
        var aLaHoraYMedia = await new ValidadorSesion(_entorno.BaseDeDatos.NuevoContexto(), reloj).MotivoDeRechazoAsync(sesionId);
        reloj.Fijar(resultado.ExpiracionUtc);
        var alVencer = await new ValidadorSesion(_entorno.BaseDeDatos.NuevoContexto(), reloj).MotivoDeRechazoAsync(sesionId);

        // Verificar
        Assert.Null(aLaHoraYMedia);
        Assert.Equal("Sesión expirada.", alVencer);
    }

    // CA-ACC-10 · RF-CA-03
    [Fact]
    public void ValidarToken_FirmadoConOtraClave_SeRechaza()
    {
        // Preparar
        var otraConfiguracion = new ConfiguracionJwt("otra-clave-de-pruebas-con-mas-de-32-bytes-99", "Pruebas", "Pruebas", 60);
        var token = new JwtService(otraConfiguracion).GenerarToken(Guid.NewGuid(), Correo, RolUsuario.Administrador, Guid.NewGuid()).Token;

        // Actuar
        var principal = new JwtService(EntornoControlAcceso.Jwt).ValidarToken(token);

        // Verificar
        Assert.Null(principal);
    }

    // CA-ACC-11 · RF-CA-03
    [Fact]
    public async Task IniciarSesion_CorreoInexistenteYContrasenaIncorrecta_DanElMismoMensaje()
    {
        // Preparar
        await _entorno.RegistrarActivoAsync(Correo);

        // Actuar
        var inexistente = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.IniciarSesionAsync("nadie@prueba.com"));
        var incorrecta = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.IniciarSesionAsync(Correo, "Otra12345"));

        // Verificar
        Assert.Equal("Credenciales incorrectas.", inexistente.Message);
        Assert.Equal(inexistente.Message, incorrecta.Message);
        Assert.Equal(0, _entorno.Leer(c => c.SesionesUsuario.Count()));
    }

    // CA-ACC-12 · RF-CA-18
    [Fact]
    public async Task CerrarSesion_RevocaLaSesionYRepetirloNoFalla()
    {
        // Preparar
        await _entorno.RegistrarActivoAsync(Correo);
        var token = (await _entorno.IniciarSesionAsync(Correo)).Token;

        // Actuar
        await _entorno.Auth().LogoutAsync(token);
        await _entorno.Auth().LogoutAsync(token);
        await _entorno.Auth().LogoutAsync("token-desconocido");
        await _entorno.Auth().LogoutAsync("");

        // Verificar
        var sesion = _entorno.Sesion(EntornoControlAcceso.SesionDe(token));
        Assert.True(sesion.EstaRevocada);
        Assert.NotNull(sesion.FechaRevocacionUtc);
    }

    // CA-ACC-12 · RF-CA-18
    [Fact]
    public async Task CerrarSesion_SoloRevocaEsaSesion()
    {
        // Preparar
        await _entorno.RegistrarActivoAsync(Correo);
        var primera = (await _entorno.IniciarSesionAsync(Correo)).Token;
        var segunda = (await _entorno.IniciarSesionAsync(Correo)).Token;

        // Actuar
        await _entorno.Auth().LogoutAsync(primera);

        // Verificar
        Assert.True(_entorno.Sesion(EntornoControlAcceso.SesionDe(primera)).EstaRevocada);
        Assert.False(_entorno.Sesion(EntornoControlAcceso.SesionDe(segunda)).EstaRevocada);
    }

    // CA-ACC-13 · RF-CA-12, RF-CA-18, RF-CA-20
    [Fact]
    public async Task Validador_AceptaSoloUnaSesionVigenteDeUnUsuarioActivo()
    {
        // Preparar
        var usuarioId = await _entorno.RegistrarActivoAsync(Correo);
        var vigente = GuardarSesion(usuarioId, Ahora.AddMinutes(30));
        var revocada = GuardarSesion(usuarioId, Ahora.AddMinutes(30), revocada: true);
        var vencida = GuardarSesion(usuarioId, Ahora);

        // Actuar y verificar
        Assert.Null(await Validador().MotivoDeRechazoAsync(vigente.ToString()));
        Assert.Equal("Sesión revocada.", await Validador().MotivoDeRechazoAsync(revocada.ToString()));
        Assert.Equal("Sesión expirada.", await Validador().MotivoDeRechazoAsync(vencida.ToString()));
        Assert.Equal("Sesión no encontrada.", await Validador().MotivoDeRechazoAsync(Guid.NewGuid().ToString()));
        Assert.Equal("Token sin identificador de sesión válido.", await Validador().MotivoDeRechazoAsync(null));
        Assert.Equal("Token sin identificador de sesión válido.", await Validador().MotivoDeRechazoAsync("no-es-un-guid"));
    }

    // CA-ACC-13 · RF-CA-20
    [Fact]
    public async Task Validador_RechazaLaSesionDeUnUsuarioDesactivado()
    {
        // Preparar
        var usuarioId = await _entorno.RegistrarActivoAsync(Correo);
        var sesion = GuardarSesion(usuarioId, Ahora.AddMinutes(30));
        _entorno.Modificar(c => c.Usuarios.Single(u => u.Id == usuarioId).EstaActivo = false);

        // Actuar
        var motivo = await Validador().MotivoDeRechazoAsync(sesion.ToString());

        // Verificar
        Assert.Equal("Usuario inactivo o no encontrado.", motivo);
    }

    // CA-ACC-13 · RF-CA-18
    [Fact]
    public async Task Validador_UnaSesionCerradaConLogoutDejaDeServir()
    {
        // Preparar
        await _entorno.RegistrarActivoAsync(Correo);
        var token = (await _entorno.IniciarSesionAsync(Correo)).Token;
        var validadorConRelojReal = new ValidadorSesion(_entorno.BaseDeDatos.NuevoContexto(), TimeProvider.System);
        Assert.Null(await validadorConRelojReal.MotivoDeRechazoAsync(EntornoControlAcceso.SesionDe(token).ToString()));

        // Actuar
        await _entorno.Auth().LogoutAsync(token);

        // Verificar
        Assert.Equal("Sesión revocada.", await validadorConRelojReal.MotivoDeRechazoAsync(EntornoControlAcceso.SesionDe(token).ToString()));
    }

    // CA-ACC-14 · RF-CA-07
    [Fact]
    public async Task ObtenerUsuario_DevuelveSusDatosOSinDatosSiNoExiste()
    {
        // Preparar
        var usuarioId = await _entorno.RegistrarActivoAsync(Correo, "Luis Peña");

        // Actuar
        var existente = await _entorno.Auth().ObtenerUsuarioPorIdAsync(usuarioId);
        var inexistente = await _entorno.Auth().ObtenerUsuarioPorIdAsync(Guid.NewGuid());

        // Verificar
        Assert.Equal(new UsuarioAutenticado(usuarioId, "Luis Peña", Correo, RolUsuario.Estandar), existente);
        Assert.Null(inexistente);
    }
}
