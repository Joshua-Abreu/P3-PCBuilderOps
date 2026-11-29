using System.Reflection;
using API.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;

namespace API.Tests;

// RD-06, RF-GP-05 · cambios B5 y B6 de docs/frontend.md
public sealed class TallerControllerTests
{
    // B6 · RD-06
    [Fact]
    public void LaListaDeTecnicos_ExigeElRolAdministradorYSoloSeConsulta()
    {
        // Preparar
        var controlador = typeof(TecnicosController);

        // Actuar
        var autorizacion = controlador.GetCustomAttribute<AuthorizeAttribute>();
        var verbos = controlador.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
            .SelectMany(m => m.GetCustomAttributes<HttpMethodAttribute>())
            .SelectMany(a => a.HttpMethods)
            .Distinct();

        // Verificar
        Assert.Equal("Administrador", autorizacion?.Roles);
        Assert.Equal("api/taller/tecnicos", controlador.GetCustomAttribute<RouteAttribute>()?.Template);
        Assert.Equal(new[] { "GET" }, verbos);
        Assert.DoesNotContain(controlador.GetMethods(), m => m.GetCustomAttribute<AllowAnonymousAttribute>() is not null);
    }

    // B5 · RF-GP-05
    [Fact]
    public void ElTaller_ExponeElDetalleDeUnaOrdenPorGet()
    {
        // Actuar
        var accion = typeof(TallerController).GetMethod(nameof(TallerController.Obtener));
        var get = accion?.GetCustomAttribute<HttpGetAttribute>();

        // Verificar
        Assert.NotNull(get);
        Assert.Equal("{id:guid}", get.Template);
    }
}
