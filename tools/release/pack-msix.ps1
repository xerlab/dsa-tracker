<#
.SYNOPSIS
  Builds an MSIX from the Tauri release binary (P10.1; cross-platform-and-packaging.md §4).
.DESCRIPTION
  1. Builds the release exe with `tauri build --no-bundle` (Tauri's own bundlers make only NSIS/MSI,
     and would download their tools).
  2. Stages the exe, the manifest (apps/desktop/msix/AppxManifest.xml, version and architecture
     filled in) and the placeholder assets.
  3. Packs with makeappx from the Windows SDK, which validates the manifest against its schema.
  The package is unsigned: the Store signs on upload; a sideload build needs a certificate (Q-10).
.PARAMETER SkipBuild
  Use the existing target/release/dsa-tracker.exe.
.PARAMETER IdentityName
  Package/Identity/Name from Partner Center (Product identity), e.g. 12345Publisher.DSATracker.
.PARAMETER Publisher
  Package/Identity/Publisher from Partner Center, e.g. CN=01234567-89AB-CDEF-0123-456789ABCDEF.
.PARAMETER PublisherDisplayName
  Package/Properties/PublisherDisplayName from Partner Center.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools/release/pack-msix.ps1
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools/release/pack-msix.ps1 -IdentityName 12345Publisher.DSATracker -Publisher "CN=…" -PublisherDisplayName "Publisher"
#>
param(
  [ValidateSet('x64', 'arm64')][string]$Arch = 'x64',
  [string]$IdentityName = 'DSATracker.Development',
  [string]$Publisher = 'CN=DSA Tracker Development',
  [string]$PublisherDisplayName = 'DSA Tracker (development build)',
  [switch]$SkipBuild,
  [string]$Out = "$PSScriptRoot\..\..\test-results\msix"
)
$ErrorActionPreference = 'Stop'
$root = Resolve-Path "$PSScriptRoot\..\.."
$tauri = Join-Path $root 'apps\desktop\src-tauri'

$sdk = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\makeappx.exe" -ErrorAction SilentlyContinue |
  Sort-Object { [version]$_.Directory.Parent.Name } | Select-Object -Last 1
if (-not $sdk) { throw 'makeappx.exe not found: install the Windows 10/11 SDK' }

$conf = Get-Content (Join-Path $tauri 'tauri.conf.json') -Raw | ConvertFrom-Json
$v = [version]$conf.version
# MSIX versions are major.minor.build.0; the fourth part is reserved for the Store.
$version = '{0}.{1}.{2}.0' -f $v.Major, $v.Minor, [Math]::Max(0, $v.Build)

if (-not $SkipBuild) {
  $target = if ($Arch -eq 'arm64') { @('--target', 'aarch64-pc-windows-msvc') } else { @() }
  Push-Location $root
  try { & npm run tauri -w '@dsa/desktop' -- build --no-bundle @target; if ($LASTEXITCODE) { throw "tauri build failed ($LASTEXITCODE)" } }
  finally { Pop-Location }
}
$exe = if ($Arch -eq 'arm64') { Join-Path $tauri 'target\aarch64-pc-windows-msvc\release\dsa-tracker.exe' } else { Join-Path $tauri 'target\release\dsa-tracker.exe' }
if (-not (Test-Path $exe)) { throw "no release exe at $exe" }

$stage = Join-Path $Out "stage-$Arch"
Remove-Item -Recurse -Force $stage -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force (Join-Path $stage 'Assets') | Out-Null
Copy-Item $exe $stage
foreach ($a in 'StoreLogo.png', 'Square150x150Logo.png', 'Square44x44Logo.png') {
  Copy-Item (Join-Path $tauri "icons\$a") (Join-Path $stage 'Assets')
}
$manifest = (Get-Content (Join-Path $root 'apps\desktop\msix\AppxManifest.xml') -Raw).
  Replace('{{VERSION}}', $version).Replace('{{ARCH}}', $Arch).
  Replace('{{NAME}}', [Security.SecurityElement]::Escape($IdentityName)).
  Replace('{{PUBLISHER}}', [Security.SecurityElement]::Escape($Publisher)).
  Replace('{{PUBLISHER_DISPLAY_NAME}}', [Security.SecurityElement]::Escape($PublisherDisplayName))
[IO.File]::WriteAllText((Join-Path $stage 'AppxManifest.xml'), $manifest, (New-Object Text.UTF8Encoding $false))

$msix = Join-Path $Out "DSATracker_${version}_$Arch.msix"
& $sdk.FullName pack /o /d $stage /p $msix
if ($LASTEXITCODE) { throw "makeappx failed ($LASTEXITCODE)" }
$size = [Math]::Round((Get-Item $msix).Length / 1MB, 1)
Write-Output "MSIX: $msix ($size MB, version $version, $Arch, unsigned)"
