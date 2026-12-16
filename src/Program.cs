// Cieloroto · Widgets de escritorio (Windows)
// One small window on the desktop that shows https://app.cielorotocr.com/widgets.html (the stack of widgets).
// Everything the widgets show is decided by the web page; this program only gives it a borderless desktop window,
// a tray icon, start with Windows, opening links in the installed app, and self-update.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Cieloroto
{
    static class Program
    {
        public const string Ver = "1.2";
        public const string PageUrl = "https://app.cielorotocr.com/widgets";
        public static bool IsPage(string u) { u = (u ?? "").Split('?', '#')[0]; return u == PageUrl || u == PageUrl + ".html"; }
        public const string AppUrl = "https://app.cielorotocr.com/";
        public const string UpdateUrl = "https://raw.githubusercontent.com/procurement-cielo/procurement-cielo.github.io/windows-release/version.json";
        public const string ExeName = "CielorotoWidgets.exe";
        public static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Cieloroto", "Widgets");
        static Mutex single;
        public static EventWaitHandle ShowSignal;

        [STAThread]
        static void Main(string[] args)
        {
            AppDomain.CurrentDomain.AssemblyResolve += FromResources;
            try { ServicePointManager.SecurityProtocol |= (SecurityProtocolType)3072; } catch { }
            if (Install.Needed()) Install.StopRunning();
            single = new Mutex(false, "Cieloroto.Widgets.Single");
            ShowSignal = new EventWaitHandle(false, EventResetMode.AutoReset, "Cieloroto.Widgets.Show");
            bool got;
            try { got = single.WaitOne(Array.IndexOf(args, "--restart") >= 0 ? 20000 : 0); } catch (AbandonedMutexException) { got = true; }
            if (!got) { ShowSignal.Set(); return; }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            if (Install.Needed())
            {
                try { Install.Run(); single.ReleaseMutex(); single.Dispose(); Process.Start(Path.Combine(Home, ExeName)); return; }
                catch (Exception e) { MessageBox.Show("No se pudo instalar en esta compu:\n" + e.Message, "Cieloroto", MessageBoxButtons.OK, MessageBoxIcon.Warning); }
            }
            Install.Cleanup();
            Application.ThreadException += (s, e) => Log.W("ui: " + e.Exception);
            AppDomain.CurrentDomain.UnhandledException += (s, e) => Log.W("fatal: " + e.ExceptionObject);
            Run();
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        static void Run() { Application.Run(new WidgetForm()); }

        // the WebView2 .NET libraries travel inside this .exe, so the program is one file
        static Assembly FromResources(object sender, ResolveEventArgs a)
        {
            string name = new AssemblyName(a.Name).Name + ".dll";
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
            {
                if (s == null) return null;
                byte[] b = new byte[s.Length]; s.Read(b, 0, b.Length);
                return Assembly.Load(b);
            }
        }

        public static string LoaderFolder()
        {
            string pa = (Environment.GetEnvironmentVariable("PROCESSOR_ARCHITECTURE") ?? "").ToUpperInvariant();
            string arch = pa == "ARM64" ? "arm64" : Environment.Is64BitProcess ? "x64" : "x86";
            string dir = Path.Combine(Home, "loader", arch);
            string f = Path.Combine(dir, "WebView2Loader.dll");
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("WebView2Loader." + arch + ".dll"))
            {
                if (s != null && (!File.Exists(f) || new FileInfo(f).Length != s.Length))
                {
                    Directory.CreateDirectory(dir);
                    using (FileStream o = File.Create(f)) s.CopyTo(o);
                }
            }
            return dir;
        }
    }

    // first run: copy to %LOCALAPPDATA%\Cieloroto\Widgets, Start menu shortcut, start with Windows
    static class Install
    {
        public static string Target { get { return Path.Combine(Program.Home, Program.ExeName); } }
        public static bool Needed()
        {
            string me = Assembly.GetExecutingAssembly().Location;
            return !string.Equals(Path.GetFullPath(me), Path.GetFullPath(Target), StringComparison.OrdinalIgnoreCase);
        }
        public static void Run()
        {
            Directory.CreateDirectory(Program.Home);
            string me = Assembly.GetExecutingAssembly().Location;
            if (File.Exists(Target)) { try { File.Delete(Target + ".old"); } catch { } File.Move(Target, Target + ".old"); }
            File.Copy(me, Target, true);
            Shortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Cieloroto Widgets.lnk"));
            if (!Settings.Has("auto")) SetAutoStart(true);
        }
        public static void StopRunning()
        {
            int me = Process.GetCurrentProcess().Id;
            foreach (Process p in Process.GetProcessesByName("CielorotoWidgets"))
            {
                if (p.Id == me) continue;
                try { p.Kill(); p.WaitForExit(5000); } catch { }
            }
        }
        public static void Cleanup() { try { if (File.Exists(Target + ".old")) File.Delete(Target + ".old"); } catch { } }
        static void Shortcut(string lnk)
        {
            try
            {
                Type t = Type.GetTypeFromProgID("WScript.Shell");
                dynamic sh = Activator.CreateInstance(t);
                dynamic s = sh.CreateShortcut(lnk);
                s.TargetPath = Target; s.WorkingDirectory = Program.Home; s.Description = "Widgets de Cieloroto en el escritorio"; s.IconLocation = Target + ",0";
                s.Save();
            }
            catch { }
        }
        const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
        public static bool AutoStart()
        {
            using (RegistryKey k = Registry.CurrentUser.OpenSubKey(RunKey)) { return k != null && k.GetValue("CielorotoWidgets") != null; }
        }
        public static void SetAutoStart(bool on)
        {
            using (RegistryKey k = Registry.CurrentUser.CreateSubKey(RunKey))
            {
                if (on) k.SetValue("CielorotoWidgets", "\"" + Target + "\"");
                else if (k.GetValue("CielorotoWidgets") != null) k.DeleteValue("CielorotoWidgets");
            }
            Settings.Set("auto", on ? "1" : "0");
        }
    }

    // log.txt in the install folder, to see what happened on someone's computer
    static class Log
    {
        public static string File { get { return Path.Combine(Program.Home, "log.txt"); } }
        public static void W(string m)
        {
            try
            {
                Directory.CreateDirectory(Program.Home);
                if (System.IO.File.Exists(File) && new FileInfo(File).Length > 200000) System.IO.File.Delete(File);
                System.IO.File.AppendAllText(File, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "  " + m + Environment.NewLine);
            }
            catch { }
        }
    }

    // tiny key=value file in the install folder
    static class Settings
    {
        static string F { get { return Path.Combine(Program.Home, "ajustes.txt"); } }
        static Dictionary<string, string> d;
        static void Load()
        {
            if (d != null) return; d = new Dictionary<string, string>();
            try { foreach (string l in File.ReadAllLines(F)) { int i = l.IndexOf('='); if (i > 0) d[l.Substring(0, i)] = l.Substring(i + 1); } } catch { }
        }
        public static bool Has(string k) { Load(); return d.ContainsKey(k); }
        public static string Get(string k, string def) { Load(); string v; return d.TryGetValue(k, out v) ? v : def; }
        public static int Int(string k, int def) { int v; return int.TryParse(Get(k, ""), out v) ? v : def; }
        public static void Set(string k, string v)
        {
            Load(); d[k] = v;
            try { Directory.CreateDirectory(Program.Home); List<string> L = new List<string>(); foreach (var kv in d) L.Add(kv.Key + "=" + kv.Value); File.WriteAllLines(F, L.ToArray()); } catch { }
        }
    }

    // links from the widgets open in the Cieloroto app installed from Chrome or Edge (its own window); otherwise in the browser
    static class Opener
    {
        static string[] appLnk;
        public static void Open(string url)
        {
            if (!url.StartsWith("https://")) return;
            try
            {
                string[] a = FindApp();
                if (a != null && url.StartsWith(Program.AppUrl))
                {
                    Process.Start(new ProcessStartInfo(a[0], a[1] + " --app-launch-url-for-shortcuts-menu-item=\"" + url + "\"") { UseShellExecute = false });
                    return;
                }
                if (url.StartsWith(Program.AppUrl))
                {
                    string br = Browser();
                    if (br != null) { Process.Start(new ProcessStartInfo(br, "--app=\"" + url + "\"") { UseShellExecute = false }); return; }
                }
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            }
            catch { try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { } }
        }
        // the installed web app has a Start menu shortcut whose arguments carry --app-id
        static string[] FindApp()
        {
            if (appLnk != null) return appLnk.Length == 2 ? appLnk : null;
            appLnk = new string[0];
            try
            {
                Type t = Type.GetTypeFromProgID("WScript.Shell"); dynamic sh = Activator.CreateInstance(t);
                foreach (string root in new[] { Environment.GetFolderPath(Environment.SpecialFolder.Programs), Environment.GetFolderPath(Environment.SpecialFolder.Desktop) })
                {
                    if (!Directory.Exists(root)) continue;
                    foreach (string f in Directory.GetFiles(root, "Cieloroto*.lnk", SearchOption.AllDirectories))
                    {
                        if (f.EndsWith("Cieloroto Widgets.lnk")) continue;
                        dynamic s = sh.CreateShortcut(f);
                        string tp = s.TargetPath, ar = s.Arguments;
                        if (!string.IsNullOrEmpty(tp) && ar != null && ar.Contains("--app-id=")) { appLnk = new[] { tp, ar }; return appLnk; }
                    }
                }
            }
            catch { }
            return null;
        }
        static string Browser()
        {
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), pfx = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), la = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            foreach (string p in new[] { Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"), Path.Combine(pfx, @"Google\Chrome\Application\chrome.exe"), Path.Combine(la, @"Google\Chrome\Application\chrome.exe"), Path.Combine(pfx, @"Microsoft\Edge\Application\msedge.exe"), Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe") })
                if (File.Exists(p)) return p;
            return null;
        }
    }

    // checks windows-release/version.json; a newer .exe replaces this one and restarts
    static class Updater
    {
        public static void Check(Action<string> done)
        {
            ThreadPool.QueueUserWorkItem(_ =>
            {
                string msg = null;
                try
                {
                    string js; using (WebClient w = new WebClient()) { w.Headers["Cache-Control"] = "no-cache"; js = w.DownloadString(Program.UpdateUrl + "?t=" + DateTime.UtcNow.Ticks); }
                    var o = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(js);
                    string v = o.ContainsKey("v") ? Convert.ToString(o["v"]) : "", url = o.ContainsKey("url") ? Convert.ToString(o["url"]) : "";
                    if (Newer(v, Program.Ver) && url.StartsWith("https://"))
                    {
                        string tmp = Install.Target + ".new";
                        using (WebClient w = new WebClient()) w.DownloadFile(url, tmp);
                        if (new FileInfo(tmp).Length < 100000) throw new Exception("archivo incompleto");
                        try { File.Delete(Install.Target + ".old"); } catch { }
                        File.Move(Install.Target, Install.Target + ".old");
                        File.Move(tmp, Install.Target);
                        msg = "restart";
                    }
                }
                catch { }
                if (done != null) done(msg);
            });
        }
        static bool Newer(string a, string b)
        {
            try { return new Version(a.Contains(".") ? a : a + ".0") > new Version(b.Contains(".") ? b : b + ".0"); } catch { return false; }
        }
    }
}
