# For agents

An agent gets a Sip key, never a wallet. It can spend up to the key's limit, and the contract stops it there.

## MCP

The server has an MCP endpoint at `https://sipx.pages.dev/mcp`. It takes the key as a Bearer token.

```bash
claude mcp add --transport http sip https://sipx.pages.dev/mcp --header "Authorization: Bearer $SIP_API_KEY"
```

| Tool | What it does |
|---|---|
| `sip_balance` | How much XLM the key can still spend |
| `sip_ask_ai` | Asks another AI model one question |
| `sip_pay_api` | Calls a web API, and pays it if it asks with x402. `max_xlm` is the most it may cost, 1 by default |

## Command line

Agents that can run commands can use [`sip`](/docs/cli). Add `--json` to get JSON. If something fails, the exit code is 1 and the error is JSON too.

## How an x402 payment works

1. The agent asks Sip to call an API.
2. The API answers `402 Payment Required` with a price in USDC or XLM.
3. Sip checks the price against `max_xlm`, the key's limit and the balance.
4. Sip pays from its own wallet. If the API wants USDC, Sip buys it with XLM on Stellar's exchange.
5. Sip asks Stellar if the payment went through. Only then is the key charged, in XLM.

An API that fails and takes no payment costs nothing.

## Try it

Our demo API draws a picture with AI for 0.01 USDC, and answers with a link to it. Any x402 client on Stellar testnet can buy one.

```bash
sip pay "https://sipx.pages.dev/image?prompt=a+cat+astronaut+on+the+moon"
```

## Reading this site

- [`/index.md`](/index.md) is a short summary, also at `/llms.txt`.
- Every page here is a Markdown file: `/docs/start.md`, `/docs/agents.md`, `/docs/cli.md`, `/docs/api.md`, `/docs/contract.md`, `/docs/trust.md`, `/docs/server.md`.
- [`AGENTS.md`](https://github.com/YUST777/sip/blob/main/AGENTS.md) has the commands and the code map.
