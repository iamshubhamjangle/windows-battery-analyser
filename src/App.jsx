import { useState } from 'react'
import { parseBatteryReport } from './parser.js'
import { parseBatteryLog, looksLikeCsvLog } from './logParser.js'
import FileDrop from './components/FileDrop.jsx'
import ReportDashboard from './components/ReportDashboard.jsx'
import LogDashboard from './components/LogDashboard.jsx'

export default function App() {
  const [report, setReport] = useState(null)
  const [log, setLog] = useState(null)
  const [error, setError] = useState(null)
  const [fileName, setFileName] = useState(null)

  function handleFile(name, text) {
    setError(null)
    setReport(null)
    setLog(null)
    setFileName(name)
    try {
      if (name.toLowerCase().endsWith('.csv') || looksLikeCsvLog(text)) {
        setLog(parseBatteryLog(text))
      } else {
        setReport(parseBatteryReport(text))
      }
    } catch (e) {
      setError(e.message || String(e))
    }
  }

  function reset() {
    setReport(null)
    setLog(null)
    setError(null)
    setFileName(null)
  }

  const hasResult = report || log

  return (
    <div className="app">
      <header className="app-header">
        <h1>🔋 Battery Report Analyser</h1>
        <p className="subtitle">
          Visualize a Windows <code>powercfg /batteryreport</code> file (health &amp; capacity) or a
          live <code>battery-logger.ps1</code> CSV (charge curve &amp; screen-on time). Everything is
          parsed locally in your browser — nothing is uploaded.
        </p>
      </header>

      {!hasResult && <FileDrop onFile={handleFile} error={error} />}

      {hasResult && (
        <div className="result-bar">
          <span>
            Loaded: <strong>{fileName}</strong>
          </span>
          <button onClick={reset}>Analyse another file</button>
        </div>
      )}

      {report && <ReportDashboard data={report} />}
      {log && <LogDashboard data={log} />}

      <footer className="app-footer">
        Generate inputs on Windows: <code>powercfg /batteryreport /output report.html</code> &nbsp;·&nbsp;
        run <code>battery-logger.ps1</code> for the live percent-vs-time log.
      </footer>
    </div>
  )
}
