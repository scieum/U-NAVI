using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;
using System.Xml;

class Setup {
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr hwnd);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr hwnd, uint msg, IntPtr wp, IntPtr lp, uint flags, uint ms, out IntPtr value);
    static Stream Asset(string key) { return Assembly.GetExecutingAssembly().GetManifestResourceStream(key); }
    static XmlDocument Svg(string key) {
        var doc = new XmlDocument();
        using (var stream = Asset(key)) doc.Load(stream);
        return doc;
    }
    static void Logo(Canvas canvas) {
        var svg = Svg("logo");
        foreach (XmlElement group in svg.GetElementsByTagName("g")) {
            var stops = new GradientStopCollection();
            string id = group.GetAttribute("id") == "wordmark" ? "w" : "r";
            foreach (XmlElement stop in svg.SelectNodes("//*[@id='" + id + "']/*"))
                stops.Add(new GradientStop((Color)ColorConverter.ConvertFromString(stop.GetAttribute("stop-color")),
                    double.Parse(stop.GetAttribute("offset"), System.Globalization.CultureInfo.InvariantCulture)));
            var brush = new LinearGradientBrush(stops, new Point(0,1), new Point(1,0));
            foreach (XmlElement el in group.ChildNodes) {
                Geometry data = el.Name == "circle" ?
                    new EllipseGeometry(new Point(int.Parse(el.GetAttribute("cx")), int.Parse(el.GetAttribute("cy"))),23,23)
                    : Geometry.Parse(el.GetAttribute("d"));
                var path = new System.Windows.Shapes.Path { Data=data, RenderTransform=new TranslateTransform(-35,-137) };
                if (el.HasAttribute("stroke")) {
                    path.Stroke=brush;
                    path.StrokeThickness=int.Parse(el.GetAttribute("stroke-width"));
                    path.StrokeStartLineCap=path.StrokeEndLineCap=PenLineCap.Round;
                    path.StrokeLineJoin=PenLineJoin.Round;
                } else path.Fill=brush;
                canvas.Children.Add(path);
            }
        }
    }
    static Window win;
    static T Find<T>(string name) where T : FrameworkElement { return (T)win.FindName(name); }
    static void SetProgress(int percent) {
        Find<TextBlock>("Percent").Text=percent+"%";
        Find<Border>("Bar").Width=396*percent/100.0;
    }
    static void FollowInstaller(IntPtr owner, IntPtr bar) {
        new WindowInteropHelper(win).Owner=owner;
        win.WindowStartupLocation=WindowStartupLocation.CenterOwner;
        win.ShowInTaskbar=false;
        var timer=new DispatcherTimer { Interval=TimeSpan.FromMilliseconds(150) };
        timer.Tick += delegate {
            // Leave the native page accessible on errors, cancellation or completion.
            if (!IsWindowVisible(bar) || !IsWindowEnabled(owner)) { timer.Stop(); win.Close(); return; }
            IntPtr max,pos;
            // PBM_GETRANGE (upper limit) and PBM_GETPOS. Never block the installer thread.
            if (SendMessageTimeout(bar,0x407,IntPtr.Zero,IntPtr.Zero,2,100,out max)!=IntPtr.Zero &&
                SendMessageTimeout(bar,0x408,IntPtr.Zero,IntPtr.Zero,2,100,out pos)!=IntPtr.Zero && max.ToInt64()>0)
                SetProgress((int)Math.Min(100,Math.Max(0,pos.ToInt64()*100/max.ToInt64())));
        };
        timer.Start();
    }
    [STAThread] static int Main(string[] args) {
        try {
            bool preview=args.Length==3 && args[1]=="--render";
            bool done=args[0]=="finish", busy=args[0]=="progress";
            using(var stream=Asset("layout")) win=(Window)XamlReader.Load(stream);
            Logo(Find<Canvas>("Logo"));
            var image=new BitmapImage();
            using(var stream=Asset(done?"open":busy?"explore":"hello")) {
                image.BeginInit(); image.CacheOption=BitmapCacheOption.OnLoad; image.StreamSource=stream; image.EndInit();
            }
            Find<Image>("Mascot").Source=image;
            Find<TextBlock>("Heading").Text=done?"설치를 마쳤어요":busy?"프로그램을 설치하고 있어요":"U:NAVI 교사용 설치를 시작해요";
            Find<TextBlock>("Body").Text=done?"바탕 화면이나 시작 메뉴에서\nU-NAVI 교사용을 열 수 있어요.":busy?"설치가 끝날 때까지 창을 닫지 마세요.":"학급 명단과 성적, 상담 기록을 이 PC에서\n관리할 수 있어요.";
            var next=Find<Button>("Next");
            var cancel=Find<Button>("Cancel");
            var close=Find<Button>("CloseButton");
            var hint=Find<Border>("Hint");
            var glyph=Find<System.Windows.Shapes.Path>("Glyph");
            glyph.Data=Geometry.Parse(Svg(done?"check":"folder").GetElementsByTagName("path")[0].Attributes["d"].Value);
            Find<TextBlock>("HintText").Text=done?"U:NAVI 교사용 실행하기":"설치할 계정과 폴더를 확인해 주세요.";
            bool run=true;
            if(done) {
                next.Content="마침"; cancel.Visibility=Visibility.Collapsed;
                hint.Cursor=Cursors.Hand; hint.Focusable=true;
                Action toggle=delegate { run=!run; glyph.Visibility=run?Visibility.Visible:Visibility.Hidden; };
                hint.MouseLeftButtonUp+=delegate { toggle(); };
                hint.KeyDown+=(s,e)=>{ if(e.Key==Key.Space) toggle(); };
            }
            if(busy) {
                next.Visibility=cancel.Visibility=hint.Visibility=Visibility.Collapsed;
                Find<Canvas>("Progress").Visibility=Visibility.Visible;
                close.ToolTip="기본 설치 진행 창 보기";
                if(preview) SetProgress(64);
                else FollowInstaller(new IntPtr(long.Parse(args[1])),new IntPtr(long.Parse(args[2])));
            }
            int result=11; // closing skips launch on finish, cancels before installation
            next.Click+=delegate { result=run?10:11; win.Close(); };
            cancel.Click+=delegate { win.Close(); };
            close.Click+=delegate { win.Close(); };
            win.KeyDown+=(s,e)=>{ if(e.Key==Key.Escape) win.Close(); };
            win.MouseLeftButtonDown+=(s,e)=>{ if(e.ButtonState==MouseButtonState.Pressed && !hint.IsMouseOver) win.DragMove(); };
            if(preview) {
                var view=(FrameworkElement)win.Content;
                view.Measure(new Size(680,388)); view.Arrange(new Rect(0,0,680,388)); view.UpdateLayout();
                var bitmap=new RenderTargetBitmap(680,388,96,96,PixelFormats.Pbgra32);
                bitmap.Render(view);
                var encoder=new PngBitmapEncoder(); encoder.Frames.Add(BitmapFrame.Create(bitmap));
                using(var file=File.Create(args[2])) encoder.Save(file);
            } else new Application().Run(win);
            return preview?0:result;
        } catch(Exception ex) { Console.Error.WriteLine(ex); return 2; }
    }
}
