# Sip, for AI agents

Sip sells AI per token. People put XLM in a Soroban contract and make API keys with a spending limit. The server answers OpenAI-style requests and charges the contract. It is public at https://sipx.pages.dev/v1. See [README.md](README.md) for what it is, what is real, and how to run it.

## Commands

| Command | What it does | Needs |
|---|---|---|
| `npm install` | Install | Node 22.13 or newer |
| `npm run demo` | Everything: new contract, server, real testnet payments, dashboard on http://localhost:4280/app | nothing |
| `npm run demo -- --check` | The same, but stops after the checks | nothing |
| `npm test` | Unit tests | nothing |
| `node cli/sip.js --help` | The command line. Add `--json` for JSON | nothing |
| `npm run dev` | Site and dashboard on http://localhost:4180 | nothing |
| `npm run build` | Build the site | nothing |
| `cd contract && cargo test` | Contract tests | Rust |
| `npm run server` | AI server on http://127.0.0.1:4181 | `.env`, your own contract |
| `npm run try` | Deposit, key, AI answer, limit and withdrawal, for real on testnet. About 8 minutes | nothing |
| `npm run desktop` | Desktop app | OpenCode |

Settings are listed in `.env.example`. Never commit `.env`.

## Where things are

- `server/demo.js`: the demo. `practice-ai.js` stands in for the AI, and says so.
- `cli/sip.js`: the `sip` command.
- `public/docs/*.md`: the docs. `src/read.jsx` shows them at `/docs`, and the checks at `/proof`.
- `contract/src/lib.rs`: the money. `deposit`, `withdraw`, `set_key`, `charge`, `free`.
- `server/core.js`: requests, reserving, charging. `index.js` runs it on a computer, `cloud.js` on Cloudflare. `store.js` is the database. `bill.js` is the token price. `wallet.js` pays x402. `safe-fetch.js` stops agents from reaching private addresses. `picture.js` is a demo API that sells AI pictures with x402.
- `src/chain.js`: every contract call, used by both the site and the server.
- `functions/`: what Cloudflare runs. `api/` is Google accounts, the rest only points to `server/`.

## Rules for changes

- Money is whole stroops (1 XLM = 10,000,000): BigInt for the contract, whole Numbers in the server's database. Round prices up and never keep fractions.
- Every spend sets the most it could cost aside first, then charges the real cost.
- Plain words in the interface. Short files, few comments, one small test for logic that matters.
