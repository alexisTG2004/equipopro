# Genera los iconos PNG de EquipoPro (192/512, normales y maskable) con System.Drawing.
# Uso: powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'icons'
New-Item -ItemType Directory -Force $out | Out-Null

function New-Icon([int]$size, [bool]$maskable, [string]$path) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  $g.Clear([System.Drawing.Color]::Transparent)

  $green = [System.Drawing.Color]::FromArgb(15, 122, 61)
  $dark  = [System.Drawing.Color]::FromArgb(10, 79, 39)
  $rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $green, $dark, 45

  if ($maskable) {
    $g.FillRectangle($bg, $rect)          # sangrado completo; contenido en zona segura (80%)
    $scale = 0.62
  } else {
    $r = [int]($size * 0.22)
    $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
    $gp.AddArc(0, 0, $r*2, $r*2, 180, 90); $gp.AddArc($size-$r*2, 0, $r*2, $r*2, 270, 90)
    $gp.AddArc($size-$r*2, $size-$r*2, $r*2, $r*2, 0, 90); $gp.AddArc(0, $size-$r*2, $r*2, $r*2, 90, 90)
    $gp.CloseFigure(); $g.FillPath($bg, $gp)
    $scale = 0.78
  }

  # Campo: lineas blancas
  $c = $size / 2
  $w = $size * $scale
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(70, 255, 255, 255)), ([math]::Max(2, $size * 0.018))
  $g.DrawEllipse($pen, [float]($c - $w*0.32), [float]($c - $w*0.32), [float]($w*0.64), [float]($w*0.64))
  $g.DrawLine($pen, [float]($c - $w/2), [float]$c, [float]($c + $w/2), [float]$c)

  # Balon
  $ball = $w * 0.42
  $g.FillEllipse([System.Drawing.Brushes]::White, [float]($c - $ball/2), [float]($c - $ball/2 - $w*0.08), [float]$ball, [float]$ball)
  # Pentagono central
  $pts = @()
  for ($i = 0; $i -lt 5; $i++) {
    $a = (-90 + 72*$i) * [math]::PI / 180
    $pts += New-Object System.Drawing.PointF ([float]($c + [math]::Cos($a)*$ball*0.2)), ([float]($c - $w*0.08 + [math]::Sin($a)*$ball*0.2))
  }
  $g.FillPolygon((New-Object System.Drawing.SolidBrush $dark), $pts)

  # Texto EP
  $fontSize = [float]($w * 0.2)
  $font = New-Object System.Drawing.Font 'Segoe UI', $fontSize, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = 'Center'; $sf.LineAlignment = 'Center'
  $g.DrawString('PRO', $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF 0, ([float]($c + $w*0.22)), $size, ([float]($w*0.22))), $sf)

  $g.Dispose()
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Output "OK $path"
}

New-Icon 192 $false (Join-Path $out 'icon-192.png')
New-Icon 512 $false (Join-Path $out 'icon-512.png')
New-Icon 192 $true  (Join-Path $out 'maskable-192.png')
New-Icon 512 $true  (Join-Path $out 'maskable-512.png')
