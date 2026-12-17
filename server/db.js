// Remembers every AI request, so a restart loses no charges and people can see what they used. Postgres (Supabase), or a file on this computer.
import { chmodSync, existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const { PGHOST, PGPASSWORD, pass } = process.env
const LOCAL = ['127.0.0.1', 'localhost'].includes(PGHOST)
const CA = new URL('./supabase-ca.crt', import.meta.url) // Supabase signs its own certificates. Get this file in Database settings > SSL.

const READY = PGHOST && (LOCAL || existsSync(CA)) // never send the password to a server we can't check
if (PGHOST && !READY) console.log('Supabase is off: server/supabase-ca.crt is missing. Get it in Supabase, Database settings, SSL.')

export const { name, setup, save, totalOf, recentKeys, usageOf } = READY ? postgres() : await file(process.env.SIP_USAGE_FILE ?? fileURLToPath(new URL('./usage.db', import.meta.url)))

// save: one request. totalOf: everything a key ever used, in the smallest unit of XLM.
// recentKeys: used in the last week, so they may still owe something from before a restart. usageOf: one person's last 14 days and last 50 requests.
function postgres() {
  const db = new pg.Pool({ password: PGPASSWORD || pass, max: 5, connectionTimeoutMillis: 10_000, ssl: LOCAL ? false : { ca: readFileSync(CA) } })
  db.on('error', e => console.error('database:', e.message))
  return {
    name: 'Supabase',
    // Its own schema, because Supabase opens "public" to the internet.
    setup: () => db.query(`
      create schema if not exists sip;
      create table if not exists sip.usage (
        id bigint generated always as identity primary key,
        at timestamptz not null default now(),
        key text not null, owner text not null, model text not null,
        read integer not null, cached integer not null, written integer not null,
        cost bigint not null check (cost >= 0)
      );
      create index if not exists usage_owner on sip.usage (owner, at desc);
      create index if not exists usage_key on sip.usage (key);`),
    save: u => db.query('insert into sip.usage (key, owner, model, read, cached, written, cost) values ($1, $2, $3, $4, $5, $6, $7)', [u.key, u.owner, u.model, u.read, u.cached, u.written, u.cost]),
    totalOf: async key => BigInt((await db.query('select coalesce(sum(cost), 0)::text total from sip.usage where key = $1', [key])).rows[0].total),
    recentKeys: async () => (await db.query(`select distinct key from sip.usage where at > now() - interval '7 days'`)).rows.map(r => r.key),
    async usageOf(owner) {
      const [days, rows] = await Promise.all([
        db.query(`select to_char(at at time zone 'utc', 'YYYY-MM-DD') as day, sum(cost)::text cost, count(*)::int requests from sip.usage
          where owner = $1 and at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc' - interval '13 days' group by 1 order by 1`, [owner]),
        db.query('select at, key, model, read, written, cost from sip.usage where owner = $1 order by at desc limit 50', [owner]),
      ])
      return { days: days.rows, rows: rows.rows }
    },
  }
}

// shortcut: one file, for one server. Connect Postgres before running more than one.
async function file(path) {
  const { DatabaseSync } = await import('node:sqlite'), db = new DatabaseSync(path)
  if (path !== ':memory:') chmodSync(path, 0o600)
  db.exec(`
    create table if not exists usage (
      id integer primary key, at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ')),
      key text not null, owner text not null, model text not null,
      read integer not null, cached integer not null, written integer not null, cost integer not null check (cost >= 0)
    );
    create index if not exists usage_owner on usage (owner, at desc);
    create index if not exists usage_key on usage (key);`)
  return {
    name: 'a file on this computer', setup: async () => {},
    save: async u => db.prepare('insert into usage (key, owner, model, read, cached, written, cost) values (?, ?, ?, ?, ?, ?, ?)').run(u.key, u.owner, u.model, u.read, u.cached, u.written, u.cost),
    totalOf: async key => BigInt(db.prepare('select cast(coalesce(sum(cost), 0) as text) total from usage where key = ?').get(key).total),
    recentKeys: async () => db.prepare(`select distinct key from usage where at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')`).all().map(r => r.key),
    usageOf: async owner => ({
      days: db.prepare(`select substr(at, 1, 10) day, cast(sum(cost) as text) cost, count(*) requests from usage where owner = ? and at >= date('now', '-13 days') group by 1 order by 1`).all(owner),
      rows: db.prepare('select at, key, model, read, written, cast(cost as text) cost from usage where owner = ? order by at desc, id desc limit 50').all(owner),
    }),
  }
}
