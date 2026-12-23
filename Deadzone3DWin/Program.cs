// Program.cs — Entry point do Deadzone2D (sem Engine)
using System;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Deadzone2D;

[DllImport("user32.dll")]
static extern IntPtr SetForegroundWindow(IntPtr hwnd);
[DllImport("user32.dll")]
static extern bool ShowWindowAsync(IntPtr hwnd, int command);

ApplicationConfiguration.Initialize();
Application.EnableVisualStyles();
Application.SetCompatibleTextRenderingDefault(false);

// Instância única: evita duas janelas de login/jogo quando o instalador e o
// atualizador tentam abrir o jogo ao mesmo tempo.
using var mutex = new Mutex(true, @"Local\Deadzone2D_SingleInstance", out bool firstInstance);
if (!firstInstance)
{
    FocusExistingInstance();
    return;
}

if (args.Length > 0 && args[0].Equals("--arena", StringComparison.OrdinalIgnoreCase))
{
    using var arena = new Arena3DGame();
    arena.Run();
    return;
}

UpdateService.ApplyPending();

var form = new MainForm();
if (args.Length > 0 && args[0].Equals("--play", StringComparison.OrdinalIgnoreCase))
    form.QuickPlay(args.Skip(1).ToArray());

// Só a instância principal aplica a atualização pendente.
// Keep the splash above the main window without letting it own the message loop.
// The real form must own the loop so the app stays open when the splash closes.
using var splash = new SplashForm();
splash.Show();
Application.Run(form);

try { mutex.ReleaseMutex(); } catch { }

static void FocusExistingInstance()
{
    // MainForm can take several seconds to load account and asset data at startup.
    // Wait long enough for its window to appear before giving up on the second launch.
    for (int i = 0; i < 150; i++)
    {
        var p = Process.GetProcessesByName("Deadzone3DApp")
            .FirstOrDefault(x => x.Id != Environment.ProcessId && x.MainWindowHandle != IntPtr.Zero);
        if (p != null)
        {
            ShowWindowAsync(p.MainWindowHandle, 9); // SW_RESTORE
            SetForegroundWindow(p.MainWindowHandle);
            return;
        }
        Thread.Sleep(100);
    }
}
