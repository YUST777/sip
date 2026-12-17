// XLM has 7 decimals. Amounts are whole numbers of the smallest unit, never floats.
export const UNIT = 10_000_000n

/** Keeps only what can be part of an amount, while someone is typing. */
export function tidy(text) {
  const [whole, ...rest] = text.replace(/,/g, '.').replace(/[^\d.]/g, '').split('.')
  const left = whole.replace(/^0+(?=\d)/, '').slice(0, 9)
  return rest.length ? (left || '0') + '.' + rest.join('').slice(0, 7) : left
}
/** "12.5" to 125000000n. Null when it isn't an amount above zero. */
export function parse(text) {
  const m = /^(\d{1,9})(?:\.(\d{0,7}))?$/.exec(text)
  const n = m && BigInt(m[1]) * UNIT + BigInt((m[2] ?? '').padEnd(7, '0'))
  return n > 0n ? n : null
}
/** 125000000n to "12.5". `places` cuts the decimals, without rounding up. */
export function format(n, places = 7) {
  const cents = String(n % UNIT).padStart(7, '0').slice(0, places).replace(/0+$/, '')
  return (n / UNIT).toLocaleString('en-US') + (cents && '.' + cents)
}
