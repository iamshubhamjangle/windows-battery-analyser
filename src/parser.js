// Parser for Windows `powercfg /batteryreport` HTML output.
// Everything runs in the browser via DOMParser — no data leaves the machine.

const DATE_RE = /\d{4}-\d{2}-\d{2}/g

/** "45,500 mWh" | "45,500" -> 45500 (number) or null. */
function parseMwh(text) {
  if (!text) return null
  const m = text.replace(/,/g, '').match(/(\d+)\s*mWh/i) || text.replace(/,/g, '').match(/(\d+)/)
  return m ? Number(m[1]) : null
}

/** "3:04:33" -> hours as a float (3.0758...). "-" / empty -> 0. */
function hmsToHours(text) {
  if (!text) return 0
  const m = text.trim().match(/^(\d+):(\d{2}):(\d{2})$/)
  if (!m) return 0
  const [, h, min, s] = m
  return Number(h) + Number(min) / 60 + Number(s) / 3600
}

/**
 * Map every label cell to the text of its value cell (the next <td>).
 * System info uses <td class="label">; battery/spec info uses <span class="label">.
 */
function buildLabelMap(doc) {
  const map = {}
  doc.querySelectorAll('span.label, td.label').forEach((el) => {
    const key = el.textContent.trim()
    if (!key || key in map) return // keep the first occurrence (battery #1)
    const td = el.closest('td')
    const valueCell = td && td.nextElementSibling
    if (valueCell) map[key] = valueCell.textContent.trim()
  })
  return map
}

/** Find the first <table> that follows an <h2> whose text contains `needle`. */
function tableAfterHeading(doc, needle) {
  const target = needle.toLowerCase()
  const headings = [...doc.querySelectorAll('h2')]
  const h = headings.find((el) => el.textContent.trim().toLowerCase().includes(target))
  if (!h) return null
  let el = h.nextElementSibling
  while (el && el.tagName !== 'TABLE') el = el.nextElementSibling
  return el
}

/** Body rows of a table (skips <thead> rows and spacer/break rows). */
function dataRows(table) {
  if (!table) return []
  return [...table.querySelectorAll('tr')].filter((tr) => {
    if (tr.closest('thead')) return false
    if (tr.querySelector('td.label, span.label')) return false
    const cls = tr.className || ''
    if (cls.includes('noncontigbreak')) return false
    return tr.querySelector('td') // must have at least one cell
  })
}

/** Take the END date of a "2023-07-31 - 2023-08-08" period cell (data point date). */
function periodEndDate(text) {
  const dates = text.match(DATE_RE)
  if (!dates) return null
  return dates[dates.length - 1]
}

function parseCapacityHistory(doc, designFallback) {
  const table = tableAfterHeading(doc, 'capacity history')
  const out = []
  for (const tr of dataRows(table)) {
    const period = tr.querySelector('td.dateTime')
    const mw = tr.querySelectorAll('td.mw')
    if (!period || mw.length < 1) continue
    const date = periodEndDate(period.textContent)
    const fullCharge = parseMwh(mw[0].textContent)
    const design = mw.length > 1 ? parseMwh(mw[1].textContent) : designFallback
    if (!date || fullCharge == null) continue
    out.push({
      date,
      fullCharge,
      design: design ?? designFallback,
      health: design ? Math.round((fullCharge / design) * 1000) / 10 : null,
    })
  }
  return out
}

function parseUsageHistory(doc) {
  const table = tableAfterHeading(doc, 'usage history')
  const out = []
  for (const tr of dataRows(table)) {
    const period = tr.querySelector('td.dateTime')
    if (!period) continue
    const date = periodEndDate(period.textContent)
    if (!date) continue
    // Raw columns: PERIOD | batteryActive | batteryStandby | colBreak | acActive | acStandby
    // After dropping the colBreak spacer cell, indices are:
    //   0 period | 1 batteryActive | 2 batteryStandby | 3 acActive | 4 acStandby
    const cells = [...tr.children].filter((td) => !td.classList.contains('colBreak'))
    const val = (i) => (cells[i] ? hmsToHours(cells[i].textContent) : 0)
    const onBattery = val(1) + val(2)
    const onAc = val(3) + val(4)
    if (onBattery === 0 && onAc === 0) continue
    out.push({ date, onBattery, onAc })
  }
  return out
}

export function parseBatteryReport(htmlString) {
  const doc = new DOMParser().parseFromString(htmlString, 'text/html')

  // Sanity check: is this actually a powercfg battery report?
  const looksValid =
    /battery report/i.test(doc.title || '') ||
    [...doc.querySelectorAll('h2')].some((h) => /installed batteries|capacity history/i.test(h.textContent))
  if (!looksValid) {
    throw new Error('This does not look like a Windows battery report. Generate one with:  powercfg /batteryreport')
  }

  const labels = buildLabelMap(doc)

  const design = parseMwh(labels['DESIGN CAPACITY'])
  const fullCharge = parseMwh(labels['FULL CHARGE CAPACITY'])
  const health = design && fullCharge ? Math.round((fullCharge / design) * 1000) / 10 : null

  const system = {
    computerName: labels['COMPUTER NAME'] || null,
    product: labels['SYSTEM PRODUCT NAME'] || null,
    bios: labels['BIOS'] || null,
    osBuild: labels['OS BUILD'] || null,
    reportTime: labels['REPORT TIME'] || null,
  }

  const battery = {
    name: labels['NAME'] || null,
    manufacturer: labels['MANUFACTURER'] || null,
    serial: labels['SERIAL NUMBER'] || null,
    chemistry: labels['CHEMISTRY'] || null,
    designCapacity: design,
    fullChargeCapacity: fullCharge,
    cycleCount: labels['CYCLE COUNT'] ? Number(labels['CYCLE COUNT'].replace(/[^\d]/g, '')) : null,
    health,
  }

  const capacityHistory = parseCapacityHistory(doc, design)
  const usageHistory = parseUsageHistory(doc)

  return { system, battery, capacityHistory, usageHistory }
}
