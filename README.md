# Zora Online Shopping

Full-stack e-commerce application for Rwanda, organized as two **standalone** apps (`frontend/` and `backend/`) with independent dependencies.

## Architecture

- **`frontend/`**: Standalone Next.js client application (React 18, Lucide Icons, Chart.js) running on port `3000`.
- **`backend/`**: Standalone Express & TypeScript REST API (PostgreSQL/Neon, sessions, file uploads) running on port `5000`.

## Quick Start

### 1. Backend (`backend/`)

```bash
cd backend
npm install
cp .env.example .env
# Add your PostgreSQL DATABASE_URL in backend/.env
npm run dev
```

API runs on [http://localhost:5000](http://localhost:5000) (health check: `/health`).

To regenerate the PostgreSQL schema/seed from `backend/database-new.sql`:

```bash
cd backend
npm run db:convert
```

### 2. Frontend (`frontend/`)

Open a second terminal:

```bash
cd frontend
npm install
cp .env.example .env.local
# Points BACKEND_URL to http://localhost:5000
npm run dev
```

Storefront runs on [http://localhost:3000](http://localhost:3000).

## Build

```bash
cd backend && npm run build
cd frontend && npm run build
```
