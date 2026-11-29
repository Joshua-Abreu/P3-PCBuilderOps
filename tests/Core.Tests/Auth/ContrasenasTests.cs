using Core.Auth.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Core.Tests.Auth;

// RF-CA-09 a RF-CA-14, RF-CA-22 · criterios CA-ACC-15 a CA-ACC-21
public sealed class ContrasenasTests : IDisposable
{
    private const string Correo = "marta@prueba.com";
    private const string Nueva = "Nueva12345";

    private readonly EntornoControlAcceso _entorno = new();

    public void Dispose() => _entorno.Dispose();

    private bool SesionRevocada(string jwt) => _entorno.Sesion(EntornoControlAcceso.SesionDe(jwt)).EstaRevocada;

    private async Task<(Guid UsuarioId, string Jwt)> UsuarioConSesionAsync()
    {
        var usuarioId = await _entorno.RegistrarActivoAsync(Correo);
        return (usuarioId, (await _entorno.IniciarSesionAsync(Correo)).Token);
    }

    private int CorreosDeRecuperacion() =>
        _entorno.CorreosPara(Correo).Count(c => c.Asunto != "Activa tu cuenta");

    // CA-ACC-15 · RF-CA-09
    [Fact]
    public async Task OlvidePassword_ConUnCorreoInexistenteInactivoOVacio_NoFallaNiEncolaCorreo()
    {
        // Preparar
        await _entorno.Auth().RegistrarAsync("Inactiva", "inactiva@prueba.com", EntornoControlAcceso.Password);
        var correosAntes = _entorno.Leer(c => c.CorreosEnCola.Count());

        // Actuar
        await _entorno.Passwords().OlvidePasswordAsync("nadie@prueba.com");
        await _entorno.Passwords().OlvidePasswordAsync("inactiva@prueba.com");
        await _entorno.Passwords().OlvidePasswordAsync(" ");

        // Verificar
        Assert.Equal(correosAntes, _entorno.Leer(c => c.CorreosEnCola.Count()));
        Assert.Equal(0, _entorno.Leer(c => c.TokensRecuperacion.Count()));
    }

    // CA-ACC-16 · RF-CA-10
    [Fact]
    public async Task OlvidePassword_ParaUnUsuarioActivo_EncolaUnEnlaceAbsolutoQueVenceEnDosHoras()
    {
        // Preparar
        var usuarioId = await _entorno.RegistrarActivoAsync(Correo);

        // Actuar
        await _entorno.Passwords().OlvidePasswordAsync(" MARTA@prueba.com");

        // Verificar
        var token = _entorno.TokenRecuperacionVigente(usuarioId);
        var guardado = _entorno.Leer(c => c.TokensRecuperacion.AsNoTracking().Single(t => t.Token == token));
        Assert.InRange(guardado.ExpiracionUtc - guardado.FechaCreacionUtc, TimeSpan.FromHours(2), TimeSpan.FromHours(2).Add(TimeSpan.FromSeconds(1)));
        Assert.False(guardado.IniciadoPorAdministrador);
        var correo = Assert.Single(_entorno.CorreosPara(Correo), c => c.Asunto == "Recuperación de contraseña");
        Assert.True(EntornoControlAcceso.EsEnlaceAbsolutoCon(correo.Cuerpo, token));
        await _entorno.Passwords().ValidarTokenRecuperacionAsync(token);
    }

