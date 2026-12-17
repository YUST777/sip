# Start

Sip lets you pay for AI per token with XLM. You put XLM in a contract on Stellar, make a key with a limit, and use the key in your tools. You can take back what you didn't use.

Everything runs on Stellar's test network, so all money here is test money.

## Run all of it on your computer

You need Node 22.13 or newer. No account and no AI key.

```bash
git clone https://github.com/YUST777/sip && cd sip
npm install
npm run demo
```

It makes new test wallets, deploys its own contract, starts the server and makes real testnet payments. That takes a few minutes. Then it opens the dashboard on `http://localhost:4280/app`. The answers come from a practice AI that always says the same thing.

## Use the website

1. Open [the dashboard](/app) and sign in with Google.
2. Let Sip make you a test wallet, or connect Varial (it was called Freighter).
3. Press **Add XLM**.
4. Make a key and give it a limit. You see the key once, so copy it.

Wallets, keys, deposits and withdrawals work on the website. AI answers need a Sip server, and ours isn't public yet. See [Your own server](/docs/server).

## Use your key

| Tool | How |
|---|---|
| Sip app | Download it from [GitHub](https://github.com/YUST777/sip/releases/latest). It needs OpenCode and a Sip server |
| OpenCode | Copy `opencode.json` from the dashboard's Setup page |
| Claude Code | Add Sip as an [MCP server](/docs/agents) |
| Terminal and scripts | Use the [command line](/docs/cli) |
| Other OpenAI-style tools | Use your server's `/v1` address and your key |
