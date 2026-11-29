using Core.Auth.Domain;
using Core.Auth.Exceptions;
using Core.Auth.Services;
using Core.Tests.Soporte;
using Microsoft.EntityFrameworkCore;

namespace Core.Tests.Auth;

// RF-CA-01, RF-CA-02, RF-CA-14 a RF-CA-17 · criterios CA-ACC-01 a CA-ACC-09
public sealed class RegistroActivacionTests : IDisposable
{
    private const string Correo = "ana@prueba.com";

    private readonly EntornoControlAcceso _entorno = new();

    public void Dispose() => _entorno.Dispose();

    private Task RegistrarAsync(string correo = Correo, string password = EntornoControlAcceso.Password, string nombre = "Ana Gómez") =>
        _entorno.Auth().RegistrarAsync(nombre, correo, password);

    private int UsuariosCon(string correo) => _entorno.Leer(c => c.Usuarios.Count(u => u.Correo == correo));

    // CA-ACC-01 · RF-CA-01, RF-CA-15
    [Fact]
    public async Task Registrar_CreaUnEstandarInactivoConElCorreoNormalizadoYEncolaLaActivacion()
    {
        // Actuar
        await RegistrarAsync("  Ana@Prueba.COM ");

        // Verificar
        var usuario = _entorno.LeerUsuario(Correo);
        Assert.Equal("Ana Gómez", usuario.Nombre);
        Assert.Equal(RolUsuario.Estandar, usuario.Rol);
        Assert.False(usuario.EstaActivo);
        Assert.NotEqual(EntornoControlAcceso.Password, usuario.PasswordHash);
        var correo = Assert.Single(_entorno.CorreosPara(Correo));
        Assert.Equal("Activa tu cuenta", correo.Asunto);
    }

    // CA-ACC-02 · RF-CA-02, RD-05
    [Fact]
    public void BCrypt_LaMismaContrasenaDaHashesDistintosQueSoloVerificanLaCorrecta()
    {
        // Preparar
        var hasher = new BcryptPasswordHasher();

        // Actuar
        var primero = hasher.Hash(EntornoControlAcceso.Password);
        var segundo = hasher.Hash(EntornoControlAcceso.Password);

        // Verificar
        Assert.NotEqual(primero, segundo);
        Assert.DoesNotContain(EntornoControlAcceso.Password, primero);
        Assert.True(hasher.Verificar(EntornoControlAcceso.Password, primero));
        Assert.True(hasher.Verificar(EntornoControlAcceso.Password, segundo));
        Assert.False(hasher.Verificar("Otra12345", primero));
        Assert.False(hasher.Verificar(EntornoControlAcceso.Password, "no-es-un-hash"));
    }

    // CA-ACC-03 · RF-CA-01
    [Theory]
    [InlineData(Correo)]
    [InlineData("ANA@prueba.com")]
    public async Task Registrar_UnCorreoYaRegistrado_SeRechazaSinCrearNadaMas(string repetido)
    {
        // Preparar
        await RegistrarAsync();

        // Actuar
        var error = await Assert.ThrowsAsync<AutenticacionException>(() => RegistrarAsync(repetido));

        // Verificar
        Assert.Equal("El correo ya está registrado.", error.Message);
        Assert.Equal(1, UsuariosCon(Correo));
        Assert.Single(_entorno.CorreosPara(Correo));
    }

    // CA-ACC-04 · RF-CA-01, Hallazgo 2
    [Fact]
    public async Task DosRegistrosDelMismoCorreoALaVez_ElSegundoRecibeElRechazoNormalYQuedaUnSoloUsuario()
    {
        // Preparar
        using var contexto = _entorno.BaseDeDatos.NuevoContexto(new AccionAntesDeGuardar(() => RegistrarAsync()));

        // Actuar
        var segundo = () => _entorno.Auth(contexto).RegistrarAsync("Ana Gómez", Correo, EntornoControlAcceso.Password);

        // Verificar
        var error = await Assert.ThrowsAsync<AutenticacionException>(segundo);
        Assert.Equal("El correo ya está registrado.", error.Message);
        Assert.Equal(1, UsuariosCon(Correo));
        Assert.Single(_entorno.CorreosPara(Correo));
    }

