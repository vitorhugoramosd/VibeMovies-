using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using VibeMovies.Api;
using VibeMovies.Api.Controllers;
using VibeMovies.Api.Infrastructure;
using VibeMovies.Application.Catalog;
using VibeMovies.Domain.Models;
using VibeMovies.Infrastructure.External;
using Xunit;

namespace VibeMovies.Tests;

public class TmdbKeyTests
{
    [Fact]
    public void Resolve_ShouldPreferHeaderThenStoredThenConfig()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Tmdb:ApiKey"] = "config-key" }).Build();
        var store = new InMemoryTmdbKeyStore("stored-key");

        var header = TmdbKeyResolver.Resolve("header-key", store, config);
        Assert.Equal(("header-key", "header"), (header.ApiKey, header.Source));

        var stored = TmdbKeyResolver.Resolve("  ", store, config);
        Assert.Equal(("stored-key", "stored"), (stored.ApiKey, stored.Source));

        store.DeleteKey();
        var fromConfig = TmdbKeyResolver.Resolve(null, store, config);
        Assert.Equal(("config-key", "config"), (fromConfig.ApiKey, fromConfig.Source));

        var token = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Tmdb:ReadAccessToken"] = "eyJtoken" }).Build();
        Assert.Equal("eyJtoken", TmdbKeyResolver.Resolve(null, null, token).ApiKey);
    }

    [Theory]
    [InlineData("0123456789ABCDEF0123456789abcdef", "0123456789abcdef0123456789abcdef")]
    [InlineData("  api_key=0123456789abcdef0123456789abcdef ", "0123456789abcdef0123456789abcdef")]
    [InlineData("Bearer eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJ4In0.c2lnbmF0dXJl", "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJ4In0.c2lnbmF0dXJl")]
    [InlineData("chave-qualquer", null)]
    [InlineData("0123456789abcdef", null)]
    [InlineData("", null)]
    public void NormalizeUserKey_ShouldAcceptV3AndV4Only(string raw, string? expected) =>
        Assert.Equal(expected, TmdbKeyResolver.NormalizeUserKey(raw));

    [Fact]
    public void FileKeyStore_ShouldPersistCacheAndDelete()
    {
        var dir = Path.Combine(Path.GetTempPath(), "vibemovies-tmdbkey-" + Guid.NewGuid().ToString("N"));
        try
        {
            var store = new FileTmdbKeyStore(dir);
            Assert.Null(store.GetKey());

            store.SaveKey(FakeTmdbHandler.ValidV3Key);
            Assert.Equal(FakeTmdbHandler.ValidV3Key, store.GetKey());
            Assert.Equal(FakeTmdbHandler.ValidV3Key, File.ReadAllText(Path.Combine(dir, FileTmdbKeyStore.KeyFileName)));
            Assert.Equal(FakeTmdbHandler.ValidV3Key, new FileTmdbKeyStore(dir).GetKey()); // sobrevive a reinício

            Assert.True(store.DeleteKey());
            Assert.Null(store.GetKey());
            Assert.False(File.Exists(store.FilePath));
        }
        finally
        {
            try { Directory.Delete(dir, true); } catch { /* ignore */ }
        }
    }

    [Fact]
    public void Hint_ShouldShowOnlyLastFourChars() =>
        Assert.Equal("…cdef", TmdbKeyResolver.Hint(FakeTmdbHandler.ValidV3Key));

    [Fact]
    public void SettingsController_ShouldBeLoopbackOnly()
    {
        var attr = typeof(SettingsController).GetCustomAttributes(typeof(LoopbackOnlyAttribute), true).Cast<LoopbackOnlyAttribute>().Single();

        var http = new DefaultHttpContext();
        http.Connection.RemoteIpAddress = IPAddress.Parse("192.168.0.20");
        var ctx = new AuthorizationFilterContext(new ActionContext(http, new RouteData(), new ActionDescriptor()), new List<IFilterMetadata>());
        attr.OnAuthorization(ctx);

        var result = Assert.IsType<ObjectResult>(ctx.Result);
        Assert.Equal(403, result.StatusCode);
        Assert.Contains("configurações", Assert.IsType<ProblemDetails>(result.Value).Detail);
    }
}

public class TmdbListsServiceTests
{
    [Fact]
    public void GenreNames_ShouldCoverEveryTmdbMovieGenreInPtBr()
    {
        var ids = new[] { 28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 10770, 53, 10752, 37 };
        Assert.All(ids, id => Assert.NotEqual("Cinema", VibeCatalog.GetGenreName(id)));
        Assert.Equal("Guerra", VibeCatalog.GetGenreName(10752));
        Assert.Equal("Faroeste", VibeCatalog.GetGenreName(37));
        Assert.Equal("Documentário", VibeCatalog.GetGenreName(99));
    }