    // CA-ACC-17 · RF-CA-11, RF-CA-12
    [Fact]
    public async Task Restablecer_CambiaLaContrasenaGastaElCodigoYRevocaLasSesiones()
    {
        // Preparar
        var (usuarioId, jwt) = await UsuarioConSesionAsync();
        await _entorno.Passwords().OlvidePasswordAsync(Correo);
        var token = _entorno.TokenRecuperacionVigente(usuarioId);

        // Actuar
        await _entorno.Passwords().RestablecerPasswordAsync(token, Nueva);

        // Verificar
        await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.IniciarSesionAsync(Correo));
        Assert.False(string.IsNullOrEmpty((await _entorno.IniciarSesionAsync(Correo, Nueva)).Token));
        Assert.True(SesionRevocada(jwt));
        var reuso = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.Passwords().RestablecerPasswordAsync(token, "Otra12345"));
        Assert.Equal("El token de recuperación ya fue utilizado.", reuso.Message);
        Assert.False(string.IsNullOrEmpty((await _entorno.IniciarSesionAsync(Correo, Nueva)).Token));
    }

    // CA-ACC-18 · RF-CA-10
    [Fact]
    public async Task Restablecer_ConUnCodigoVencidoOInexistente_SeRechazaYLaContrasenaNoCambia()
    {
        // Preparar
        var usuarioId = await _entorno.RegistrarActivoAsync(Correo);
        await _entorno.Passwords().OlvidePasswordAsync(Correo);
        var token = _entorno.TokenRecuperacionVigente(usuarioId);
        _entorno.Modificar(c => c.TokensRecuperacion.Single(t => t.Token == token).ExpiracionUtc = DateTime.UtcNow.AddMinutes(-1));

        // Actuar
        var vencido = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.Passwords().RestablecerPasswordAsync(token, Nueva));
        var alValidar = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.Passwords().ValidarTokenRecuperacionAsync(token));
        var inexistente = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.Passwords().RestablecerPasswordAsync("no-existe", Nueva));
        var vacio = await Assert.ThrowsAsync<ValidacionException>(() => _entorno.Passwords().ValidarTokenRecuperacionAsync(""));

        // Verificar
        Assert.Equal("El token de recuperación ha expirado.", vencido.Message);
        Assert.Equal(vencido.Message, alValidar.Message);
        Assert.Equal("El token de recuperación no es válido.", inexistente.Message);
        Assert.Equal("El token es obligatorio.", vacio.Message);
        Assert.False(string.IsNullOrEmpty((await _entorno.IniciarSesionAsync(Correo)).Token));
    }

    // CA-ACC-19 · RF-CA-11, RF-CA-14
    [Fact]
    public async Task Restablecer_ConUnaContrasenaQueNoCumpleLaPolitica_SeRechazaYElCodigoSigueSirviendo()
    {
        // Preparar
        var usuarioId = await _entorno.RegistrarActivoAsync(Correo);
        await _entorno.Passwords().OlvidePasswordAsync(Correo);
        var token = _entorno.TokenRecuperacionVigente(usuarioId);

        // Actuar
        var error = await Assert.ThrowsAsync<ValidacionException>(() => _entorno.Passwords().RestablecerPasswordAsync(token, "corta1"));

        // Verificar
        Assert.Equal("La contraseña debe tener al menos 8 caracteres.", error.Message);
        await _entorno.Passwords().RestablecerPasswordAsync(token, Nueva);
        Assert.False(string.IsNullOrEmpty((await _entorno.IniciarSesionAsync(Correo, Nueva)).Token));
    }

    // CA-ACC-20 · RF-CA-13
    [Fact]
    public async Task Forzar_InvalidaContrasenaSesionYCodigoAnteriorYEnviaUnoNuevo()
    {
        // Preparar
        var (usuarioId, jwt) = await UsuarioConSesionAsync();
        var administradorId = await _entorno.CrearAdministradorAsync("admin@prueba.com");
        await _entorno.Passwords().OlvidePasswordAsync(Correo);
        var anterior = _entorno.TokenRecuperacionVigente(usuarioId);

        // Actuar
        await _entorno.Passwords().ForzarRestablecimientoAsync(usuarioId, administradorId);

        // Verificar
        var error = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.IniciarSesionAsync(Correo));
        Assert.Equal("Credenciales incorrectas.", error.Message);
        Assert.True(SesionRevocada(jwt));
        Assert.True(_entorno.LeerUsuario(Correo).DebeCambiarPassword);
        await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.Passwords().RestablecerPasswordAsync(anterior, Nueva));
        var nuevo = _entorno.TokenRecuperacionVigente(usuarioId);
        Assert.True(_entorno.Leer(c => c.TokensRecuperacion.Single(t => t.Token == nuevo).IniciadoPorAdministrador));
        Assert.Contains(_entorno.CorreosPara(Correo), c => c.Asunto == "Restablecimiento de contraseña requerido" && EntornoControlAcceso.EsEnlaceAbsolutoCon(c.Cuerpo, nuevo));
        Assert.Equal(2, CorreosDeRecuperacion());
    }

    // CA-ACC-20 · RF-CA-13
    [Fact]
    public async Task Forzar_ConElCodigoNuevoElUsuarioDefineSuContrasenaYDejaDeEstarMarcado()
    {
        // Preparar
        var usuarioId = await _entorno.RegistrarActivoAsync(Correo);
        var administradorId = await _entorno.CrearAdministradorAsync("admin@prueba.com");
        await _entorno.Passwords().ForzarRestablecimientoAsync(usuarioId, administradorId);

        // Actuar
        await _entorno.Passwords().RestablecerPasswordAsync(_entorno.TokenRecuperacionVigente(usuarioId), Nueva);

        // Verificar
        var resultado = await _entorno.IniciarSesionAsync(Correo, Nueva);
        Assert.False(resultado.DebeCambiarPassword);
        Assert.False(_entorno.LeerUsuario(Correo).DebeCambiarPassword);
    }

    // CA-ACC-20 · RF-CA-13
    [Fact]
    public async Task Forzar_SobreUnUsuarioInexistente_SeRechaza()
    {
        // Preparar
        var administradorId = await _entorno.CrearAdministradorAsync("admin@prueba.com");

        // Actuar
        var error = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.Passwords().ForzarRestablecimientoAsync(Guid.NewGuid(), administradorId));

        // Verificar
        Assert.Equal("Usuario no encontrado.", error.Message);
    }

    // CA-ACC-21 · RF-CA-22
    [Fact]
    public async Task Cambiar_ConLaActualIncorrecta_SeRechazaYNadaCambia()
    {
        // Preparar
        var (usuarioId, jwt) = await UsuarioConSesionAsync();

        // Actuar
        var error = await Assert.ThrowsAsync<ValidacionException>(() => _entorno.Passwords().CambiarPasswordAsync(usuarioId, "Mala12345", Nueva));

        // Verificar
        Assert.Equal("La contraseña actual es incorrecta.", error.Message);
        Assert.False(SesionRevocada(jwt));
        Assert.False(string.IsNullOrEmpty((await _entorno.IniciarSesionAsync(Correo)).Token));
    }

    // CA-ACC-21 · RF-CA-22, RF-CA-12
    [Fact]
    public async Task Cambiar_ConLaActualCorrecta_AplicaLaNuevaYRevocaLasSesiones()
    {
        // Preparar
        var (usuarioId, jwt) = await UsuarioConSesionAsync();
        var otraSesion = (await _entorno.IniciarSesionAsync(Correo)).Token;

        // Actuar
        await _entorno.Passwords().CambiarPasswordAsync(usuarioId, EntornoControlAcceso.Password, Nueva);

        // Verificar
        Assert.True(SesionRevocada(jwt));
        Assert.True(SesionRevocada(otraSesion));
        await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.IniciarSesionAsync(Correo));
        Assert.False(string.IsNullOrEmpty((await _entorno.IniciarSesionAsync(Correo, Nueva)).Token));
    }

    // CA-ACC-21 · RF-CA-22, RF-CA-14
    [Fact]
    public async Task Cambiar_AUnaContrasenaQueNoCumpleLaPolitica_SeRechazaSinRevocarSesiones()
    {
        // Preparar
        var (usuarioId, jwt) = await UsuarioConSesionAsync();

        // Actuar
        var error = await Assert.ThrowsAsync<ValidacionException>(() => _entorno.Passwords().CambiarPasswordAsync(usuarioId, EntornoControlAcceso.Password, "SinNumeros"));

        // Verificar
        Assert.Equal("La contraseña debe contener al menos un número.", error.Message);
        Assert.False(SesionRevocada(jwt));
    }
}
