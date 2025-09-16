import React, { useEffect, useMemo, useRef, useState } from 'react'
import { api, post, put, del } from './lib/api'

// Helpers
function parseTimeToMinutes(t) {
	if (!t) return null
	// Accept ISO or HH:MM
	const d = new Date(t)
	if (!isNaN(d.getTime())) return d.getHours() * 60 + d.getMinutes()
	const m = /^([0-2]?\d):([0-5]\d)$/.exec(t)
	if (m) return Number(m[1]) * 60 + Number(m[2])
	return null
}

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
	// If no seconds, append :00
	if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(val)) return `${val}:00`
	return val
}

// Data hook
function useTimetables({ page, limit, train_id }) {
	const [data, setData] = useState({ timetables: [], total: 0 })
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
				const json = await api(`/api/timetable/?${params.toString()}`)
				if (!cancelled) setData(json)
			} catch (e) {
				if (!cancelled) setError(e)
			} finally {
				if (!cancelled) setLoading(false)
			}
		}
		load()
		return () => { cancelled = true }
	}, [page, limit, train_id])

	return { ...data, loading, error }
}

// List view
function TimetableList({ onSelect, onCreate }) {
	const [page, setPage] = useState(1)
	const [limit, setLimit] = useState(10)
	const [train_id, setTrainId] = useState('')
	const { timetables, total, loading, error } = useTimetables({ page, limit, train_id })
	const totalPages = Math.max(1, Math.ceil(total / limit))

	return (
		<div>
			<h2>Master Timetable</h2>
			<div className="toolbar">
				<input className="input" placeholder="Filter by train_id" value={train_id} onChange={e => setTrainId(e.target.value)} />
				<button className="btn" onClick={() => setPage(1)}>Apply</button>
				<span className="spacer" />
				<button className="btn primary" onClick={onCreate}>Create Timetable</button>
			</div>
			{loading && <p>Loading...</p>}
			{error && <p style={{ color: 'red' }}>{String(error)}</p>}
			<table border="1" cellPadding="8" style={{ width: '100%', borderCollapse: 'collapse' }}>
				<thead>
					<tr>
						<th>Train ID</th>
						<th>Events</th>
						<th>Action</th>
					</tr>
				</thead>
				<tbody>
					{timetables.map(tt => (
						<tr key={tt.train_id}>
							<td>{tt.train_id}</td>
							<td>{Array.isArray(tt.events) ? tt.events.length : '-'}</td>
							<td>
								<button onClick={() => onSelect(tt.train_id)}>View</button>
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

// Details view
function TimetableDetails({ train_id, onBack, onEdit, onDelete }) {
	const [tt, setTt] = useState(null)
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState(null)
	const [selectedEventId, setSelectedEventId] = useState(null)

	useEffect(() => {
		let cancelled = false
		async function load() {
			setLoading(true)
			setError(null)
			try {
				const json = await api(`/api/timetable/${encodeURIComponent(train_id)}`)
				if (!cancelled) setTt(json)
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
		<div className="grid">
			<button onClick={onBack}>Back</button>
			<h2>Timetable — {train_id}</h2>
			{loading && <p>Loading...</p>}
			{error && <p style={{ color: 'red' }}>{String(error)}</p>}
			{tt && (
				<>
					<div className="card" style={{ width: '100%' }}>
						<h3>Events</h3>
							<div style={{ width: '100%', overflowX: 'auto' }}>
								<table border="1" cellPadding="6" style={{ minWidth: 860, width: '100%', borderCollapse: 'collapse' }}>
							<thead>
								<tr>
										<th>#</th>
										<th>Event ID</th>
										<th>Type</th>
										<th>Station</th>
										<th>Platform</th>
										<th>Scheduled Time</th>
										<th>Earliness (s)</th>
										<th>Lateness (s)</th>
										<th>Min Dwell (s)</th>
										<th>Dwell (s)</th>
								</tr>
							</thead>
							<tbody>
										{(tt.events || []).map((e, idx) => {
											const id = e.event_id || `idx-${idx}`
											const isSel = selectedEventId === id
											return (
											<tr key={id} onClick={() => setSelectedEventId(id)} style={{ cursor: 'pointer', background: isSel ? '#fef9c3' : undefined }}>
											<td>{idx + 1}</td>
												<td>{e.event_id || '-'}</td>
											<td>
												<span className="badge" style={{ background: e.type === 'departure' ? '#dbeafe' : '#ede9fe', color: '#0f172a' }}>
													{e.type || '-'}
												</span>
											</td>
											<td>{e.station_id || '-'}</td>
											<td>{e.platform_id || '-'}</td>
											<td>{e.scheduled_time || '-'}</td>
											<td>{e.earliness_sec ?? '-'}</td>
											<td>{e.lateness_sec ?? '-'}</td>
											<td>{e.min_dwell_sec ?? '-'}</td>
											<td>{e.dwell_time_sec ?? '-'}</td>
											</tr>
										)
										})}
							</tbody>
								</table>
							</div>
						<div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
							<button onClick={() => onEdit(tt)}>Edit</button>
							<button onClick={() => onDelete(train_id)} className="btn danger" style={{ border: 0 }}>Delete</button>
						</div>
					</div>
	          <div className="card" style={{ width: '100%', marginTop: 16 }}>
	            <h3>Schedule</h3>
	            <Timeline
	              events={tt.events || []}
	              selectedId={selectedEventId}
	              onSelect={setSelectedEventId}
	            />
	          </div>
				</>
			)}
		</div>
	)
}

// Editor view
function TimetableEditor({ initial, onCancel, onSaved }) {
	const [train_id, setTrainId] = useState(initial?.train_id || '')
		const [rows, setRows] = useState(() => {
			const ev = initial?.events || [{ event_id: '', type: 'departure', station_id: '', platform_id: '', scheduled_time: '', earliness_sec: 0, lateness_sec: 0, min_dwell_sec: null, dwell_time_sec: null }]
			return ev.map(e => ({
				event_id: e.event_id || '',
				type: e.type || 'departure',
				station_id: e.station_id || '',
				platform_id: e.platform_id || '',
				scheduled_time: toLocalDatetimeInput(e.scheduled_time),
				earliness_sec: e.earliness_sec ?? 0,
				lateness_sec: e.lateness_sec ?? 0,
				min_dwell_sec: e.min_dwell_sec ?? '',
				dwell_time_sec: e.dwell_time_sec ?? '',
			}))
		})
	const isEdit = Boolean(initial)

	function updateRow(i, k, v) {
		setRows(rs => rs.map((r, idx) => idx === i ? { ...r, [k]: v } : r))
	}
		function addRow() { setRows(rs => [...rs, { event_id: '', type: 'departure', station_id: '', platform_id: '', scheduled_time: '', earliness_sec: 0, lateness_sec: 0, min_dwell_sec: '', dwell_time_sec: '' }]) }
	function removeRow(i) { setRows(rs => rs.filter((_, idx) => idx !== i)) }

	async function handleSubmit(e) {
		e.preventDefault()
			const body = {
				train_id,
				events: rows.map(r => ({
					event_id: r.event_id || undefined,
					type: r.type,
					station_id: r.station_id,
					platform_id: r.platform_id || undefined,
					scheduled_time: fromLocalDatetimeInput(r.scheduled_time),
					earliness_sec: r.earliness_sec !== '' ? Number(r.earliness_sec) : null,
					lateness_sec: r.lateness_sec !== '' ? Number(r.lateness_sec) : null,
					min_dwell_sec: r.min_dwell_sec !== '' ? Number(r.min_dwell_sec) : null,
					dwell_time_sec: r.dwell_time_sec !== '' ? Number(r.dwell_time_sec) : null,
				}) )
			}
		if (isEdit) {
			await put(`/api/timetable/${encodeURIComponent(train_id)}`, body)
		} else {
			await post(`/api/timetable/`, body)
		}
		onSaved(train_id)
	}

	return (
		<div>
			<h2>{isEdit ? 'Edit Timetable' : 'Create Timetable'}</h2>
			<form onSubmit={handleSubmit} className="grid">
				<label>Train ID
					<input value={train_id} disabled={isEdit} onChange={e => setTrainId(e.target.value)} required />
				</label>
						<div className="card">
							<h3>Events</h3>
							<table border="1" cellPadding="6" style={{ width: '100%', borderCollapse: 'collapse' }}>
								<thead>
									<tr>
										<th>#</th>
										<th>Event ID</th>
										<th>Type</th>
										<th>Station ID</th>
										<th>Platform ID</th>
										<th>Scheduled Time</th>
										<th>Earliness (s)</th>
										<th>Lateness (s)</th>
										<th>Min Dwell (s)</th>
										<th>Dwell (s)</th>
										<th></th>
									</tr>
								</thead>
								<tbody>
									{rows.map((r, i) => (
										<tr key={i}>
											<td>{i + 1}</td>
											<td><input value={r.event_id} onChange={e => updateRow(i, 'event_id', e.target.value)} /></td>
											<td>
												<select value={r.type} onChange={e => updateRow(i, 'type', e.target.value)}>
													<option value="departure">departure</option>
													<option value="arrival">arrival</option>
												</select>
											</td>
											<td><input value={r.station_id} onChange={e => updateRow(i, 'station_id', e.target.value)} required /></td>
											<td><input value={r.platform_id} onChange={e => updateRow(i, 'platform_id', e.target.value)} /></td>
											<td><input type="datetime-local" value={r.scheduled_time} onChange={e => updateRow(i, 'scheduled_time', e.target.value)} required /></td>
											<td><input type="number" value={r.earliness_sec} onChange={e => updateRow(i, 'earliness_sec', e.target.value)} /></td>
											<td><input type="number" value={r.lateness_sec} onChange={e => updateRow(i, 'lateness_sec', e.target.value)} /></td>
											<td><input type="number" value={r.min_dwell_sec} onChange={e => updateRow(i, 'min_dwell_sec', e.target.value)} /></td>
											<td><input type="number" value={r.dwell_time_sec} onChange={e => updateRow(i, 'dwell_time_sec', e.target.value)} /></td>
											<td><button type="button" onClick={() => removeRow(i)}>Remove</button></td>
										</tr>
									))}
								</tbody>
							</table>
							<div style={{ marginTop: 8 }}>
								<button type="button" className="btn" onClick={addRow}>Add Event</button>
							</div>
						</div>
				<div style={{ display: 'flex', gap: 8 }}>
					<button type="submit" className="btn primary">{isEdit ? 'Save' : 'Create'}</button>
					<button type="button" className="btn" onClick={onCancel}>Cancel</button>
				</div>
			</form>
		</div>
	)
}

// Timeline visualization
function Timeline({ events, selectedId, onSelect }) {
	const parsed = useMemo(() => {
		return (events || [])
			.map((e, idx) => {
				const t = parseTimeToMinutes(e.scheduled_time)
				const dwellMin = e.dwell_time_sec ? e.dwell_time_sec / 60 : null
				return {
					idx,
					id: e.event_id || `idx-${idx}`,
					t,
					dwellMin,
					type: e.type,
					station: e.station_id || `S${idx + 1}`,
					platform: e.platform_id || '',
				}
			})
			.filter(e => e.t != null)
			.sort((a, b) => a.t - b.t)
	}, [events])

	const defaultMin = 8 * 60
	const defaultMax = 20 * 60
	const min = parsed.length ? Math.min(...parsed.map(e => e.t), defaultMin) : defaultMin
	const maxCandidate = parsed.length ? Math.max(...parsed.map(e => e.t + (e.dwellMin || 0)), defaultMax) : defaultMax
	const max = Math.max(maxCandidate, min + 60)
	const total = Math.max(60, max - min)
	const width = 720
	const height = 260
	const pad = 40
	const [zoom, setZoom] = useState(1)
	const scaleX = (m) => pad + (m - min) / total * ((width - pad * 2) * zoom)

	// Axis ticks per hour
	const hours = []
	const startHour = Math.floor(min / 60)
	const endHour = Math.ceil(max / 60)
	for (let h = startHour; h <= endHour; h++) hours.push(h)

	return (
		<div className="viz-wrap">
				<div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, alignItems: 'center', marginBottom: 6 }}>
					<span style={{ fontSize: 12, color: '#475569' }}>Zoom</span>
					<input type="range" min="0.5" max="2" step="0.1" value={zoom} onChange={e => setZoom(Number(e.target.value))} />
				</div>
				<svg className="viz" viewBox={`0 0 ${width} ${height}`}>
				{/* grid */}
				{hours.map(h => {
					const x = scaleX(h * 60)
					return <line key={h} x1={x} y1={10} x2={x} y2={height-10} stroke="#e2e8f0" />
				})}
				{/* hour labels */}
				{hours.map(h => {
					const x = scaleX(h * 60)
					return <text key={`t${h}`} x={x} y={height-2} fontSize={10} textAnchor="middle">{String(h).padStart(2,'0')}:00</text>
				})}
				{/* events */}
						{parsed.map((e, i) => {
					const x = scaleX(e.t)
					const y = 40 + i * 28
					const color = e.type === 'departure' ? '#2563eb' : '#7c3aed'
							const isSel = selectedId === e.id
							const toHHMM = (m) => `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`
					return (
								<g key={i} onClick={() => onSelect && onSelect(e.id)} style={{ cursor: 'pointer' }}>
							{/* dwell bar if any */}
							{e.dwellMin && e.dwellMin > 0 && (
								<rect x={x} y={y - 6} width={Math.max(2, scaleX(e.t + e.dwellMin) - x)} height={12} fill="#93c5fd" rx={6} />
							)}
							{/* event marker */}
									<circle cx={x} cy={y} r={isSel ? 8 : 6} fill={color} stroke={isSel ? '#111827' : 'none'} strokeWidth={isSel ? 2 : 0} />
									<text x={x + 12} y={y + 4} fontSize={11} fill="#0f172a">
								{e.type} — {e.station}{e.platform ? ` (${e.platform})` : ''}
							</text>
									<title>{`${e.type} at ${toHHMM(e.t)} — ${e.station}${e.platform ? ` (${e.platform})` : ''}${e.dwellMin ? ` • dwell ${Math.round(e.dwellMin)}m` : ''}`}</title>
						</g>
					)
				})}
			</svg>
		</div>
	)
}

export default function TimetablePage() {
	const [view, setView] = useState('list') // list | details | editor
	const [selected, setSelected] = useState(null)
	const [editInit, setEditInit] = useState(null)

	async function handleDelete(train_id) {
		if (!confirm(`Delete timetable for train ${train_id}? This may cascade to events.`)) return
		await del(`/api/timetable/${encodeURIComponent(train_id)}`)
		setView('list')
	}

	if (view === 'list') {
		return (
			<div className="grid">
				<TimetableList
					onSelect={(id) => { setSelected(id); setView('details') }}
					onCreate={() => { setEditInit(null); setView('editor') }}
				/>
			</div>
		)
	}
	if (view === 'details') {
		return (
			<TimetableDetails
				train_id={selected}
				onBack={() => setView('list')}
				onEdit={(tt) => { setEditInit(tt); setView('editor') }}
				onDelete={handleDelete}
			/>
		)
	}
	if (view === 'editor') {
		return (
			<TimetableEditor
				initial={editInit}
				onCancel={() => setView('list')}
				onSaved={(id) => { setSelected(id); setView('details') }}
			/>
		)
	}
	return null
}

