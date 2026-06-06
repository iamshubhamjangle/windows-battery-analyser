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

export default function LogDashboard({ data }) {
  const { samples, stats } = data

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

      <h2 className="section-title">Charge level over time</h2>
      <div className="chart-card">
        <ResponsiveContainer width="100%" height={360}>
          <AreaChart data={samples} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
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
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#999' }} minTickGap={60} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#999' }} width={40} tickFormatter={(v) => `${v}%`} />
            <Tooltip
              contentStyle={{ background: '#1c1c1c', border: '1px solid #333', borderRadius: 8, color: '#eee' }}
              formatter={(v) => (v == null ? null : [`${v}%`, 'Charge'])}
            />
            {/* Two overlaid areas: green where charging, amber where discharging. */}
            <Area type="monotone" dataKey="dischargingPercent" name="On battery" stroke="#f0b429"
              fill="url(#disFill)" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
            <Area type="monotone" dataKey="chargingPercent" name="Charging" stroke="#21c45d"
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
