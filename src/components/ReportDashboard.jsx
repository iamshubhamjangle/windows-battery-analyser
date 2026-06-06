import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

function healthVerdict(health) {
  if (health == null) return { label: 'Unknown', color: '#888', note: 'Capacity data missing.' }
  if (health >= 85) return { label: 'Excellent', color: '#21c45d', note: 'Battery is in great shape.' }
  if (health >= 70) return { label: 'Good', color: '#7bd14a', note: 'Healthy with normal wear.' }
  if (health >= 55) return { label: 'Fair', color: '#f0b429', note: 'Noticeable wear — runtime is reduced.' }
  if (health >= 40) return { label: 'Worn', color: '#f7811e', note: 'Significantly degraded; consider replacing soon.' }
  return { label: 'Poor', color: '#e5484d', note: 'Heavily degraded — likely needs replacement.' }
}

function fmtMwh(v) {
  return v == null ? '—' : `${v.toLocaleString()} mWh`
}

function StatCard({ label, value, sub, accent }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}

export default function ReportDashboard({ data }) {
  const { system, battery, capacityHistory, usageHistory } = data
  const verdict = healthVerdict(battery.health)

  return (
    <div className="dashboard">
      {/* Buyer's verdict banner */}
      <div className="verdict" style={{ borderColor: verdict.color }}>
        <div className="verdict-ring" style={{ '--c': verdict.color }}>
          <span>{battery.health != null ? `${battery.health}%` : '—'}</span>
          <small>health</small>
        </div>
        <div>
          <div className="verdict-label" style={{ color: verdict.color }}>
            {verdict.label}
          </div>
          <div className="verdict-note">{verdict.note}</div>
          <div className="verdict-meta">
            Full charge holds {fmtMwh(battery.fullChargeCapacity)} of {fmtMwh(battery.designCapacity)} design ·{' '}
            {battery.cycleCount != null ? `${battery.cycleCount} cycles` : 'cycle count N/A'}
          </div>
        </div>
      </div>

      {/* Key specs */}
      <h2 className="section-title">Battery</h2>
      <div className="stat-grid">
        <StatCard label="Name" value={battery.name || '—'} sub={battery.chemistry} />
        <StatCard label="Manufacturer" value={battery.manufacturer || '—'} sub={battery.serial ? `S/N ${battery.serial}` : null} />
        <StatCard label="Design capacity" value={fmtMwh(battery.designCapacity)} sub="As-new rating" />
        <StatCard label="Full charge capacity" value={fmtMwh(battery.fullChargeCapacity)} sub="What it holds today" accent={verdict.color} />
        <StatCard label="Cycle count" value={battery.cycleCount != null ? battery.cycleCount : '—'} sub="Charge cycles used" />
        <StatCard label="Health" value={battery.health != null ? `${battery.health}%` : '—'} sub={verdict.label} accent={verdict.color} />
      </div>

      {/* System */}
      <h2 className="section-title">System</h2>
      <div className="stat-grid">
        <StatCard label="Computer" value={system.computerName || '—'} sub={system.product} />
        <StatCard label="BIOS" value={system.bios || '—'} />
        <StatCard label="OS build" value={system.osBuild || '—'} />
        <StatCard label="Report time" value={system.reportTime || '—'} />
      </div>

      {/* Degradation over time */}
      <h2 className="section-title">Capacity degradation over time</h2>
      {capacityHistory.length > 1 ? (
        <div className="chart-card">
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={capacityHistory} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="capFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#21c45d" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="#21c45d" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#999' }} minTickGap={40} />
              <YAxis tick={{ fontSize: 11, fill: '#999' }} domain={['auto', 'auto']} width={70}
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(v, n) => [fmtMwh(v), n === 'fullCharge' ? 'Full charge' : 'Design']}
              />
              <Legend />
              <Area type="monotone" dataKey="design" name="Design" stroke="#555" fill="none" strokeDasharray="5 5" dot={false} />
              <Area type="monotone" dataKey="fullCharge" name="Full charge" stroke="#21c45d" fill="url(#capFill)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
          <p className="chart-note">
            The gap between the green line (what the battery holds now) and the dashed design line shows
            wear. A line that keeps dropping = ongoing degradation.
          </p>
        </div>
      ) : (
        <p className="empty-note">Not enough capacity-history data points in this report to plot a trend.</p>
      )}

      {/* Usage history */}
      <h2 className="section-title">Weekly usage (active hours on battery vs AC)</h2>
      {usageHistory.length > 1 ? (
        <div className="chart-card">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={usageHistory} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#999' }} minTickGap={40} />
              <YAxis tick={{ fontSize: 11, fill: '#999' }} width={50} tickFormatter={(v) => `${v.toFixed(0)}h`} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [`${v.toFixed(1)} h`, n === 'onBattery' ? 'On battery' : 'On AC']} />
              <Legend />
              <Bar dataKey="onAc" name="On AC" stackId="a" fill="#3b82f6" />
              <Bar dataKey="onBattery" name="On battery" stackId="a" fill="#21c45d" />
            </BarChart>
          </ResponsiveContainer>
          <p className="chart-note">
            How much the machine was actually used each week, split by power source. Lots of battery
            use with low cycle count is a good sign for a second-hand buy.
          </p>
        </div>
      ) : (
        <p className="empty-note">No weekly usage history available in this report.</p>
      )}
    </div>
  )
}

const tooltipStyle = {
  background: '#1c1c1c',
  border: '1px solid #333',
  borderRadius: 8,
  color: '#eee',
}