    // CA-ACC-05 · RF-CA-14, RD-07
    [Theory]
    [InlineData("Ana Gómez", Correo, "Ab1", "La contraseña debe tener al menos 8 caracteres.")]
    [InlineData("Ana Gómez", Correo, "1234567890", "La contraseña debe contener al menos una letra.")]
    [InlineData("Ana Gómez", Correo, "SoloLetras", "La contraseña debe contener al menos un número.")]
    [InlineData("Ana Gómez", Correo, "   ", "La contraseña es obligatoria.")]
    [InlineData("Ana Gómez", "", EntornoControlAcceso.Password, "El correo es obligatorio.")]
    [InlineData("Ana Gómez", "ana-sin-arroba", EntornoControlAcceso.Password, "El formato del correo no es válido.")]
    [InlineData("", Correo, EntornoControlAcceso.Password, "El nombre es obligatorio.")]
    [InlineData("A", Correo, EntornoControlAcceso.Password, "El nombre debe tener entre 2 y 100 caracteres.")]
    public async Task Registrar_ConDatosInvalidos_SeRechazaConSuMensajeYNoCreaNada(string nombre, string correo, string password, string mensaje)
    {
        // Actuar
        var error = await Assert.ThrowsAsync<ValidacionException>(() => RegistrarAsync(correo, password, nombre));

        // Verificar
        Assert.Equal(mensaje, error.Message);
        Assert.Equal(0, _entorno.Leer(c => c.Usuarios.Count()));
        Assert.Equal(0, _entorno.Leer(c => c.CorreosEnCola.Count()));
    }

    // CA-ACC-05 · RF-CA-14, Hallazgo 3
    [Fact]
    public async Task Registrar_NombreDe101Caracteres_SeRechaza()
    {
        // Actuar
        var error = await Assert.ThrowsAsync<ValidacionException>(() => RegistrarAsync(nombre: new string('a', 101)));

        // Verificar
        Assert.Equal("El nombre debe tener entre 2 y 100 caracteres.", error.Message);
    }

    // CA-ACC-05 · RF-CA-14, Hallazgo 3
    [Theory]
    [InlineData(2)]
    [InlineData(100)]
    public async Task Registrar_NombreEnElLimiteYContrasenaDe8_SeAcepta(int largoNombre)
    {
        // Preparar
        var nombre = new string('a', largoNombre);

        // Actuar
        await RegistrarAsync(Correo, "Clave123", nombre);

        // Verificar
        Assert.Equal(nombre, _entorno.LeerUsuario(Correo).Nombre);
    }

    // CA-ACC-06 · RF-CA-15
    [Fact]
    public async Task IniciarSesion_SinActivarLaCuenta_SeRechaza()
    {
        // Preparar
        await RegistrarAsync();

        // Actuar
        var error = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.IniciarSesionAsync(Correo));

