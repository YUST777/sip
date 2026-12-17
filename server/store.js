// Every question the server asks its database. `db` is { all(sql, ...values), batch([[sql, ...values]]) }, from Cloudflare or from a file.
const now = () => Date.now(), day = () => new Date().toISOString().slice(0, 10)

export const makeStore = db => ({
  /** Remembers a key. `spent` is what the contract says. If another Sip server charged it too, that counts here as well. */
  see: async (id, owner, spent) => (await db.all(`insert into keys (id, owner, used, settled, trying) values (?1, ?2, ?3, ?3, ?3)
    on conflict (id) do update set used = used + max(0, ?3 - max(settled, trying)), settled = max(settled, ?3) returning used`, id, owner, spent))[0].used,
  /** What a person used that isn't on Stellar yet, and what is set aside for them. */
  owed: async owner => (await db.all(`select coalesce((select sum(used - settled) from keys where owner = ?1), 0) + coalesce((select sum(amount) from holds where owner = ?1 and (until > ?2 or proof is not null)), 0) n`, owner, now()))[0].n,
  held: async key => (await db.all('select coalesce(sum(amount), 0) n from holds where key = ?1 and (until > ?2 or proof is not null)', key, now()))[0].n,

  /** Sets money aside, or returns nothing if it isn't there. One statement, so two requests can't both get the last of it. */
  hold: async h => (await db.all(`insert into holds (key, owner, amount, dollars, until, what) select ?1, ?2, ?3, ?4, ?5, ?6
    where ?3 <= ?7 - (select used from keys where id = ?1) - (select coalesce(sum(amount), 0) from holds where key = ?1 and (until > ?9 or proof is not null))
      and ?3 <= ?8 - (select sum(used - settled) from keys where owner = ?2) - (select coalesce(sum(amount), 0) from holds where owner = ?2 and (until > ?9 or proof is not null))
    returning id`, h.key, h.owner, h.amount, h.dollars, now() + h.ms, h.what, h.limit, h.balance, now()))[0]?.id,
  /** What the AI cost us today, in dollars: all of it, and for one person. */
  today: async owner => (await db.all(`select coalesce(sum(dollars), 0) everyone, coalesce(sum(case when owner = ?1 then dollars end), 0) mine from
    (select owner, dollars from usage where at >= ?2 union all select owner, dollars from holds where until > ?3)`, owner, day(), now()))[0],
  release: id => db.all('delete from holds where id = ?1', id),
  signed: (id, proof, last) => db.all('update holds set proof = ?2, last = ?3 where id = ?1', id, proof, last),
  unsure: () => db.all('select * from holds where proof is not null'),
  /** Turns money that was set aside into use. Doing it twice for the same hold counts once. */
  spend: (hold, u) => db.batch([
    ['update keys set used = used + ?2 where id = ?1 and exists (select 1 from holds where id = ?3)', u.key, u.cost, hold],
    ['insert into usage (at, key, owner, model, read, cached, written, cost, dollars) select ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9 where exists (select 1 from holds where id = ?10)', new Date().toISOString(), u.key, u.owner, u.model, u.read ?? 0, u.cached ?? 0, u.written ?? 0, u.cost, u.dollars ?? 0, hold],
    ['delete from holds where id = ?1', hold],
  ]),

  /** Keys that owe something, with the tokens it was for. */
  due: () => db.all(`select k.id, k.used, k.settled, coalesce(sum(u.read), 0) read, coalesce(sum(u.written), 0) written, coalesce(max(u.id), 0) last
    from keys k left join usage u on u.key = k.id and u.tx is null where k.used > k.settled and k.wait < ?1 group by k.id limit 20`, now()),
  trying: (id, total) => db.all('update keys set trying = ?2 where id = ?1', id, total),
  settled: (k, tx) => db.batch([['update keys set settled = max(settled, ?2) where id = ?1', k.id, k.used], ['update usage set tx = ?3 where key = ?1 and id <= ?2 and tx is null', k.id, k.last, tx]]),
  wait: (id, ms) => db.all('update keys set wait = ?2 where id = ?1', id, now() + ms),

  /** One server account can only send one transaction at a time. */
  lock: async (name, who, ms) => (await db.all('insert into locks (name, who, until) values (?1, ?2, ?3) on conflict (name) do update set who = ?2, until = ?3 where until < ?4 or who = ?2 returning who', name, who, now() + ms, now())).length > 0,
  unlock: (name, who) => db.all('delete from locks where name = ?1 and who = ?2', name, who),

  /** One person's last 14 days and last 50 requests. */
  async usageOf(owner) {
    const [days, rows] = await Promise.all([
      db.all(`select substr(at, 1, 10) day, cast(sum(cost) as text) cost, count(*) requests from usage where owner = ?1 and at >= date('now', '-13 days') group by 1 order by 1`, owner),
      db.all('select at, key, model, read, written, cast(cost as text) cost, tx from usage where owner = ?1 order by at desc, id desc limit 50', owner),
    ])
    return { days, rows }
  },
})
