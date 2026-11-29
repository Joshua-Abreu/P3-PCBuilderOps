using Core.Auth.Domain;
using Core.Auth.Exceptions;
using Core.Data;
using Core.Notifications.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Core.Auth.Services;

public class AuthService : IAuthService
{
    private const int MaxIntentosFallidos = 5;
    private const int BloqueoMinutos = 15;

    private readonly AppDbContext _dbContext;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IInputValidator _inputValidator;
    private readonly IJwtService _jwtService;
    private readonly IConfiguration _configuration;
    private readonly IEncoladorCorreos _encolador;

    public AuthService(
        AppDbContext dbContext,
        IPasswordHasher passwordHasher,
        IInputValidator inputValidator,
        IJwtService jwtService,
        IConfiguration configuration,
        IEncoladorCorreos encolador)
    {
        _dbContext = dbContext;
        _passwordHasher = passwordHasher;
        _inputValidator = inputValidator;
        _jwtService = jwtService;
        _configuration = configuration;
        _encolador = encolador;
    }

    public async Task RegistrarAsync(string nombre, string correo, string password, CancellationToken ct = default)
    {
        _inputValidator.ValidarNombre(nombre);
        _inputValidator.ValidarCorreo(correo);
        _inputValidator.ValidarPassword(password);

        correo = correo.Trim().ToLowerInvariant();

        var existe = await _dbContext.Usuarios
            .AnyAsync(u => u.Correo == correo, ct);

        if (existe)
            throw new AutenticacionException("El correo ya está registrado.");

        var usuario = new Usuario
        {
            Id = Guid.NewGuid(),
            Nombre = nombre.Trim(),
            Correo = correo,
            PasswordHash = _passwordHasher.Hash(password),
            Rol = RolUsuario.Estandar,
            EstaActivo = false,
            FechaCreacionUtc = DateTime.UtcNow,
            IntentosFallidos = 0
        };

        var tokenActivacion = new TokenActivacion
        {
            Id = Guid.NewGuid(),
            UsuarioId = usuario.Id,
            Token = Guid.NewGuid().ToString("N"),
            ExpiracionUtc = DateTime.UtcNow.AddHours(24),
            FueUsado = false
        };

        var enlaceActivacion = UrlBaseAplicacion.EnlaceActivacion(_configuration, tokenActivacion.Token);

        _dbContext.Usuarios.Add(usuario);
        _dbContext.TokensActivacion.Add(tokenActivacion);
        _encolador.Encolar(correo, "Activa tu cuenta", $"Haz clic en el siguiente enlace para activar tu cuenta: {enlaceActivacion}");

        // Hallazgo 2 (Asignación 3), RF-CA-01
        try
        {
            await _dbContext.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            if (!await _dbContext.Usuarios.AsNoTracking().AnyAsync(u => u.Correo == correo, ct))
                throw;

            throw new AutenticacionException("El correo ya está registrado.");
        }
    }

    public async Task ActivarCuentaAsync(string token, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(token))
            throw new ValidacionException("El token es obligatorio.");

        var tokenActivacion = await _dbContext.TokensActivacion
            .FirstOrDefaultAsync(t => t.Token == token, ct);

        if (tokenActivacion is null)
            throw new AutenticacionException("El token de activación no es válido.");

        if (tokenActivacion.FueUsado)
            throw new AutenticacionException("El token de activación ya fue utilizado.");

        if (tokenActivacion.ExpiracionUtc < DateTime.UtcNow)
            throw new AutenticacionException("El token de activación ha expirado.");

        tokenActivacion.FueUsado = true;

        var usuario = await _dbContext.Usuarios
            .FirstOrDefaultAsync(u => u.Id == tokenActivacion.UsuarioId, ct);

        if (usuario is null)
            throw new AutenticacionException("No se encontró el usuario asociado al token.");

        usuario.EstaActivo = true;

