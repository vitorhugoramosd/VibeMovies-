using Microsoft.AspNetCore.Mvc;
using VibeMovies.Api.Infrastructure;
using VibeMovies.Application.Interfaces;
using VibeMovies.Domain.Models;
using VibeMovies.Infrastructure.External;

namespace VibeMovies.Api.Controllers;

/// <summary>
/// Configurações locais do VibeMovies. Hoje: a chave do TMDB, salva no servidor (tmdb.key) para o app desktop,
/// o modo web e o Jarvis usarem o catálogo completo sem enviar header. Só aceita requisições da própria máquina.
/// </summary>
[ApiController]
[Route("api/settings")]
[LoopbackOnly("As configurações do VibeMovies só podem ser alteradas neste computador (localhost).")]
public class SettingsController : ControllerBase
{
    private readonly ITmdbKeyStore _keyStore;
    private readonly ITmdbKeyValidator _validator;
    private readonly IConfiguration _configuration;
    private readonly ILogger<SettingsController> _logger;

    public SettingsController(ITmdbKeyStore keyStore, ITmdbKeyValidator validator, IConfiguration configuration, ILogger<SettingsController> logger)
    {
        _keyStore = keyStore;
        _validator = validator;
        _configuration = configuration;
        _logger = logger;
    }

    private string? HeaderKey => Request.Headers[TmdbKeyResolver.HeaderName].FirstOrDefault();

    /// <summary>Estado da chave do TMDB. <c>?check=true</c> valida a chave em uso contra o TMDB.</summary>
    [HttpGet("tmdb")]
    public async Task<ActionResult<TmdbSettingsDto>> GetTmdb([FromQuery] bool check = false, CancellationToken ct = default)
    {
        var resolution = TmdbKeyResolver.Resolve(HeaderKey, _keyStore, _configuration);
        TmdbKeyCheckResult? result = null;
        if (check && resolution.HasKey)
            result = await _validator.ValidateAsync(resolution.ApiKey!, ct);
        return Ok(BuildStatus(resolution, result));
    }

    /// <summary>Valida a chave no TMDB e, se aceita, salva em tmdb.key (substitui a anterior).</summary>
    [HttpPut("tmdb")]
    public async Task<ActionResult<TmdbSettingsDto>> PutTmdb([FromBody] TmdbApiKeyRequest? body, CancellationToken ct = default)
    {
        var key = TmdbKeyResolver.NormalizeUserKey(body?.ApiKey);
        if (key is null)
        {
            return GlobalExceptionHandler.Problem(StatusCodes.Status400BadRequest,
                "Chave do TMDB inválida. Cole a \"Chave da API\" (32 letras e números) ou o \"Token de Leitura da API\" (começa com eyJ) em themoviedb.org → Configurações → API.",
                "Chave inválida");
        }

        var check = await _validator.ValidateAsync(key, ct);
        if (check == TmdbKeyCheckResult.Invalid)
        {
            return GlobalExceptionHandler.Problem(StatusCodes.Status400BadRequest,
                "Chave do TMDB inválida: o TMDB recusou essa chave. Confira se copiou a chave inteira em themoviedb.org → Configurações → API.",
                "Chave inválida");
        }

        if (check == TmdbKeyCheckResult.Unreachable)
        {
            return GlobalExceptionHandler.Problem(StatusCodes.Status502BadGateway,
                "Não foi possível contatar o TMDB para validar a chave. Verifique sua conexão com a internet e tente novamente.",
                "TMDB indisponível");
        }

        _keyStore.SaveKey(key);
        _logger.LogInformation("Chave do TMDB salva em {Path}.", _keyStore.FilePath);
        return Ok(BuildStatus(TmdbKeyResolver.Resolve(null, _keyStore, _configuration), TmdbKeyCheckResult.Valid));
    }

    /// <summary>Remove a chave salva (tmdb.key). Chaves da configuração/variáveis de ambiente continuam valendo.</summary>
    [HttpDelete("tmdb")]
    public ActionResult<TmdbSettingsDto> DeleteTmdb()
    {
        _keyStore.DeleteKey();
        return Ok(BuildStatus(TmdbKeyResolver.Resolve(HeaderKey, _keyStore, _configuration), null));
    }

    public static TmdbSettingsDto BuildStatus(TmdbKeyResolution resolution, TmdbKeyCheckResult? check)
    {
        if (!resolution.HasKey)
        {
            return new TmdbSettingsDto
            {
                Configured = false,
                Source = TmdbKeyResolver.Sources.None,
                Valid = null,
                KeyHint = null,
                Message = "Nenhuma chave do TMDB conectada. Você está vendo o catálogo curado offline; conecte uma chave gratuita para ver o catálogo completo."
            };
        }

        var origin = resolution.Source switch
        {
            TmdbKeyResolver.Sources.Header => "Chave do TMDB enviada por este navegador.",
            TmdbKeyResolver.Sources.Stored => "Chave do TMDB salva neste computador.",
            TmdbKeyResolver.Sources.Config => "Chave do TMDB definida na configuração do servidor (Tmdb:ApiKey).",
            _ => "Chave do TMDB definida por variável de ambiente."
        };

        var (valid, status) = check switch
        {
            TmdbKeyCheckResult.Valid => ((bool?)true, " Catálogo completo ativo."),
            TmdbKeyCheckResult.Invalid => (false, " O TMDB recusou essa chave — conecte uma nova."),
            TmdbKeyCheckResult.Unreachable => (null, " Não foi possível contatar o TMDB para validá-la agora."),
            _ => (null, " Catálogo completo ativo.")
        };

        return new TmdbSettingsDto
        {
            Configured = true,
            Source = resolution.Source,
            Valid = valid,
            KeyHint = TmdbKeyResolver.Hint(resolution.ApiKey),
            Message = origin + status
        };
    }
}
