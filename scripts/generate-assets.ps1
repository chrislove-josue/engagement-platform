# Génère les visuels de marque (site + application) sans dépendance externe.
# Usage : powershell -ExecutionPolicy Bypass -File scripts/generate-assets.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$sitePublic = Join-Path $root 'site/public'
$appAssets = Join-Path $root 'app/assets'
New-Item -ItemType Directory -Force -Path $sitePublic, $appAssets | Out-Null

$primary = [System.Drawing.ColorTranslator]::FromHtml('#1B2A5C')
$primaryLight = [System.Drawing.ColorTranslator]::FromHtml('#2F4BA2')
$accent = [System.Drawing.ColorTranslator]::FromHtml('#E0A526')
$cream = [System.Drawing.ColorTranslator]::FromHtml('#FAF8F3')
$night = [System.Drawing.ColorTranslator]::FromHtml('#101A3D')

function New-Canvas([int]$width, [int]$height, [System.Drawing.Color]$background) {
  $bitmap = New-Object System.Drawing.Bitmap($width, $height)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  if ($background.A -gt 0) {
    $graphics.Clear($background)
  } else {
    $graphics.Clear([System.Drawing.Color]::Transparent)
  }
  return @{ Bitmap = $bitmap; Graphics = $graphics }
}

# Flamme dessinée dans un repère de 64 x 64 unités.
function Add-FlamePath([System.Drawing.Drawing2D.GraphicsPath]$path) {
  $path.StartFigure()
  $path.AddBezier(32, 13, 37.2, 20, 41, 25.2, 41, 31.4)
  $path.AddBezier(41, 31.4, 41, 36.4, 37, 40.4, 32, 40.4)
  $path.AddBezier(32, 40.4, 27, 40.4, 23, 36.4, 23, 31.4)
  $path.AddBezier(23, 31.4, 23, 25.2, 26.8, 20, 32, 13)
  $path.CloseFigure()
}

function Draw-Logo([System.Drawing.Graphics]$graphics, [float]$x, [float]$y, [float]$size, [bool]$disc, [System.Drawing.Color]$discColor, [System.Drawing.Color]$flameColor) {
  $state = $graphics.Save()
  $graphics.TranslateTransform($x, $y)
  $graphics.ScaleTransform($size / 64.0, $size / 64.0)

  if ($disc) {
    $brush = New-Object System.Drawing.SolidBrush($discColor)
    $graphics.FillEllipse($brush, 0, 0, 64, 64)
    $brush.Dispose()
  }

  $flame = New-Object System.Drawing.Drawing2D.GraphicsPath
  Add-FlamePath $flame
  $flameBrush = New-Object System.Drawing.SolidBrush($flameColor)
  $graphics.FillPath($flameBrush, $flame)
  $flameBrush.Dispose()
  $flame.Dispose()

  $dot = New-Object System.Drawing.SolidBrush($accent)
  $graphics.FillEllipse($dot, 39, 39, 10, 10)
  $dot.Dispose()

  $graphics.Restore($state)
}

# --- Icône de l'application (1024) ---
$canvas = New-Canvas 1024 1024 $primary
Draw-Logo $canvas.Graphics 0 0 1024 $false $primary $cream
$canvas.Bitmap.Save((Join-Path $appAssets 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$canvas.Graphics.Dispose()
$canvas.Bitmap.Dispose()

# --- Icône adaptative Android (foreground transparent, zone sûre 60 %) ---
$canvas = New-Canvas 1024 1024 ([System.Drawing.Color]::Transparent)
Draw-Logo $canvas.Graphics 205 205 614 $false $primary $cream
$canvas.Bitmap.Save((Join-Path $appAssets 'adaptive-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$canvas.Graphics.Dispose()
$canvas.Bitmap.Dispose()

# --- Splash screen (portrait) ---
$canvas = New-Canvas 1284 2778 $cream
Draw-Logo $canvas.Graphics ((1284 - 260) / 2) 1100 260 $true $primary $cream
$font = New-Object System.Drawing.Font('Segoe UI Semibold', 34, [System.Drawing.FontStyle]::Bold)
$format = New-Object System.Drawing.StringFormat
$format.Alignment = [System.Drawing.StringAlignment]::Center
$textBrush = New-Object System.Drawing.SolidBrush($primary)
$rect = New-Object System.Drawing.RectangleF(0, 1400, 1284, 80)
$canvas.Graphics.DrawString('Engagement', $font, $textBrush, $rect, $format)
$textBrush.Dispose()
$font.Dispose()
$canvas.Bitmap.Save((Join-Path $appAssets 'splash.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$canvas.Graphics.Dispose()
$canvas.Bitmap.Dispose()

# --- Apple touch icon (180) ---
$canvas = New-Canvas 180 180 $primary
Draw-Logo $canvas.Graphics 0 0 180 $false $primary $cream
$canvas.Bitmap.Save((Join-Path $sitePublic 'apple-touch-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$canvas.Graphics.Dispose()
$canvas.Bitmap.Dispose()

# --- Image Open Graph (1200 x 630) ---
$canvas = New-Canvas 1200 630 $primary
$g = $canvas.Graphics

$halo = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(70, 47, 75, 162))
$g.FillEllipse($halo, 800, -220, 640, 640)
$halo.Dispose()
$goldHalo = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(26, 224, 165, 38))
$g.FillEllipse($goldHalo, -160, 380, 520, 520)
$goldHalo.Dispose()

Draw-Logo $g 100 152 128 $true $cream $primary

$titleFont = New-Object System.Drawing.Font('Segoe UI Semibold', 62, [System.Drawing.FontStyle]::Bold)
$titleBrush = New-Object System.Drawing.SolidBrush($cream)
$goldBrush = New-Object System.Drawing.SolidBrush($accent)
$bodyFont = New-Object System.Drawing.Font('Segoe UI', 24, [System.Drawing.FontStyle]::Regular)
$bodyBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(185, 250, 248, 243))

$g.DrawString('Chaque engagement', $titleFont, $titleBrush, 278, 168)
$g.DrawString('compte.', $titleFont, $goldBrush, 278, 250)

$subtitle = 'Plateforme d''engagement et de suivi d''activités'
$g.DrawString($subtitle, $bodyFont, $bodyBrush, 282, 372)

$badgeFont = New-Object System.Drawing.Font('Segoe UI Semibold', 20, [System.Drawing.FontStyle]::Bold)
$badgeBrush = New-Object System.Drawing.SolidBrush($accent)
$g.DrawString('RAPPORTS · PROGRAMMES · RÉUNIONS · MOBILISATION · ÉVANGÉLISATION', $badgeFont, $badgeBrush, 282, 452)

$titleFont.Dispose(); $titleBrush.Dispose(); $goldBrush.Dispose()
$bodyFont.Dispose(); $bodyBrush.Dispose(); $badgeFont.Dispose(); $badgeBrush.Dispose()
$canvas.Bitmap.Save((Join-Path $sitePublic 'og-image.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $canvas.Bitmap.Dispose()

Write-Host 'Visuels générés : app/assets/*.png, site/public/apple-touch-icon.png, site/public/og-image.png'
