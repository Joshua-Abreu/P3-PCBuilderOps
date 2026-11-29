using System.IdentityModel.Tokens.Jwt;
using Core.Auditoria.Services;
using Core.Auth.Domain;
using Core.Auth.Services;
using Core.Data;
using Core.Notifications.Domain;
using Core.Notifications.Services;
using Core.Tests.Soporte;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Core.Tests.Auth;

public sealed class HashDePrueba : IPasswordHasher
{
    public string Hash(string password) => $"hash:{password}";
    public bool Verificar(string password, string hash) => hash == Hash(password);
}

// RD-12: Control de acceso con sus servicios reales sobre SQLite en memoria.
public sealed class EntornoControlAcceso : IDisposable
{
    public const string Password = "Clave12345";

    public static readonly ConfiguracionJwt Jwt = new("clave-de-pruebas-con-mas-de-32-bytes-1234567", "Pruebas", "Pruebas", 60);

    private readonly IConfiguration _configuracion = new ConfigurationBuilder().Build();

    public BaseDeDatosEnMemoria BaseDeDatos { get; } = new();

    public void Dispose() => BaseDeDatos.Dispose();

    public AuthService Auth(AppDbContext? contexto = null, ConfiguracionJwt? jwt = null)
    {
        contexto ??= BaseDeDatos.NuevoContexto();
        return new AuthService(contexto, new HashDePrueba(), new InputValidator(), new JwtService(jwt ?? Jwt), _configuracion, new EncoladorCorreos(contexto, TimeProvider.System));
    }

    public PasswordService Passwords()
    {
        var contexto = BaseDeDatos.NuevoContexto();
        return new PasswordService(contexto, new HashDePrueba(), new InputValidator(), _configuracion, new EncoladorCorreos(contexto, TimeProvider.System), new Auditor(contexto, TimeProvider.System));
    }

    public UsuarioAdminService Administracion(AppDbContext? contexto = null)
    {
        contexto ??= BaseDeDatos.NuevoContexto();
        return new UsuarioAdminService(contexto, new HashDePrueba(), new InputValidator(), _configuracion, new EncoladorCorreos(contexto, TimeProvider.System), new Auditor(contexto, TimeProvider.System));
    }

    public async Task<Guid> RegistrarActivoAsync(string correo, string nombre = "Usuario de prueba")
    {
        await Auth().RegistrarAsync(nombre, correo, Password);
        await Auth().ActivarCuentaAsync(TokenActivacionVigente(correo));
        return LeerUsuario(correo).Id;
    }

    public async Task<Guid> CrearAdministradorAsync(string correo)
    {
        var detalle = await Administracion().CrearAsync("Administrador de prueba", correo, Password, RolUsuario.Administrador, activarInmediatamente: true);
        return detalle.Id;
    }

    public Task<LoginResultado> IniciarSesionAsync(string correo, string password = Password) =>
        Auth().LoginAsync(correo, password);

    public T Leer<T>(Func<AppDbContext, T> consulta)
    {
        using var contexto = BaseDeDatos.NuevoContexto();
        return consulta(contexto);
    }

    public Usuario LeerUsuario(string correo) =>
        Leer(c => c.Usuarios.AsNoTracking().Single(u => u.Correo == correo));

    public List<CorreoEnCola> CorreosPara(string correo) =>
        Leer(c => c.CorreosEnCola.AsNoTracking().Where(m => m.Destinatario == correo).ToList());

    public string TokenActivacionVigente(string correo) =>
        Leer(c =>
        {
            var usuarioId = c.Usuarios.AsNoTracking().Single(u => u.Correo == correo).Id;
            return c.TokensActivacion.AsNoTracking().Single(t => t.UsuarioId == usuarioId && !t.FueUsado).Token;
        });

    public string TokenRecuperacionVigente(Guid usuarioId) =>
        Leer(c => c.TokensRecuperacion.AsNoTracking().Single(t => t.UsuarioId == usuarioId && !t.FueUsado).Token);

    public void Modificar(Action<AppDbContext> cambio)
    {
        using var contexto = BaseDeDatos.NuevoContexto();
        cambio(contexto);
        contexto.SaveChanges();
    }

    public SesionUsuario Sesion(Guid sesionId) =>
        Leer(c => c.SesionesUsuario.AsNoTracking().Single(s => s.Id == sesionId));

    public static Guid SesionDe(string jwt) =>
        Guid.Parse(new JwtSecurityTokenHandler().ReadJwtToken(jwt).Id);

    public static bool EsEnlaceAbsolutoCon(string cuerpo, string token) =>
        cuerpo.Split(' ').Any(palabra =>
            Uri.TryCreate(palabra, UriKind.Absolute, out var uri)
            && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps)
            && uri.Query.Contains($"token={token}"));
}
