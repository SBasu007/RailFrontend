import React, { useEffect, useMemo, useState } from 'react'
import StationsPage from './Stations'
import SegmentsPage from './Segments'
import TimetablePage from './Network'
import EventsPage from './Events'
import OptimizerPage from './Optimizer'
import { API_BASE, api } from './lib/api'

function useTrains({ page, limit, train_id, train_type }) {
  const [data, setData] = useState({ trains: [], total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams()
        params.set('skip', String((page - 1) * limit))
        params.set('limit', String(limit))
        if (train_id) params.set('train_id', train_id)
        if (train_type) params.set('train_type', train_type)
        const json = await api(`/api/trains/?${params.toString()}`)
        if (!cancelled) setData(json)
      } catch (e) {
        if (!cancelled) setError(e)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [page, limit, train_id, train_type])

  return { ...data, loading, error }
}

function ListView({ onSelect, onCreate }) {
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [train_id, setTrainId] = useState('')
  const [train_type, setTrainType] = useState('')
  const { trains, total, loading, error } = useTrains({ page, limit, train_id, train_type })
  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div>
      <h2>Train Catalog</h2>
      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        <input placeholder="Filter train_id" value={train_id} onChange={e => setTrainId(e.target.value)} />
        <input placeholder="Filter train_type" value={train_type} onChange={e => setTrainType(e.target.value)} />
        <button onClick={() => { setPage(1) }}>Apply</button>
        <button onClick={onCreate}>Add New Train</button>
      </div>
      {loading && <p>Loading...</p>}
      {error && <p style={{ color: 'red' }}>{String(error)}</p>}
      <table border="1" cellPadding="8" style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th>Train ID</th>
            <th>Type</th>
            <th>Priority</th>
            <th>Avg Speed (km/h)</th>
            <th>Length (m)</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {trains.map(t => (
            <tr key={t.id || t.train_id}>
              <td>{t.train_id}</td>
              <td>{t.type}</td>
              <td>{t.priority}</td>
              <td>{t.avg_speed_kmh}</td>
              <td>{t.length_m}</td>
              <td>
                <button onClick={() => onSelect(t.train_id)}>View</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
        <button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
        <span>Page {page} / {totalPages}</span>
        <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</button>
        <span>Per page:</span>
        <select value={limit} onChange={e => { setLimit(Number(e.target.value)); setPage(1) }}>
          <option value={5}>5</option>
          <option value={10}>10</option>
          <option value={20}>20</option>
        </select>
      </div>
    </div>
  )
}

function DetailsView({ train_id, onBack, onEdit, onDelete }) {
  const [train, setTrain] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const json = await api(`/api/trains/${encodeURIComponent(train_id)}`)
        if (!cancelled) setTrain(json)
      } catch (e) {
        if (!cancelled) setError(e)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [train_id])

  return (
    <div>
      <button onClick={onBack}>Back</button>
      <h2>Train Profile — {train_id}</h2>
      {loading && <p>Loading...</p>}
      {error && <p style={{ color: 'red' }}>{String(error)}</p>}
      {train && (
        <div style={{ display: 'grid', gap: 8, maxWidth: 400 }}>
          <div><strong>Type:</strong> {train.type}</div>
          <div><strong>Priority:</strong> {train.priority}</div>
          <div><strong>Avg Speed (km/h):</strong> {train.avg_speed_kmh}</div>
          <div><strong>Length (m):</strong> {train.length_m}</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={() => onEdit(train)}>Edit</button>
            <button onClick={() => onDelete(train.train_id)} style={{ color: 'white', background: '#c23', border: 0, padding: '6px 10px' }}>Delete</button>
          </div>
        </div>
      )}
    </div>
  )
}

function EditorView({ initial, onCancel, onSaved }) {
  const [form, setForm] = useState(
    initial || { train_id: '', type: '', priority: 0, avg_speed_kmh: 0, length_m: 0 }
  )
  const isEdit = Boolean(initial)

  async function handleSubmit(e) {
    e.preventDefault()
    const body = JSON.stringify({
      train_id: form.train_id,
      type: form.type,
      priority: Number(form.priority),
      avg_speed_kmh: Number(form.avg_speed_kmh),
      length_m: Number(form.length_m),
    })
    if (isEdit) {
      await api(`/api/trains/${encodeURIComponent(form.train_id)}`, { method: 'PUT', body })
    } else {
      await api(`/api/trains/`, { method: 'POST', body })
    }
    onSaved(form.train_id)
  }

  function setField(k, v) { setForm(s => ({ ...s, [k]: v })) }

  return (
    <div>
      <h2>{isEdit ? 'Edit Train' : 'Add New Train'}</h2>
      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 8, maxWidth: 420 }}>
        <label>Train ID
          <input value={form.train_id} disabled={isEdit} onChange={e => setField('train_id', e.target.value)} required />
        </label>
        <label>Type
          <input value={form.type} onChange={e => setField('type', e.target.value)} required />
        </label>
        <label>Priority
          <input type="number" value={form.priority} onChange={e => setField('priority', e.target.value)} required />
        </label>
        <label>Avg speed (km/h)
          <input type="number" value={form.avg_speed_kmh} onChange={e => setField('avg_speed_kmh', e.target.value)} required />
        </label>
        <label>Length (m)
          <input type="number" value={form.length_m} onChange={e => setField('length_m', e.target.value)} required />
        </label>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button type="submit">{isEdit ? 'Save' : 'Create'}</button>
          <button type="button" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </div>
  )
}

