import { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'

function fmtHours(h) {
  if (h == null) return '—'
  const totalMin = Math.round(h * 60)
  const hh = Math.floor(totalMin / 60)
  const mm = totalMin % 60
  return hh > 0 ? `${hh}h ${mm}m` : `${mm}m`
}

function StatCard({ label, value, sub, accent }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={accent ? { color: accent } : undefined}>{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}

// Range options filter "up to" this many days back from the latest sample.
const RANGES = [
  { key: '1D', days: 1 },
  { key: '7D', days: 7 },
  { key: '30D', days: 30 },
  { key: '90D', days: 90 },
  { key: 'All', days: null },
]

const DAY_MS = 86_400_000

function makeTickFormatter(spanMs) {
  // Sub-day windows show clock time; wider windows show the date.
  if (spanMs <= DAY_MS) {
    return (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
  if (spanMs <= 7 * DAY_MS) {
    return (t) =>
      new Date(t).toLocaleString([], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  }
  return (t) => new Date(t).toLocaleDateString([], { month: 'numeric', day: 'numeric' })
}

export default function LogDashboard({ data }) {
  const { samples, stats } = data
  const [range, setRange] = useState('All')

  const lastTime = samples.length ? samples[samples.length - 1].time : 0

  // Slice to the selected window (relative to the latest sample, since the data
  // is historical), then rebuild the two colour series with transition points
  // shared so the green and amber lines meet instead of leaving a gap.
  const chartData = useMemo(() => {
    const days = RANGES.find((r) => r.key === range)?.days
    const cutoff = days == null ? -Infinity : lastTime - days * DAY_MS
    const filtered = samples.filter((s) => s.time >= cutoff)

    const out = filtered.map((s) => ({
      time: s.time,
      label: s.label,
      percent: s.percent,
      chargingPercent: s.charging ? s.percent : null,
      dischargingPercent: s.charging ? null : s.percent,
      charging: s.charging,
    }))
    for (let i = 1; i < out.length; i++) {
      if (out[i].charging !== out[i - 1].charging) {
        // Extend the incoming state's line back to the boundary point so the
        // two coloured segments touch at the charge/discharge transition.
        if (out[i].charging) out[i - 1].chargingPercent = out[i - 1].percent
        else out[i - 1].dischargingPercent = out[i - 1].percent
      }
    }
    return out
  }, [samples, range, lastTime])

  const spanMs =
    chartData.length > 1 ? chartData[chartData.length - 1].time - chartData[0].time : DAY_MS
  const tickFormatter = makeTickFormatter(spanMs)

  return (
    <div className="dashboard">
      <div className="stat-grid">
        <StatCard
          label="Current charge"
          value={`${stats.currentPercent}%`}
          sub={stats.currentlyCharging ? '⚡ Charging' : 'On battery'}
          accent={stats.currentlyCharging ? '#21c45d' : '#f0b429'}
        />
        <StatCard label="Screen-on time" value={stats.haveIdle ? fmtHours(stats.screenOnHours) : 'N/A'}
          sub={stats.haveIdle ? 'Active since last charge' : 'No idle data logged'} />
        <StatCard label="On-battery time" value={fmtHours(stats.onBatteryHours)} sub="Since last charge" />
        <StatCard label="Drain rate" value={`${stats.drainRatePerHour}%/h`} sub="Avg since last charge" />
        <StatCard label="Samples" value={stats.sampleCount} sub={`${stats.firstTime} → ${stats.lastTime}`} />
      </div>

      <div className="section-head">
        <h2 className="section-title">Charge level over time</h2>
        <div className="range-toggle" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              className={r.key === range ? 'active' : ''}
              onClick={() => setRange(r.key)}
            >
              {r.key}
            </button>
          ))}
        </div>
      </div>

      <div className="chart-card">
        <ResponsiveContainer width="100%" height={360}>
          <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="chgFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#21c45d" stopOpacity={0.55} />
                <stop offset="100%" stopColor="#21c45d" stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id="disFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f0b429" stopOpacity={0.4} />
                <stop offset="100%" stopColor="#f0b429" stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
            <XAxis
              dataKey="time"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tick={{ fontSize: 10, fill: '#999' }}
              minTickGap={60}
              tickFormatter={tickFormatter}
            />
            <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#999' }} width={40} tickFormatter={(v) => `${v}%`} />
            <Tooltip
              contentStyle={{ background: '#1c1c1c', border: '1px solid #333', borderRadius: 8, color: '#eee' }}
              labelFormatter={(t) => new Date(t).toLocaleString()}
              formatter={(v) => (v == null ? null : [`${v}%`, 'Charge'])}
            />
            {/* Two overlaid areas: green where charging, amber where discharging.
                A linear time axis renders logging gaps proportionally and connects
                them with straight lines instead of abrupt jumps. */}
            <Area type="linear" dataKey="dischargingPercent" name="On battery" stroke="#f0b429"
              fill="url(#disFill)" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
            <Area type="linear" dataKey="chargingPercent" name="Charging" stroke="#21c45d"
              fill="url(#chgFill)" strokeWidth={2.5} dot={false} connectNulls={false} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
        <p className="chart-note">
          <span style={{ color: '#21c45d' }}>● Green</span> = charging (plugged in) ·{' '}
          <span style={{ color: '#f0b429' }}>● Amber</span> = discharging on battery — just like a phone's battery graph.
        </p>
      </div>
    </div>
  )
}
