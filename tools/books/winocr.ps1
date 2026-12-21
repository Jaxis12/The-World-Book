# Reads the pictures in a folder with the text recognition built into Windows. Writes <picture>.json next to each: {"angle", "lines": [[[x, y, w, h, "word"], ...], ...]}.
param([string]$Dir)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
[void][Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
[void][Windows.Storage.StorageFile, Windows.Foundation, ContentType = WindowsRuntime]
$as = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
function Wait-For($op, $type) { $t = $as.MakeGenericMethod($type).Invoke($null, @($op)); [void]$t.Wait(-1); $t.Result }
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
foreach ($f in Get-ChildItem -LiteralPath $Dir -Filter *.png | Sort-Object Name) {
  $file = Wait-For ([Windows.Storage.StorageFile]::GetFileFromPathAsync($f.FullName)) ([Windows.Storage.StorageFile])
  $stream = Wait-For ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $dec = Wait-For ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bmp = Wait-For ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $r = Wait-For ($engine.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
  $sb = New-Object System.Text.StringBuilder
  $a = if ($null -eq $r.TextAngle) { 0 } else { $r.TextAngle }
  [void]$sb.Append('{"angle":' + $a.ToString([Globalization.CultureInfo]::InvariantCulture) + ',"lines":[')
  $first = $true
  foreach ($l in $r.Lines) {
    if (-not $first) { [void]$sb.Append(',') }; $first = $false
    $w = foreach ($x in $l.Words) { $b = $x.BoundingRect; '[' + [int]$b.X + ',' + [int]$b.Y + ',' + [int]$b.Width + ',' + [int]$b.Height + ',' + (ConvertTo-Json $x.Text -Compress) + ']' }
    [void]$sb.Append('[' + ($w -join ',') + ']')
  }
  [void]$sb.Append(']}')
  [IO.File]::WriteAllText($f.FullName + '.json', $sb.ToString(), (New-Object Text.UTF8Encoding $false))
  $stream.Dispose()
}
