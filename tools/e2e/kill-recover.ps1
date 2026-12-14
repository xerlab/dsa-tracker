<#
.SYNOPSIS
  E2E on Windows: drives the real app (the Actions Card since Phase 4) through UI Automation.
  launch -> second launch shows the flyout (EC-19) -> start (AC-1) -> Esc hides it while timing and
  the tray tooltip keep going (AC-61, FR-82, EC-2) -> hard kill -> relaunch -> restored Paused with
  at most 1 s lost (AC-62, EC-3) -> accept (AC-3) -> tooltip "1/3 today" -> Settings (AC-50, AC-52)
  -> the habit reminder fires from the scheduler in Rust (FR-81, P8).

.NOTES
  Needs a debug build (`npm run build:debug`): the opener stub, tray-tooltip log and data-dir override
  exist only in debug builds, so this never opens a browser or touches the real profile.
  Usage: powershell -ExecutionPolicy Bypass -File tools/e2e/kill-recover.ps1 [-Evidence <dir>]
#>
param(
  [string]$Exe = "$PSScriptRoot\..\..\apps\desktop\src-tauri\target\debug\dsa-tracker.exe",
  [string]$Evidence = ""
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing, System.Windows.Forms
$UIA = [System.Windows.Automation.AutomationElement]
$Scope = [System.Windows.Automation.TreeScope]

$work = Join-Path ([IO.Path]::GetTempPath()) ("dsa-e2e-" + [guid]::NewGuid())
New-Item -ItemType Directory $work | Out-Null
$env:DSA_DATA_DIR = $work
$env:DSA_STUB_OPENER = Join-Path $work 'opened.txt'
$env:DSA_TRAY_LOG = Join-Path $work 'tray.txt'
$env:DSA_NOTIFY_LOG = Join-Path $work 'notify.txt'
function Get-Tooltips { if (Test-Path $env:DSA_TRAY_LOG) { @(Get-Content $env:DSA_TRAY_LOG -Encoding UTF8) } else { @() } }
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
function Find-Button($root, [string]$pattern) {
  $c = New-Object System.Windows.Automation.PropertyCondition($UIA::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
  $root.FindAll($Scope::Descendants, $c) | Where-Object { $_.Current.Name -match $pattern } | Select-Object -First 1
}
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class E2EMouse {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  public static void Click(int x, int y) { SetCursorPos(x, y); mouse_event(2, 0, 0, 0, UIntPtr.Zero); mouse_event(4, 0, 0, 0, UIntPtr.Zero); }
}
'@
function Click-Element($el) {
  # A real click. UI Automation's Toggle/Invoke can move focus out of the flyout, which then hides
  # on blur (a harness artifact); a user's click does not.
  $r = $el.Current.BoundingRectangle
  [E2EMouse]::Click([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2))
}
function Invoke-Element($el) {
  # Plain buttons expose Invoke; pressed/unpressed buttons (aria-pressed) expose Toggle.
  $p = $null
  if ($el.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$p)) { $p.Invoke(); return }
  if ($el.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$p)) { $p.Toggle(); return }
  throw "no Invoke or Toggle pattern on '$($el.Current.Name)'"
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

  # 3b. Esc hides the flyout; timing and the tray tooltip keep going (AC-61, FR-82, EC-2).
  $clockBefore = (Find-ByName $fly '^\d+:\d\d$').Current.Name
  [System.Windows.Forms.SendKeys]::SendWait('{ESC}')
  $results.escHides = [bool](Wait-Until { -not (Get-Flyout $app.Id) } 3000)
  $tipsBefore = (Get-Tooltips).Count
  Start-Sleep -Seconds 3
  $hiddenTips = @(Get-Tooltips | Select-Object -Skip $tipsBefore)
  $results.tooltipTicksHidden = ($hiddenTips.Count -ge 2) -and (@($hiddenTips | Where-Object { $_ -notmatch '^\d+:\d\d \u00B7 ' }).Count -eq 0)
  $results.lastTooltip = if ($hiddenTips.Count) { $hiddenTips[-1] } else { '' }
  Show-Flyout
  $fly = Wait-Until { Get-Flyout $app.Id }
  $clockAfter = if ($fly) { (Wait-Until { Find-ByName $fly '^\d+:\d\d$' }).Current.Name } else { '' }
  $results.timingContinued = [bool]($clockAfter -and $clockAfter -ne $clockBefore)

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

  # 6. Accept (AC-3): the flash names the problem; the tooltip falls back to today's count.
  # Another window taking focus hides the flyout (hide on blur, by design): bring it back first.
  if (-not (Get-Flyout $app.Id)) { Show-Flyout }
  $fly = Wait-Until { Get-Flyout $app.Id }
  $accept = Wait-Until { Find-Button $fly '^Mark accepted$' } 3000
  $results.acceptFound = [bool]$accept
  if ($accept) { Click-Element $accept }
  # Re-read the window: the card resizes as it advances.
  $results.acceptedFlash = [bool](Wait-Until { $f = Get-Flyout $app.Id; $f -and (Find-ByName $f ' accepted \u00B7 ') } 3000)
  $results.flyoutVisibleAfterAccept = [bool](Get-Flyout $app.Id)
  $results.tooltipToday = [bool](Wait-Until { (Get-Tooltips | Select-Object -Last 1) -eq '1/3 today' } 3000)
  if (-not $results.acceptedFlash) {
    $results.debugNames = (@($fly.FindAll($Scope::Descendants, [System.Windows.Automation.Condition]::TrueCondition) | ForEach-Object { $_.Current.Name } | Where-Object { $_ }) | Select-Object -First 25) -join ' | '
    $results.debugTips = (Get-Tooltips | Select-Object -Last 4) -join ' | '
  }

  # 7. Settings (AC-50, AC-52): the gear opens it in place of the card; a longer default length shows on
  # the next problem's Ready countdown after ← back. Wait for the accept beat and slide to finish first.
  Start-Sleep -Milliseconds 1500
  if (-not (Get-Flyout $app.Id)) { Show-Flyout }
  $fly = Wait-Until { Get-Flyout $app.Id }
  $gear = Wait-Until { Find-Button $fly '^Settings$' } 3000
  if ($gear) { Click-Element $gear }
  $back = Wait-Until { $f = Get-Flyout $app.Id; if ($f) { Find-Button $f '^Back to the tray$' } } 3000
  $results.settingsOpens = [bool]$back
  if ($back) {
    $fly = Get-Flyout $app.Id
    Save-Shot $fly 'settings.png'
    $session = Wait-Until { Find-ByName $fly '^Session$' } 3000
    if ($session) { Click-Element $session }
    $plus = Wait-Until { $f = Get-Flyout $app.Id; if ($f) { Find-Button $f '^Increase default length per problem$' } } 3000
    if ($plus) { Click-Element $plus }
    $back = Find-Button (Get-Flyout $app.Id) '^Back to the tray$'
    if ($back) { Click-Element $back }
    $results.readyShowsNewLength = [bool](Wait-Until { $f = Get-Flyout $app.Id; $f -and (Find-ByName $f '^35:00$') } 3000)
  }

  # 8. Habit reminder (FR-81): start at the next 5-minute mark at least a minute away, remind 5 min
  # before. "Now" is then inside the reminder window, so the scheduler (Rust heartbeat) shows it at
  # once; the debug build records it in DSA_NOTIFY_LOG instead of a toast.
  $slot = (Get-Date).AddMinutes(1)
  $slot = $slot.AddMinutes((5 - $slot.Minute % 5) % 5)
  $h12 = if ($slot.Hour % 12 -eq 0) { 12 } else { $slot.Hour % 12 }
  $mm = '{0:D2}' -f $slot.Minute
  $ampm = if ($slot.Hour -lt 12) { 'AM' } else { 'PM' }
  $expected = "Practice starts at $h12`:$mm $ampm."
  if (-not (Get-Flyout $app.Id)) { Show-Flyout }
  $fly = Wait-Until { Get-Flyout $app.Id }
  $gear = Wait-Until { Find-Button $fly '^Settings$' } 3000
  if ($gear) { Click-Element $gear }
  $fly = Wait-Until { $f = Get-Flyout $app.Id; if ($f -and (Find-Button $f '^Back to the tray$')) { $f } } 3000
  if ($fly) {
    # Saturday-first habit days; Friday is off by default.
    if ($slot.DayOfWeek -eq 'Friday') { Click-Element (Find-Button $fly '^Fr$') }
    Click-Element (Find-ByName $fly '^5 min$')
    Click-Element (Find-Button $fly '^Start time')
    foreach ($pick in @(@('Hour', "$h12"), @('Minute', $mm), @('AM or PM', $ampm))) {
      $col = Wait-Until { $f = Get-Flyout $app.Id; if ($f) { Find-ByName $f "^$($pick[0])$" } } 3000
      $opt = if ($col) { Find-ByName $col "^$($pick[1])$" }
      if ($opt) {
        try { $opt.GetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern).ScrollIntoView() } catch {}
        Start-Sleep -Milliseconds 150
        Click-Element $opt
      }
    }
    $results.reminderAt = $expected
    $results.reminderShown = [bool](Wait-Until {
        (Test-Path $env:DSA_NOTIFY_LOG) -and ((Get-Content $env:DSA_NOTIFY_LOG -Encoding UTF8) -match [regex]::Escape($expected))
      } 5000)
    if (Test-Path $env:DSA_NOTIFY_LOG) { $results.notifyLog = (Get-Content $env:DSA_NOTIFY_LOG -Encoding UTF8) -join ' / ' }
    Start-Sleep -Milliseconds 1500
    $results.reminderOnce = (@(Get-Content $env:DSA_NOTIFY_LOG -Encoding UTF8 -ErrorAction SilentlyContinue)).Count -eq 1
  }
}
finally {
  Get-Process -Id $app.Id -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Remove-Item Env:DSA_DATA_DIR, Env:DSA_STUB_OPENER, Env:DSA_TRAY_LOG, Env:DSA_NOTIFY_LOG -ErrorAction SilentlyContinue
}

$results | Format-Table -AutoSize | Out-String | Write-Output
$pass = $results.hiddenAtLaunch -and $results.secondLaunchShowsFlyout -and $results.solving -and $results.urlOpened -and
  $results.escHides -and $results.tooltipTicksHidden -and $results.timingContinued -and
  $results.restoredPaused -and $results.resumeButton -and $results.withinBudget -and $results.acceptedFlash -and $results.tooltipToday -and
  $results.settingsOpens -and $results.readyShowsNewLength -and $results.reminderShown -and $results.reminderOnce
Write-Output ("RESULT: " + $(if ($pass) { 'PASS' } else { 'FAIL' }))
Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
if (-not $pass) { exit 1 }
