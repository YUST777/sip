-- What the server remembers. SQLite, on Cloudflare (D1) or in a file. Amounts are in stroops: 1 XLM is 10000000.
-- used: everything a key ever cost. settled: what the contract already took. trying: the total of the last charge we sent.
create table if not exists keys (id text primary key, owner text not null, used integer not null, settled integer not null, trying integer not null default 0, wait integer not null default 0);
create index if not exists keys_owner on keys (owner);
-- Money set aside for a request that is still running. An x402 payment also has a proof, so we can ask Stellar later if it was used.
create table if not exists holds (id integer primary key, key text not null, owner text not null, amount integer not null, dollars real not null, until integer not null, what text not null, proof text, last integer);
create table if not exists usage (
  id integer primary key, at text not null, key text not null, owner text not null, model text not null,
  read integer not null, cached integer not null, written integer not null, cost integer not null check (cost >= 0), dollars real not null default 0, tx text
);
create index if not exists usage_owner on usage (owner, at desc);
create index if not exists usage_day on usage (at);
create index if not exists usage_due on usage (key) where tx is null;
create table if not exists locks (name text primary key, who text not null, until integer not null);
-- The demo picture API (server/picture.js), not Sip: what it drew, for a day.
create table if not exists pictures (id text primary key, type text not null, bytes blob not null, at integer not null);
create index if not exists pictures_at on pictures (at);
