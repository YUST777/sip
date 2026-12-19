# Sip

> Pay for AI per token, with XLM on Stellar. You put XLM in a contract and make API keys with a hard spending limit. An AI agent uses the key, the contract is charged what each answer cost, and you withdraw the rest after turning the key off.

Who it is for: people who code with AI agents and don't want a monthly plan, or don't want to hand an agent a card without a limit.

Status: testnet only, test money only. Made for the Stellar Hacks: Full Orbit hackathon.

## Try it

- [Website](https://sipx.pages.dev): wallets, keys, deposits and withdrawals work here, on testnet. Sign in with Google.
- [Video](https://youtu.be/uh4jXErSjfg): two minutes, the whole thing working.
- [Desktop app](https://github.com/YUST777/sip/releases/latest): Linux and Windows. Version 0.1.4 shows each API payment in words before it pays, and shows the picture an API sold in the chat.
- Everything on your own computer, with no account and no AI key: `npm install && npm run demo`. It deploys its own contract and makes real testnet payments. The answers come from a practice AI.
- From a terminal, with real AI answers and no account: `npx github:YUST777/sip wallet`, then `deposit 10`, `key new me --limit 2`, `ask "Hello" --receipt`. Add `--json` for JSON.
- OpenAI-style API: `https://sipx.pages.dev/v1`. MCP: `https://sipx.pages.dev/mcp`. Both take a Sip key as a Bearer token.
- Demo API that sells AI pictures with x402 on testnet, 0.01 USDC each: `https://sipx.pages.dev/image?prompt=a+cat+astronaut+on+the+moon`

## Docs

- [Start](https://sipx.pages.dev/docs/start.md)
- [For agents: MCP and x402](https://sipx.pages.dev/docs/agents.md)
- [Command line](https://sipx.pages.dev/docs/cli.md)
- [API](https://sipx.pages.dev/docs/api.md)
- [Contract](https://sipx.pages.dev/docs/contract.md)
- [Safety and limits](https://sipx.pages.dev/docs/trust.md)
- [Your own server](https://sipx.pages.dev/docs/server.md)

## Check it

- [Proof page](https://sipx.pages.dev/proof): checks the contract and transactions in your browser
- [Source code](https://github.com/YUST777/sip), MIT
- [README](https://raw.githubusercontent.com/YUST777/sip/main/README.md): how to run, and what is real or not yet
- [AGENTS.md](https://raw.githubusercontent.com/YUST777/sip/main/AGENTS.md): commands and code map for AI agents
- [Contract on testnet](https://stellar.expert/explorer/testnet/contract/CDXQHUETRFZOBWRXBBSKKHWIY2J3MFD45FLIMJVNMZ4IUKIRVXJ6E656): `CDXQHUETRFZOBWRXBBSKKHWIY2J3MFD45FLIMJVNMZ4IUKIRVXJ6E656`
- [A charge for AI](https://stellar.expert/explorer/testnet/tx/8a34ab4dfebc25b85d95c6be4121a294a6c0d57b4743afc10b083f96cf08d8a1)
- [An x402 purchase for 0.01 USDC](https://stellar.expert/explorer/testnet/tx/1e893ec1a249c20fad44a4be55947c044f5db6293ebfd8ab6d0a0a746bbc2fda) and [its charge in XLM](https://stellar.expert/explorer/testnet/tx/b9b6f588344fc30ff2f4f372087ec111b4ef7ec53d200d3cd62d70fca74e9c2b)

## Known limits

- The public AI runs on a free daily share of Cloudflare Workers AI. When it's used up, requests get a 429 until 00:00 UTC.
- Money promised to a key comes free about 7 minutes after the key is off.
- You trust the server to count tokens right. The contract only makes sure a key never goes over its limit.
- Test wallets made with Google sign-in are kept by Sip, encrypted. With your own wallet, you hold the key.
- The app shown inside the website is a demo with made-up answers.
