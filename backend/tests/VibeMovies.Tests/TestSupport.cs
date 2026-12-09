using System.Collections.Concurrent;
using System.Net;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Web;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using VibeMovies.Application.Interfaces;
using VibeMovies.Infrastructure.External;
using VibeMovies.Infrastructure.Persistence;

namespace VibeMovies.Tests;

/// <summary>HttpClient sem chave do TMDB — os serviços caem no catálogo curado (modo offline).</summary>
public sealed class FakeHttpClientFactory : IHttpClientFactory
{
    private readonly HttpMessageHandler? _handler;

    public FakeHttpClientFactory(HttpMessageHandler? handler = null) => _handler = handler;

    /// <summary>Com handler: mesmo pipeline da API (TmdbApiKeyQueryHandler converte a chave v3 em ?api_key=).</summary>
    public HttpClient CreateClient(string name) => _handler is null
        ? new HttpClient { BaseAddress = new Uri("https://api.themoviedb.org/3/") }
        : new HttpClient(new TmdbApiKeyQueryHandler { InnerHandler = _handler }, disposeHandler: false) { BaseAddress = new Uri("https://api.themoviedb.org/3/") };
}

/// <summary>
/// TMDB falso: responde com os JSONs gravados em Fixtures/Tmdb. Aceita só as chaves de <see cref="ValidKeys"/>
/// (v3 via ?api_key= ou v4 via Bearer); <see cref="UnreachableKey"/> simula falha de rede.
/// </summary>
public sealed class FakeTmdbHandler : HttpMessageHandler
{
    public const string ValidV3Key = "0123456789abcdef0123456789abcdef";
    public const string RejectedV3Key = "ffffffffffffffffffffffffffffffff";
    public const string UnreachableKey = "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";

    public HashSet<string> ValidKeys { get; } = new(StringComparer.Ordinal) { ValidV3Key };
    public ConcurrentQueue<Uri> Requests { get; } = new();

    public int CountRequests(string pathFragment) => Requests.Count(u => u.AbsolutePath.Contains(pathFragment, StringComparison.Ordinal));

    public static string Fixture(string name) =>
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Fixtures", "Tmdb", name));

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var uri = request.RequestUri!;
        Requests.Enqueue(uri);
        var query = HttpUtility.ParseQueryString(uri.Query);
        var key = query["api_key"] ?? request.Headers.Authorization?.Parameter;

        if (key == UnreachableKey) throw new HttpRequestException("Rede indisponível (simulado).");
        if (key is null || !ValidKeys.Contains(key)) return Task.FromResult(Json(HttpStatusCode.Unauthorized, Fixture("error-401.json")));

        var path = uri.AbsolutePath.StartsWith("/3/", StringComparison.Ordinal) ? uri.AbsolutePath[3..] : uri.AbsolutePath.TrimStart('/');
        var page = int.TryParse(query["page"], out var p) ? p : 1;

        string? body = path switch
        {
            "authentication" => Fixture("authentication-ok.json"),
            "discover/movie" or "trending/movie/week" or "movie/popular" or "movie/top_rated" or "movie/now_playing" or "movie/upcoming" => WithPage(Fixture("trending-movie-week.json"), page),
            "search/movie" => WithPage(Fixture("search-movie-matrix.json"), page),
            _ when Regex.IsMatch(path, @"^movie/\d+/watch/providers$") => Fixture("movie-watch-providers.json"),
            _ => null
        };

        return Task.FromResult(body is null
            ? Json(HttpStatusCode.NotFound, "{\"status_code\":34,\"status_message\":\"The resource you requested could not be found.\"}")
            : Json(HttpStatusCode.OK, body));
    }

    private static string WithPage(string json, int page)
    {
        var node = JsonNode.Parse(json)!;
        node["page"] = page;
        return node.ToJsonString();
    }

    private static HttpResponseMessage Json(HttpStatusCode status, string body) =>
        new(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
}

/// <summary>ITmdbKeyStore em memória.</summary>
public sealed class InMemoryTmdbKeyStore : ITmdbKeyStore
{
    private string? _key;
    public InMemoryTmdbKeyStore(string? key = null) => _key = key;
    public string? GetKey() => _key;
    public void SaveKey(string apiKey) => _key = apiKey;
    public bool DeleteKey() { var had = _key is not null; _key = null; return had; }
    public string FilePath => "(memória)";
}

/// <summary>Banco SQLite em memória (relacional de verdade); a conexão fica aberta enquanto o contexto viver.</summary>
public sealed class SqliteTestDb : IDisposable
{
    private readonly SqliteConnection _connection;
    public VibeMoviesDbContext Db { get; }

    public SqliteTestDb()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();
        Db = new VibeMoviesDbContext(new DbContextOptionsBuilder<VibeMoviesDbContext>().UseSqlite(_connection).Options);
        Db.Database.EnsureCreated();
    }

    public TmdbHttpClientService CreateTmdbService() => new(
        new FakeHttpClientFactory(),
        new ConfigurationBuilder().AddInMemoryCollection().Build(),
        Db,
        NullLogger<TmdbHttpClientService>.Instance);

    /// <summary>Serviço apontando para o TMDB falso, com chave salva e cache de respostas opcionais.</summary>
    public TmdbHttpClientService CreateTmdbService(HttpMessageHandler handler, ITmdbKeyStore? keyStore = null, IMemoryCache? cache = null, IDictionary<string, string?>? config = null) => new(
        new FakeHttpClientFactory(handler),
        new ConfigurationBuilder().AddInMemoryCollection(config ?? new Dictionary<string, string?>()).Build(),
        Db,
        NullLogger<TmdbHttpClientService>.Instance,
        keyStore,
        cache);

    public void Dispose()
    {
        Db.Dispose();
        _connection.Dispose();
    }
}

public sealed class FixedTimeProvider : TimeProvider
{
    private readonly DateTimeOffset _utcNow;
    private readonly TimeZoneInfo _zone;

    public FixedTimeProvider(DateTimeOffset utcNow, TimeZoneInfo? zone = null)
    {
        _utcNow = utcNow;
        _zone = zone ?? TimeZoneInfo.Utc;
    }

    public override DateTimeOffset GetUtcNow() => _utcNow;
    public override TimeZoneInfo LocalTimeZone => _zone;
}
