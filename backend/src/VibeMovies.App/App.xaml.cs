using System.Runtime.InteropServices;
using System.Windows;

namespace VibeMovies.App;

public partial class App : System.Windows.Application
{
    private const string MutexName = "VibeMovies.App.SingleInstance";
    private const string ShowEventName = "VibeMovies.App.Show";
    private Mutex? _mutex;
    private EventWaitHandle? _showEvent;

    protected override void OnStartup(StartupEventArgs e)
    {
        // Uma instância só: abrir de novo pelo atalho traz a janela que já está aberta para a frente.
        _mutex = new Mutex(true, MutexName, out var isFirst);
        if (!isFirst)
        {
            try { EventWaitHandle.OpenExisting(ShowEventName).Set(); } catch { }
            Shutdown();
            return;
        }

        _showEvent = new EventWaitHandle(false, EventResetMode.AutoReset, ShowEventName);
        var listener = new Thread(() =>
        {
            while (_showEvent.WaitOne())
                Dispatcher.Invoke(() => (MainWindow as MainWindow)?.BringToFront());
        }) { IsBackground = true };
        listener.Start();

        base.OnStartup(e);
        var window = new MainWindow();
        MainWindow = window;
        window.Show();
    }

    protected override void OnExit(ExitEventArgs e)
    {
        try { _mutex?.ReleaseMutex(); } catch { }
        base.OnExit(e);
    }
}
