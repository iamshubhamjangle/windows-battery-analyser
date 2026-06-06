import { useRef, useState } from 'react'

export default function FileDrop({ onFile, error }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  function readFile(file) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => onFile(file.name, e.target.result)
    reader.readAsText(file)
  }

  return (
    <div>
      <div
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          readFile(e.dataTransfer.files[0])
        }}
      >
        <div className="dropzone-icon">📂</div>
        <p className="dropzone-title">Drop your battery file here, or click to browse</p>
        <p className="dropzone-hint">
          Accepts <code>.html</code> (powercfg report) or <code>.csv</code> (logger output)
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".html,.htm,.csv,text/html,text/csv"
          style={{ display: 'none' }}
          onChange={(e) => readFile(e.target.files[0])}
        />
      </div>
      {error && <div className="error-box">⚠️ {error}</div>}
    </div>
  )
}
