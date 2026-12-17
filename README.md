![Sip: pay for AI per token. The dashboard with a balance, and the app asking before it pays](docs/banner.webp)

**Pay for AI per token, with XLM on Stellar.** Put some in, get a key with a hard limit, use it in your coding agent. Take back what's left.

[Open Sip](https://sipx.pages.dev) · [Download for Linux](https://github.com/YUST777/sip/releases/latest/download/sip-linux.AppImage) · [Download for Windows](https://github.com/YUST777/sip/releases/latest/download/sip-windows.exe) · [Contract](https://stellar.expert/explorer/testnet/contract/CAUEKHQKW6JCQZNHZ2A3ZSLS73ZKEEJLAUBVOC76I66OECTQBXD5HGGX)

Made for the Stellar Hacks: Full Orbit hackathon. It runs on testnet, so all money here is test money.

---

## A look around

![The Sip website: Pay for AI per token](docs/screenshots/hero.webp)

| | |
|---|---|
| ![Sip's sign-in page with one Google button](docs/screenshots/signin.webp)<br>**Sign in.** Google first. Your wallet comes with your account. | ![Overview page: a 9.93 XLM balance and a chart of what was spent](docs/screenshots/overview.webp)<br>**Overview.** What you have left, and what you spent. |
| ![Popup to pay 25 XLM into Sip](docs/screenshots/add.webp)<br>**Add XLM.** Goes into the contract. Only your wallet can take it out. | ![New key popup with a key drawn in pixels](docs/screenshots/made.webp)<br>**New key.** Every key gets its own pixel key. You see the secret once. |
| ![List of API keys, each with a bar of how much it used](docs/screenshots/keys.webp)<br>**Limits.** Each key stops at its own limit. The contract makes sure. | ![Usage table with model, tokens and cost for each request](docs/screenshots/usage.webp)<br>**Usage.** Every request, its tokens and its price. |
| ![The desktop app asking to continue with Google](docs/screenshots/app-signin.webp)<br>**The desktop app.** Sign in with Google here too. | ![Browser page with a code to compare and a spending limit](docs/screenshots/approve.webp)<br>**Say yes once.** Same code in the app and the browser. You pick the limit. |
| ![The app asks before changing weather.js and shows the change](docs/screenshots/app-edit.webp)<br>**It asks first.** You see the change before it touches your file. | ![The finished edit with its cost under the answer](docs/screenshots/app-edited.webp)<br>**Then it works.** The time and the cost are under every answer. |
| ![A blue card asks to pay an API, up to 0.12 USDC](docs/screenshots/app-pay.webp)<br>**It asks before it pays.** An API wants money? You decide. | ![The API was paid 0.01 USDC and answered with the weather in Cairo](docs/screenshots/app-paid.webp)<br>**Paid.** One real x402 payment on Stellar testnet, and the weather is in the chat. |
| ![A chat in Arabic, written from right to left](docs/screenshots/app-arabic.webp)<br>**Any language.** Arabic, Hebrew and others read from right to left. | ![Payments page with the Sip balance, the wallet and the history](docs/screenshots/payments.webp)<br>**Take it back.** Withdraw what you didn't use, whenever you want. |

![Sip on a phone: the website, the balance and the keys](docs/screenshots/phones.webp)

*On a phone: the site, your balance, your keys.*

## Why

- **No monthly plan.** A question costs a fraction of a cent, so you pay a fraction of a cent.
- **A limit that holds.** It lives in the contract, not in a setting. An agent that goes wild stops at the limit.
- **Your wallet holds the way out.** Only it can withdraw. The server can only charge a key, and never past its limit.
- **Agents can buy things.** Sip pays APIs that ask for money with [x402](https://www.x402.org), and it asks you first.

## How it works

```mermaid
flowchart LR
  You -- put in XLM --> Contract[Sip contract]
  You -- paste a key --> Agent[Your AI agent]
  Agent -- asks --> Server[Sip server]
  Server -- tokens --> AI
  Server -- x402 --> API[Paid APIs]
  Server -- charges what it cost --> Contract
  Contract -- the rest --> You
```

1. `deposit` puts your XLM in the contract. Only your wallet can withdraw it.
2. `set_key` makes a key with a limit. The chain only sees the key's SHA-256 hash.
3. You send requests with the key. The Sip server counts the tokens and calls `charge`, and the contract refuses anything above the limit.
4. Turn the key off and `withdraw` the rest.

### Use it in

| | |
|---|---|
| **The Sip app** | Sign in with Google and open a folder |
| **OpenCode** | Copy `opencode.json` from the dashboard's Setup page |
| **Claude Code** | Add Sip as an MCP server with one command from the Setup page |
| **Anything OpenAI-style** | Your server's `/v1` address and a Sip key |

### Agents that pay

As an MCP server, Sip gives agents a tool called `sip_pay_api`. It swaps XLM for USDC on Stellar's exchange, pays the API with x402, and charges your key in XLM. In the screenshots above it bought the weather in Cairo for 0.01 USDC.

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

## Built with

- [Soroban](https://developers.stellar.org/docs/build/smart-contracts/overview): the contract, in Rust.
- [x402](https://www.x402.org) and [MCP](https://modelcontextprotocol.io): how agents pay and what they can call.
- [React](https://react.dev), [TanStack](https://tanstack.com) and [Vite](https://vite.dev): the site and the dashboard, on Cloudflare Pages.
- [Electron](https://www.electronjs.org), [OpenCode](https://opencode.ai) and Vercel's [AI SDK](https://ai-sdk.dev): the desktop app.

## Project layout

```
contract/    the Soroban contract
server/      pay per token, the MCP server, x402 payments
src/         the site and the dashboard
functions/   Google accounts, on Cloudflare
desktop/     the desktop app
docs/        the pictures on this page
```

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

## License

[MIT](LICENSE). OpenCode is a separate project and isn't included.