    [Fact]
    public async Task Trending_Live_ShouldReturnFullPageCappedPagesProvidersAndBeCached()
    {
        using var testDb = new SqliteTestDb();
        var handler = new FakeTmdbHandler();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var tmdb = testDb.CreateTmdbService(handler, new InMemoryTmdbKeyStore(FakeTmdbHandler.ValidV3Key), cache);

        var result = await tmdb.GetMovieListAsync("trending", 1, "BR");

        Assert.NotNull(result);
        Assert.True(result!.UsingLiveTmdbApi);
        Assert.Equal(20, result.Movies.Count);
        Assert.Equal(500, result.TotalPages); // TMDB informa 1000, mas recusa page > 500
        Assert.Equal(20000, result.TotalResults);
        Assert.Equal("Matrix", result.Movies[0].Title);
        Assert.Equal("en", result.Movies[0].OriginalLanguage);
        Assert.Equal("Netflix", result.Movies[0].WatchProviders.Flatrate.Single().ProviderName);
        Assert.Contains("Guerra", result.Movies.Single(m => m.TmdbId == 424).Genres);
        Assert.Contains("Faroeste", result.Movies.Single(m => m.TmdbId == 429).Genres);
        Assert.Equal("ko", result.Movies.Single(m => m.TmdbId == 496243).OriginalLanguage);

        // chave salva enviada como ?api_key= (pipeline real do TmdbApiKeyQueryHandler)
        Assert.Contains(handler.Requests, u => u.AbsolutePath.EndsWith("trending/movie/week") && u.Query.Contains("api_key=" + FakeTmdbHandler.ValidV3Key));
        Assert.Equal(20, handler.CountRequests("/watch/providers"));

        // 2ª chamada: cache de respostas (nenhuma requisição nova) e clone independente
        var before = handler.Requests.Count;
        result.Movies[0].Title = "alterado";
        var again = await tmdb.GetMovieListAsync("trending", 1, "BR");
        Assert.Equal(before, handler.Requests.Count);
        Assert.Equal("Matrix", again!.Movies[0].Title);
    }

    [Fact]
    public async Task List_WithoutProviders_ShouldSkipProviderLookups()
    {
        using var testDb = new SqliteTestDb();
        var handler = new FakeTmdbHandler();
        var tmdb = testDb.CreateTmdbService(handler, new InMemoryTmdbKeyStore(FakeTmdbHandler.ValidV3Key));

        var result = await tmdb.GetMovieListAsync("top-rated", 3, "BR", withProviders: false);

        Assert.Equal(20, result!.Movies.Count);
        Assert.Equal(3, result.Page);
        Assert.Equal(0, handler.CountRequests("/watch/providers"));
        Assert.Contains(handler.Requests, u => u.AbsolutePath.EndsWith("movie/top_rated") && u.Query.Contains("page=3") && u.Query.Contains("region=BR"));
    }

    [Fact]
    public async Task Lists_WithoutKey_ShouldFallBackToCuratedOrdering()
    {
        using var testDb = new SqliteTestDb();
        var tmdb = testDb.CreateTmdbService();

        var trending = await tmdb.GetMovieListAsync("trending");
        var topRated = await tmdb.GetMovieListAsync("TOP-RATED");
        var upcoming = await tmdb.GetMovieListAsync("upcoming");

        Assert.False(trending!.UsingLiveTmdbApi);
        Assert.Equal(1, trending.TotalPages);
        Assert.Equal(CuratedMovieDataset.Movies.Count, trending.Movies.Count);
        Assert.Equal(trending.Movies.Select(m => m.VoteCount).OrderByDescending(v => v), trending.Movies.Select(m => m.VoteCount));
        Assert.Equal(topRated!.Movies.Select(m => m.VoteAverage).OrderByDescending(v => v), topRated.Movies.Select(m => m.VoteAverage));
        Assert.Equal(CuratedMovieDataset.Movies.Max(m => m.ReleaseYear), upcoming!.Movies[0].ReleaseYear);
        Assert.Empty((await tmdb.GetMovieListAsync("popular", 2))!.Movies);
        Assert.Null(await tmdb.GetMovieListAsync("inexistente"));
    }

    [Fact]
    public async Task DiscoverSearch_Live_ShouldUseTmdbSearchWithRealPaging()
    {
        using var testDb = new SqliteTestDb();
        var handler = new FakeTmdbHandler();
        var tmdb = testDb.CreateTmdbService(handler, config: new Dictionary<string, string?> { ["Tmdb:ApiKey"] = FakeTmdbHandler.ValidV3Key });

        var result = await tmdb.DiscoverByVibeAsync(new VibeDiscoverQuery { SearchText = " matrix ", Page = 2 });

        Assert.True(result.UsingLiveTmdbApi);
        Assert.Equal(2, result.Page);
        Assert.Equal(3, result.TotalPages);
        Assert.Equal(47, result.TotalResults);
        Assert.Equal(new[] { 603, 604, 605, 624860 }, result.Movies.Select(m => m.TmdbId)); // ordem de relevância do TMDB
        Assert.Contains(handler.Requests, u => u.AbsolutePath.EndsWith("search/movie") && u.Query.Contains("query=matrix") && u.Query.Contains("page=2"));

        var simple = await tmdb.SearchMoviesAsync("matrix");
        Assert.Equal(4, simple.Count);
    }