        await _dbContext.SaveChangesAsync(ct);
    }

    public async Task ReenviarActivacionAsync(string correo, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(correo))
            return;

        correo = correo.Trim().ToLowerInvariant();

        var usuario = await _dbContext.Usuarios
            .FirstOrDefaultAsync(u => u.Correo == correo, ct);

        if (usuario is null || usuario.EstaActivo)
            return;

        var tokensAnteriores = await _dbContext.TokensActivacion
            .Where(t => t.UsuarioId == usuario.Id && !t.FueUsado)
            .ToListAsync(ct);

        foreach (var t in tokensAnteriores)
        {
            t.FueUsado = true;
        }

        var nuevoToken = new TokenActivacion
        {
            Id = Guid.NewGuid(),
            UsuarioId = usuario.Id,
            Token = Guid.NewGuid().ToString("N"),
            ExpiracionUtc = DateTime.UtcNow.AddHours(24),
            FueUsado = false
        };

        var enlaceActivacion = UrlBaseAplicacion.EnlaceActivacion(_configuration, nuevoToken.Token);
        await using var transaction = await _dbContext.Database.BeginTransactionAsync(ct);

        try
        {
            _dbContext.TokensActivacion.Add(nuevoToken);
            _encolador.Encolar(correo, "Activa tu cuenta", $"Haz clic en el siguiente enlace para activar tu cuenta: {enlaceActivacion}");

            await _dbContext.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }
        catch
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
    }

    public async Task<LoginResultado> LoginAsync(string correo, string password, CancellationToken ct = default)
    {
        _inputValidator.ValidarCorreo(correo);

        correo = correo.Trim().ToLowerInvariant();

        var usuario = await _dbContext.Usuarios
            .FirstOrDefaultAsync(u => u.Correo == correo, ct);

        if (usuario is null)
            throw new AutenticacionException("Credenciales incorrectas.");

        if (!usuario.EstaActivo)
            throw new AutenticacionException("La cuenta no está activa.");

        if (usuario.BloqueadoHastaUtc is { } bloqueadoHasta && bloqueadoHasta > DateTime.UtcNow)
            throw new AutenticacionException(MensajeBloqueo(bloqueadoHasta));

        if (!_passwordHasher.Verificar(password, usuario.PasswordHash))
        {
            usuario.IntentosFallidos++;

            if (usuario.IntentosFallidos >= MaxIntentosFallidos)
            {
                usuario.BloqueadoHastaUtc = DateTime.UtcNow.AddMinutes(BloqueoMinutos);
                usuario.IntentosFallidos = 0;
            }

            await _dbContext.SaveChangesAsync(ct);
            throw new AutenticacionException("Credenciales incorrectas.");
        }

        usuario.IntentosFallidos = 0;
        usuario.BloqueadoHastaUtc = null;

        var sesionId = Guid.NewGuid();
        var emitido = _jwtService.GenerarToken(usuario.Id, usuario.Correo, usuario.Rol, sesionId);

        // RF-CA-03, RF-CA-18
        var sesion = new SesionUsuario
        {
            Id = sesionId,
            UsuarioId = usuario.Id,
            TokenJwt = emitido.Token,
            FechaCreacionUtc = DateTime.UtcNow,
            ExpiracionUtc = emitido.ExpiracionUtc,
            EstaRevocada = false
        };

        _dbContext.SesionesUsuario.Add(sesion);
        await _dbContext.SaveChangesAsync(ct);

        return new LoginResultado(emitido.Token, sesion.ExpiracionUtc, usuario.DebeCambiarPassword);
    }

    // RF-CA-19
    private static string MensajeBloqueo(DateTime bloqueadoHastaUtc)
    {
        var minutos = Math.Max(1, (int)Math.Ceiling((bloqueadoHastaUtc - DateTime.UtcNow).TotalMinutes));
        return $"La cuenta está bloqueada temporalmente. Intenta de nuevo en {minutos} {(minutos == 1 ? "minuto" : "minutos")}.";
    }

    public async Task LogoutAsync(string tokenJwt, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(tokenJwt))
            return;

        var sesion = await _dbContext.SesionesUsuario
            .FirstOrDefaultAsync(s => s.TokenJwt == tokenJwt && !s.EstaRevocada, ct);

        if (sesion is null)
            return;

        sesion.EstaRevocada = true;
        sesion.FechaRevocacionUtc = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync(ct);
    }

    public async Task<UsuarioAutenticado?> ObtenerUsuarioPorIdAsync(Guid usuarioId, CancellationToken ct = default)
    {
        var usuario = await _dbContext.Usuarios
            .FirstOrDefaultAsync(u => u.Id == usuarioId, ct);

        if (usuario is null)
            return null;

        return new UsuarioAutenticado(usuario.Id, usuario.Nombre, usuario.Correo, usuario.Rol);
    }
}
