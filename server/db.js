// Remembers every AI request, so a restart loses no charges and people can see what they used. Postgres (Supabase).
import { existsSync, readFileSync } from 'node:fs'
import pg from 'pg'

const { PGHOST, pass } = process.env
const LOCAL = ['127.0.0.1', 'localhost'].includes(PGHOST)
const CA = new URL('./supabase-ca.crt', import.meta.url) // Supabase signs its own certificates. Get this file in Database settings > SSL.

const READY = PGHOST && (LOCAL || existsSync(CA)) // never send the password to a server we can't check
if (PGHOST && !READY) console.log('Database is off: server/supabase-ca.crt is missing. Get it in Supabase, Database settings, SSL.')

/** Without a database the server still works, it just doesn't remember. */
export const db = READY ? new pg.Pool({ password: pass, max: 5, connectionTimeoutMillis: 10_000, ssl: LOCAL ? false : { ca: readFileSync(CA) } }) : null
db?.on('error', e => console.error('database:', e.message))

// Its own schema, because Supabase opens "public" to the internet.
export const setup = () => db?.query(`
  create schema if not exists sip;
  create table if not exists sip.usage (
    id bigint generated always as identity primary key,
    at timestamptz not null default now(),
    key text not null, owner text not null, model text not null,
    read integer not null, cached integer not null, written integer not null,
    cost bigint not null check (cost >= 0)
  );
  create index if not exists usage_owner on sip.usage (owner, at desc);
  create index if not exists usage_key on sip.usage (key);`)

export const save = u => db?.query('insert into sip.usage (key, owner, model, read, cached, written, cost) values ($1, $2, $3, $4, $5, $6, $7)', [u.key, u.owner, u.model, u.read, u.cached, u.written, u.cost])

/** Everything a key ever used, in the smallest unit of XLM. */
export const totalOf = async key => db ? BigInt((await db.query('select coalesce(sum(cost), 0)::text total from sip.usage where key = $1', [key])).rows[0].total) : 0n

/** Keys used in the last week. They may still owe something from before a restart. */
export const recentKeys = async () => db ? (await db.query(`select distinct key from sip.usage where at > now() - interval '7 days'`)).rows.map(r => r.key) : []

/** The last 14 days and the last 50 requests of one person. */
export async function usageOf(owner) {
  const [days, rows] = await Promise.all([
    db.query(`select to_char(at at time zone 'utc', 'YYYY-MM-DD') as day, sum(cost)::text cost, count(*)::int requests from sip.usage
      where owner = $1 and at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc' - interval '13 days' group by 1 order by 1`, [owner]),
    db.query('select at, key, model, read, written, cost from sip.usage where owner = $1 order by at desc limit 50', [owner]),
  ])
  return { days: days.rows, rows: rows.rows }
}
