# Backend

Server-side database and data-access code for Zora lives in this folder:

- `postgres.ts` manages the PostgreSQL connection pool used with Neon.
- `postgres-db.ts` contains PostgreSQL queries.
- `auth.ts` hashes and verifies passwords stored for staff accounts.
- `db.ts` contains the store data-access functions used by API routes.
- `cache.ts` contains server-side response caching.

Next.js route handlers remain in `frontend/src/app/api` as the HTTP boundary
and import the backend modules using `@backend/*`. Do not import these modules
into browser/client components.

## Connect Neon

1. Copy `frontend/.env.example` to `frontend/.env.local`.
2. In Neon, copy the connection string for your database (the pooled connection
   string is suitable for this `pg` connection pool).
3. Put it in `frontend/.env.local` as `DATABASE_URL`, preserving
   `sslmode=require`.
4. Run `backend/schema.sql` in the Neon SQL Editor to create the app's tables.
5. Restart the Next.js development server and check `/api/admin/db-status`.

Keep `frontend/.env.local` private and never commit your Neon credentials.
Without a configured `DATABASE_URL`, local development uses the existing JSON
demo data. `schema.sql` creates an empty PostgreSQL schema and does not import
the records or customer details from the supplied MySQL dump.
