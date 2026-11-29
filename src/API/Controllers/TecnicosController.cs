using Core.Permisos.Domain;
using Core.Permisos.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

// FN-02, RF-GP-05, RD-06
[ApiController]
[Route("api/taller/tecnicos")]
[Authorize(Roles = "Administrador")]
public class TecnicosController : ControllerBase
{
    private readonly IGestionPermisosService _gestionPermisos;

    public TecnicosController(IGestionPermisosService gestionPermisos)
    {
        _gestionPermisos = gestionPermisos;
    }

    [HttpGet]
    public async Task<IActionResult> Listar(CancellationToken ct) =>
        Ok(await _gestionPermisos.ListarTitularesAsync(TipoPermiso.OperarTaller, ct));
}