    [Fact]
    public async Task DiscoverSearch_WithoutKey_ShouldSearchCurated()
    {
        using var testDb = new SqliteTestDb();
        var result = await testDb.CreateTmdbService().DiscoverByVibeAsync(new VibeDiscoverQuery { SearchText = "matrix" });

        Assert.False(result.UsingLiveTmdbApi);
        Assert.Equal(1, result.TotalPages);
        Assert.Contains(result.Movies, m => m.TmdbId == 603);
    }

    [Fact]
    public async Task Discover_Live_ShouldReturnAllTwentyResults()
    {
        using var testDb = new SqliteTestDb();
        var handler = new FakeTmdbHandler();
        var tmdb = testDb.CreateTmdbService(handler, new InMemoryTmdbKeyStore(FakeTmdbHandler.ValidV3Key));

        var result = await tmdb.DiscoverByVibeAsync(new VibeDiscoverQuery { VibeIds = new() { "plot-twist" } });

        Assert.True(result.UsingLiveTmdbApi);
        Assert.Equal(20, result.Movies.Count);
        Assert.Equal(500, result.TotalPages);
    }
}

/// <summary>API real com o TMDB falso no lugar do HttpClient "TmdbClient".</summary>
public sealed class FakeTmdbApiFixture : IAsyncLifetime
{
    public string Dir { get; } = Path.Combine(Path.GetTempPath(), "vibemovies-tmdbapi-" + Guid.NewGuid().ToString("N"));
    public FakeTmdbHandler Handler { get; } = new();
    private WebApplication? _app;
    public HttpClient Client { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        Directory.CreateDirectory(Dir);
        _app = await VibeMoviesApp.BuildAsync(new[] { "--urls=http://127.0.0.1:0", "--environment=Testing" }, builder =>
        {
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:Provider"] = "Sqlite",
                ["ConnectionStrings:Sqlite"] = $"Data Source={Path.Combine(Dir, "test.db")};Pooling=False",
                ["Jwt:KeyDirectory"] = Dir,
                ["Frontend:DistPath"] = Path.Combine(Dir, "sem-frontend"),
                ["Tmdb:ApiKey"] = "",
                ["Tmdb:ReadAccessToken"] = ""
            });
            builder.Services.AddHttpClient("TmdbClient").ConfigurePrimaryHttpMessageHandler(() => new ForwardingHandler(Handler));
        });
        await _app.StartAsync();
        Client = new HttpClient { BaseAddress = new Uri(_app.Urls.First()) };
    }

    public async Task DisposeAsync()
    {
        Client.Dispose();
        if (_app is not null)
        {
            await _app.StopAsync();
            await _app.DisposeAsync();
        }
        SqliteConnection.ClearAllPools();
        try { Directory.Delete(Dir, true); } catch { /* ignore */ }
    }

    /// <summary>O IHttpClientFactory descarta handlers expirados; o fake compartilhado fica protegido atrás deste repassador.</summary>
    private sealed class ForwardingHandler : DelegatingHandler
    {
        private readonly FakeTmdbHandler _target;
        public ForwardingHandler(FakeTmdbHandler target) => _target = target;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct) =>
            new HttpMessageInvoker(_target, disposeHandler: false).SendAsync(request, ct);
    }
}

public class TmdbSettingsApiTests : IClassFixture<FakeTmdbApiFixture>
{
    private readonly FakeTmdbApiFixture _f;
    public TmdbSettingsApiTests(FakeTmdbApiFixture fixture) => _f = fixture;

    private static async Task<JsonElement> JsonOf(HttpResponseMessage res) => await res.Content.ReadFromJsonAsync<JsonElement>();

