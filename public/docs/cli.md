# Command line

`sip` does everything from a terminal. It keeps its own test wallet in a file on your computer, and only works on the test network.

## Run it

```bash
npx github:YUST777/sip --help
```

The first run downloads Sip, which takes a minute or two. Or in a copy of the project: `node cli/sip.js --help`.

## First steps

```bash
sip wallet
sip deposit 10
sip key new my-agent --limit 2
sip ask "What is a smart contract, in one sentence?" --receipt
sip key off my-agent
sip withdraw all
```

The answers are real, from the public Sip server. `--receipt` waits for the charge and prints its tokens and Stellar transaction. `withdraw all` works about 7 minutes after `key off`, when the key's last charges are in.

## Commands

| Command | What it does |
|---|---|
| `sip wallet` | Makes a test wallet with free test XLM, or shows it |
| `sip deposit <xlm>` | Puts XLM in the contract |
| `sip key new <name> --limit <xlm>` | Makes a key. `ask` and `pay` use the newest one |
| `sip key off <name>` | Turns a key off |
| `sip keys` | Every key, its limit and what it used |
| `sip ask <question> [--model m] [--receipt]` | Asks an AI |
| `sip pay <url> [--max-xlm 1]` | Calls an API and pays it with x402 if it asks |
| `sip withdraw <xlm or all>` | Takes back money that isn't promised to a key |
| `sip contract` | What happens in the contract right now |
| `sip models` | The AI models and their prices |

Add `--json` to any command for JSON.

## Settings

| Variable | What it is |
|---|---|
| `SIP_URL` | The Sip server. `https://sipx.pages.dev` by default |
| `SIP_API_KEY` | Use this key instead of the newest one |
| `SIP_CONTRACT` | Use another contract |
| `SIP_HOME` | Where the wallet file is. `~/.config/sip` by default |

The file holds the wallet's secret and your keys as plain text that only your user can read. That is fine for test money only.
