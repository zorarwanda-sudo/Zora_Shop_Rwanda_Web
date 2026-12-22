const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

const sqlFile = path.join(__dirname, '..', 'data', 'postgres_setup.sql');

function splitSqlStatements(sql) {
  const statements = [];
  let current = '';
  let inSingleQuote = false;
  let inLineComment = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }

    if (!inSingleQuote && ch === '-' && next === '-') {
      inLineComment = true;
      i++;
      continue;
    }

    if (ch === "'") {
      current += ch;
      if (inSingleQuote && next === "'") {
        current += next;
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      continue;
    }

    if (!inSingleQuote && ch === ';') {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('ERROR: DATABASE_URL is missing. Add it to backend/.env first.');
    process.exit(1);
  }

  // Fail early with an actionable message instead of exposing a low-level DNS
  // error when an old example/project URL was left in .env.
  let databaseUrl;
  try {
    databaseUrl = new URL(connectionString);
  } catch {
    console.error('ERROR: DATABASE_URL is not a valid PostgreSQL connection URL.');
    console.error('Set it to the complete URL copied from your PostgreSQL provider.');
    process.exit(1);
  }

  if (!['postgres:', 'postgresql:'].includes(databaseUrl.protocol)) {
    console.error('ERROR: DATABASE_URL must use the postgres:// or postgresql:// scheme.');
    process.exit(1);
  }

  if (connectionString.includes('[YOUR-DATABASE-PASSWORD]')) {
    console.error('ERROR: Replace [YOUR-DATABASE-PASSWORD] in backend/.env with the real database password.');
    process.exit(1);
  }

  if (!fs.existsSync(sqlFile)) {
    console.error('ERROR: postgres_setup.sql not found at:', sqlFile);
    process.exit(1);
  }

  const sql = fs.readFileSync(sqlFile, 'utf8');
  const statements = splitSqlStatements(sql);
  const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

  const client = new Client({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  console.log(`Connecting to PostgreSQL and importing ${statements.length} statements...`);
  try {
    await client.connect();
  } catch (err) {
    console.error(`\nCould not connect to PostgreSQL at ${databaseUrl.hostname}.`);
    if (err.code === 'ENOTFOUND' || err.code === 'EAI_AGAIN') {
      console.error('The database hostname cannot be resolved. Copy a fresh DATABASE_URL from your provider dashboard and update backend/.env.');
    } else {
      console.error(`Connection error: ${err.message}`);
    }
    process.exitCode = 1;
    return;
  }

  try {
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      const preview = stmt.replace(/\s+/g, ' ').slice(0, 72);
      process.stdout.write(`[${i + 1}/${statements.length}] ${preview}...\n`);
      await client.query(stmt);
    }

    const res = await client.query(
      "SELECT COUNT(*)::int AS tables FROM information_schema.tables WHERE table_schema = 'public'"
    );
    console.log(`\nDone! Imported cleanly. Public tables in database: ${res.rows[0].tables}`);
  } catch (err) {
    console.error('\nImport failed:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
