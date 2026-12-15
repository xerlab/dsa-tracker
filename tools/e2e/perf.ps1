<#
.SYNOPSIS
  Performance on Windows (NFR-4, P9.2): idle memory and CPU of the real app (the shell plus its WebView2
  processes), hidden and shown, and how long the flyout takes to appear on a warm start.

.NOTES
  Needs a debug build (`npm run build:debug`) for the data-dir override, so it never touches the real
  profile. The frontend is the production Vite bundle; only the Rust shell is unoptimised, so the
  shell's numbers are an upper bound for a release build.
  "Opens" is measured from a second launch (the single-instance path that shows the flyout) until UI
  Automation sees the window on screen: it includes starting that second process, so it is an upper
  bound for a tray click.
  Usage: powershell -ExecutionPolicy Bypass -File tools/e2e/perf.ps1 [-IdleSeconds 60] [-Opens 10]
#>
param(
  [string]$Exe = "$PSScriptRoot\..\..\apps\desktop\src-tauri\target\debug\dsa-tracker.exe",
  [int]$IdleSeconds = 60,
  [int]$Opens = 10
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms
$UIA = [System.Windows.Automation.AutomationElement]
$Scope = [System.Windows.Automation.TreeScope]

$work = Join-Path ([IO.Path]::GetTempPath()) ("dsa-perf-" + [guid]::NewGuid())
New-Item -ItemType Directory $work | Out-Null
$env:DSA_DATA_DIR = $work
$env:DSA_STUB_OPENER = Join-Path $work 'opened.txt'
$env:DSA_PERF_LOG = Join-Path $work 'perf.txt'
function Now-Ms { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
function Last-Show { [int64](((Get-Content $env:DSA_PERF_LOG | Where-Object { $_ -match "^show " } | Select-Object -Last 1) -split ' ')[1]) }

function Get-Flyout([int]$procId) {
  $c = New-Object System.Windows.Automation.PropertyCondition($UIA::ProcessIdProperty, $procId)
  $UIA::RootElement.FindAll($Scope::Children, $c) | Where-Object { $_.Current.Name -eq 'DSA Tracker' -and -not $_.Current.IsOffscreen } | Select-Object -First 1
}
function Get-Tree([int]$root) {
  $all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name
  $ids = [System.Collections.Generic.List[int]]::new(); $ids.Add($root)
  for ($i = 0; $i -lt $ids.Count; $i++) {
    foreach ($p in $all) { if ($p.ParentProcessId -eq $ids[$i] -and -not $ids.Contains([int]$p.ProcessId)) { $ids.Add([int]$p.ProcessId) } }
  }
  $ids | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue }
}
function Measure-Idle([int]$root, [int]$seconds) {
  $tree = @(Get-Tree $root)
  $cpu0 = ($tree | ForEach-Object { $_.TotalProcessorTime.TotalMilliseconds } | Measure-Object -Sum).Sum
  $sw = [Diagnostics.Stopwatch]::StartNew()
  Start-Sleep -Seconds $seconds
  $tree = @($tree | ForEach-Object { Get-Process -Id $_.Id -ErrorAction SilentlyContinue })
  $cpu1 = ($tree | ForEach-Object { $_.TotalProcessorTime.TotalMilliseconds } | Measure-Object -Sum).Sum
  $cores = [Environment]::ProcessorCount
  [ordered]@{
    processes     = $tree.Count
    cpuPercent    = [math]::Round(100 * ($cpu1 - $cpu0) / $sw.ElapsedMilliseconds / $cores, 3)
    cpuMsPerSec   = [math]::Round(($cpu1 - $cpu0) / ($sw.ElapsedMilliseconds / 1000), 2)
    privateMB     = [math]::Round((($tree | Measure-Object -Property PrivateMemorySize64 -Sum).Sum) / 1MB, 1)
    workingSetMB  = [math]::Round((($tree | Measure-Object -Property WorkingSet64 -Sum).Sum) / 1MB, 1)
    shellPrivateMB = [math]::Round((Get-Process -Id $root).PrivateMemorySize64 / 1MB, 1)
  }
}

$results = [ordered]@{ cores = [Environment]::ProcessorCount }
$app = Start-Process $Exe -PassThru
try {
  Start-Sleep -Seconds 8 # first load settles
  # Show it once (second launch) and measure idle with the flyout on screen.
  $p = Start-Process $Exe -PassThru; $p.WaitForExit(10000) | Out-Null
  $sw = [Diagnostics.Stopwatch]::StartNew()
  while (-not (Get-Flyout $app.Id) -and $sw.ElapsedMilliseconds -lt 10000) { Start-Sleep -Milliseconds 20 }
  Start-Sleep -Seconds 3
  $results.shown = Measure-Idle $app.Id ([math]::Max(10, [int]($IdleSeconds / 2)))
  # Hide it (Escape, as a user would) and measure the usual state: tray only, flyout hidden.
  [System.Windows.Forms.SendKeys]::SendWait('{ESC}')
  Start-Sleep -Seconds 10
  $results.hidden = Measure-Idle $app.Id $IdleSeconds
  Start-Process $Exe -PassThru | Out-Null
  $sw = [Diagnostics.Stopwatch]::StartNew()
  while (-not (Get-Flyout $app.Id) -and $sw.ElapsedMilliseconds -lt 10000) { Start-Sleep -Milliseconds 20 }
  Start-Sleep -Seconds 2

  # Warm opens: hide with Escape, then time a second launch until the window is on screen.
  $times = @(); $shows = @()
  for ($i = 0; $i -lt $Opens; $i++) {
    [System.Windows.Forms.SendKeys]::SendWait('{ESC}')
    $sw = [Diagnostics.Stopwatch]::StartNew()
    while ((Get-Flyout $app.Id) -and $sw.ElapsedMilliseconds -lt 3000) { Start-Sleep -Milliseconds 20 }
    Start-Sleep -Milliseconds 800
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $p = Start-Process $Exe -PassThru
    while (-not (Get-Flyout $app.Id) -and $sw.ElapsedMilliseconds -lt 5000) { Start-Sleep -Milliseconds 5 }
    $times += $sw.ElapsedMilliseconds
    $shows += (Now-Ms) - (Last-Show)
    $p.WaitForExit(5000) | Out-Null
    Start-Sleep -Milliseconds 500
  }
  $stat = { param($xs) $o = $xs | Sort-Object; [ordered]@{ samples = ($xs -join ', '); median = $o[[int][math]::Floor($o.Count / 2)]; max = $o[-1] } }
  # From the second launch (includes starting that process) and from the show request in the app
  # (what a tray click costs) until UI Automation sees the window on screen.
  $results.openFromLaunchMs = & $stat $times
  $results.openFromShowMs = & $stat $shows
}
finally {
  Get-Process -Id $app.Id -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Remove-Item Env:DSA_DATA_DIR, Env:DSA_STUB_OPENER, Env:DSA_PERF_LOG -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 500
  Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}
$results | ConvertTo-Json -Depth 4
