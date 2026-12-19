![Sip: pay for AI per token. The dashboard with a balance, and the app asking before it pays](docs/banner.webp)

**Pay for AI per token, with XLM on Stellar.** Put some in, get a key with a hard limit, use it in your coding agent. Take back what's left.

[Open Sip](https://sipx.pages.dev) · [Watch the video](https://youtu.be/uh4jXErSjfg) · [Download for Linux](https://github.com/YUST777/sip/releases/latest/download/sip-linux.AppImage) · [Download for Windows](https://github.com/YUST777/sip/releases/latest/download/sip-windows.exe) · [Contract](https://stellar.expert/explorer/testnet/contract/CDXQHUETRFZOBWRXBBSKKHWIY2J3MFD45FLIMJVNMZ4IUKIRVXJ6E656) · [For AI agents](https://sipx.pages.dev/index.md)

Made for the Stellar Hacks: Full Orbit hackathon. It runs on testnet, so all money here is test money.

**In 30 seconds**

- **What:** AI API keys with a hard spending limit. A Soroban contract holds the money and enforces the limit, not our server.
- **Who:** developers with coding agents, and agents that need to pay for APIs.
- **Works today:** in Claude Code, OpenCode, our desktop app and the terminal, with 7 AI models and x402 payments.
- **Proof:** every charge is a transaction on Stellar testnet. You can try it in two minutes, with no account.

**Try it from a terminal,** with no account and real AI answers:

```bash
npx github:YUST777/sip wallet
npx github:YUST777/sip deposit 10
npx github:YUST777/sip key new me --limit 2
npx github:YUST777/sip ask "What is a smart contract, in one sentence?" --receipt
```

The last one prints the answer, its tokens, and the Stellar transaction that paid for it. Or run all of Sip on your own computer: `npm install && npm run demo`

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
| ![A chat in Arabic, written from right to left](docs/screenshots/app-arabic.webp)<br>**Any language.** Arabic, Hebrew and others read from right to left. | ![Payments page with the Sip balance, the wallet and the history](docs/screenshots/payments.webp)<br>**Take it back.** Withdraw what you didn't use, a few minutes after you turn your keys off. |

![Sip on a phone: the website, the balance and the keys](docs/screenshots/phones.webp)

*On a phone: the site, your balance, your keys.*

## Who it's for

![For people with agents, and agents that pay](docs/art/who.webp)

- **People who code with an AI a few times a week.** A $20 plan is too much for them, and most AI companies want a card.
- **People who let agents run alone.** They want a number the agent can't go past, even if it goes wild.
- **Agents that need paid APIs.** One key pays for the AI and for x402 APIs, so nobody gives an agent a wallet.

## Why not just use what exists

| | Prepaid AI credits | An agent with its own wallet | Sip |
|---|---|---|---|
| Get back what you didn't use | Often not, or you ask support | Yes | Yes, you withdraw it yourself |
| Who enforces the limit | The company | Nobody, or a smart account | The contract, for each key |
| Pays for AI tokens | Yes | Only if the AI takes x402 | Yes |
| Pays x402 APIs | No | Yes | Yes |
| What you still have to trust | Everything | The agent | The token count, below the limit |

## Why

![The contract holds the money and enforces the limit](docs/art/why.webp)

- **No monthly plan.** A question costs a fraction of a cent, so you pay a fraction of a cent.
- **A limit that holds.** It lives in the contract, not in a setting. An agent that goes wild stops at the limit.
- **Your wallet holds the way out.** Only it can withdraw. The server can only charge a key, and never past its limit. Nobody can skip the bill either: money promised to a key stays until about 7 minutes after the key is off. Bring Varial (it was called Freighter) to hold that wallet yourself: for test wallets made with Google sign-in, Sip keeps a copy.
- **Agents can buy things.** Sip pays APIs that ask for money with [x402](https://www.x402.org), and it asks you first.

## How it works

1. `deposit` puts your XLM in the contract. Only your wallet can withdraw it.
2. `set_key` makes a key with a limit. The chain only sees the key's SHA-256 hash.
3. You send requests with the key. The Sip server counts the tokens and calls `charge` after each answer, and the contract refuses anything above the limit. The token counts are in the event, so everyone can check the price.
4. Turn the key off. After 84 ledgers, about 7 minutes, its last charges are in and you `withdraw` the rest.

![How Sip fits together: your wallet, the Sip contract, paid APIs, your agent, the Sip server and the AI models](docs/art/map.webp)

### Use it in

| | |
|---|---|
| **The Sip app** | Sign in with Google and open a folder |
| **OpenCode** | Copy `opencode.json` from the dashboard's Setup page |
| **Claude Code** | Add Sip as an MCP server with one command from the Setup page |
| **Anything OpenAI-style** | `https://sipx.pages.dev/v1` and a Sip key |

### From a terminal

```bash
npx github:YUST777/sip --help
```

`sip wallet`, `sip deposit 10`, `sip key new my-agent --limit 2`, `sip ask`, `sip pay`, `sip withdraw all`. Agents can add `--json`. [All commands](https://sipx.pages.dev/docs/cli)

### Agents that pay

![Agents pay APIs with x402, up to their key's limit](docs/art/agents.webp)

An agent gets a key instead of a wallet, and three MCP tools paid from it:

| Tool | What it does |
|---|---|
| `sip_balance` | How much the key can still spend |
| `sip_ask_ai` | Ask another AI model one question |
| `sip_pay_api` | Call a web API. If it answers 402 Payment Required, Sip pays it with x402 on Stellar and returns the result. Free APIs cost nothing. |

`sip_pay_api` swaps XLM for USDC on Stellar's exchange, pays the API with x402, and charges your key in XLM. Try it on our demo API, which draws a picture with AI for 0.01 USDC: `sip pay "https://sipx.pages.dev/image?prompt=a+cat+astronaut+on+the+moon"`. It answers with a link to the picture. If the API breaks before it answers, the money goes back to the key.

Sip bought this one with x402, for *a cat astronaut on the moon, pixel art*:

<img src="docs/proof/bought-cat.webp" alt="A pixel art cat astronaut on the moon, bought by Sip with x402" width="360">

## Models and prices

Dollars per million tokens. Sip adds nothing on top. Any tool that speaks the OpenAI API can use them.

**The public server** at `https://sipx.pages.dev/v1` has 7 open models on Cloudflare Workers AI, at Cloudflare's price:

| Model | Made by | Reading | Writing |
|---|---|---|---|
| gpt-oss-120b | OpenAI | $0.35 | $0.75 |
| gpt-oss-20b | OpenAI | $0.20 | $0.30 |
| gemma-4-26b | Google | $0.10 | $0.30 |
| glm-4.7-flash | Z.ai | $0.06 | $0.40 |
| llama-4-scout | Meta | $0.27 | $0.85 |
| llama-3.2-3b | Meta | $0.051 | $0.335 |
| granite-4-micro | IBM | $0.017 | $0.112 |

**Your own server with [Modelflare](https://modelflare.dev)**, and your own Modelflare key, gets GPT for a small part of the official price. These are Modelflare's top-up prices from its public price list on 19 Dec 2026, and the `OWN` list in `src/prices.js`:

| Model | Reading | Writing | Official price (read / write) |
|---|---|---|---|
| gpt-6.1-terra | $0.015 | $0.075 | $1 / $5 |
| gpt-6.2-sol | $0.03 | $0.15 | $2 / $10 |
| gpt-6.3-astra | $0.12 | $0.60 | $8 / $40 |

A token the AI has seen before costs 5% of a new one.

## On Stellar (testnet)

![Every charge is a transaction anyone can check](docs/art/proof.webp)

| | |
|---|---|
| Contract | [`CDXQHUETRFZOBWRXBBSKKHWIY2J3MFD45FLIMJVNMZ4IUKIRVXJ6E656`](https://stellar.expert/explorer/testnet/contract/CDXQHUETRFZOBWRXBBSKKHWIY2J3MFD45FLIMJVNMZ4IUKIRVXJ6E656) |
| A charge for AI | [`8a34ab4d…8d8a1`](https://stellar.expert/explorer/testnet/tx/8a34ab4dfebc25b85d95c6be4121a294a6c0d57b4743afc10b083f96cf08d8a1) |
| An x402 purchase: Sip pays the API 0.01 USDC | [`1e893ec1…c2fda`](https://stellar.expert/explorer/testnet/tx/1e893ec1a249c20fad44a4be55947c044f5db6293ebfd8ab6d0a0a746bbc2fda) |
| The charge for that purchase, in XLM | [`b9b6f588…e9c2b`](https://stellar.expert/explorer/testnet/tx/b9b6f588344fc30ff2f4f372087ec111b4ef7ec53d200d3cd62d70fca74e9c2b) |

The [proof page](https://sipx.pages.dev/proof) checks these in your browser. The contract on testnet is the code in this repo: GitHub builds it from source on every change and compares it. `contract/sip.wasm` and the deployed contract both have the SHA-256 `e98a769109b254e414b709cc6ca02ce94defdc766b8c6f9c748742a7ce23aba7`.

The same transactions on Stellar Expert, with the parts that matter circled:

![One AI answer on Stellar Expert: the key's total, 77 tokens read and 36 written](docs/proof/tx-ai-marked.webp)

![The x402 payment on Stellar Expert: 0.01 USDC from Sip to the API's seller](docs/proof/tx-x402-marked.webp)

![The agent's key paying Sip back in XLM, through the contract](docs/proof/tx-back-marked.webp)

![The Sip contract on Stellar Expert, with the XLM it holds and every charge](docs/proof/contract-marked.webp)

![The Sip proof page with five green checks](docs/proof/proof-page-marked.webp)

## What is real, and what isn't yet

Real: the contract, the deposits, charges and withdrawals, the AI answers, the x402 payments and the desktop app.

Not yet:

- **Test money only.** Nothing runs on mainnet.
- **The AI is free for us, so it has a daily cap.** The public server uses open models on Cloudflare Workers AI. When the day's share is used up, it says so and starts again at 00:00 UTC. Before charging real money, we need to clear with Cloudflare that this is allowed.
- **`npm run demo` uses a practice AI** that always says the same thing. Set `AI_URL` and `AI_KEY` for real answers. Everything else in the demo is real.
- **You trust the server's token count.** The contract stops it from going over your limit, not from counting wrong below it. The counts are public in every charge, so a wrong one can be seen.
- **The picture API** (`server/picture.js`) is our own demo seller. FLUX.1 schnell on Workers AI draws the pictures, 15 a day, and the public x402.org facilitator settles the payments. Pictures stay for a day.
- **The app in the page** on the site is a demo. It uses the app's real parts with made-up answers, and nothing is paid.
- **Test wallets are kept for you.** You sign in with Google, and the account gets one wallet. If Sip makes it, we keep its secret, encrypted, so it opens on any computer. That is only OK for test money. With Varial, you hold it yourself.
- **Sip earns nothing yet.** Prices are what Cloudflare lists, with nothing added.
- **Screenshots** here are from an earlier version, so some model names are different.
- **The Windows app** is built and opened by GitHub Actions. Nobody has used it on a real Windows computer yet.

## What's next

1. **Mainnet** with real XLM, after the contract is reviewed.
2. **More AI providers** beside Cloudflare, so people can pick bigger models.
3. **Less trust in our count:** ways to check token counts without relying on the Sip server.
4. **A Mac build** of the desktop app.

## Built with

- [Soroban](https://developers.stellar.org/docs/build/smart-contracts/overview): the contract, in Rust.
- [x402](https://www.x402.org) and [MCP](https://modelcontextprotocol.io): how agents pay and what they can call.
- [React](https://react.dev), [TanStack](https://tanstack.com) and [Vite](https://vite.dev): the site and the dashboard, on Cloudflare Pages. The server runs there too, on Workers AI and D1.
- [Electron](https://www.electronjs.org), [OpenCode](https://opencode.ai) and Vercel's [AI SDK](https://ai-sdk.dev): the desktop app.

## Project layout

```
contract/    the Soroban contract
server/      pay per token, the MCP server, x402 payments, the demo picture API
src/         the site and the dashboard
cli/         the command line
public/docs/ the docs, also on sipx.pages.dev/docs
functions/   what runs on Cloudflare: accounts, the server, the picture API
desktop/     the desktop app
docs/        the pictures on this page
```

## How to run

You need Node 22.13 or newer, and nothing else.

### The quick way: a real AI answer, paid on Stellar

No account, no key of yours and no copy of the code. It takes about two minutes, most of it the first download. The wallet is new and gets its free test XLM by itself.

```bash
npx github:YUST777/sip wallet
npx github:YUST777/sip deposit 10
npx github:YUST777/sip key new me --limit 2
npx github:YUST777/sip ask "What is a smart contract, in one sentence?" --receipt
npx github:YUST777/sip pay "https://sipx.pages.dev/image?prompt=a+cat+astronaut+on+the+moon"
```

The last two use the live server. The first is a real AI model. The second buys a picture from an API with x402, and gives you its link.

### All of it on your computer

```bash
npm install
```

```bash
npm run demo
```

In a few minutes this makes new testnet wallets, deploys its own copy of the contract, starts the server, and then shows a deposit, a key, an answer, a refused request at the limit, a charge, an x402 purchase, a withdrawal and the command line, with the Stellar transactions. After that it opens the dashboard on http://localhost:4280/app, where **Use a test wallet** lets you do it by hand. `npm run demo -- --check` stops after the checks. GitHub runs that on every change.

### The site alone

```bash
npm run dev
```

That opens on http://localhost:4180 and uses our contract and server on testnet. The dashboard asks for Google first, then makes or connects your wallet. Accounts come from the live site. To run your own, put your Google Client ID and database in `wrangler.toml`, run `functions/accounts.sql` on it, and set `SIP_ACCOUNTS`. Google also needs `http://localhost:4180` in that Client ID's allowed origins.

### Your own server

To keep one running, instead of the demo. Our contract only lets our server charge keys, so your server needs its own contract. You need the [Stellar CLI](https://developers.stellar.org/docs/tools/cli).

```bash
stellar keys generate sip-server --network testnet --fund
```

```bash
stellar contract deploy --wasm contract/sip.wasm --source sip-server --network testnet -- --token CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC --server sip-server --grace 84
```

Copy `.env.example` to `.env` and fill in the new address, the server's secret and an AI key. Put your provider's models in the `OWN` list in `src/prices.js`. Give the site the same in `VITE_SIP_CONTRACT`, `VITE_SIP_API` and `VITE_SIP_OWN_AI`. The server and the site each run in their own terminal:

```bash
node --env-file=.env server/index.js
```

### The desktop app

A coding agent with Sip paying for it. [Download it](https://github.com/YUST777/sip/releases/latest) for Linux or Windows. Version 0.1.4:

- It asks before it changes a file, runs a command or pays, and shows you what it will do.
- **Pay cards in words.** Before it pays an API, you see where the money goes and what it asks for, like *prompt: a cat on the moon*, not a link full of `%20`.
- **You see what it bought.** When an API answers with a picture, the picture shows in the chat, under the payment.
- Every answer shows how long it took and what it cost. Arabic, Hebrew and other right-to-left languages read the right way.

It needs [OpenCode](https://opencode.ai). It keeps its own OpenCode settings and doesn't touch yours. **Continue with Google** opens the site in your browser. The app makes its own key, and the site only gets the key's hash for you to approve. You can also paste a key.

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

`server/core.test.js` runs whole requests against a pretend Stellar: a charge that fails and is tried again, an API that takes the money and then breaks, and a payment nobody took.

To check that `contract/sip.wasm` comes from this source, build it with Rust 1.97.0 and Stellar CLI 30.1.0, and compare. GitHub does [the same on every change](https://github.com/YUST777/sip/actions/workflows/test.yml):

```bash
cd contract && stellar contract build && cmp target/wasm32v1-none/release/sip.wasm sip.wasm && echo same
```

`npm run try` does everything once for real with the public server on testnet: deposit, key, AI answer, limit, withdrawal. It takes about 8 minutes, because it waits for the money to come free. `SIP_URL` picks another server.

## License

[MIT](LICENSE). OpenCode is a separate project and isn't included.