        // Verificar
        Assert.Equal("La cuenta no está activa.", error.Message);
    }

    // CA-ACC-07 · RF-CA-16
    [Fact]
    public async Task Activar_ConElEnlaceDelCorreo_ActivaLaCuentaYPermiteIniciarSesion()
    {
        // Preparar
        await RegistrarAsync();
        var token = _entorno.TokenActivacionVigente(Correo);

        // Actuar
        await _entorno.Auth().ActivarCuentaAsync(token);

        // Verificar
        Assert.True(EntornoControlAcceso.EsEnlaceAbsolutoCon(Assert.Single(_entorno.CorreosPara(Correo)).Cuerpo, token));
        Assert.True(_entorno.LeerUsuario(Correo).EstaActivo);
        Assert.True(_entorno.Leer(c => c.TokensActivacion.Single(t => t.Token == token).FueUsado));
        Assert.False(string.IsNullOrEmpty((await _entorno.IniciarSesionAsync(Correo)).Token));
    }

    // CA-ACC-08 · RF-CA-16
    [Fact]
    public async Task Activar_ConUnEnlaceYaUsado_SeRechaza()
    {
        // Preparar
        await RegistrarAsync();
        var token = _entorno.TokenActivacionVigente(Correo);
        await _entorno.Auth().ActivarCuentaAsync(token);

        // Actuar
        var error = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.Auth().ActivarCuentaAsync(token));

        // Verificar
        Assert.Equal("El token de activación ya fue utilizado.", error.Message);
    }

    // CA-ACC-08 · RF-CA-16
    [Fact]
    public async Task Activar_ConUnEnlaceVencido_SeRechazaYLaCuentaSigueInactiva()
    {
        // Preparar
        await RegistrarAsync();
        var token = _entorno.TokenActivacionVigente(Correo);
        _entorno.Modificar(c => c.TokensActivacion.Single(t => t.Token == token).ExpiracionUtc = DateTime.UtcNow.AddMinutes(-1));

        // Actuar
        var error = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.Auth().ActivarCuentaAsync(token));

        // Verificar
        Assert.Equal("El token de activación ha expirado.", error.Message);
        Assert.False(_entorno.LeerUsuario(Correo).EstaActivo);
    }

    // CA-ACC-08 · RF-CA-16, RD-07
    [Fact]
    public async Task Activar_ConUnEnlaceInexistenteOVacio_SeRechaza()
    {
        // Actuar
        var inexistente = await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.Auth().ActivarCuentaAsync("no-existe"));
        var vacio = await Assert.ThrowsAsync<ValidacionException>(() => _entorno.Auth().ActivarCuentaAsync(" "));

        // Verificar
        Assert.Equal("El token de activación no es válido.", inexistente.Message);
        Assert.Equal("El token es obligatorio.", vacio.Message);
    }

    // CA-ACC-09 · RF-CA-17
    [Fact]
    public async Task Reenviar_ParaUnaCuentaPendiente_InvalidaElEnlaceAnteriorYElNuevoActiva()
    {
        // Preparar
        await RegistrarAsync();
        var anterior = _entorno.TokenActivacionVigente(Correo);

        // Actuar
        await _entorno.Auth().ReenviarActivacionAsync("ANA@prueba.com");

        // Verificar
        var nuevo = _entorno.TokenActivacionVigente(Correo);
        Assert.NotEqual(anterior, nuevo);
        Assert.Equal(2, _entorno.CorreosPara(Correo).Count);
        await Assert.ThrowsAsync<AutenticacionException>(() => _entorno.Auth().ActivarCuentaAsync(anterior));
        await _entorno.Auth().ActivarCuentaAsync(nuevo);
        Assert.True(_entorno.LeerUsuario(Correo).EstaActivo);
    }

    // CA-ACC-09 · RF-CA-17
    [Fact]
    public async Task Reenviar_ParaUnCorreoInexistenteOUnaCuentaActiva_NoFallaNiEncolaCorreo()
    {
        // Preparar
        await _entorno.RegistrarActivoAsync("activa@prueba.com");
        var correosAntes = _entorno.Leer(c => c.CorreosEnCola.Count());

        // Actuar
        await _entorno.Auth().ReenviarActivacionAsync("nadie@prueba.com");
        await _entorno.Auth().ReenviarActivacionAsync("activa@prueba.com");
        await _entorno.Auth().ReenviarActivacionAsync("");

        // Verificar
        Assert.Equal(correosAntes, _entorno.Leer(c => c.CorreosEnCola.Count()));
        Assert.Equal(0, _entorno.Leer(c => c.Usuarios.Count(u => u.Correo == "nadie@prueba.com")));
    }
}
