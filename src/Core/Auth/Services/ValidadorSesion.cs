using Core.Data;
using Microsoft.EntityFrameworkCore;

namespace Core.Auth.Services;

// RF-CA-12, RF-CA-18, RF-CA-20, RD-12
public class ValidadorSesion : IValidadorSesion
{
    private readonly AppDbContext _dbContext;
    private readonly TimeProvider _reloj;

    public ValidadorSesion(AppDbContext dbContext, TimeProvider reloj)
    {
        _dbContext = dbContext;
        _reloj = reloj;
    }

    public async Task<string?> MotivoDeRechazoAsync(string? identificadorSesion, CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(identificadorSesion) || !Guid.TryParse(identificadorSesion, out var sesionId))
            return "Token sin identificador de sesión válido.";

        var sesion = await _dbContext.SesionesUsuario
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == sesionId, ct);

        if (sesion is null)
            return "Sesión no encontrada.";

        if (sesion.EstaRevocada)
            return "Sesión revocada.";

        if (sesion.ExpiracionUtc <= _reloj.GetUtcNow().UtcDateTime)
            return "Sesión expirada.";

        var usuarioActivo = await _dbContext.Usuarios
            .AsNoTracking()
            .AnyAsync(u => u.Id == sesion.UsuarioId && u.EstaActivo, ct);

        return usuarioActivo ? null : "Usuario inactivo o no encontrado.";
    }
}
