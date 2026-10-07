# Zora Online Shopping

Zora is a Next.js storefront and store-management application for Rwanda. The
storefront design and responsive mobile navigation live in `frontend/src/app`
and `frontend/src/components`. Server-side data access and PostgreSQL
integration live in `backend`; the Next.js API route handlers in
`frontend/src/app/api` use those modules.

## Run locally

1. Install dependencies with `npm install`.
2. Copy `frontend/.env.example` to `frontend/.env.local`.
3. Add your Neon connection string as `DATABASE_URL` in `frontend/.env.local`.
4. Run `backend/schema.sql` in the Neon SQL Editor to create the app's tables.
5. Start the app with `npm run dev`.

Use `/api/admin/db-status` to check the database connection. If `DATABASE_URL`
is not configured, the app uses its local JSON demo data; once a PostgreSQL
connection is configured, database failures are returned instead of silently
switching writes to the local file. See [backend/README.md](./backend/README.md)
for the backend layout and Neon setup notes.

Never commit `frontend/.env.local` or share your Neon connection string; it
contains database credentials. The schema creates empty tables; it does not
import customer or order data from the supplied MySQL dump.
