using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

static class Program
{
    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        Application.Run(new MainForm());
    }
}

class MainForm : Form
{
    [DllImport("user32.dll")] static extern void mouse_event(uint flags, int dx, int dy, uint data, UIntPtr extra);
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h, int id, uint mods, uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h, int id);
    [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint ms);
    [DllImport("winmm.dll")] static extern uint timeEndPeriod(uint ms);

    readonly NumericUpDown minutes = Num(0, 0, 999);
    readonly NumericUpDown seconds = Num(0, 0, 59);
    readonly NumericUpDown millis = Num(100, 0, 999);
    readonly NumericUpDown repeat = Num(0, 0, 1000000);
    readonly ComboBox button = Combo("Левая", "Правая", "Средняя");
    readonly ComboBox type = Combo("Одинарный", "Двойной");
    readonly Button start = new Button { Text = "Старт (F6)", Width = 130, Height = 36 };
    readonly Button stop = new Button { Text = "Стоп (F6)", Width = 130, Height = 36, Enabled = false };
    readonly Label status = new Label { Text = "Остановлен", AutoSize = true };
    CancellationTokenSource cts;

    public MainForm()
    {
        Text = "ClickerFox";
        AutoSize = true;
        AutoSizeMode = AutoSizeMode.GrowAndShrink;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;

        var table = new TableLayoutPanel { ColumnCount = 2, AutoSize = true, Padding = new Padding(12) };
        Add(table, "Минуты", minutes);
        Add(table, "Секунды", seconds);
        Add(table, "Миллисекунды", millis);
        Add(table, "Кнопка мыши", button);
        Add(table, "Тип клика", type);
        Add(table, "Повторов (0 = без конца)", repeat);
        table.Controls.Add(start);
        table.Controls.Add(stop);
        table.Controls.Add(status);
        table.SetColumnSpan(status, 2);
        Controls.Add(table);

        // задержка 3 с, чтобы успеть увести курсор от окна
        start.Click += (s, e) => Start(3000);
        stop.Click += (s, e) => Stop();
    }

    static NumericUpDown Num(int value, int min, int max) =>
        new NumericUpDown { Minimum = min, Maximum = max, Value = value, Width = 130 };

    static ComboBox Combo(params string[] items)
    {
        var box = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Width = 130 };
        box.Items.AddRange(items);
        box.SelectedIndex = 0;
        return box;
    }

    static void Add(TableLayoutPanel t, string text, Control c)
    {
        t.Controls.Add(new Label { Text = text, AutoSize = true, Anchor = AnchorStyles.Left });
        t.Controls.Add(c);
    }

    void Start(int delay)
    {
        if (cts != null) return;

        int interval = (int)(minutes.Value * 60000 + seconds.Value * 1000 + millis.Value);
        interval = Math.Max(interval, 1);
        int count = (int)repeat.Value;
        int clicks = type.SelectedIndex + 1;
        uint down = button.SelectedIndex == 0 ? 0x02u : button.SelectedIndex == 1 ? 0x08u : 0x20u;
        uint up = down << 1;

        var source = cts = new CancellationTokenSource();
        var token = source.Token;
        start.Enabled = false;
        stop.Enabled = true;
        status.Text = delay > 0 ? "Старт через 3 секунды..." : "Кликаю";

        new Thread(() =>
        {
            timeBeginPeriod(1);
            if (!token.WaitHandle.WaitOne(delay))
            {
                Post(() => { if (cts == source) status.Text = "Кликаю"; });
                for (int i = 0; !token.IsCancellationRequested && (count == 0 || i < count); i++)
                {
                    for (int c = 0; c < clicks; c++)
                    {
                        mouse_event(down, 0, 0, 0, UIntPtr.Zero);
                        mouse_event(up, 0, 0, 0, UIntPtr.Zero);
                    }
                    if (token.WaitHandle.WaitOne(interval)) break;
                }
            }
            timeEndPeriod(1);
            Post(() => { if (cts == source) Stop(); });
        }) { IsBackground = true }.Start();
    }

    void Post(Action action)
    {
        if (!IsDisposed && IsHandleCreated) BeginInvoke(action);
    }

    void Stop()
    {
        cts?.Cancel();
        cts = null;
        start.Enabled = true;
        stop.Enabled = false;
        status.Text = "Остановлен";
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        if (!RegisterHotKey(Handle, 1, 0x4000, (uint)Keys.F6))
            status.Text = "F6 занята другой программой";
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        Stop();
        UnregisterHotKey(Handle, 1);
        base.OnFormClosing(e);
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0312) // WM_HOTKEY
        {
            if (cts == null) Start(0);
            else Stop();
        }
        base.WndProc(ref m);
    }
}