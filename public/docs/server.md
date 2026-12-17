# Your own server

To only try Sip, use `npm run demo`. Do this to keep a server running.

The contract lets one wallet charge keys, so your server needs its own contract. You need the [Stellar CLI](https://developers.stellar.org/docs/tools/cli).

```bash
stellar keys generate sip-server --network testnet --fund
stellar contract deploy --wasm contract/sip.wasm --source sip-server --network testnet -- --token CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC --server sip-server
```

Copy `.env.example` to `.env` and fill it in.

| Setting | What it is |
|---|---|
| `SIP_SERVER_SECRET` | The secret of the wallet above |
| `SIP_CONTRACT` | The address the deploy command printed |
| `AI_URL` | The full address of an OpenAI-style chat API, with the models in `src/prices.js` |
| `AI_KEY` | Your key for it |
| `SHOP_ADDRESS`, `SIP_LOCAL_SHOP` | Optional. The demo weather shop that sells with x402 |
| `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE`, `PGPASSWORD` | Optional. Postgres. Without it, usage is kept in `server/usage.db` |

```bash
node --env-file=.env server/index.js
```

The website needs the same contract. Start it in another terminal:

```bash
VITE_SIP_CONTRACT=<your contract> npm run dev
```

Check that your AI provider's terms let you do this before you let other people use your server.
