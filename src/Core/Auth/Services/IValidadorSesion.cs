namespace Core.Auth.Services;

// RF-CA-12, RF-CA-18, RF-CA-20
public interface IValidadorSesion
{
    Task<string?> MotivoDeRechazoAsync(string? identificadorSesion, CancellationToken ct = default);
}
