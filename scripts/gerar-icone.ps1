# Gera o ícone do VibeMovies (assets/vibemovies.ico + assets/vibemovies.png).
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File scripts/gerar-icone.ps1
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$assets = Join-Path $root 'assets'
New-Item -ItemType Directory -Force $assets | Out-Null

function New-RoundedPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $p.AddArc($x, $y, $d, $d, 180, 90)
    $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $p.CloseFigure()
    return $p
}

function New-IconBitmap([int]$size) {
    $s = [float]$size
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.PixelOffsetMode = 'HighQuality'
    $g.Clear([System.Drawing.Color]::Transparent)

    # Fundo: quadrado arredondado com degradê violeta -> fúcsia (cores do app)
    $m = [Math]::Max(1, $s * 0.03)
    $bg = New-RoundedPath $m $m ($s - 2 * $m) ($s - 2 * $m) ($s * 0.22)
    $rect = New-Object System.Drawing.RectangleF(0, 0, $s, $s)
    $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect,
        [System.Drawing.Color]::FromArgb(255, 109, 40, 217),
        [System.Drawing.Color]::FromArgb(255, 219, 39, 119), 45)
    $g.FillPath($grad, $bg)

    # Brilho suave no topo
    $gloss = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect,
        [System.Drawing.Color]::FromArgb(70, 255, 255, 255),
        [System.Drawing.Color]::FromArgb(0, 255, 255, 255), 90)
    $g.FillPath($gloss, $bg)

    # Faixa de claquete no topo (listras diagonais)
    if ($size -ge 32) {
        $clipOld = $g.Clip
        $g.SetClip($bg)
        $bandTop = $s * 0.17; $bandH = $s * 0.14
        $band = New-Object System.Drawing.RectangleF(($s * 0.17), $bandTop, ($s * 0.66), $bandH)
        $g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(235, 255, 255, 255))), $band)
        $stripe = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 76, 29, 149))
        $sw = $s * 0.11
        for ($i = 0; $i -lt 4; $i++) {
            $x0 = $s * 0.20 + $i * $sw * 1.55
            $pts = @(
                (New-Object System.Drawing.PointF($x0, ($bandTop + $bandH))),
                (New-Object System.Drawing.PointF(($x0 + $sw * 0.55), $bandTop)),
                (New-Object System.Drawing.PointF(($x0 + $sw * 1.15), $bandTop)),
                (New-Object System.Drawing.PointF(($x0 + $sw * 0.60), ($bandTop + $bandH)))
            )
            $g.SetClip($band)
            $g.FillPolygon($stripe, $pts)
        }
        $g.Clip = $clipOld
    }

    # Botão de play branco no centro
    $big = $size -ge 32
    $cx = $s * 0.52
    $cy = if ($big) { $s * 0.61 } else { $s * 0.5 }
    $r = if ($big) { $s * 0.20 } else { $s * 0.30 }
    $play = @(
        (New-Object System.Drawing.PointF(($cx - $r * 0.75), ($cy - $r))),
        (New-Object System.Drawing.PointF(($cx + $r), $cy)),
        (New-Object System.Drawing.PointF(($cx - $r * 0.75), ($cy + $r)))
    )
    $playPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $playPath.AddPolygon($play)
    if ($size -ge 48) {
        $shadow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(60, 40, 0, 60))
        $g.TranslateTransform(0, $s * 0.015); $g.FillPath($shadow, $playPath); $g.ResetTransform()
    }
    $g.FillPath([System.Drawing.Brushes]::White, $playPath)
    $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, [Math]::Max(1, $s * 0.04))
    $pen.LineJoin = 'Round'
    $g.DrawPath($pen, $playPath)

    $g.Dispose()
    return $bmp
}

$sizes = 16, 24, 32, 48, 64, 128, 256
$pngs = @()
foreach ($sz in $sizes) {
    $bmp = New-IconBitmap $sz
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    if ($sz -eq 256) { $bmp.Save((Join-Path $assets 'vibemovies.png'), [System.Drawing.Imaging.ImageFormat]::Png) }
    $bmp.Dispose()
    $pngs += , @($sz, $ms.ToArray())
}

# Monta o .ico (entradas PNG)
$out = New-Object System.IO.MemoryStream
$w = New-Object System.IO.BinaryWriter($out)
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$pngs.Count)
$offset = 6 + 16 * $pngs.Count
foreach ($p in $pngs) {
    $sz = $p[0]; $data = $p[1]
    $dim = if ($sz -ge 256) { 0 } else { $sz }
    $w.Write([byte]$dim); $w.Write([byte]$dim); $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([UInt16]1); $w.Write([UInt16]32)
    $w.Write([UInt32]$data.Length); $w.Write([UInt32]$offset)
    $offset += $data.Length
}
foreach ($p in $pngs) { $w.Write($p[1]) }
$w.Flush()
[System.IO.File]::WriteAllBytes((Join-Path $assets 'vibemovies.ico'), $out.ToArray())
Write-Output "Icone gerado em $assets"
