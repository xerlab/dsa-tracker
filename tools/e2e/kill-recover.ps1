<#
.SYNOPSIS
  E2E on Windows: drives the real app (the Actions Card since Phase 4) through UI Automation.
  launch -> second launch shows the flyout (EC-19) -> start (AC-1) -> hard kill -> relaunch ->
  restored Paused with at most 1 s lost (AC-62, EC-3).

.NOTES
  Needs a debug build (`npm run build:debug`): the opener stub and data-dir override exist only in
  debug builds, so this never opens a browser or touches the real profile.
  Usage: powershell -ExecutionPolicy Bypass -File tools/e2e/kill-recover.ps1 [-Evidence <dir>]
#>
param(
  [string]$Exe = "$PSScriptRoot\..\..\apps\desktop\src-tauri\target\debug\dsa-tracker.exe",
  [string]$Evidence = ""
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing
$UIA = [System.Windows.Automation.AutomationElement]
$Scope = [System.Windows.Automation.TreeScope]

$work = Join-Path ([IO.Path]::GetTempPath()) ("dsa-e2e-" + [guid]::NewGuid())
New-Item -ItemType Directory $work | Out-Null
$env:DSA_DATA_DIR = $work
$env:DSA_STUB_OPENER = Join-Path $work 'opened.txt'
$results = [ordered]@{}

function Wait-Until([scriptblock]$cond, [int]$timeoutMs = 10000) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  while ($sw.ElapsedMilliseconds -lt $timeoutMs) { $r = & $cond; if ($r) { return $r }; Start-Sleep -Milliseconds 100 }
  return $null
}
function Get-Flyout([int]$procId) {
  $c = New-Object System.Windows.Automation.PropertyCondition($UIA::ProcessIdProperty, $procId)
  $UIA::RootElement.FindAll($Scope::Children, $c) | Where-Object { $_.Current.Name -eq 'DSA Tracker' -and -not $_.Current.IsOffscreen } | Select-Object -First 1
}
function Find-ByName($root, [string]$pattern) {
  $all = $root.FindAll($Scope::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
  $all | Where-Object { $_.Current.Name -match $pattern } | Select-Object -First 1
}
function Save-Shot($el, [string]$name) {
  if (-not $Evidence) { return }
  Start-Sleep -Milliseconds 600 # let the show animation finish
  New-Item -ItemType Directory -Force $Evidence | Out-Null
  $r = $el.Current.BoundingRectangle
  $bmp = New-Object System.Drawing.Bitmap([int]$r.Width, [int]$r.Height)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen([int]$r.X, [int]$r.Y, 0, 0, $bmp.Size)
  $bmp.Save((Join-Path $Evidence $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
function Show-Flyout {
  # A second launch is caught by the single-instance plugin, which shows the flyout and exits.
  $p = Start-Process $Exe -PassThru; $p.WaitForExit(10000) | Out-Null
}

try {
  # 1. Launch: tray-only, the flyout starts hidden.
  $app = Start-Process $Exe -PassThru
  Start-Sleep -Seconds 3
  $results.hiddenAtLaunch = -not (Get-Flyout $app.Id)

  # 2. Second launch focuses the existing flyout (EC-19).
  Show-Flyout
  $fly = Wait-Until { Get-Flyout $app.Id }
  if (-not $fly) { throw 'flyout did not appear' }
  $results.secondLaunchShowsFlyout = $true
  $start = Wait-Until { Find-ByName $fly '^Start problem' }
  if (-not $start) { throw 'Start button not found' }
  Save-Shot $fly 'ready.png'

  # 3. Start tracks time and "opens" the problem (stubbed opener).
  $start.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
  $t0 = [Diagnostics.Stopwatch]::StartNew()
  # The click may move focus away, which hides the flyout (hide on blur); timing continues hidden.
  Start-Sleep -Milliseconds 1500
  Show-Flyout
  $fly = Wait-Until { Get-Flyout $app.Id }
  $results.solving = [bool]($fly -and (Wait-Until { Find-ByName $fly '^\s*Solving$' } 3000))
  $results.urlOpened = [bool](Wait-Until { (Test-Path $env:DSA_STUB_OPENER) -and ((Get-Content $env:DSA_STUB_OPENER) -match '^https?://') } 3000)
  Start-Sleep -Milliseconds 1500
  Save-Shot $fly 'solving.png'

  # 4. Hard kill (TerminateProcess) while running.
  Stop-Process -Id $app.Id -Force
  $ranMs = $t0.ElapsedMilliseconds
  $app.WaitForExit()

  # 5. Relaunch: recovered as Paused.
  $app = Start-Process $Exe -PassThru
  Start-Sleep -Seconds 3
  Show-Flyout
  $fly = Wait-Until { Get-Flyout $app.Id }
  if (-not $fly) { throw 'flyout did not appear after relaunch' }
  # The status line is split into text runs ("Paused", " \u00B7 ", "0 min", " so far").
  $paused = Wait-Until { Find-ByName $fly '^\s*Paused$' }
  $results.restoredPaused = [bool]$paused
  $resume = Wait-Until { Find-ByName $fly '^Resume timer' } 3000
  $results.resumeButton = [bool]$resume
  $results.resumeLabel = if ($resume) { $resume.Current.Name } else { '' }
  # The countdown clock shows whole seconds left of the 30 min target: recorded = 1800 - shown (+ <1 s).
  $clock = Find-ByName $fly '^\d+:\d\d$'
  if ($clock -and $clock.Current.Name -match '^(\d+):(\d\d)$') {
    $leftS = [int]$Matches[1] * 60 + [int]$Matches[2]
    $recordedMs = (1800 - $leftS) * 1000
    $results.ranMs = $ranMs
    $results.clockShown = $clock.Current.Name
    # Whole-second display: allow 1 s of rounding on top of the 1 s budget.
    $results.withinBudget = ($ranMs - $recordedMs) -le 2000 -and $recordedMs -le $ranMs + 1000
  }
  Save-Shot $fly 'recovered.png'
}
finally {
  Get-Process -Id $app.Id -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Remove-Item Env:DSA_DATA_DIR, Env:DSA_STUB_OPENER -ErrorAction SilentlyContinue
}

$results | Format-Table -AutoSize | Out-String | Write-Output
$pass = $results.hiddenAtLaunch -and $results.secondLaunchShowsFlyout -and $results.solving -and $results.urlOpened -and $results.restoredPaused -and $results.resumeButton -and $results.withinBudget
Write-Output ("RESULT: " + $(if ($pass) { 'PASS' } else { 'FAIL' }))
Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
if (-not $pass) { exit 1 }
