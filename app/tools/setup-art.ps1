# Pack the existing transparent artwork into Windows wizard resources and small runtime icons.
Add-Type -AssemblyName System.Drawing
Set-Location "$PSScriptRoot/.."
function New-Canvas($w,$h) {
  $script:canvas = [Drawing.Bitmap]::new($w,$h)
  $script:g = [Drawing.Graphics]::FromImage($canvas)
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.SmoothingMode = 'AntiAlias'
  $g.PixelOffsetMode = 'HighQuality'
  $g.TextRenderingHint = 'AntiAliasGridFit'
}
function Add-Mascot($name,$x,$y,$size) {
  $file = if ($name -eq 'hello') {'gilkong'} else {"gilkong-$name-v1"}
  $img = [Drawing.Image]::FromFile((Resolve-Path "public/assets/admission-style/$file.png"))
  $g.DrawImage($img,[Drawing.Rectangle]::new($x,$y,$size,$size))
  $img.Dispose()
}
function Save-Canvas($file,$format) {
  $g.Dispose()
  $canvas.Save((Join-Path $PWD $file),$format)
  $canvas.Dispose()
}
foreach ($name in 'hello','record','explore','reason','mixed','open','exam','practice','insufficient') {
  New-Canvas 192 192
  Add-Mascot $name 0 0 192
  Save-Canvas "public/assets/loading/$name.png" ([Drawing.Imaging.ImageFormat]::Png)
}
foreach ($name in 'hello','open') {
  New-Canvas 328 628
  $blue = [Drawing.ColorTranslator]::FromHtml('#0066ff')
  $wash = [Drawing.Drawing2D.LinearGradientBrush]::new($canvas.GetBounds([ref]([Drawing.GraphicsUnit]::Pixel)),[Drawing.Color]::White,[Drawing.Color]::FromArgb(208,231,255),80.0)
  $g.FillRectangle($wash,0,0,328,628)
  $route = [Drawing.Pen]::new([Drawing.Color]::FromArgb(153,198,255),3)
  $route.DashPattern = [single[]](3,4)
  $g.DrawBezier($route,-10,520,85,391,382,528,286,195)
  $g.DrawBezier($route,286,195,254,98,48,232,-12,150)
  $g.FillEllipse([Drawing.Brushes]::White,33,467,24,24)
  $g.FillEllipse([Drawing.SolidBrush]::new($blue),38,472,14,14)
  $g.FillEllipse([Drawing.Brushes]::Orange,272,175,18,18)
  $g.DrawString('U:NAVI',[Drawing.Font]::new('Segoe UI',27,[Drawing.FontStyle]::Bold),[Drawing.SolidBrush]::new($blue),32,34)
  $g.FillEllipse([Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(29,41,96,168)),65,438,198,18)
  Add-Mascot $name 0 139 328
  $g.DrawString('TEACHER   /   WIN 64',[Drawing.Font]::new('Segoe UI',13,[Drawing.FontStyle]::Bold),[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(59,95,150)),36,555)
  Save-Canvas "build/$name.bmp" ([Drawing.Imaging.ImageFormat]::Bmp)
}
New-Canvas 300 114
$g.Clear([Drawing.Color]::White)
Add-Mascot explore 176 0 114
$g.DrawString('U:NAVI',[Drawing.Font]::new('Segoe UI',22,[Drawing.FontStyle]::Bold),[Drawing.SolidBrush]::new($blue),53,33)
Save-Canvas 'build/header.bmp' ([Drawing.Imaging.ImageFormat]::Bmp)
