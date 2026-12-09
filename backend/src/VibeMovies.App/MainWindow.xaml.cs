using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text.Json;
using System.Windows;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.Web.WebView2.Core;
using VibeMovies.Api;

namespace VibeMovies.App;

public partial class MainWindow : Window
{
    /// <summary>Porta fixa do app (a 5150 fica para o modo web/desenvolvimento). Fixa para o login e a chave do TMDB continuarem salvos.</summary>
    private const int PreferredPort = 5151;

    private static readonly string DataDir =
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "VibeMovies");

    private static readonly string WindowStateFile = Path.Combine(DataDir, "janela.json");

    private WebApplication? _server;
    private Uri? _baseUri;

    public MainWindow()
    {
        InitializeComponent();
        RestoreWindowPlacement();
        Loaded += async (_, _) => await StartAsync();
        Closing += (_, _) => SaveWindowPlacement();
        Closed += async (_, _) =>
        {
            if (_server is not null)
            {
                try
                {
                    using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(3));
                    await _server.StopAsync(cts.Token);
                }
                catch { }
            }
        };
    }

    public void BringToFront()
    {
        if (WindowState == WindowState.Minimized) WindowState = WindowState.Normal;
        Show();
        Activate();
        Topmost = true;
        Topmost = false;
        Focus();
    }

    private async Task StartAsync()
    {
        try
        {
            Directory.CreateDirectory(DataDir);
            var port = IsPortFree(PreferredPort) ? PreferredPort : GetFreePort();
            _baseUri = new Uri($"http://localhost:{port}/");

            StatusText.Text = "Ligando o projetor…";
            _server = await Task.Run(StartServerAsync);

            StatusText.Text = "Abrindo a sala…";
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(DataDir, "WebView2"));
            await Web.EnsureCoreWebView2Async(env);
            ConfigureWebView(Web.CoreWebView2);

            Web.CoreWebView2.NavigationCompleted += OnFirstNavigation;
            Web.CoreWebView2.Navigate(_baseUri.ToString());
        }
        catch (WebView2RuntimeNotFoundException)
        {
            ShowError("O componente Microsoft Edge WebView2 não está instalado. Baixe em https://go.microsoft.com/fwlink/p/?LinkId=2124703 e abra o VibeMovies de novo.");
        }
        catch (Exception ex)
        {
            LogError(ex);
            ShowError($"Não foi possível iniciar o VibeMovies: {ex.Message}\nDetalhes em {Path.Combine(DataDir, "erro.log")}");
        }
    }

    private Task<WebApplication> StartServerAsync() => StartServerCoreAsync(_baseUri!);

    private static async Task<WebApplication> StartServerCoreAsync(Uri baseUri)
    {
        // appsettings.json da API fica ao lado do executável
        Directory.SetCurrentDirectory(AppContext.BaseDirectory);

        var settings = new Dictionary<string, string?>
        {
            ["urls"] = baseUri.GetLeftPart(UriPartial.Authority),
            ["Database:Provider"] = "Sqlite",
            ["ConnectionStrings:Sqlite"] = $"Data Source={Path.Combine(DataDir, "vibemovies.db")}",
            ["Jwt:KeyDirectory"] = DataDir,
            ["Frontend:DistPath"] = Path.Combine(AppContext.BaseDirectory, "wwwroot"),
            ["Logging:LogLevel:Default"] = "Warning",
        };

        var app = await VibeMoviesApp.BuildAsync(Array.Empty<string>(), builder =>
        {
            builder.Configuration.AddInMemoryCollection(settings);
            builder.Logging.ClearProviders();
            builder.Logging.AddDebug();
        });

        await app.StartAsync();
        return app;
    }

    private void ConfigureWebView(CoreWebView2 core)
    {
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.AreDevToolsEnabled = Debugger.IsAttached;
        core.Settings.IsZoomControlEnabled = true;
        core.DocumentTitleChanged += (_, _) => Title = string.IsNullOrWhiteSpace(core.DocumentTitle) ? "VibeMovies" : "VibeMovies";

        // Links externos (ingressos, TMDB, JustWatch…) abrem no navegador padrão; o app fica só com o VibeMovies.
        core.NewWindowRequested += (_, e) =>
        {
            e.Handled = true;
            if (IsExternal(e.Uri)) OpenExternal(e.Uri);
            else core.Navigate(e.Uri);
        };
        core.NavigationStarting += (_, e) =>
        {
            if (IsExternal(e.Uri))
            {
                e.Cancel = true;
                OpenExternal(e.Uri);
            }
        };
    }

    private void OnFirstNavigation(object? sender, CoreWebView2NavigationCompletedEventArgs e)
    {
        Web.CoreWebView2.NavigationCompleted -= OnFirstNavigation;
        if (!e.IsSuccess)
        {
            ShowError("O servidor interno não respondeu. Feche e abra o VibeMovies de novo.");
            return;
        }

        Web.Visibility = Visibility.Visible;
        Splash.Visibility = Visibility.Collapsed;
    }

    private bool IsExternal(string uri) =>
        Uri.TryCreate(uri, UriKind.Absolute, out var u)
        && (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps)
        && !(u.Host.Equals(_baseUri?.Host, StringComparison.OrdinalIgnoreCase) && u.Port == _baseUri?.Port);

    private static void OpenExternal(string uri)
    {
        try { Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true }); } catch { }
    }

    private void ShowError(string message)
    {
        Progress.Visibility = Visibility.Collapsed;
        StatusText.Foreground = System.Windows.Media.Brushes.IndianRed;
        StatusText.Text = message;
        Splash.Visibility = Visibility.Visible;
        Web.Visibility = Visibility.Hidden;
    }

    private static void LogError(Exception ex)
    {
        try
        {
            Directory.CreateDirectory(DataDir);
            File.AppendAllText(Path.Combine(DataDir, "erro.log"), $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {ex}\n\n");
        }
        catch { }
    }

    private static bool IsPortFree(int port)
    {
        try
        {
            var listener = new TcpListener(IPAddress.Loopback, port);
            listener.Start();
            listener.Stop();
            return true;
        }
        catch (SocketException)
        {
            return false;
        }
    }

    private static int GetFreePort()
    {
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();
        return port;
    }

    // ---------- Tamanho e posição da janela entre aberturas ----------
    private sealed record Placement(double Left, double Top, double Width, double Height, bool Maximized);

    private void RestoreWindowPlacement()
    {
        try
        {
            if (!File.Exists(WindowStateFile)) return;
            var p = JsonSerializer.Deserialize<Placement>(File.ReadAllText(WindowStateFile));
            if (p is null || p.Width < MinWidth || p.Height < MinHeight) return;

            var visible = p.Left + 100 < SystemParameters.VirtualScreenLeft + SystemParameters.VirtualScreenWidth
                          && p.Top + 50 < SystemParameters.VirtualScreenTop + SystemParameters.VirtualScreenHeight
                          && p.Left + p.Width > SystemParameters.VirtualScreenLeft + 100
                          && p.Top >= SystemParameters.VirtualScreenTop - 20;
            if (!visible) return;

            WindowStartupLocation = WindowStartupLocation.Manual;
            Left = p.Left; Top = p.Top; Width = p.Width; Height = p.Height;
            if (p.Maximized) WindowState = WindowState.Maximized;
        }
        catch { }
    }

    private void SaveWindowPlacement()
    {
        try
        {
            var b = RestoreBounds;
            if (b.IsEmpty) b = new Rect(Left, Top, Width, Height);
            var p = new Placement(b.Left, b.Top, b.Width, b.Height, WindowState == WindowState.Maximized);
            Directory.CreateDirectory(DataDir);
            File.WriteAllText(WindowStateFile, JsonSerializer.Serialize(p));
        }
        catch { }
    }
}
