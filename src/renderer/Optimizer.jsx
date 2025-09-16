import React, { useEffect, useMemo, useState } from 'react'
import { api, post } from './lib/api'

function fromLocalDatetimeInput(val) {
  if (!val) return ''
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(val)) return `${val}:00`
  return val
}

export default function OptimizerPage() {
  const [scenarios, setScenarios] = useState([])
  const [selectedScenario, setSelectedScenario] = useState('')
  const [selectedScenarioData, setSelectedScenarioData] = useState(null)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState(null)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  // Fetch scenarios list
  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const json = await api('/api/scenarios')
        if (!cancelled) setScenarios(json.scenarios || [])
      } catch (e) {
        console.error('Failed to fetch scenarios', e)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  // Fetch selected scenario details
  useEffect(() => {
    let cancelled = false
    async function loadDetails() {
      if (!selectedScenario) {
        setSelectedScenarioData(null)
        return
      }
      try {
        const json = await api(`/api/scenarios/${selectedScenario}`)
        if (!cancelled) setSelectedScenarioData(json)
      } catch (e) {
        console.error('Failed to fetch scenario details', e)
        if (!cancelled) setSelectedScenarioData(null)
      }
    }
    loadDetails()
    return () => { cancelled = true }
  }, [selectedScenario])

  async function runOptimization() {
    setRunning(true)
    setStatus('Running optimization...')
    setError(null)
    setResult(null)
    try {
      const params = new URLSearchParams()
      if (start) params.append('start', fromLocalDatetimeInput(start))
      if (end) params.append('end', fromLocalDatetimeInput(end))

      const url = `/api/scenarios/${selectedScenario}/run?${params.toString()}`
      const json = await post(url) // no body needed
      setResult(json.result) // extract result object
      setStatus('Completed')
    } catch (e) {
      setError(e)
      setStatus('Failed')
    } finally {
      setRunning(false)
    }
  }

  async function saveResults() {
    if (!result) return
    try {
      const json = await post('/api/optimizer/save', {
        scenario_id: selectedScenario,
        result,
      })
      setStatus('Results saved')
    } catch (e) {
      setError(e)
      setStatus('Save failed')
    }
  }

  const kpis = useMemo(() => {
    if (!result) return null
    return {
      trains: result.trains ? Object.keys(result.trains).length : 0,
      objective: result.objective_value,
      scenario: result.scenario_id,
    }
  }, [result])

  return (
    <div className="grid">
      <h1>Train Dispatch Optimizer</h1>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Scenario Management & Controls</h3>
        <div className="toolbar">
          <label>Scenario
            <select
              className="select"
              value={selectedScenario}
              onChange={e => setSelectedScenario(e.target.value)}
            >
              <option value="">Select a scenario</option>
              {scenarios.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name || s.title || s.id}
                </option>
              ))}
            </select>
          </label>
          <label>Start
            <input className="input" type="datetime-local" value={start} onChange={e => setStart(e.target.value)} />
          </label>
          <label>End
            <input className="input" type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} />
          </label>
          <span className="spacer" />
          <button className="btn primary" onClick={runOptimization} disabled={running || !selectedScenario}>
            Run Optimization
          </button>
          <button className="btn" onClick={saveResults} disabled={!result}>Save Results</button>
        </div>

        {/* Scenario details preview */}
        {selectedScenarioData && (
          <div style={{ marginTop: 10 }}>
            <p><strong>Description:</strong> {selectedScenarioData.description}</p>
            <p><strong>Trains:</strong> {selectedScenarioData.trains?.join(', ') || '-'}</p>
            <p><strong>Segments:</strong> {selectedScenarioData.segments?.join(', ') || '-'}</p>
            <p><strong>Constraints:</strong> {selectedScenarioData.constraints?.join(', ') || '-'}</p>
          </div>
        )}

        {/* Status indicators */}
        {running && <p>Running... please wait.</p>}
        {status && !running && <p><strong>Status:</strong> {status}</p>}
        {error && <p style={{ color: 'red' }}>{String(error)}</p>}
      </div>

      {/* Summary Dashboard */}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Optimization Summary</h3>
        {!result ? (
          <p>No results yet. Run an optimization to see the summary.</p>
        ) : (
          <div>
            <div className="cards">
              <div className="card"><div style={{ opacity: .6, fontSize: 12 }}>Scenario ID</div><div style={{ fontSize: 22, fontWeight: 700 }}>{kpis?.scenario}</div></div>
              <div className="card"><div style={{ opacity: .6, fontSize: 12 }}>Total Trains</div><div style={{ fontSize: 22, fontWeight: 700 }}>{kpis?.trains}</div></div>
              <div className="card"><div style={{ opacity: .6, fontSize: 12 }}>Objective Value</div><div style={{ fontSize: 22, fontWeight: 700 }}>{kpis?.objective}</div></div>
            </div>

            {/* Table of trains */}
            <div style={{ marginTop: 12, overflowX: 'auto' }}>
              <table border="1" cellPadding="6" style={{ minWidth: 860, width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th>Train</th>
                    <th>Type</th>
                    <th>Route</th>
                    <th>Arrival Times</th>
                    <th>Departure Times</th>
                    <th>Platforms</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(result.trains).map(([tid, t]) => (
                    <tr key={tid}>
                      <td>{tid}</td>
                      <td>{t.type}</td>
                      <td>{t.route.join(' → ')}</td>
                      <td>{Object.entries(t.actual_arrival).map(([st, time]) => `${st}: ${time}`).join(', ')}</td>
                      <td>{Object.entries(t.actual_departure).map(([st, time]) => `${st}: ${time}`).join(', ')}</td>
                      <td>{Object.entries(t.platform).map(([st, p]) => `${st}: ${p}`).join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
