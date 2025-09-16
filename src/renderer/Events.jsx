import React, { useEffect, useMemo, useRef, useState } from 'react'
import { api, get, post, del } from './lib/api'

function toLocalDatetimeInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  const yyyy = d.getFullYear()
  const mm = pad(d.getMonth() + 1)
  const dd = pad(d.getDate())
  const hh = pad(d.getHours())
  const mi = pad(d.getMinutes())
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`
}

function fromLocalDatetimeInput(val) {
  if (!val) return ''
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(val)) return `${val}:00`
  return val
}

function colorForType(type) {
  return type === 'departure' ? '#2563eb' : '#7c3aed'
}

function EventCard({ e, onDelete }) {
  const color = colorForType(e.type)
  const dwellM = e.dwell_time_sec ? Math.round(e.dwell_time_sec / 60) : null
  return (
    <div className="card" style={{ display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="dot" style={{ background: color }} />
          <div style={{ fontWeight: 700 }}>{e.train_id}</div>
          <span className="badge" style={{ background: e.type === 'departure' ? '#dbeafe' : '#ede9fe' }}>{e.type}</span>
        </div>
        {onDelete && (
          <button className="btn danger" onClick={() => onDelete(e)} title="Delete event">Delete</button>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
        <div><div style={{ opacity: .6, fontSize: 12 }}>Event ID</div><div>{e.event_id}</div></div>
        <div><div style={{ opacity: .6, fontSize: 12 }}>Time</div><div>{e.scheduled_time}</div></div>
        <div><div style={{ opacity: .6, fontSize: 12 }}>Station</div><div>{e.station_id}</div></div>
        <div><div style={{ opacity: .6, fontSize: 12 }}>Platform</div><div>{e.platform_id || '-'}</div></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
        <div><div style={{ opacity: .6, fontSize: 12 }}>Earliness (s)</div><div>{e.earliness_sec ?? '-'}</div></div>
        <div><div style={{ opacity: .6, fontSize: 12 }}>Lateness (s)</div><div>{e.lateness_sec ?? '-'}</div></div>
        <div><div style={{ opacity: .6, fontSize: 12 }}>Min Dwell (s)</div><div>{e.min_dwell_sec ?? '-'}</div></div>
        <div><div style={{ opacity: .6, fontSize: 12 }}>Dwell (s)</div><div>{e.dwell_time_sec ?? '-'}</div></div>
      </div>
      {/* Mini dwell bar */}
      <div style={{ height: 6, background: '#f1f5f9', borderRadius: 999 }}>
        {dwellM ? <div style={{ width: Math.min(100, dwellM) + '%', height: '100%', background: '#93c5fd', borderRadius: 999 }} /> : null}
      </div>
    </div>
  )
}

function useEvents({ page, limit, train_id, station_id }) {
  const [data, setData] = useState({ events: [], total: 0 })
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
        if (station_id) params.set('station_id', station_id)
        const json = await api(`/api/timetable/events/?${params.toString()}`)
        if (!cancelled) setData(json)
      } catch (e) {
        if (!cancelled) setError(e)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [page, limit, train_id, station_id])

  return { ...data, loading, error }
}

function useLatest() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  async function fetchLatest() {
    try {
      setLoading(true)
      setError(null)
      const json = await api('/api/timetable/events/latest')
      setEvents(Array.isArray(json) ? json : (json.events || []))
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchLatest() }, [])

  return { events, loading, error, refresh: fetchLatest }
}

function EventsToolbar({ onFilter }) {
  const [train_id, setTrainId] = useState('')
  const [station_id, setStationId] = useState('')
  return (
    <div className="toolbar">
      <input className="input" placeholder="Filter by train_id" value={train_id} onChange={e => setTrainId(e.target.value)} />
      <input className="input" placeholder="Filter by station_id" value={station_id} onChange={e => setStationId(e.target.value)} />
      <button className="btn" onClick={() => onFilter({ train_id, station_id })}>Apply</button>
    </div>
  )
}

function LatestFeed() {
  const { events, loading, error, refresh } = useLatest()
  const [mode, setMode] = useState('cards') // 'cards' | 'table'
  const kpis = useMemo(() => {
    const total = events.length
    const dep = events.filter(e => e.type === 'departure').length
    const arr = events.filter(e => e.type === 'arrival').length
    const trains = new Set(events.map(e => e.train_id)).size
    return { total, dep, arr, trains }
  }, [events])
  return (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h3 style={{ margin: 0 }}>Live Feed</h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="btn" onClick={refresh}>Refresh</button>
          <select className="select" value={mode} onChange={e => setMode(e.target.value)}>
            <option value="cards">Cards</option>
            <option value="table">Table</option>
          </select>
        </div>
      </div>
      {/* KPIs */}
      <div className="cards" style={{ marginTop: 12 }}>
        <div className="card"><div style={{ opacity: .6, fontSize: 12 }}>Total Events</div><div style={{ fontSize: 22, fontWeight: 700 }}>{kpis.total}</div></div>
        <div className="card"><div style={{ opacity: .6, fontSize: 12 }}>Departures</div><div style={{ fontSize: 22, fontWeight: 700, color: '#2563eb' }}>{kpis.dep}</div></div>
        <div className="card"><div style={{ opacity: .6, fontSize: 12 }}>Arrivals</div><div style={{ fontSize: 22, fontWeight: 700, color: '#7c3aed' }}>{kpis.arr}</div></div>
        <div className="card"><div style={{ opacity: .6, fontSize: 12 }}>Active Trains</div><div style={{ fontSize: 22, fontWeight: 700 }}>{kpis.trains}</div></div>
      </div>
      {loading && <p>Loading...</p>}
      {error && <p style={{ color: 'red' }}>{String(error)}</p>}
      {mode === 'cards' ? (
        <div className="cards" style={{ marginTop: 12 }}>
          {events.map((e, i) => (
            <EventCard key={e.id || `${e.train_id}-${e.event_id}-${i}`} e={e} />
          ))}
        </div>
      ) : (
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table border="1" cellPadding="6" style={{ minWidth: 860, width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th>Time</th>
                <th>Train</th>
                <th>Event ID</th>
                <th>Type</th>
                <th>Station</th>
                <th>Platform</th>
                <th>Earliness (s)</th>
                <th>Lateness (s)</th>
                <th>Min Dwell (s)</th>
                <th>Dwell (s)</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e, i) => (
                <tr key={e.id || `${e.train_id}-${e.event_id}-${i}`}>
                  <td>{e.scheduled_time}</td>
                  <td>{e.train_id}</td>
                  <td>{e.event_id}</td>
                  <td><span className="badge" style={{ background: e.type === 'departure' ? '#dbeafe' : '#ede9fe' }}>{e.type}</span></td>
                  <td>{e.station_id}</td>
                  <td>{e.platform_id}</td>
                  <td>{e.earliness_sec ?? '-'}</td>
                  <td>{e.lateness_sec ?? '-'}</td>
                  <td>{e.min_dwell_sec ?? '-'}</td>
                  <td>{e.dwell_time_sec ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function FilteredEvents() {
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [filters, setFilters] = useState({ train_id: '', station_id: '' })
  const { events, total, loading, error } = useEvents({ page, limit, ...filters })
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const [mode, setMode] = useState('cards') // 'cards' | 'table'

  return (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h3 style={{ marginTop: 0, marginBottom: 0 }}>Filtered Events</h3>
        <select className="select" value={mode} onChange={e => setMode(e.target.value)}>
          <option value="cards">Cards</option>
          <option value="table">Table</option>
        </select>
      </div>
      <EventsToolbar onFilter={(f) => { setFilters(f); setPage(1) }} />
      {loading && <p>Loading...</p>}
      {error && <p style={{ color: 'red' }}>{String(error)}</p>}
      {/* Quick visual timeline for filtered results */}
      {events.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <EventsTimeline events={events} />
        </div>
      )}
      {mode === 'cards' ? (
        <div className="cards">
          {events.map((e, i) => (
            <EventCard key={e.id || `${e.train_id}-${e.event_id}-${i}`} e={e} onDelete={async (ev) => { await del(`/api/timetable/events/${encodeURIComponent(ev.event_id)}`); window.alert('Deleted'); }} />
          ))}
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table border="1" cellPadding="6" style={{ minWidth: 860, width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th>#</th>
                <th>Time</th>
                <th>Train</th>
                <th>Event ID</th>
                <th>Type</th>
                <th>Station</th>
                <th>Platform</th>
                <th>Earliness (s)</th>
                <th>Lateness (s)</th>
                <th>Min Dwell (s)</th>
                <th>Dwell (s)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e, i) => (
                <tr key={e.id || `${e.train_id}-${e.event_id}-${i}`}>
                  <td>{(page - 1) * limit + i + 1}</td>
                  <td>{e.scheduled_time}</td>
                  <td>{e.train_id}</td>
                  <td>{e.event_id}</td>
                  <td><span className="badge" style={{ background: e.type === 'departure' ? '#dbeafe' : '#ede9fe' }}>{e.type}</span></td>
                  <td>{e.station_id}</td>
                  <td>{e.platform_id}</td>
                  <td>{e.earliness_sec ?? '-'}</td>
                  <td>{e.lateness_sec ?? '-'}</td>
                  <td>{e.min_dwell_sec ?? '-'}</td>
                  <td>{e.dwell_time_sec ?? '-'}</td>
                  <td>
                    <button className="btn danger" onClick={async () => { await del(`/api/timetable/events/${encodeURIComponent(e.event_id)}`); window.alert('Deleted'); }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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

function WindowAnalysis() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function runQuery() {
    try {
      setLoading(true)
      setError(null)
      const params = new URLSearchParams()
      if (from) params.set('from', fromLocalDatetimeInput(from))
      if (to) params.set('to', fromLocalDatetimeInput(to))
      const json = await api(`/api/timetable/events/window?${params.toString()}`)
      setEvents(json.events || [])
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Time-window Analysis</h3>
      <div className="toolbar">
        <label>From <input className="input" type="datetime-local" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label>To <input className="input" type="datetime-local" value={to} onChange={e => setTo(e.target.value)} /></label>
        <button className="btn" onClick={runQuery}>Run</button>
      </div>
      {loading && <p>Loading...</p>}
      {error && <p style={{ color: 'red' }}>{String(error)}</p>}
      <EventsTimeline events={events} />
    </div>
  )
}

function EventsTimeline({ events }) {
  const grouped = useMemo(() => {
    const byTrain = new Map()
    for (const e of events) {
      if (!byTrain.has(e.train_id)) byTrain.set(e.train_id, [])
      byTrain.get(e.train_id).push(e)
    }
    for (const v of byTrain.values()) v.sort((a, b) => new Date(a.scheduled_time) - new Date(b.scheduled_time))
    return [...byTrain.entries()]
  }, [events])

  const width = 920
  const laneH = 36
  const lanes = Math.max(1, grouped.length)
  const height = 100 + lanes * laneH

  const times = events.map(e => new Date(e.scheduled_time).getTime())
  const min = times.length ? Math.min(...times) : Date.now()
  const max = times.length ? Math.max(...times) : min + 60 * 60 * 1000
  const pad = 60
  const scaleX = (t) => pad + (t - min) / (max - min || 1) * (width - pad * 2)
  const hours = (() => {
    const out = []
    const start = new Date(min)
    start.setMinutes(0, 0, 0)
    const end = new Date(max)
    end.setMinutes(0, 0, 0)
    for (let d = new Date(start); d <= end; d = new Date(d.getTime() + 60 * 60 * 1000)) {
      out.push(new Date(d))
    }
    return out
  })()

  return (
    <div className="viz-wrap">
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 6 }}>
        <span style={{ fontSize: 12, opacity: .7 }}>Legend:</span>
        <span className="dot" style={{ background: '#2563eb' }} /> <span style={{ fontSize: 12 }}>Departure</span>
        <span className="dot" style={{ background: '#7c3aed' }} /> <span style={{ fontSize: 12 }}>Arrival</span>
        <span className="dot" style={{ background: '#93c5fd' }} /> <span style={{ fontSize: 12 }}>Dwell</span>
      </div>
      <svg className="viz" viewBox={`0 0 ${width} ${height}`}>
        {/* time grid */}
        {hours.map((h, i) => {
          const x = scaleX(h.getTime())
          return <line key={`g-${i}`} x1={x} y1={20} x2={x} y2={height-20} stroke="#e2e8f0" />
        })}
        {/* axis labels */}
        {hours.map((h, i) => {
          const x = scaleX(h.getTime())
          const label = `${String(h.getHours()).padStart(2,'0')}:00`
          return <text key={`t-${i}`} x={x} y={height-6} fontSize={10} textAnchor="middle">{label}</text>
        })}
        {grouped.map(([train, evts], i) => {
          const y = 60 + i * laneH
          return (
            <g key={train}>
              <text x={12} y={y+4} fontSize={12} fill="#0f172a" style={{ fontWeight: 600 }}>{train}</text>
              {evts.map((e, j) => {
                const x = scaleX(new Date(e.scheduled_time).getTime())
                const color = e.type === 'departure' ? '#2563eb' : '#7c3aed'
                return (
                  <g key={e.id || j}>
                    {e.dwell_time_sec ? (
                      <rect x={x} y={y - 6} width={Math.max(2, (e.dwell_time_sec/3600) * (width - pad * 2))} height={12} fill="#93c5fd" rx={6} />
                    ) : null}
                    <circle cx={x} cy={y} r={6} fill={color} />
                    <title>{`${e.type} • ${e.station_id}${e.platform_id ? ` (${e.platform_id})` : ''} @ ${new Date(e.scheduled_time).toLocaleTimeString()}`}</title>
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function ManualLogger({ onCreated }) {
  const [form, setForm] = useState({
    train_id: '', event_id: '', type: 'departure', station_id: '', platform_id: '', scheduled_time: '', earliness_sec: '', lateness_sec: '', min_dwell_sec: '', dwell_time_sec: ''
  })

  function setField(k, v) { setForm(s => ({ ...s, [k]: v })) }

  async function submit(e) {
    e.preventDefault()
    const body = {
      train_id: form.train_id,
      event_id: form.event_id || undefined,
      type: form.type,
      station_id: form.station_id,
      platform_id: form.platform_id || undefined,
      scheduled_time: fromLocalDatetimeInput(form.scheduled_time),
      earliness_sec: form.earliness_sec !== '' ? Number(form.earliness_sec) : null,
      lateness_sec: form.lateness_sec !== '' ? Number(form.lateness_sec) : null,
      min_dwell_sec: form.min_dwell_sec !== '' ? Number(form.min_dwell_sec) : null,
      dwell_time_sec: form.dwell_time_sec !== '' ? Number(form.dwell_time_sec) : null,
    }
    await post('/api/timetable/events/', body)
    onCreated && onCreated()
    setForm({ train_id: '', event_id: '', type: 'departure', station_id: '', platform_id: '', scheduled_time: '', earliness_sec: '', lateness_sec: '', min_dwell_sec: '', dwell_time_sec: '' })
  }

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Manual Event Logging</h3>
      <form onSubmit={submit} className="grid two">
        <label>Train ID<input value={form.train_id} onChange={e => setField('train_id', e.target.value)} required /></label>
        <label>Event ID<input value={form.event_id} onChange={e => setField('event_id', e.target.value)} /></label>
        <label>Type<select value={form.type} onChange={e => setField('type', e.target.value)}><option value="departure">departure</option><option value="arrival">arrival</option></select></label>
        <label>Station ID<input value={form.station_id} onChange={e => setField('station_id', e.target.value)} required /></label>
        <label>Platform ID<input value={form.platform_id} onChange={e => setField('platform_id', e.target.value)} /></label>
        <label>Scheduled Time<input type="datetime-local" value={form.scheduled_time} onChange={e => setField('scheduled_time', e.target.value)} required /></label>
        <label>Earliness (s)<input type="number" value={form.earliness_sec} onChange={e => setField('earliness_sec', e.target.value)} /></label>
        <label>Lateness (s)<input type="number" value={form.lateness_sec} onChange={e => setField('lateness_sec', e.target.value)} /></label>
        <label>Min Dwell (s)<input type="number" value={form.min_dwell_sec} onChange={e => setField('min_dwell_sec', e.target.value)} /></label>
        <label>Dwell (s)<input type="number" value={form.dwell_time_sec} onChange={e => setField('dwell_time_sec', e.target.value)} /></label>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="submit" className="btn primary">Log Event</button>
        </div>
      </form>
    </div>
  )
}

export default function EventsPage() {
  const [refreshKey, setRefreshKey] = useState(0)
  return (
    <div className="grid">
      <h1>Real-Time Event Monitoring</h1>
      <LatestFeed key={`latest-${refreshKey}`} />
      <FilteredEvents key={`filtered-${refreshKey}`} />
      <WindowAnalysis />
      <ManualLogger onCreated={() => setRefreshKey(k => k + 1)} />
    </div>
  )
}
