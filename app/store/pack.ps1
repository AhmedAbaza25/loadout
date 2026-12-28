# Makes the Microsoft Store package from an app that is already built. The Store signs it.
#   pwsh store/pack.ps1 -Exe src-tauri/target/release/LoadoutLibrary.exe -Out out/Requeue.msix
# The name, publisher and shown publisher are the ones of Product identity in Partner Center. They must match it to the letter.
param([string]$Exe, [string]$Out, [string]$Name = 'Abazyat.Requeue', [string]$Publisher = 'CN=6F6E2928-835E-44E1-8606-FEDB9F3FB8C4', [string]$Shown = 'Abazyat')
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
# the Store wants a first number that is not 0 and a last one that is: 0.3.17 is 1.3.17.0 there
$v = [version](Get-Content "$here/../src-tauri/tauri.conf.json" -Raw | ConvertFrom-Json).version
$version = "$($v.Major + 1).$($v.Minor).$($v.Build).0"
$file = Split-Path $Exe -Leaf
$dir = Join-Path ([IO.Path]::GetTempPath()) "requeue-store-$PID"
New-Item -ItemType Directory -Force "$dir/Assets", (Split-Path $Out) | Out-Null
Copy-Item $Exe "$dir/$file"
$text = Get-Content "$here/AppxManifest.xml" -Raw
foreach ($p in @{ name = $Name; publisher = $Publisher; version = $version; shown = $Shown; exe = $file }.GetEnumerator()) { $text = $text.Replace("{$($p.Key)}", [Security.SecurityElement]::Escape($p.Value)) }
Set-Content "$dir/AppxManifest.xml" $text -Encoding utf8

Add-Type -AssemblyName System.Drawing
$icon = [Drawing.Image]::FromFile((Resolve-Path "$here/../../brand/assets/png/requeue-app-icon-1024.png"))
foreach ($a in @(@('StoreLogo', 50), @('Square44x44Logo', 44), @('Square150x150Logo', 150))) {
  $b = [Drawing.Bitmap]::new($a[1], $a[1]); $g = [Drawing.Graphics]::FromImage($b)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($icon, 0, 0, $a[1], $a[1]); $b.Save("$dir/Assets/$($a[0]).png"); $g.Dispose(); $b.Dispose()
}
$icon.Dispose()

$tool = Get-ChildItem "${env:ProgramFiles(x86)}/Windows Kits/10/bin/*/x64/makeappx.exe" | Sort-Object { [version]$_.Directory.Parent.Name } | Select-Object -Last 1
if (-not $tool) { throw 'The Windows SDK is not here' }
& $tool.FullName pack /o /d $dir /p $Out
if ($LASTEXITCODE) { throw 'The package was not made' }
Remove-Item $dir -Recurse -Force
