# Sip

> Pay for AI per token, with XLM on Stellar. You put XLM in a contract and make API keys with a hard spending limit. An AI agent uses the key, the contract is charged what each answer cost, and you withdraw the rest.

Who it is for: people who code with AI agents and don't want a monthly plan, or don't want to hand an agent a card without a limit.

Status: testnet only, test money only. Made for the Stellar Hacks: Full Orbit hackathon.

## Try it

- [Website](https://sipx.pages.dev): wallets, keys, deposits and withdrawals work here, on testnet. Sign in with Google.
- [Desktop app](https://github.com/YUST777/sip/releases/latest): Linux and Windows.
- The AI server is not public. AI answers need a Sip server on your own computer.

## Check it

- [Source code](https://github.com/YUST777/sip), MIT
- [README](https://raw.githubusercontent.com/YUST777/sip/main/README.md): how to run, and what is real or not yet
- [AGENTS.md](https://raw.githubusercontent.com/YUST777/sip/main/AGENTS.md): commands and code map for AI agents
- [Contract on testnet](https://stellar.expert/explorer/testnet/contract/CAUEKHQKW6JCQZNHZ2A3ZSLS73ZKEEJLAUBVOC76I66OECTQBXD5HGGX): `CAUEKHQKW6JCQZNHZ2A3ZSLS73ZKEEJLAUBVOC76I66OECTQBXD5HGGX`
- [A charge for AI](https://stellar.expert/explorer/testnet/tx/4a7d48aab6e4dfbcbfbb4ce79cb403abbea37dbcb832897c9b768da8c0979bc6)
- [A charge with an x402 purchase in it](https://stellar.expert/explorer/testnet/tx/94060f10887e62b7b2801e8177d66dd41416a44037fd6ff072442d0a176e679d)

## Known limits

- You trust the server to count tokens right. The contract only makes sure a key never goes over its limit.
- Test wallets made with Google sign-in are kept by Sip, encrypted. With your own wallet, you hold the key.
- The app shown inside the website is a demo with made-up answers.
