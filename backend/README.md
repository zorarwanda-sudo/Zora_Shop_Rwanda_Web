# Zora Shop Backend (Standalone Express & PostgreSQL)

Standalone REST API backend for Zora Shop Rwanda, powered by Express, TypeScript, and Neon PostgreSQL. It can run and deploy without the website folder, making it suitable for both the Next.js site and a mobile app.

## Features
- **RESTful Endpoints**: Dedicated routes for `/api/auth`, `/api/products`, `/api/categories`, `/api/orders`, `/api/coupons`, `/api/delivery-methods`, `/api/riders`, `/api/locations`, `/api/wishlist`, `/api/notifications`, `/api/upload`, and `/api/admin`.
- **Authentication**: Session cookie management and password hashing with `bcryptjs`.
- **Database Access**: Neon PostgreSQL pool with query helpers. A `DATABASE_URL` connection string is required; this API does not use a local database fallback.
- **Uploads**: Multer disk storage for product image uploads.

## API clients

- **Web frontend**: use the root-relative `/api/*` and `/uploads/*` URLs. `frontend/next.config.mjs` proxies them to this service.
- **Mobile app**: call the API directly, for example `https://api.example.com/api/products`, and use the returned `/uploads/...` paths with the same API host.

For production browser clients, set `FRONTEND_URL` to a comma-separated list of permitted website origins. Native mobile clients do not send an `Origin` header and are supported directly.

## Running Backend Independently

```bash
cd backend
npm install
npm run dev
```

The server runs by default at `http://localhost:5000`.

## Database migration helper

`backend/scripts/convert_to_postgres.js` converts the included legacy MySQL dump into a PostgreSQL setup file. Run it from this folder with:

```bash
npm run db:convert
```

It writes `data/postgres_setup.sql`. Review that generated SQL before running it in Neon.

## Configuration

Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Set `DATABASE_URL` to your Neon PostgreSQL connection string.
