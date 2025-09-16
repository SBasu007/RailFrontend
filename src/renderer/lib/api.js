export const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8010'

export async function api(path, options = {}) {
	const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
	const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
	if (!res.ok) {
		const text = await res.text()
		throw new Error(`${res.status} ${res.statusText}: ${text}`)
	}
	if (res.status === 204) return null
	const ct = res.headers.get('content-type') || ''
	if (ct.includes('application/json')) return res.json()
	return res.text()
}

export const get = (path) => api(path)
export const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body) })
export const put = (path, body) => api(path, { method: 'PUT', body: JSON.stringify(body) })
export const del = (path) => api(path, { method: 'DELETE' })
