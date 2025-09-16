import React, { useEffect, useMemo, useRef, useState } from 'react'
import { API_BASE, api, del, post, put } from './lib/api'

// Data hooks
function useSegments({ page, limit, from, to }) {
	const [data, setData] = useState({ segments: [], total: 0 })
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
			if (from) params.set('from', from)
			if (to) params.set('to', to)
				const json = await api(`/api/segments/?${params.toString()}`)
				if (!cancelled) setData(json)
			} catch (e) {
				if (!cancelled) setError(e)
			} finally {
				if (!cancelled) setLoading(false)
			}
		}
		load()
		return () => { cancelled = true }
		}, [page, limit, from, to])

	return { ...data, loading, error }
}

// List view
function SegmentList({ onSelect, onCreate }) {
	const [page, setPage] = useState(1)
	const [limit, setLimit] = useState(10)
	const [from, setFrom] = useState('')
	const [to, setTo] = useState('')
	const { segments, total, loading, error } = useSegments({ page, limit, from, to })
	const totalPages = Math.max(1, Math.ceil(total / limit))

	return (
		<div>
			<h2>Route Segment Catalog</h2>
					<div className="toolbar">
						<input className="input" placeholder="Filter from" value={from} onChange={e => setFrom(e.target.value)} />
						<input className="input" placeholder="Filter to" value={to} onChange={e => setTo(e.target.value)} />
				<button className="btn" onClick={() => setPage(1)}>Apply</button>
				<span className="spacer" />
				<button className="btn primary" onClick={onCreate}>Create Segment</button>
			</div>
			{loading && <p>Loading...</p>}
			{error && <p style={{ color: 'red' }}>{String(error)}</p>}
			<table border="1" cellPadding="8" style={{ width: '100%', borderCollapse: 'collapse' }}>
				<thead>
					<tr>
						<th>ID</th>
									<th>From</th>
									<th>To</th>
									<th>Capacity</th>
									<th>Travel Time (min)</th>
						<th>Action</th>
					</tr>
				</thead>
				<tbody>
					{segments.map(s => (
									<tr key={s.id}>
										<td>{s.id}</td>
										<td>{s.from}</td>
										<td>{s.to}</td>
										<td>{s.capacity}</td>
										<td>{s.travel_time_min}</td>
							<td>
											<button onClick={() => onSelect(s.id)}>View</button>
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
function SegmentDetails({ segment_id, onBack, onEdit, onDelete }) {
		const [segment, setSegment] = useState(null)
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState(null)

	useEffect(() => {
		let cancelled = false
		async function load() {
			setLoading(true)
			setError(null)
			try {
				const json = await api(`/api/segments/${encodeURIComponent(segment_id)}`)
				if (!cancelled) setSegment(json)
			} catch (e) {
				if (!cancelled) setError(e)
			} finally {
				if (!cancelled) setLoading(false)
			}
		}
		load()
		return () => { cancelled = true }
	}, [segment_id])

	return (
		<div className="grid">
			<button onClick={onBack}>Back</button>
			<h2>Segment — {segment_id}</h2>
			{loading && <p>Loading...</p>}
			{error && <p style={{ color: 'red' }}>{String(error)}</p>}
					{segment && (
				<div className="cards">
					<div className="card">
						<h3>Properties</h3>
								<div><strong>From:</strong> {segment.from}</div>
								<div><strong>To:</strong> {segment.to}</div>
								<div><strong>Capacity:</strong> {segment.capacity}</div>
								<div><strong>Travel Time (min):</strong> {segment.travel_time_min}</div>
						<div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
									<button onClick={() => onEdit(segment)}>Edit</button>
									<button onClick={() => onDelete(segment.id)} style={{ color: 'white', background: '#c23', border: 0, padding: '6px 10px' }}>Delete</button>
						</div>
					</div>
					<div className="card">
						<h3>Route Visualization</h3>
								<MiniRoute from={segment.from} to={segment.to} />
					</div>
				</div>
			)}
		</div>
	)
}

// Editor view
function SegmentEditor({ initial, onCancel, onSaved }) {
		const [form, setForm] = useState(
			initial || { id: '', from: '', to: '', capacity: 1, travel_time_min: 0 }
		)
	const isEdit = Boolean(initial)

	async function handleSubmit(e) {
		e.preventDefault()
			const body = {
				id: form.id,
				from: form.from,
				to: form.to,
				capacity: Number(form.capacity),
				travel_time_min: Number(form.travel_time_min),
			}
			if (isEdit) {
				await put(`/api/segments/${encodeURIComponent(form.id)}`, body)
			} else {
				await post(`/api/segments/`, body)
			}
			onSaved(form.id)
	}

	function setField(k, v) { setForm(s => ({ ...s, [k]: v })) }

	return (
		<div>
			<h2>{isEdit ? 'Edit Segment' : 'Create Segment'}</h2>
					<form onSubmit={handleSubmit} className="grid two">
						<label>Segment ID
							<input value={form.id} disabled={isEdit} onChange={e => setField('id', e.target.value)} required />
						</label>
						<label>From
							<input value={form.from} onChange={e => setField('from', e.target.value)} required />
						</label>
						<label>To
							<input value={form.to} onChange={e => setField('to', e.target.value)} required />
						</label>
						<label>Capacity
							<input type="number" value={form.capacity} onChange={e => setField('capacity', e.target.value)} required />
						</label>
						<label>Travel Time (min)
							<input type="number" value={form.travel_time_min} onChange={e => setField('travel_time_min', e.target.value)} required />
						</label>
				<div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
					<button type="submit">{isEdit ? 'Save' : 'Create'}</button>
					<button type="button" onClick={onCancel}>Cancel</button>
				</div>
			</form>
		</div>
	)
}

// Visualization — interactive network view
function NetworkViz({ segments, onSelectSegment }) {
	// Auto-layout stations in a circle; connect edges per segments.
	// For a richer layout we'd use D3, but we keep it dependency-free here.
		const stations = useMemo(() => {
		const s = new Set()
			segments.forEach(seg => { s.add(seg.from); s.add(seg.to) })
		return Array.from(s)
	}, [segments])

	const size = 520
	const cx = size / 2
	const cy = size / 2
	const r = size * 0.36
	const pos = useMemo(() => {
		const map = new Map()
		const n = stations.length || 1
		stations.forEach((name, i) => {
			const a = (i / n) * Math.PI * 2
			map.set(name, { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r })
		})
		return map
	}, [stations])

	// Simple pan/zoom
	const svgRef = useRef(null)
	const [zoom, setZoom] = useState(1)
	const [pan, setPan] = useState({ x: 0, y: 0 })
	const dragging = useRef(false)
	const last = useRef({ x: 0, y: 0 })

	function onWheel(e) {
		e.preventDefault()
		const factor = e.deltaY < 0 ? 1.1 : 0.9
		setZoom(z => Math.max(0.4, Math.min(4, z * factor)))
	}
	function onMouseDown(e) {
		dragging.current = true
		last.current = { x: e.clientX, y: e.clientY }
	}
	function onMouseMove(e) {
		if (!dragging.current) return
		const dx = e.clientX - last.current.x
		const dy = e.clientY - last.current.y
		last.current = { x: e.clientX, y: e.clientY }
		setPan(p => ({ x: p.x + dx, y: p.y + dy }))
	}
	function onMouseUp() { dragging.current = false }

	return (
		<div className="viz-wrap">
			<svg
				ref={svgRef}
				className="viz"
				viewBox={`0 0 ${size} ${size}`}
				onWheel={onWheel}
				onMouseDown={onMouseDown}
				onMouseMove={onMouseMove}
				onMouseUp={onMouseUp}
				onMouseLeave={onMouseUp}
			>
				<g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
					{/* edges */}
								{segments.map(seg => {
									const a = pos.get(seg.from) || { x: cx, y: cy }
									const b = pos.get(seg.to) || { x: cx, y: cy }
						return (
										<g key={seg.id} className="edge" onClick={() => onSelectSegment(seg)}>
								<line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={3} />
								{/* midpoint label */}
								<text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 6} textAnchor="middle">
												{seg.id}
								</text>
							</g>
						)
					})}
					{/* nodes */}
					{stations.map(st => {
						const p = pos.get(st)
						return (
							<g key={st} className="node">
								<circle cx={p.x} cy={p.y} r={10} />
								<text x={p.x} y={p.y + 22} textAnchor="middle">{st}</text>
							</g>
						)
					})}
				</g>
			</svg>
		</div>
	)
}

// Mini visualization for details card
function MiniRoute({ from, to }) {
	const size = 240
	const a = { x: 40, y: size - 40 }
	const b = { x: size - 40, y: 40 }
	return (
		<svg width="100%" height="160" viewBox={`0 0 ${size} ${size}`} className="viz">
			<g>
				<line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="edge" />
				<g className="node">
					<circle cx={a.x} cy={a.y} r={10} />
					<text x={a.x} y={a.y + 22} textAnchor="middle">{from}</text>
				</g>
				<g className="node">
					<circle cx={b.x} cy={b.y} r={10} />
					<text x={b.x} y={b.y + 22} textAnchor="middle">{to}</text>
				</g>
			</g>
		</svg>
	)
}

export default function SegmentsPage() {
	const [view, setView] = useState('list') // list | details | editor
	const [selected, setSelected] = useState(null)
	const [editInit, setEditInit] = useState(null)

	async function handleDelete(segment_id) {
		if (!confirm(`Delete segment ${segment_id}?`)) return
		await del(`/api/segments/${encodeURIComponent(segment_id)}`)
		setView('list')
	}

	const [vizSegments, setVizSegments] = useState([])
	// Load a broader set of segments for the visualization (first 100)
	useEffect(() => {
		let cancelled = false
		;(async () => {
			try {
				const json = await api(`/api/segments/?skip=0&limit=100`)
				if (!cancelled) setVizSegments(json.segments || [])
			} catch { /* ignore */ }
		})()
		return () => { cancelled = true }
	}, [])

	if (view === 'list') {
		return (
			<div className="grid">
				<SegmentList
					onSelect={(id) => { setSelected(id); setView('details') }}
					onCreate={() => { setEditInit(null); setView('editor') }}
				/>
				<div className="card">
					<h3>Network Overview</h3>
								<NetworkViz
									segments={vizSegments}
									onSelectSegment={(seg) => { setSelected(seg.id); setView('details') }}
								/>
				</div>
			</div>
		)
	}
	if (view === 'details') {
		return (
			<SegmentDetails
				segment_id={selected}
				onBack={() => setView('list')}
				onEdit={(seg) => { setEditInit(seg); setView('editor') }}
				onDelete={handleDelete}
			/>
		)
	}
	if (view === 'editor') {
		return (
			<SegmentEditor
				initial={editInit}
				onCancel={() => setView('list')}
				onSaved={(id) => { setSelected(id); setView('details') }}
			/>
		)
	}
	return null
}

