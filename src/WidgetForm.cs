using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Cieloroto
{
    public class WidgetForm : Form
    {
        const int Edge = 6;
        WebView2 web;
        Label status;
        NotifyIcon tray;
        ToolStripMenuItem miTop, miAuto, miShow;
        bool top, quitting, ready;
        System.Windows.Forms.Timer upd;
        RegisteredWaitHandle showWait;
        static readonly Color Dark = Color.FromArgb(0x0D, 0x1F, 0x1C), Light = Color.FromArgb(0xF2, 0xEF, 0xE9);

        public WidgetForm()
        {
            Text = "Cieloroto Widgets";
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            MinimumSize = new Size(280, 300);
            Padding = new Padding(Edge);
            BackColor = Settings.Get("theme", "dark") == "light" ? Light : Dark;
            try { Icon = Icon.ExtractAssociatedIcon(System.Reflection.Assembly.GetExecutingAssembly().Location); } catch { }
            Rectangle wa = Screen.PrimaryScreen.WorkingArea;
            int w = Settings.Int("w", 380), h = Settings.Int("h", Math.Min(640, wa.Height - 80));
            int x = Settings.Int("x", wa.Right - w - 24), y = Settings.Int("y", wa.Top + 24);
            Rectangle r = new Rectangle(x, y, w, h);
            bool onScreen = false; foreach (Screen s in Screen.AllScreens) if (s.WorkingArea.IntersectsWith(r)) onScreen = true;
            if (!onScreen) r = new Rectangle(wa.Right - w - 24, wa.Top + 24, w, h);
            Bounds = r;
            top = Settings.Get("top", "0") == "1";

            status = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter, ForeColor = Color.FromArgb(0xF2, 0xEF, 0xE9), Font = new Font("Segoe UI", 10f), Text = "Cargando los widgets…" };
            web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = BackColor, Visible = false };
            Controls.Add(web); Controls.Add(status);
            Log.W("inicio " + Program.Ver + " · " + Environment.OSVersion + " · 64bit=" + Environment.Is64BitProcess);
            BuildTray();
            Load += async (s, e) =>
            {
                try
                {
                    string lf = Program.LoaderFolder(); Log.W("loader " + lf);
                    CoreWebView2Environment.SetLoaderDllFolderPath(lf);
                    string rv = null; try { rv = CoreWebView2Environment.GetAvailableBrowserVersionString(); } catch (Exception ex0) { Log.W("version: " + ex0); }
                    Log.W("webview2 " + (rv ?? "no instalado"));
                    if (rv == null) { Fail("Falta el componente WebView2 de Microsoft.\nToca aquí para instalarlo y luego vuelve a abrir Cieloroto Widgets.", "https://go.microsoft.com/fwlink/p/?LinkId=2124703"); return; }
                    var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Home, "datos"));
                    await web.EnsureCoreWebView2Async(env);
                    Log.W("webview2 listo");
                }
                catch (Exception ex)
                {
                    Log.W("error: " + ex);
                    Fail("No se pudieron cargar los widgets.\n" + ex.Message + "\n\nToca aquí para mandar el detalle.", null); return;
                }
                var c = web.CoreWebView2;
                c.Settings.AreDefaultContextMenusEnabled = false;
                c.Settings.IsStatusBarEnabled = false;
                c.Settings.IsZoomControlEnabled = false;
                c.Settings.AreDevToolsEnabled = false;
                c.WebMessageReceived += OnMessage;
                c.NewWindowRequested += (o, a) => { a.Handled = true; Opener.Open(a.Uri); };
                // the server serves widgets.html as /widgets (redirect): both stay here; other app pages open in the app
                c.NavigationStarting += (o, a) => { if (!Program.IsPage(a.Uri) && !a.Uri.StartsWith("about:") && !a.Uri.StartsWith("data:")) { a.Cancel = true; Opener.Open(a.Uri); } };
                c.NavigationCompleted += (o, a) =>
                {
                    Log.W("pagina " + a.IsSuccess + " " + a.WebErrorStatus + " " + c.Source);
                    if (a.IsSuccess) { web.Visible = true; status.Visible = false; offline = false; return; }
                    if (a.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return; // we cancelled it ourselves
                    ShowOffline();
                };
                c.ProcessFailed += (o, a) => { Log.W("proceso: " + a.ProcessFailedKind); };
                c.Navigate(Program.PageUrl);
                ready = true;
            };
            Shown += (s, e) => { Round(); ApplyLayer(); };
            ResizeEnd += (s, e) => SaveBounds();

            // a second launch (Start menu) brings this window back
            showWait = ThreadPool.RegisterWaitForSingleObject(Program.ShowSignal, (o, t) => { try { BeginInvoke((Action)ShowMe); } catch { } }, null, -1, false);

            upd = new System.Windows.Forms.Timer { Interval = 6 * 3600 * 1000 };
            upd.Tick += (s, e) => CheckUpdate();
            upd.Start();
            var once = new System.Windows.Forms.Timer { Interval = 20000 };
            once.Tick += (s, e) => { once.Stop(); CheckUpdate(); };
            once.Start();
        }

        void Fail(string msg, string url)
        {
            status.Text = msg; status.Visible = true; web.Visible = false; status.Cursor = Cursors.Hand;
            status.Click += (s, e) => { try { Process.Start(new ProcessStartInfo(url ?? Log.File) { UseShellExecute = true }); } catch { } };
        }

        void CheckUpdate()
        {
            Updater.Check(m =>
            {
                if (m != "restart") return;
                try { BeginInvoke((Action)(() => { tray.ShowBalloonTip(4000, "Cieloroto Widgets", "Se instaló una versión nueva. Reiniciando…", ToolTipIcon.Info); Restart(); })); } catch { }
            });
        }
        void Restart()
        {
            SaveBounds(); quitting = true;
            try { Process.Start(Install.Target, "--restart"); } catch { }
            Application.Exit();
        }

        bool offline;
        void ShowOffline()
        {
            if (offline) return; offline = true;
            status.Text = "Sin conexión.\nLos widgets vuelven solos al haber internet."; status.Visible = true; web.Visible = false;
            try
            {
                var t = new System.Windows.Forms.Timer { Interval = 60000 };
                t.Tick += (s, e) => { t.Stop(); offline = false; try { web.CoreWebView2.Navigate(Program.PageUrl); } catch { } };
                t.Start();
            }
            catch { }
        }

        void BuildTray()
        {
            var m = new ContextMenuStrip();
            miShow = new ToolStripMenuItem("Mostrar u ocultar", null, (s, e) => { if (Visible) Hide(); else ShowMe(); });
            miTop = new ToolStripMenuItem("Siempre encima de las ventanas", null, (s, e) => SetTop(!top)) { Checked = top };
            miAuto = new ToolStripMenuItem("Abrir al iniciar Windows", null, (s, e) => { Install.SetAutoStart(!Install.AutoStart()); miAuto.Checked = Install.AutoStart(); Tell(); });
            m.Items.Add(miShow);
            m.Items.Add(new ToolStripMenuItem("Actualizar", null, (s, e) => { if (ready) web.CoreWebView2.Reload(); }));
            m.Items.Add(new ToolStripMenuItem("Abrir la app Cieloroto", null, (s, e) => Opener.Open(Program.AppUrl)));
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add(miTop); m.Items.Add(miAuto);
            m.Items.Add(new ToolStripMenuItem("Volver a la esquina", null, (s, e) => { Rectangle wa = Screen.PrimaryScreen.WorkingArea; Bounds = new Rectangle(wa.Right - 380 - 24, wa.Top + 24, 380, Math.Min(640, wa.Height - 80)); SaveBounds(); ShowMe(); }));
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add(new ToolStripMenuItem("Salir", null, (s, e) => { quitting = true; SaveBounds(); Application.Exit(); }));
            m.Opening += (s, e) => { miAuto.Checked = Install.AutoStart(); miTop.Checked = top; };
            tray = new NotifyIcon { Icon = Icon ?? SystemIcons.Application, Text = "Cieloroto Widgets " + Program.Ver, Visible = true, ContextMenuStrip = m };
            tray.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) { if (Visible) Hide(); else ShowMe(); } };
        }

        void ShowMe() { Show(); WindowState = FormWindowState.Normal; if (top) TopMost = true; else { Activate(); } ApplyLayer(); }

        void SetTop(bool on) { top = on; Settings.Set("top", on ? "1" : "0"); miTop.Checked = on; ApplyLayer(); Tell(); }

        // not "always on top": the window lives on the desktop, behind other windows
        void ApplyLayer()
        {
            if (!IsHandleCreated) return;
            TopMost = top;
            if (!top) SendBack();
        }
        void SendBack() { if (IsHandleCreated && !top) SetWindowPos(Handle, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE); }

        void Round()
        {
            try { int pref = 2; DwmSetWindowAttribute(Handle, 33, ref pref, 4); } catch { } // Windows 11 rounded corners
        }

        void SaveBounds()
        {
            if (WindowState != FormWindowState.Normal) return;
            Settings.Set("x", Left.ToString()); Settings.Set("y", Top.ToString()); Settings.Set("w", Width.ToString()); Settings.Set("h", Height.ToString());
        }

        void Tell()
        {
            if (!ready) return;
            var o = new Dictionary<string, object> { { "host", new Dictionary<string, object> { { "ver", Program.Ver }, { "top", top }, { "auto", Install.AutoStart() } } } };
            try { web.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(o)); } catch { }
        }

        void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            Dictionary<string, object> m;
            try { m = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(e.WebMessageAsJson); } catch { return; }
            if (m == null || !m.ContainsKey("cmd")) return;
            string cmd = Convert.ToString(m["cmd"]);
            switch (cmd)
            {
                case "hello": Tell(); break;
                case "drag": ReleaseCapture(); SendMessage(Handle, WM_NCLBUTTONDOWN, (IntPtr)HTCAPTION, IntPtr.Zero); SaveBounds(); if (!top) SendBack(); break;
                case "open": if (m.ContainsKey("url")) Opener.Open(Convert.ToString(m["url"])); break;
                case "hide": Hide(); break;
                case "top": SetTop(m.ContainsKey("on") && Convert.ToBoolean(m["on"])); break;
                case "auto": Install.SetAutoStart(m.ContainsKey("on") && Convert.ToBoolean(m["on"])); Tell(); break;
                case "theme":
                    string v = m.ContainsKey("v") ? Convert.ToString(m["v"]) : "dark"; Settings.Set("theme", v);
                    BackColor = v == "light" ? Light : Dark; web.DefaultBackgroundColor = BackColor; break;
            }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!quitting && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Hide(); return; }
            SaveBounds();
            if (tray != null) { tray.Visible = false; tray.Dispose(); }
            if (showWait != null) showWait.Unregister(null);
            base.OnFormClosing(e);
        }

        // resize from the thin border around the page
        protected override void WndProc(ref Message m)
        {
            if (m.Msg == WM_NCHITTEST)
            {
                base.WndProc(ref m);
                Point p = PointToClient(new Point((short)((long)m.LParam & 0xFFFF), (short)(((long)m.LParam >> 16) & 0xFFFF)));
                bool l = p.X < Edge, r = p.X >= ClientSize.Width - Edge, t = p.Y < Edge, b = p.Y >= ClientSize.Height - Edge;
                if (t && l) m.Result = (IntPtr)HTTOPLEFT; else if (t && r) m.Result = (IntPtr)HTTOPRIGHT;
                else if (b && l) m.Result = (IntPtr)HTBOTTOMLEFT; else if (b && r) m.Result = (IntPtr)HTBOTTOMRIGHT;
                else if (l) m.Result = (IntPtr)HTLEFT; else if (r) m.Result = (IntPtr)HTRIGHT;
                else if (t) m.Result = (IntPtr)HTTOP; else if (b) m.Result = (IntPtr)HTBOTTOM;
                return;
            }
            if (m.Msg == WM_EXITSIZEMOVE) { SaveBounds(); if (!top) SendBack(); }
            if (m.Msg == WM_ACTIVATE && !top && ((long)m.WParam & 0xFFFF) == 0) SendBack();
            base.WndProc(ref m);
        }

        protected override CreateParams CreateParams
        {
            get { CreateParams cp = base.CreateParams; cp.ExStyle |= WS_EX_TOOLWINDOW; cp.ClassStyle |= CS_DROPSHADOW; return cp; }
        }

        const int WM_NCHITTEST = 0x84, WM_NCLBUTTONDOWN = 0xA1, WM_EXITSIZEMOVE = 0x232, WM_ACTIVATE = 0x6, HTCAPTION = 2,
            HTLEFT = 10, HTRIGHT = 11, HTTOP = 12, HTTOPLEFT = 13, HTTOPRIGHT = 14, HTBOTTOM = 15, HTBOTTOMLEFT = 16, HTBOTTOMRIGHT = 17,
            WS_EX_TOOLWINDOW = 0x80, CS_DROPSHADOW = 0x20000, GWL_HWNDPARENT = -8;
        const uint SWP_NOSIZE = 1, SWP_NOMOVE = 2, SWP_NOACTIVATE = 0x10;
        static readonly IntPtr HWND_BOTTOM = new IntPtr(1);
        [DllImport("user32.dll")] static extern bool ReleaseCapture();
        [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
        [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string cls, string name);
        [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetWindowLongPtr64(IntPtr h, int i, IntPtr v);
        [DllImport("user32.dll", EntryPoint = "SetWindowLongW")] static extern IntPtr SetWindowLong32(IntPtr h, int i, IntPtr v);
        static IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v) { return IntPtr.Size == 8 ? SetWindowLongPtr64(h, i, v) : SetWindowLong32(h, i, v); }
        [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int v, int size);
    }
}
