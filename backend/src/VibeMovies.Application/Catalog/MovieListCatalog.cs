namespace VibeMovies.Application.Catalog;

/// <summary>Uma lista pronta do TMDB exposta em /api/movies/lists/{id}.</summary>
public sealed record MovieListDefinition(string Id, string Name, string TmdbPath, bool SendsRegion);

/// <summary>Listas prontas do TMDB (catálogo completo, paginado) com nomes em pt-BR.</summary>
public static class MovieListCatalog
{
    public const int MaxTmdbPages = 500; // o TMDB recusa page > 500

    public static readonly IReadOnlyList<MovieListDefinition> All = new List<MovieListDefinition>
    {
        new("trending", "Em alta na semana", "trending/movie/week", false),
        new("popular", "Populares", "movie/popular", true),
        new("top-rated", "Mais bem avaliados", "movie/top_rated", true),
        new("now-playing", "Nos cinemas", "movie/now_playing", true),
        new("upcoming", "Em breve", "movie/upcoming", true)
    };

    public static MovieListDefinition? Get(string? id) =>
        string.IsNullOrWhiteSpace(id)
            ? null
            : All.FirstOrDefault(l => string.Equals(l.Id, id.Trim(), StringComparison.OrdinalIgnoreCase));

    public static string KnownIdsText => string.Join(", ", All.Select(l => l.Id));
}
