using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;
using VibeMovies.Application.Interfaces;

namespace VibeMovies.Infrastructure.External;

/// <summary>Chave resolvida e de onde ela veio ("header" | "stored" | "config" | "env" | "none").</summary>
public sealed record TmdbKeyResolution(string? ApiKey, string Source)
{
    public bool HasKey => !string.IsNullOrWhiteSpace(ApiKey);
}

/// <summary>
/// Ordem de resolução da chave do TMDB: header <c>X-TMDB-Api-Key</c> &gt; arquivo salvo (<c>tmdb.key</c>)
/// &gt; configuração <c>Tmdb:ApiKey</c>/<c>Tmdb:ReadAccessToken</c> &gt; variáveis de ambiente <c>TMDB__ApiKey</c>/<c>TMDB_API_KEY</c>.
/// </summary>
public static partial class TmdbKeyResolver
{
    public const string HeaderName = "X-TMDB-Api-Key";

    public static class Sources
    {
        public const string Header = "header";
        public const string Stored = "stored";
        public const string Config = "config";
        public const string Env = "env";
        public const string None = "none";
    }

    public static TmdbKeyResolution Resolve(string? headerKey, ITmdbKeyStore? store, IConfiguration? configuration)
    {
        if (!string.IsNullOrWhiteSpace(headerKey))
            return new TmdbKeyResolution(headerKey.Trim(), Sources.Header);

        var stored = store?.GetKey();
        if (!string.IsNullOrWhiteSpace(stored))
            return new TmdbKeyResolution(stored.Trim(), Sources.Stored);

        var envDouble = Environment.GetEnvironmentVariable("TMDB__ApiKey");
        var envSingle = Environment.GetEnvironmentVariable("TMDB_API_KEY");

        var configKey = new[] { configuration?["Tmdb:ApiKey"], configuration?["Tmdb:ReadAccessToken"] }
            .FirstOrDefault(k => !string.IsNullOrWhiteSpace(k));
        if (!string.IsNullOrWhiteSpace(configKey))
        {
            // O provider de variáveis de ambiente do ASP.NET mapeia TMDB__ApiKey em "Tmdb:ApiKey": nesse caso a origem real é "env"
            var fromEnv = string.Equals(configKey.Trim(), envDouble?.Trim(), StringComparison.Ordinal);
            return new TmdbKeyResolution(configKey.Trim(), fromEnv ? Sources.Env : Sources.Config);
        }

        var envKey = new[] { envDouble, envSingle }.FirstOrDefault(k => !string.IsNullOrWhiteSpace(k));
        return string.IsNullOrWhiteSpace(envKey)
            ? new TmdbKeyResolution(null, Sources.None)
            : new TmdbKeyResolution(envKey.Trim(), Sources.Env);
    }

    /// <summary>
    /// Limpa o que o usuário colou (espaços, "Bearer ", "api_key=") e confere o formato:
    /// chave v3 = 32 hexadecimais; token v4 = JWT "eyJ…" com 3 partes. Null quando o formato não bate.
    /// </summary>
    public static string? NormalizeUserKey(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var key = raw.Trim().Trim('"', '\'').Trim();
        if (key.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)) key = key[7..].Trim();
        if (key.StartsWith("api_key=", StringComparison.OrdinalIgnoreCase)) key = key[8..].Trim();

        if (V3KeyRegex().IsMatch(key)) return key.ToLowerInvariant();
        if (V4TokenRegex().IsMatch(key)) return key;
        return null;
    }

    public static bool IsV4Token(string apiKey) => apiKey.StartsWith("eyJ", StringComparison.Ordinal);

    /// <summary>Final da chave para exibição ("…a1b2").</summary>
    public static string? Hint(string? apiKey) =>
        string.IsNullOrWhiteSpace(apiKey) ? null : "…" + apiKey.Trim()[^Math.Min(4, apiKey.Trim().Length)..];

    /// <summary>Hash curto da chave (para chave de cache; nunca a chave em si).</summary>
    public static string Fingerprint(string? apiKey) =>
        string.IsNullOrWhiteSpace(apiKey)
            ? "nokey"
            : Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(apiKey.Trim())))[..16];

    [GeneratedRegex("^[0-9a-fA-F]{32}$")]
    private static partial Regex V3KeyRegex();

    [GeneratedRegex(@"^eyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+$")]
    private static partial Regex V4TokenRegex();
}