export default function App() {
  const [section, setSection] = useState('train_registry') // sidebar nav
  const [view, setView] = useState('list') // list | details | editor
  const [selected, setSelected] = useState(null)
  const [editInit, setEditInit] = useState(null)

  async function handleDelete(train_id) {
    if (!confirm(`Delete train ${train_id}?`)) return
    await api(`/api/trains/${encodeURIComponent(train_id)}`, { method: 'DELETE' })
    setView('list')
  }

  function renderContent() {
    if (section === 'train_registry') {
      if (view === 'list') {
        return (
          <>
            <h1>Train Registry & Operations</h1>
            <ListView
              onSelect={(id) => { setSelected(id); setView('details') }}
              onCreate={() => { setEditInit(null); setView('editor') }}
            />
          </>
        )
      }
      if (view === 'details') {
        return (
          <DetailsView
            train_id={selected}
            onBack={() => setView('list')}
            onEdit={(train) => { setEditInit(train); setView('editor') }}
            onDelete={handleDelete}
          />
        )
      }
      if (view === 'editor') {
        return (
          <EditorView
            initial={editInit}
            onCancel={() => setView('list')}
            onSaved={(id) => { setSelected(id); setView('details') }}
          />
        )
      }
    }
    if (section === 'station_admin') {
      return <StationsPage />
    }
    if (section === 'segment_management') {
      return <SegmentsPage />
    }
    if (section === 'timetable_management') {
      return <TimetablePage />
    }
    if (section === 'optimizer') {
      return <OptimizerPage />
    }
    if (section === 'events_monitoring') {
      return <EventsPage />
    }
    // Placeholder for other future sections
    return <div><h1>Welcome</h1><p>Select a section from the sidebar.</p></div>
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h1>Railway Nexus</h1>
        <nav className="nav">
          <button
            className={section === 'train_registry' ? 'active' : ''}
            onClick={() => { setSection('train_registry'); setView('list') }}
          >
            Train Registry
          </button>
          <button
            className={section === 'station_admin' ? 'active' : ''}
            onClick={() => { setSection('station_admin'); setView('list') }}
          >
            Station Administration
          </button>
          <button
            className={section === 'segment_management' ? 'active' : ''}
            onClick={() => { setSection('segment_management'); setView('list') }}
          >
            Segment Management
          </button>
          <button
            className={section === 'timetable_management' ? 'active' : ''}
            onClick={() => { setSection('timetable_management'); setView('list') }}
          >
            Timetable Management
          </button>
          <button
            className={section === 'optimizer' ? 'active' : ''}
            onClick={() => { setSection('optimizer'); setView('list') }}
          >
            Optimizer
          </button>
          <button
            className={section === 'events_monitoring' ? 'active' : ''}
            onClick={() => { setSection('events_monitoring'); setView('list') }}
          >
            Real-Time Events
          </button>
          <button disabled title="Coming soon">Dashboard</button>
          <button disabled title="Coming soon">Scheduling</button>
        </nav>
      </aside>
      <main className="main">
        <div className="topbar">
          <div className="status-live"><span className="dot dot-live" /> Status: Live</div>
          <div style={{ opacity: 0.7, fontSize: 12 }}>API: {API_BASE}</div>
        </div>
        <div className="content">
          {renderContent()}
        </div>
      </main>
    </div>
  )
}
