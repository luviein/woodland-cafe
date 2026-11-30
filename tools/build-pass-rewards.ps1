param([string]$PreviewPath = '', [string]$ConfigName = 'rewards.json')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$assetRoot = Join-Path (Split-Path -Parent $PSScriptRoot) 'src/assets/christmasPass'
$config = Get-Content -LiteralPath (Join-Path $assetRoot $ConfigName) -Raw -Encoding UTF8 | ConvertFrom-Json
$source = [Drawing.Bitmap]::new((Join-Path $assetRoot $config.source))
$icons = @()
try {
  foreach ($entry in $config.ranges.PSObject.Properties) {
    $range = $entry.Value
    $minX = $source.Width; $minY = $source.Height; $maxX = -1; $maxY = -1
    # Nearly transparent padding in the supplied PNG must not offset the visible drawing.
    for ($y = 0; $y -lt $source.Height; $y++) {
      for ($x = $range.x; $x -lt $range.x + $range.width; $x++) {
        if ($source.GetPixel($x,$y).A -lt 32) { continue }
        $minX = [Math]::Min($minX,$x); $maxX = [Math]::Max($maxX,$x)
        $minY = [Math]::Min($minY,$y); $maxY = [Math]::Max($maxY,$y)
      }
    }
    if ($maxX -lt $minX) { throw "No artwork in $($entry.Name)." }
    $width = $maxX - $minX + 1; $height = $maxY - $minY + 1
    $fit = ($config.size - 2 * $config.inset) / [double][Math]::Max($width,$height)
    $drawWidth = [int][Math]::Round($width * $fit); $drawHeight = [int][Math]::Round($height * $fit)
    $left = [int][Math]::Floor(($config.size - $drawWidth) / 2); $top = [int][Math]::Floor(($config.size - $drawHeight) / 2)
    $icon = [Drawing.Bitmap]::new($config.size,$config.size,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    for ($y = 0; $y -lt $drawHeight; $y++) {
      for ($x = 0; $x -lt $drawWidth; $x++) {
        $sx = $minX + [int][Math]::Floor(($x + 0.5) * $width / $drawWidth)
        $sy = $minY + [int][Math]::Floor(($y + 0.5) * $height / $drawHeight)
        $icon.SetPixel(($left+$x),($top+$y),$source.GetPixel($sx,$sy))
      }
    }
    $icon.Save((Join-Path $assetRoot ('rewards/' + $entry.Name + '.png')),[Drawing.Imaging.ImageFormat]::Png)
    $icons += $icon
    Write-Output "$($entry.Name): source $minX,$minY ${width}x$height; centred ${drawWidth}x$drawHeight inside $($config.size)x$($config.size)."
  }
  if ($PreviewPath) {
    $preview = [Drawing.Bitmap]::new(816,224)
    $graphics = [Drawing.Graphics]::FromImage($preview)
    try {
      $graphics.Clear([Drawing.Color]::FromArgb(234,212,170))
      $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
      $graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::Half
      for ($i=0; $i -lt $icons.Count; $i++) {
        $graphics.DrawImage($icons[$i],[Drawing.Rectangle]::new((12+$i*204),16,192,192))
      }
      $preview.Save($PreviewPath,[Drawing.Imaging.ImageFormat]::Png)
    } finally { $graphics.Dispose(); $preview.Dispose() }
  }
} finally { $source.Dispose(); foreach ($icon in $icons) { $icon.Dispose() } }
