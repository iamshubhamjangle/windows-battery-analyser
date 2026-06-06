# 🔋 Battery Report Analyser

A small React app that visualizes Windows battery data — great for checking the
health of a **second-hand laptop** before you buy, or for seeing a phone-style
charge curve and screen-on time of your own machine.

It accepts **two kinds of input**, auto-detected on upload:

| Input             | Source                          | What you get                                                                                                                    |
| ----------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `report.html`     | `powercfg /batteryreport`       | Battery name, capacity, **health %**, cycle count, 3-year capacity-degradation chart, weekly battery-vs-AC usage                |
| `battery-log.csv` | `battery-logger.ps1` (included) | Phone-style **percent-vs-time** curve (green = charging, amber = on battery), **screen-on time** & drain rate since last unplug |

Everything is parsed **locally in your browser** — no file ever leaves your machine.

---

## Run the app

```bash
npm install
npm run dev      # open the printed http://localhost:5173 URL
```

Then drag a `.html` report or `.csv` log onto the page.

To produce a static build (e.g. to host or share):

```bash
npm run build    # outputs to dist/
npm run preview  # serve the production build locally
```

---

## 1. Health & capacity (the `powercfg` report)

On the Windows machine:

```powershell
powercfg /batteryreport /output "$HOME\battery-report.html"
```

Upload that HTML. The **buyer's verdict** banner grades health
(full-charge capacity ÷ design capacity) and the degradation chart shows how the
battery has worn over time. Low cycle count + high health = a good second-hand buy.

> Note: the `powercfg` report does **not** contain a per-moment percentage curve,
> so the phone-style graph comes from the logger below.

## 2. Phone-style charge curve & screen-on time (the logger)

`powercfg` only keeps ~3 days of coarse state changes and rarely logs the actual
percentage. To get a real percent-vs-time curve, run the included poller, which
samples `Win32_Battery` over WMI:

```powershell
# Interactive — sample every 60s until you press Ctrl+C:
powershell -ExecutionPolicy Bypass -File .\battery-logger.ps1

# Or every 30s for 8 hours into a specific file:
.\battery-logger.ps1 -IntervalSeconds 30 -DurationMinutes 480 -OutFile C:\temp\day.csv
```

It writes `battery-log.csv` with columns:
`Timestamp,Percent,PowerState,Charging,IdleSeconds`
(`IdleSeconds` powers the screen-on / active-time calculation.)

Upload that CSV to see the charge curve, screen-on time, on-battery time and
average drain rate since you last unplugged. Try the included **`sample-log.csv`**
to see it without Windows.

### Run the logger unattended (Scheduled Task)

To keep logging across reboots, register it as a scheduled task (run in an
elevated PowerShell, adjust the path):

```powershell
$action  = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument '-ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\Shubham\Code\Projects\PROJECTS - Full Stack\windows-battery-analyser\windows-battery-analyser\battery-logger.ps1" -OutFile "C:\Shubham\Code\Projects\PROJECTS - Full Stack\windows-battery-analyser\windows-battery-analyser\battery-log.csv"'
$trigger = New-ScheduledTaskTrigger -AtLogOn
Register-ScheduledTask -TaskName 'BatteryLogger' -Action $action -Trigger $trigger
```

**Important:** Include `-OutFile` in the argument above so the log file path is passed correctly when the task runs as a system service.

Run the task immediately (to test)
```powershell
Start-ScheduledTask -TaskName 'BatteryLogger'
```

Check if task ran successfully
```powershell
Get-ScheduledTaskInfo -TaskName 'BatteryLogger'  # LastRunTime should be recent, LastTaskResult should be 0
```

---

## Project layout

```
battery-logger.ps1   Windows WMI poller -> battery-log.csv
sample-log.csv       Demo log so you can try the curve without Windows
index.html           Vite entry
src/
  parser.js          Parses the powercfg battery-report HTML
  logParser.js       Parses the logger CSV + screen-on/drain stats
  App.jsx            File upload + auto-detect routing
  components/        FileDrop, ReportDashboard, LogDashboard
```
