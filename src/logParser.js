// Parser for the CSV produced by battery-logger.ps1 (WMI percent-vs-time polling).
// Expected header: Timestamp,Percent,PowerState,Charging,IdleSeconds
// PowerState: "AC" | "Battery"   Charging: "True" | "False"

export function looksLikeCsvLog(text) {
  const firstLine = (text.split(/\r?\n/)[0] || '').toLowerCase()
  return firstLine.includes('timestamp') && firstLine.includes('percent')
}

function parseBool(v) {
  return /^(true|1|yes)$/i.test((v || '').trim())
}

export function parseBatteryLog(csvString) {
  const lines = csvString.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length < 2) throw new Error('Log file is empty or has no data rows.')

  const header = lines[0].split(',').map((h) => h.trim().toLowerCase())
  const idx = {
    ts: header.indexOf('timestamp'),
    pct: header.indexOf('percent'),
    state: header.indexOf('powerstate'),
    charging: header.indexOf('charging'),
    idle: header.indexOf('idleseconds'),
  }
  if (idx.ts < 0 || idx.pct < 0) {
    throw new Error('CSV missing required Timestamp/Percent columns.')
  }

  const samples = []
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',')
    const t = new Date(cols[idx.ts])
    const pct = Number(cols[idx.pct])
    if (isNaN(t.getTime()) || isNaN(pct)) continue
    const state = idx.state >= 0 ? (cols[idx.state] || '').trim() : ''
    const charging = idx.charging >= 0 ? parseBool(cols[idx.charging]) : state.toLowerCase() === 'ac'
    const idleSeconds = idx.idle >= 0 ? Number(cols[idx.idle]) || 0 : 0
    samples.push({
      time: t.getTime(),
      label: t.toLocaleString(),
      percent: pct,
      onAc: state.toLowerCase() === 'ac' || charging,
      charging,
      idleSeconds,
      // For a phone-style green line, expose percent only while charging:
      chargingPercent: charging ? pct : null,
      dischargingPercent: charging ? null : pct,
    })
  }
  if (samples.length === 0) throw new Error('No valid samples found in log.')
  samples.sort((a, b) => a.time - b.time)

  return { samples, stats: computeStats(samples) }
}

const IDLE_THRESHOLD_S = 60 // treat <60s since last input as "screen on / active"

function computeStats(samples) {
  // "Since last charge" = since the battery was most recently unplugged, i.e.
  // the latest charging -> discharging transition. This matches a phone's
  // "screen-on time since last charge". If it was never unplugged in the log,
  // fall back to the whole window.
  let unplugIndex = 0
  for (let i = 1; i < samples.length; i++) {
    if (samples[i - 1].charging && !samples[i].charging) unplugIndex = i
  }

  const windowSamples = samples.slice(unplugIndex)
  const haveIdle = samples.some((s) => s.idleSeconds > 0)

  let screenOnMs = 0
  let onBatteryMs = 0
  let percentDropped = 0
  for (let i = 1; i < windowSamples.length; i++) {
    const prev = windowSamples[i - 1]
    const cur = windowSamples[i]
    const dt = cur.time - prev.time
    if (dt <= 0) continue
    if (haveIdle && prev.idleSeconds < IDLE_THRESHOLD_S) screenOnMs += dt
    if (!prev.charging) {
      onBatteryMs += dt
      if (prev.percent > cur.percent) percentDropped += prev.percent - cur.percent
    }
  }

  const last = samples[samples.length - 1]
  const onBatteryHours = onBatteryMs / 3_600_000
  const drainRate = onBatteryHours > 0 ? percentDropped / onBatteryHours : 0

  return {
    sampleCount: samples.length,
    firstTime: samples[0].label,
    lastTime: last.label,
    currentPercent: last.percent,
    currentlyCharging: last.charging,
    haveIdle,
    screenOnHours: screenOnMs / 3_600_000,
    onBatteryHours,
    sinceChargeStartPct: windowSamples[0].percent,
    drainRatePerHour: Math.round(drainRate * 10) / 10,
  }
}
