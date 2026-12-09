using VibeMovies.Application.Interfaces;

namespace VibeMovies.Infrastructure.External;

/// <summary>
/// Guarda a chave do TMDB em <c>tmdb.key</c> (texto puro, ignorado no git) na pasta de chaves — a mesma do <c>jwt.key</c>
/// (desktop: %LOCALAPPDATA%\VibeMovies; web: ao lado do banco). Lida uma vez e cacheada em memória.
/// </summary>
public sealed class FileTmdbKeyStore : ITmdbKeyStore
{
    public const string KeyFileName = "tmdb.key";

    private readonly object _gate = new();
    private readonly string _directory;
    private bool _loaded;
    private string? _cached;

    public FileTmdbKeyStore(string directory)
    {
        _directory = directory;
    }

    public string FilePath => Path.Combine(_directory, KeyFileName);

    public string? GetKey()
    {
        lock (_gate)
        {
            if (_loaded) return _cached;
            try
            {
                var content = File.Exists(FilePath) ? File.ReadAllText(FilePath).Trim() : null;
                _cached = string.IsNullOrWhiteSpace(content) ? null : content;
            }
            catch (IOException)
            {
                _cached = null;
            }
            catch (UnauthorizedAccessException)
            {
                _cached = null;
            }

            _loaded = true;
            return _cached;
        }
    }

    public void SaveKey(string apiKey)
    {
        if (string.IsNullOrWhiteSpace(apiKey)) throw new ArgumentException("Chave vazia.", nameof(apiKey));
        var key = apiKey.Trim();

        lock (_gate)
        {
            Directory.CreateDirectory(_directory);
            var temp = FilePath + ".tmp";
            File.WriteAllText(temp, key);
            File.Move(temp, FilePath, overwrite: true);
            _cached = key;
            _loaded = true;
        }
    }

    public bool DeleteKey()
    {
        lock (_gate)
        {
            var existed = File.Exists(FilePath);
            if (existed) File.Delete(FilePath);
            _cached = null;
            _loaded = true;
            return existed;
        }
    }
}
