using System.Reflection;
using API.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.Routing;

namespace API.Tests;

// RF-CA-05, RF-CA-06, RD-06 · criterio CA-ACC-27
public sealed class ControlAccesoControllersTests
{
    private static IEnumerable<MethodInfo> Acciones(Type controlador) =>
        controlador.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
            .Where(m => m.GetCustomAttributes<HttpMethodAttribute>().Any());

    private static string Plantilla(MethodInfo accion) =>
        accion.GetCustomAttributes<HttpMethodAttribute>().Select(a => a.Template ?? string.Empty).First();

    private static IReadOnlyList<AuthorizeAttribute> Exigencias(MethodInfo accion) =>
        [.. accion.DeclaringType!.GetCustomAttributes<AuthorizeAttribute>(), .. accion.GetCustomAttributes<AuthorizeAttribute>()];

    private static bool ExigeAdministrador(MethodInfo accion) =>
        Exigencias(accion).Any(a => a.Roles == "Administrador");

    // CA-ACC-27 · RF-CA-06, RF-CA-21
    [Fact]
    public void Usuarios_CadaAccionExigeElRolAdministradorYNingunaEsAnonima()
    {
        // Actuar
        var acciones = Acciones(typeof(UsuariosController)).ToList();

        // Verificar
        Assert.NotEmpty(acciones);
        Assert.All(acciones, a => Assert.True(ExigeAdministrador(a), a.Name));
        Assert.All(acciones, a => Assert.Null(a.GetCustomAttribute<AllowAnonymousAttribute>()));
    }

    // CA-ACC-27 · RF-CA-07, RF-CA-18, RF-CA-22
    [Fact]
    public void Auth_SoloLasAccionesDeLaSesionPropiaExigenSesion()
    {
        // Actuar
        var conSesion = Acciones(typeof(AuthController))
            .Where(a => Exigencias(a).Any())
            .Select(Plantilla)
            .Order()
            .ToList();

        // Verificar
        Assert.Equal(["cambiar-password", "logout", "yo"], conSesion);
    }

    // CA-ACC-27 · RF-GP-02 a RF-GP-04, RD-06
    [Fact]
    public void Permisos_ResolverYVerPendientesExigeAdministradorYPedirSoloSesion()
    {
        // Actuar
        var acciones = Acciones(typeof(PermisosController)).ToDictionary(Plantilla);

        // Verificar
        Assert.True(ExigeAdministrador(acciones["pendientes"]));
        Assert.True(ExigeAdministrador(acciones["{id:guid}/aprobar"]));
        Assert.True(ExigeAdministrador(acciones["{id:guid}/rechazar"]));
        Assert.False(ExigeAdministrador(acciones[""]));
        Assert.NotEmpty(Exigencias(acciones[""]));
        Assert.False(ExigeAdministrador(acciones["mias"]));
    }
}
