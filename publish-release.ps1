# publish-release.ps1 — bumps the patch version, rebuilds and publishes Deadzone3D.
# Run from any directory: powershell -File publish-release.ps1
param(
  [string]$Notes = 'Deadzone3D update',
  [switch]$SkipPush
)
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$git = 'C:\Program Files\Git\bin\git.exe'
$iscc = 'C:\Program Files\Inno Setup 7\iscc.exe'

function Read-Version {
  $j = Get-Content (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
  return [version]$j.version
}
function Write-TextNoBom([string]$p, [string]$t) {
  [IO.File]::WriteAllText($p, $t, (New-Object Text.UTF8Encoding($false)))
}
function Bump-Version([version]$v) {
  $build = $v.Build + 1
  return "$($v.Major).$($v.Minor).$build"
}

$old = Read-Version
$new = Bump-Version $old
Write-Host "Bumping $old -> $new"

# package.json
$pj = Join-Path $root 'package.json'
$j = Get-Content $pj -Raw -Encoding UTF8 | ConvertFrom-Json
$j.version = $new
Write-TextNoBom $pj (($j | ConvertTo-Json -Depth 8) -replace '\\r\\n', "`n")

# Inno Setup installer
$iss = Join-Path $root 'Installer\Setup3D.iss'
$t = [IO.File]::ReadAllText($iss, [Text.Encoding]::UTF8)
$t = $t.Replace("AppVersion=$old", "AppVersion=$new")
$t = $t.Replace("DeadzoneSetup_v$old", "DeadzoneSetup_v$new")
Write-TextNoBom $iss $t

# update.json
$up = Join-Path $root 'update.json'
$manifest = @{
  Version = $new
  PackageUrl = "https://github.com/Thebritsbr/Deadzone3D/releases/download/v$new/DeadzoneSetup_v$new.exe"
  Notes = $Notes
  Files = @('Deadzone3D.exe')
} | ConvertTo-Json -Depth 4
Write-TextNoBom $up $manifest

# Site labels
foreach ($f in @('index.html', 'requirements.html', 'privacy.html', 'terms.html')) {
  $p = Join-Path $root $f
  if (-not (Test-Path $p)) { continue }
  $t = [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8).Replace("v$old", "v$new").Replace($old, $new)
  Write-TextNoBom $p $t
}

# Backend-reported version
$srv = Join-Path $root 'server.mjs'
if (Test-Path $srv) {
  $t = [IO.File]::ReadAllText($srv, [Text.Encoding]::UTF8).Replace("'$old'", "'$new'")
  Write-TextNoBom $srv $t
}

# Bundle, package, inject real Google/Mail config, build installer.
Push-Location $root
npm run bundle 2>&1 | Out-Null
npm run dist 2>&1 | Out-Null
Pop-Location
$appDir = Join-Path $root 'dist\win-unpacked\resources\app\config'
$googleCfg = @(
  (Join-Path $env:LOCALAPPDATA 'Deadzone3D\Google.json'),
  (Join-Path $env:LOCALAPPDATA 'Deadzone2D\Google.json'),
  'C:\Users\pc\AppData\Local\Temp\opencode\Google.configured16.json'
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($googleCfg) {
  Copy-Item -LiteralPath $googleCfg -Destination (Join-Path $appDir 'Google.json') -Force
  Write-Host "Google config injected from $googleCfg"
} else { Write-Host 'WARNING: no Google config found; sign-in will be unavailable.' }
$mailCfg = @(
  (Join-Path $env:LOCALAPPDATA 'Deadzone3D\Mail.json'),
  (Join-Path $env:LOCALAPPDATA 'Deadzone2D\Mail.json')
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($mailCfg) {
  Copy-Item -LiteralPath $mailCfg -Destination (Join-Path $appDir 'Mail.json') -Force
  Write-Host "Mail config injected from $mailCfg"
}
& $iscc (Join-Path $root 'Installer\Setup3D.iss') 2>&1 | Out-Null
$installer = Join-Path $root "dist\DeadzoneSetup_v$new.exe"
if (-not (Test-Path $installer)) { throw 'Installer build failed.' }
Copy-Item $installer (Join-Path $root "DeadzoneSetup_v$new.exe") -Force
Write-Host "Installer: $installer"

# Publish site + code to GitHub.
if (-not $SkipPush) {
  $tmp = Join-Path $env:TEMP 'dz3d-release-repo'
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  & $git clone 'https://github.com/Thebritsbr/Deadzone3D.git' $tmp 2>$null | Out-Null
  Get-ChildItem -LiteralPath $tmp -Force | Where-Object { $_.Name -ne '.git' } | Remove-Item -Recurse -Force
  $exclude = @('node_modules','dist','.git','debug.log')
  Get-ChildItem -LiteralPath $root -Force | Where-Object { $exclude -notcontains $_.Name } | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $tmp -Recurse -Force
  }
  & $git -C $tmp add -A 2>$null
  & $git -C $tmp -c user.name='Deadzone2D' -c user.email='noreply@users.noreply.github.com' commit -m "v${new}: $Notes" 2>&1 | Select-Object -Last 2
  & $git -C $tmp push 2>&1 | Select-Object -Last 2
}

# GitHub release with installer asset.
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
  foreach ($a in $assets) {
    if ($a.name -eq "DeadzoneSetup_v$new.exe") { Invoke-RestMethod -Method Delete -Uri "$api/releases/$($rel.id)/assets/$($a.id)" -Headers $h | Out-Null }
  }
  $upload = "https://uploads.github.com/repos/Thebritsbr/Deadzone3D/releases/$($rel.id)/assets?name=DeadzoneSetup_v$new.exe"
  $uh = @{ Authorization="token $token"; 'User-Agent'='Deadzone3D-release'; 'Content-Type'='application/octet-stream' }
  $asset = Invoke-RestMethod -Method Post -Uri $upload -Headers $uh -Body ([IO.File]::ReadAllBytes($installer))
  Write-Host "RELEASE=$($rel.html_url)"
  Write-Host "ASSET=$($asset.browser_download_url)"
}
Write-Host "DONE v$new"
