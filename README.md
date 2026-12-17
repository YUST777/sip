# Sip

Pay for AI per token, with XLM on Stellar.

Put XLM into a contract, make an API key with a hard limit, and use it in OpenCode, Claude Code or the Sip desktop app. Every answer costs only the tokens it used. Take back what's left whenever you want.

- **Site:** https://sipx.pages.dev
- **Desktop app:** [Linux and Windows](https://github.com/YUST777/sip/releases/latest)
- Made for the Stellar Hacks: Full Orbit hackathon.

## How it works

1. `deposit` puts your XLM in the contract. Only your wallet can withdraw it.
2. `set_key` makes a key with a limit. The chain only sees the key's SHA-256 hash.
3. You send requests with the key. The Sip server counts the tokens and calls `charge`, and the contract refuses anything above the limit.
4. Turn the key off and `withdraw` the rest.

Agents can also use Sip as an MCP server. Its `sip_pay_api` tool buys from APIs that ask for payment with [x402](https://www.x402.org): Sip swaps XLM for USDC on Stellar's exchange, pays the API, and charges your key in XLM.

## On Stellar (testnet)

| | |
|---|---|
| Contract | [`CAUEKHQKW6JCQZNHZ2A3ZSLS73ZKEEJLAUBVOC76I66OECTQBXD5HGGX`](https://stellar.expert/explorer/testnet/contract/CAUEKHQKW6JCQZNHZ2A3ZSLS73ZKEEJLAUBVOC76I66OECTQBXD5HGGX) |
| A charge for AI | [`4a7d48aa…79bc6`](https://stellar.expert/explorer/testnet/tx/4a7d48aab6e4dfbcbfbb4ce79cb403abbea37dbcb832897c9b768da8c0979bc6) |
| A charge with an x402 purchase in it | [`94060f10…e679d`](https://stellar.expert/explorer/testnet/tx/94060f10887e62b7b2801e8177d66dd41416a44037fd6ff072442d0a176e679d) |

## What is real, and what isn't yet

Real: the contract, the deposits, charges and withdrawals, the AI answers, the x402 payments and the desktop app.

Not yet:

- **Test money only.** Nothing runs on mainnet.
- **The AI server isn't public.** The site works for wallets and keys, but AI answers need a server on your own computer.
- **You trust the server's token count.** The contract stops it from going over your limit, not from counting wrong below it.
- **The weather shop** (`server/shop.js`) is our own demo seller. Its weather is real, and it uses the public x402.org facilitator.
- **The app in the page** on the site is a demo. It uses the app's real parts with made-up answers, and nothing is paid.
- **Test wallets are kept for you.** You sign in with Google, and the account gets one wallet. If Sip makes it, we keep its secret, encrypted, so it opens on any computer. That is only OK for test money. With Freighter, you hold it yourself.
- **Prices** in `src/prices.js` are drafts.
- **The Windows app** is built and opened by GitHub Actions. Nobody has used it on a real Windows computer yet.

## Run it

You need Node 24. The site and dashboard alone:

```bash
npm install
npm run dev
```

That opens on http://localhost:4180 and uses our contract on testnet. The dashboard asks for Google first, then makes or connects your wallet. Accounts come from the live site. To run your own, put your Google Client ID and database in `wrangler.toml`, run `functions/accounts.sql` on it, and set `SIP_ACCOUNTS`. Google also needs `http://localhost:4180` in that Client ID's allowed origins.

### Your own server

Our contract only lets our server charge keys, so your server needs its own contract. You need [Rust and the Stellar CLI](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup).

```bash
stellar keys generate sip-server --network testnet --fund
```

```bash
cd contract && stellar contract build
```

```bash
stellar contract deploy --wasm target/wasm32v1-none/release/sip.wasm --source sip-server --network testnet -- --token CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC --server sip-server
```

Put the new address in `CONTRACT` in `src/chain.js`. Then copy `.env.example` to `.env` and fill in the server's secret and an AI key. The server and the site each run in their own terminal:

```bash
node --env-file=.env server/index.js
```

### The desktop app

It needs [OpenCode](https://opencode.ai) and a running server. It keeps its own OpenCode settings and doesn't touch yours. **Continue with Google** opens the site in your browser. The app makes its own key, and the site only gets the key's hash for you to approve. You can also paste a key.

```bash
npm run desktop
```

`npm run pack` builds the installer for the system you are on.

## Tests

```bash
npm test
```

```bash
cd contract && cargo test
```

With the server running, `npm run try` does everything once for real on testnet: deposit, key, AI answer, limit, withdrawal. `npm run try:x402` also buys from the weather shop (`npm run shop`).

## What is where

| Folder | |
|---|---|
| `contract/` | The Soroban contract |
| `server/` | Pay per token, the MCP server, x402 payments |
| `src/` | The site and the dashboard |
| `functions/` | Google accounts, on Cloudflare |
| `desktop/` | The desktop app: Electron around OpenCode, with Vercel's AI SDK for the chat |

## License

MIT. OpenCode is a separate project and isn't included.