    [Fact]
    public async Task ConnectKey_FullFlow_ShouldValidateStoreUseAndRemove()
    {
        var keyFile = Path.Combine(_f.Dir, FileTmdbKeyStore.KeyFileName);

        // 1) Sem chave
        var initial = await JsonOf(await _f.Client.GetAsync("/api/settings/tmdb"));
        Assert.False(initial.GetProperty("configured").GetBoolean());
        Assert.Equal("none", initial.GetProperty("source").GetString());
        Assert.Equal(JsonValueKind.Null, initial.GetProperty("valid").ValueKind);
        Assert.Equal(JsonValueKind.Null, initial.GetProperty("keyHint").ValueKind);
        Assert.False((await JsonOf(await _f.Client.GetAsync("/api/movies/lists/trending"))).GetProperty("usingLiveTmdbApi").GetBoolean());

        // 2) Formato inválido → 400 sem chamar o TMDB
        var badFormat = await _f.Client.PutAsJsonAsync("/api/settings/tmdb", new { apiKey = "nao-e-chave" });
        Assert.Equal(HttpStatusCode.BadRequest, badFormat.StatusCode);
        Assert.StartsWith("Chave do TMDB inválida", (await JsonOf(badFormat)).GetProperty("message").GetString());

        // 3) TMDB responde 401 → 400, nada gravado
        var rejected = await _f.Client.PutAsJsonAsync("/api/settings/tmdb", new { apiKey = FakeTmdbHandler.RejectedV3Key });
        Assert.Equal(HttpStatusCode.BadRequest, rejected.StatusCode);
        Assert.StartsWith("Chave do TMDB inválida", (await JsonOf(rejected)).GetProperty("message").GetString());
        Assert.False(File.Exists(keyFile));

        // 4) Rede fora → 502
        var unreachable = await _f.Client.PutAsJsonAsync("/api/settings/tmdb", new { apiKey = FakeTmdbHandler.UnreachableKey });
        Assert.Equal(HttpStatusCode.BadGateway, unreachable.StatusCode);
        Assert.False(string.IsNullOrWhiteSpace((await JsonOf(unreachable)).GetProperty("message").GetString()));
        Assert.False(File.Exists(keyFile));

        // 5) Chave válida → gravada em tmdb.key ao lado do jwt.key
        var ok = await _f.Client.PutAsJsonAsync("/api/settings/tmdb", new { apiKey = FakeTmdbHandler.ValidV3Key.ToUpperInvariant() });
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        var saved = await JsonOf(ok);
        Assert.True(saved.GetProperty("configured").GetBoolean());
        Assert.Equal("stored", saved.GetProperty("source").GetString());
        Assert.True(saved.GetProperty("valid").GetBoolean());
        Assert.Equal("…cdef", saved.GetProperty("keyHint").GetString());
        Assert.Equal(FakeTmdbHandler.ValidV3Key, File.ReadAllText(keyFile));

        var status = await JsonOf(await _f.Client.GetAsync("/api/settings/tmdb?check=true"));
        Assert.Equal("stored", status.GetProperty("source").GetString());
        Assert.True(status.GetProperty("valid").GetBoolean());
        Assert.True((await JsonOf(await _f.Client.GetAsync("/api/health"))).GetProperty("usingLiveTmdb").GetBoolean());

        // 6) Header tem prioridade sobre a chave salva
        using (var req = new HttpRequestMessage(HttpMethod.Get, "/api/settings/tmdb"))
        {
            req.Headers.Add("X-TMDB-Api-Key", "abcdabcdabcdabcdabcdabcdabcd9999");
            var viaHeader = await JsonOf(await _f.Client.SendAsync(req));
            Assert.Equal("header", viaHeader.GetProperty("source").GetString());
            Assert.Equal("…9999", viaHeader.GetProperty("keyHint").GetString());
        }

        // 7) Listas usam a chave salva sem header
        var trending = await JsonOf(await _f.Client.GetAsync("/api/movies/lists/trending?page=1&region=BR"));
        Assert.True(trending.GetProperty("usingLiveTmdbApi").GetBoolean());
        Assert.Equal(20, trending.GetProperty("movies").GetArrayLength());
        Assert.Equal(500, trending.GetProperty("totalPages").GetInt32());
        Assert.Equal("en", trending.GetProperty("movies")[0].GetProperty("originalLanguage").GetString());

        var search = await JsonOf(await _f.Client.GetAsync("/api/movies/discover?search=matrix&page=2"));
        Assert.True(search.GetProperty("usingLiveTmdbApi").GetBoolean());
        Assert.Equal(3, search.GetProperty("totalPages").GetInt32());
        Assert.Equal(2, search.GetProperty("page").GetInt32());

        // 8) DELETE remove o arquivo e volta ao catálogo curado
        var deleted = await JsonOf(await _f.Client.DeleteAsync("/api/settings/tmdb"));
        Assert.Equal("none", deleted.GetProperty("source").GetString());
        Assert.False(File.Exists(keyFile));
        Assert.False((await JsonOf(await _f.Client.GetAsync("/api/health"))).GetProperty("usingLiveTmdb").GetBoolean());
    }

    [Fact]
    public async Task UnknownList_ShouldReturn404WithMessage()
    {
        var res = await _f.Client.GetAsync("/api/movies/lists/favoritos");
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
        Assert.Contains("trending", (await JsonOf(res)).GetProperty("message").GetString());
    }
}
