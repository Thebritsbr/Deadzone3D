# publish-csharp.ps1 — bump version, build the C# MonoGame edition, publish and release.
param([string]$Notes = 'Deadzone3D C# edition')
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$git = 'C:\Program Files\Git\bin\git.exe'
$iscc = 'C:\Program Files\Inno Setup 7\iscc.exe'

function Write-NoBom([string]$p, [string]$t) { [IO.File]::WriteAllText($p, $t, (New-Object Text.UTF8Encoding($false))) }
$old = [version]((Get-Content (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version)
$new = "$($old.Major).$($old.Minor).$($old.Build + 1)"
"Version $old -> $new"

$j = Get-Content (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$j.version = $new
Write-NoBom (Join-Path $root 'package.json') (($j | ConvertTo-Json -Depth 8))

$manifest = @{
  Version = $new
  PackageUrl = "https://github.com/Thebritsbr/Deadzone3D/releases/download/v$new/DeadzoneSetup_v$new.exe"
  Notes = $Notes
  Files = @('Deadzone3DApp.exe')
} | ConvertTo-Json -Depth 4
Write-NoBom (Join-Path $root 'update.json') $manifest

$iss = Join-Path $root 'Installer\SetupCSharp.iss'
$t = [IO.File]::ReadAllText($iss, [Text.Encoding]::UTF8).Replace("AppVersion=$old", "AppVersion=$new").Replace("DeadzoneSetup_v$old", "DeadzoneSetup_v$new")
Write-NoBom $iss $t

foreach ($f in @('index.html', 'requirements.html', 'privacy.html', 'terms.html')) {
  $p = Join-Path $root $f
  if (Test-Path $p) {
    $t = [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8).Replace("v$old", "v$new")
    Write-NoBom $p $t
  }
}
$srv = Join-Path $root 'server.mjs'
if (Test-Path $srv) { $t = [IO.File]::ReadAllText($srv, [Text.Encoding]::UTF8).Replace("'$old'", "'$new'"); Write-NoBom $srv $t }

$appinfo = Join-Path $root 'CSharp\Config\AppInfo.json'
if (Test-Path $appinfo) { $t = [IO.File]::ReadAllText($appinfo, [Text.Encoding]::UTF8).Replace($old, $new); Write-NoBom $appinfo $t }

$out = Join-Path $root 'dist-csharp'
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
Push-Location (Join-Path $root 'CSharp')
dotnet publish Deadzone3DApp.csproj -c Release -r win-x64 --self-contained true -o $out 2>&1 | Select-Object -Last 3
Pop-Location

# Real credentials are injected from user profile only — never committed.
foreach ($pair in @(@('Google.json'), @('Mail.json'))) {
  $name = $pair[0]
  $src = @((Join-Path $env:LOCALAPPDATA "Deadzone3D\$name"), (Join-Path $env:LOCALAPPDATA "Deadzone2D\$name"), (Join-Path 'C:\Users\pc\OneDrive\Desktop\DeadzoneAPS\Deadzone2D\DeadzoneWin\App\Config' $name)) | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($src) { Copy-Item -LiteralPath $src -Destination (Join-Path $out "Config\$name") -Force; "injected $name" }
}

& $iscc $iss 2>&1 | Select-Object -Last 2
$installer = Join-Path $root "dist\DeadzoneSetup_v$new.exe"
if (-not (Test-Path $installer)) { throw 'Installer build failed' }
Copy-Item $installer (Join-Path $root "DeadzoneSetup_v$new.exe") -Force
"Installer ready: $installer"

if (-not $SkipPush) {
  $tmp = Join-Path $env:TEMP 'dz3d-csharp-release'
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  & $git clone 'https://github.com/Thebritsbr/Deadzone3D.git' $tmp 2>$null | Out-Null
  Get-ChildItem -LiteralPath $tmp -Force | Where-Object { $_.Name -ne '.git' } | Remove-Item -Recurse -Force
  $exclude = @('node_modules','dist','dist-csharp','bin','obj','.git','debug.log')
  Get-ChildItem -LiteralPath $root -Force | Where-Object { $exclude -notcontains $_.Name } | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $tmp -Recurse -Force }
  Get-ChildItem -LiteralPath $tmp -Directory -Recurse -Force | Where-Object { $_.Name -in @('bin','obj') } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  & $git -C $tmp add -A 2>$null
  $d = & $git -C $tmp diff --cached 2>$null
  "secretInDiff=$([bool]($d | Select-String -Pattern 'GOCSPX|AIza'))"
  & $git -C $tmp -c user.name='Deadzone2D' -c user.email='noreply@users.noreply.github.com' commit -m "v${new}: $Notes" 2>&1 | Select-Object -Last 2
  & $git -C $tmp push 2>&1 | Select-Object -Last 2
}

$credOut = ("protocol=https`nhost=github.com`n`n") | & $git credential fill 2>$null | Out-String
$token = ''
foreach ($line in ($credOut -split "`n")) { if ($line -like 'password=*') { $token = $line.Substring(9).Trim() } }
if ($token) {
  $h = @{ Authorization="token $token"; 'User-Agent'='Deadzone3D-release'; Accept='application/vnd.github+json' }
  $api = 'https://api.github.com/repos/Thebritsbr/Deadzone3D'
  try { $rel = Invoke-RestMethod -Uri "$api/releases/tags/v$new" -Headers $h } catch {
    $body = @{ tag_name="v$new"; name="Deadzone3D $new"; body=$Notes; draft=$false; prerelease=$false } | ConvertTo-Json -Depth 4
    $rel = Invoke-RestMethod -Method Post -Uri "$api/releases" -Headers $h -Body $body -ContentType 'application/json'
  }
  $assets = Invoke-RestMethod -Uri "$api/releases/$($rel.id)/assets" -Headers $h
  foreach ($a in $assets) { if ($a.name -eq "DeadzoneSetup_v$new.exe") { Invoke-RestMethod -Method Delete -Uri "$api/releases/$($rel.id)/assets/$($a.id)" -Headers $h | Out-Null } }
  $upload = "https://uploads.github.com/repos/Thebritsbr/Deadzone3D/releases/$($rel.id)/assets?name=DeadzoneSetup_v$new.exe"
  $uh = @{ Authorization="token $token"; 'User-Agent'='Deadzone3D-release'; 'Content-Type'='application/octet-stream' }
  $asset = Invoke-RestMethod -Method Post -Uri $upload -Headers $uh -Body ([IO.File]::ReadAllBytes($installer))
  "RELEASE=$($rel.html_url)"
  "ASSET=$($asset.browser_download_url)"
}
"DONE v$new"
