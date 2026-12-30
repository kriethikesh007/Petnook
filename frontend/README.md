# Petnook Frontend

React + Vite frontend for the Petnook pet adoption, rehoming, and marketplace app.

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

By default, the Vite dev server proxies `/api` and `/uploads` to `http://localhost:4000` (override with `VITE_PROXY_TARGET`). For production builds, set `VITE_API_BASE_URL` if the API is hosted on a different origin.

## Scripts

- `npm run dev` — start the Vite development server
- `npm run build` — build the production bundle into `dist/`
- `npm run lint` — run ESLint
- `npm run preview` — preview the production build locally
