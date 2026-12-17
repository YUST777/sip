# Sip

> Pay for AI per token, with XLM on Stellar. You put XLM in a contract and make API keys with a hard spending limit. An AI agent uses the key, the contract is charged what each answer cost, and you withdraw the rest.

Who it is for: people who code with AI agents and don't want a monthly plan, or don't want to hand an agent a card without a limit.

Status: testnet only, test money only. Made for the Stellar Hacks: Full Orbit hackathon.

## Try it

- [Website](https://sipx.pages.dev): wallets, keys, deposits and withdrawals work here, on testnet. Sign in with Google.
- [Desktop app](https://github.com/YUST777/sip/releases/latest): Linux and Windows.
- Everything on your own computer, with no account and no AI key: `npm install && npm run demo`. It deploys its own contract and makes real testnet payments. The answers come from a practice AI.
- From a terminal: `npx github:YUST777/sip --help`. Add `--json` for JSON.
- The AI server is not public. AI answers need a Sip server on your own computer.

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
- [Contract on testnet](https://stellar.expert/explorer/testnet/contract/CAUEKHQKW6JCQZNHZ2A3ZSLS73ZKEEJLAUBVOC76I66OECTQBXD5HGGX): `CAUEKHQKW6JCQZNHZ2A3ZSLS73ZKEEJLAUBVOC76I66OECTQBXD5HGGX`
- [A charge for AI](https://stellar.expert/explorer/testnet/tx/4a7d48aab6e4dfbcbfbb4ce79cb403abbea37dbcb832897c9b768da8c0979bc6)
- [An x402 purchase for 0.01 USDC](https://stellar.expert/explorer/testnet/tx/1902d8f7aad611915ce1db0345a86af37fc7506b2dca8faffe6ecf8a2071ea37) and [its charge in XLM](https://stellar.expert/explorer/testnet/tx/977d0f7b3ca42d9527cf1bf74c3a227c11f3c7435e62abb0b1c1a39202126568)

## Known limits

- You trust the server to count tokens right. The contract only makes sure a key never goes over its limit.
- Test wallets made with Google sign-in are kept by Sip, encrypted. With your own wallet, you hold the key.
- The app shown inside the website is a demo with made-up answers.
