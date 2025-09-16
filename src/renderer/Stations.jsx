import React, { useEffect, useMemo, useState } from 'react'
import { api, del, post, put } from './lib/api'

function useStations({ page, limit, name }) {
	const [data, setData] = useState({ stations: [], total: 0 })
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
				if (name) params.set('name', name)
				const json = await api(`/api/stations/?${params.toString()}`)
				if (!cancelled) setData(json)
			} catch (e) {
				if (!cancelled) setError(e)
			} finally {
				if (!cancelled) setLoading(false)
			}
		}
		load()
		return () => { cancelled = true }
	}, [page, limit, name])

	return { ...data, loading, error }
}

function StationList({ onSelect, onCreate }) {
	const [page, setPage] = useState(1)
	const [limit, setLimit] = useState(10)
	const [name, setName] = useState('')
	const { stations, total, loading, error } = useStations({ page, limit, name })
	const totalPages = Math.max(1, Math.ceil(total / limit))

	return (
		<div>
			<h2>Station Directory</h2>
			<div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
				<input placeholder="Search by name" value={name} onChange={e => setName(e.target.value)} />
				<button onClick={() => { setPage(1) }}>Search</button>
				<button onClick={onCreate}>Add New Station</button>
			</div>
			{loading && <p>Loading...</p>}
			{error && <p style={{ color: 'red' }}>{String(error)}</p>}
					<table border="1" cellPadding="8" style={{ width: '100%', borderCollapse: 'collapse' }}>
				<thead>
					<tr>
								<th>ID</th>
								<th>Name</th>
								<th>Total Platforms</th>
						<th>Action</th>
					</tr>
				</thead>
				<tbody>
					{stations.map(s => (
								<tr key={s.id}>
									<td>{s.id}</td>
									<td>{s.name}</td>
									<td>{s.total_platforms ?? (Array.isArray(s.platforms) ? s.platforms.length : '-')}</td>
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

function StationDetails({ station_id, onBack, onEdit, onDelete }) {
	const [station, setStation] = useState(null)
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState(null)
		const [platformId, setPlatformId] = useState('')
		const [platformLength, setPlatformLength] = useState('')
		const [platformElectrified, setPlatformElectrified] = useState(false)

	async function reload() {
		setLoading(true)
		setError(null)
		try {
			const json = await api(`/api/stations/${encodeURIComponent(station_id)}`)
			setStation(json)
		} catch (e) {
			setError(e)
		} finally {
			setLoading(false)
		}
	}

	useEffect(() => { reload() }, [station_id])

		async function handleAddPlatform(e) {
		e.preventDefault()
			const body = { _id: platformId, length_m: Number(platformLength), electrified: Boolean(platformElectrified) }
			await post(`/api/stations/${encodeURIComponent(station_id)}/platforms`, body)
			setPlatformId('')
			setPlatformLength('')
			setPlatformElectrified(false)
		await reload()
	}

	return (
		<div>
			<button onClick={onBack}>Back</button>
					<h2>Station — {station_id}</h2>
			{loading && <p>Loading...</p>}
			{error && <p style={{ color: 'red' }}>{String(error)}</p>}
			{station && (
				<div style={{ display: 'grid', gap: 8, maxWidth: 500 }}>
							<div><strong>Name:</strong> {station.name}</div>
							<div><strong>Total Platforms:</strong> {station.total_platforms ?? (station.platforms?.length ?? '-')}</div>
							<div><strong>Platforms:</strong></div>
							<table border="1" cellPadding="6" style={{ width: '100%', borderCollapse: 'collapse' }}>
								<thead>
									<tr>
										<th>Platform ID</th>
										<th>Length (m)</th>
										<th>Electrified</th>
									</tr>
								</thead>
								<tbody>
									{(station.platforms || []).map((p, idx) => (
										<tr key={p._id || idx}>
											<td>{p._id}</td>
											<td>{p.length_m}</td>
											<td>{p.electrified ? 'Yes' : 'No'}</td>
										</tr>
									))}
								</tbody>
							</table>
					<form onSubmit={handleAddPlatform} style={{ display: 'grid', gap: 6, marginTop: 8 }}>
						<h3>Add Platform</h3>
								<input placeholder="Platform ID (e.g., S1P1)" value={platformId} onChange={e => setPlatformId(e.target.value)} required />
								<input type="number" placeholder="Length (m)" value={platformLength} onChange={e => setPlatformLength(e.target.value)} required />
								<label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
									<input type="checkbox" checked={platformElectrified} onChange={e => setPlatformElectrified(e.target.checked)} /> Electrified
								</label>
								<button type="submit">Add Platform</button>
					</form>
					<div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
								<button onClick={() => onEdit(station)}>Edit</button>
								<button onClick={() => onDelete(station.id)} style={{ color: 'white', background: '#c23', border: 0, padding: '6px 10px' }}>Delete</button>
					</div>
				</div>
			)}
		</div>
	)
}

function StationEditor({ initial, onCancel, onSaved }) {
	const [form, setForm] = useState(
		initial || { id: '', name: '', total_platforms: 0 }
	)
	const isEdit = Boolean(initial)

	async function handleSubmit(e) {
		e.preventDefault()
			const body = {
				id: form.id,
				name: form.name,
				total_platforms: Number(form.total_platforms)
			}
			if (isEdit) {
				await put(`/api/stations/${encodeURIComponent(form.id)}`, body)
			} else {
				await post(`/api/stations/`, body)
			}
			onSaved(form.id)
	}

	function setField(k, v) { setForm(s => ({ ...s, [k]: v })) }

	return (
		<div>
					<h2>{isEdit ? 'Edit Station' : 'Create New Station'}</h2>
					<form onSubmit={handleSubmit} style={{ display: 'grid', gap: 8, maxWidth: 420 }}>
						<label>Station ID
							<input value={form.id} disabled={isEdit} onChange={e => setField('id', e.target.value)} required />
						</label>
						<label>Name
							<input value={form.name} onChange={e => setField('name', e.target.value)} required />
						</label>
						<label>Total Platforms
							<input type="number" value={form.total_platforms} onChange={e => setField('total_platforms', e.target.value)} required />
						</label>
						<div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
							<button type="submit">{isEdit ? 'Save' : 'Create'}</button>
							<button type="button" onClick={onCancel}>Cancel</button>
						</div>
					</form>
		</div>
	)
}

export default function StationsPage() {
	const [view, setView] = useState('list') // list | details | editor
	const [selected, setSelected] = useState(null)
	const [editInit, setEditInit] = useState(null)

		async function handleDelete(station_id) {
			if (!confirm(`Delete station ${station_id}?`)) return
			await del(`/api/stations/${encodeURIComponent(station_id)}`)
		setView('list')
	}

	if (view === 'list') {
		return (
			<StationList
				onSelect={(id) => { setSelected(id); setView('details') }}
				onCreate={() => { setEditInit(null); setView('editor') }}
			/>
		)
	}
	if (view === 'details') {
		return (
			<StationDetails
				station_id={selected}
				onBack={() => setView('list')}
				onEdit={(station) => { setEditInit(station); setView('editor') }}
				onDelete={handleDelete}
			/>
		)
	}
	if (view === 'editor') {
		return (
			<StationEditor
				initial={editInit}
				onCancel={() => setView('list')}
				onSaved={(id) => { setSelected(id); setView('details') }}
			/>
		)
	}
	return null
}

