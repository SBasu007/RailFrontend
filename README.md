# RailFrontend — Station Administration

This renderer includes a Station Administration section with CRUD and platform management wired to your backend API.

## Features

- Station directory with search by name and pagination (GET `/api/stations/?skip=0&limit=10&name=...`).
- Station details showing full info (GET `/api/stations/{station_id}`).
- Create new station (POST `/api/stations/`).
- Update station (PUT `/api/stations/{station_id}`).
- Delete station (DELETE `/api/stations/{station_id}`).
- Add platform to station (POST `/api/stations/{station_id}/platforms`).

Open the sidebar and click "Station Administration" to use these features.

## Configure API base URL

Set the backend base URL in `.env`:

```
VITE_API_BASE=http://127.0.0.1:8010
```

## Run (dev)

The project uses Vite and Electron. Two options:

1) Renderer only (Vite): useful for quick UI dev

```
npm run dev:renderer
```

If port 5174 is in use, stop the other process or change `server.port` in `vite.config.js`.

2) Full Electron dev:

```
npm start
```

This runs Vite first, then launches Electron when `http://localhost:5174` is ready.

## Build

```
npm run build
```

Outputs static assets in `dist/`.
