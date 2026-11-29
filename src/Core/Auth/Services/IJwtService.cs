using System.Security.Claims;
using Core.Auth.Domain;

namespace Core.Auth.Services;

public interface IJwtService
{
    TokenEmitido GenerarToken(Guid usuarioId, string correo, RolUsuario rol, Guid sesionId);
    ClaimsPrincipal? ValidarToken(string token);
}

// RF-CA-03, RF-CA-18
public record TokenEmitido(string Token, DateTime ExpiracionUtc);
