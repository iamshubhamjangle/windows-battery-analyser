<#
.SYNOPSIS
    Logs battery charge %, power source, charging state and user idle time to a CSV,
    on an interval. This produces the per-moment "percent vs time" data that the
    powercfg /batteryreport HTML does NOT contain — feed the CSV into the
    Battery Report Analyser web app to get the phone-style charge curve and
    screen-on time.

.PARAMETER OutFile
    CSV path to append to. Default: battery-log.csv next to this script.

.PARAMETER IntervalSeconds
    Seconds between samples. Default 60.

.PARAMETER DurationMinutes
    Stop after this many minutes. 0 (default) = run until you press Ctrl+C.

.EXAMPLE
    # Run interactively, sampling every 60s until you stop it:
    powershell -ExecutionPolicy Bypass -File .\battery-logger.ps1

.EXAMPLE
    # Sample every 30s for 8 hours into a custom file:
    .\battery-logger.ps1 -IntervalSeconds 30 -DurationMinutes 480 -OutFile C:\temp\day.csv

.NOTES
    To run unattended, register it as a Scheduled Task (see README) so it keeps
    logging across reboots / log-offs.
#>

[CmdletBinding()]
param(
    [string]$OutFile = (Join-Path $PSScriptRoot 'battery-log.csv'),
    [int]$IntervalSeconds = 60,
    [int]$DurationMinutes = 0
)

# --- Win32 call to read user idle time (for screen-on / active time) -----------
$idleSource = @"
using System;
using System.Runtime.InteropServices;
public static class IdleTime {
    [StructLayout(LayoutKind.Sequential)]
    struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);
    public static double GetIdleSeconds() {
        LASTINPUTINFO lii = new LASTINPUTINFO();
        lii.cbSize = (uint)Marshal.SizeOf(lii);
        if (!GetLastInputInfo(ref lii)) return 0;
        uint ticks = (uint)Environment.TickCount;
        return (ticks - lii.dwTime) / 1000.0;
    }
}
"@
try { Add-Type -TypeDefinition $idleSource -ErrorAction Stop } catch { }

function Get-IdleSeconds {
    try { return [IdleTime]::GetIdleSeconds() } catch { return 0 }
}

# BatteryStatus values that mean "on AC power" per Win32_Battery WMI docs.
# 2 = AC (plugged in), others (1 discharging, etc.) = on battery.
function Get-Sample {
    $b = Get-CimInstance -ClassName Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($null -eq $b) { return $null }
    $onAc = ($b.BatteryStatus -eq 2) -or ($b.BatteryStatus -ge 6)
    [PSCustomObject]@{
        Timestamp   = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ss')
        Percent     = [int]$b.EstimatedChargeRemaining
        PowerState  = if ($onAc) { 'AC' } else { 'Battery' }
        Charging    = if ($onAc) { 'True' } else { 'False' }
        IdleSeconds = [math]::Round((Get-IdleSeconds), 0)
    }
}

if (-not (Test-Path $OutFile)) {
    'Timestamp,Percent,PowerState,Charging,IdleSeconds' | Out-File -FilePath $OutFile -Encoding utf8
}

Write-Host "Logging battery to $OutFile every $IntervalSeconds s. Press Ctrl+C to stop." -ForegroundColor Green
$deadline = if ($DurationMinutes -gt 0) { (Get-Date).AddMinutes($DurationMinutes) } else { $null }

while ($true) {
    $s = Get-Sample
    if ($null -ne $s) {
        $line = '{0},{1},{2},{3},{4}' -f $s.Timestamp, $s.Percent, $s.PowerState, $s.Charging, $s.IdleSeconds
        Add-Content -Path $OutFile -Value $line
        Write-Host ("{0}  {1,3}%  {2,-7}  idle {3}s" -f $s.Timestamp, $s.Percent, $s.PowerState, $s.IdleSeconds)
    } else {
        Write-Warning 'No battery detected (Win32_Battery returned nothing).'
    }
    if ($deadline -and (Get-Date) -ge $deadline) { break }
    Start-Sleep -Seconds $IntervalSeconds
}
