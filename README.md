# Zora Online Shopping

Full-stack e-commerce application for Rwanda, neatly split into independent `frontend` and `backend` folders.

## Architecture

- **`frontend/`**: Next.js 14 client application (React 18, Tailwind/Vanilla CSS, Lucide Icons, Chart.js) running on port `3000`.
- **`backend/`**: Standalone Express & TypeScript REST API (PostgreSQL/Neon integration, session management, file uploads) running on port `5000`.

## Quick Start

### 1. Install All Dependencies

```bash
npm install
```
*(Installs dependencies across both root, frontend, and backend workspaces).*

### 2. Configure Environment Variables

**Backend (`backend/.env`):**
```bash
cd backend
cp .env.example .env
```
Add your Neon PostgreSQL connection string to `DATABASE_URL` (optional; falls back to local JSON data if unset).

**Frontend (`frontend/.env.local`):**
```bash
cd frontend
cp .env.example .env.local
```
Points to `BACKEND_URL=http://localhost:5000`.

### 3. Run Locally

You can run both services together from the root, or run each independently:

**Run Both Concurrently (Recommended):**
```bash
npm run dev
```

**Run Separately:**
- Backend only: `npm run dev:backend` (or `cd backend && npm run dev`)
- Frontend only: `npm run dev:frontend` (or `cd frontend && npm run dev`)

## Accessing the Apps

- **Storefront (Frontend)**: [http://localhost:3000](http://localhost:3000)
- **API Server (Backend)**: [http://localhost:5000](http://localhost:5000)
- **API Health Check**: [http://localhost:5000/health](http://localhost:5000/health)
