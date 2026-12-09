using System.Net;
using Microsoft.Extensions.Logging;
using VibeMovies.Application.Interfaces;

namespace VibeMovies.Infrastructure.External;

/// <summary>Valida a chave chamando <c>GET authentication</c> do TMDB (200 = válida; 401/403 = recusada; resto = TMDB indisponível).</summary>
public sealed class TmdbKeyValidator : ITmdbKeyValidator
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<TmdbKeyValidator> _logger;

    public TmdbKeyValidator(IHttpClientFactory httpClientFactory, ILogger<TmdbKeyValidator> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public async Task<TmdbKeyCheckResult> ValidateAsync(string apiKey, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(apiKey)) return TmdbKeyCheckResult.Invalid;

        try
        {
            var client = TmdbHttpClientService.CreateAuthorizedClient(_httpClientFactory, apiKey.Trim());
            using var response = await client.GetAsync("authentication", ct);
            if (response.IsSuccessStatusCode) return TmdbKeyCheckResult.Valid;
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden) return TmdbKeyCheckResult.Invalid;

            _logger.LogWarning("TMDB respondeu {Status} ao validar a chave.", (int)response.StatusCode);
            return TmdbKeyCheckResult.Unreachable;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            _logger.LogWarning(ex, "Não foi possível contatar o TMDB para validar a chave.");
            return TmdbKeyCheckResult.Unreachable;
        }
    }
}
