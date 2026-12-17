# Your own server

You don't need this to use Sip: ours is public. To only try it all on your computer, use `npm run demo`. Do this to run your own for longer.

The contract lets one wallet charge keys, so your server needs its own contract. You need the [Stellar CLI](https://developers.stellar.org/docs/tools/cli).

```bash
stellar keys generate sip-server --network testnet --fund
stellar contract deploy --wasm contract/sip.wasm --source sip-server --network testnet -- --token CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC --server sip-server --grace 84
```

Copy `.env.example` to `.env` and fill it in.

| Setting | What it is |
|---|---|
| `SIP_SERVER_SECRET` | The secret of the wallet above |
| `SIP_CONTRACT` | The address the deploy command printed |
| `AI_URL` | The full address of an OpenAI-style chat API |
| `AI_KEY` | Your key for it |
| `SIP_OWN_AI` | `1` uses the models in the `OWN` list in `src/prices.js`. Put your provider's names and prices there |
| `SHOP_ADDRESS`, `SIP_LOCAL_SHOP` | Optional. The demo weather shop that sells with x402 |

```bash
node --env-file=.env server/index.js
```

Usage is kept in `server/sip.db`, a SQLite file.

The website needs to know it. Start it in another terminal:

```bash
VITE_SIP_CONTRACT=<your contract> VITE_SIP_API=http://127.0.0.1:4181/v1 VITE_SIP_OWN_AI=1 npm run dev
```

The command line and the desktop app take `SIP_URL=http://127.0.0.1:4181`, `SIP_CONTRACT` and `SIP_OWN_AI=1`.

## On Cloudflare

Ours runs on Cloudflare Pages with Workers AI and a D1 database, from the same code. Set `wrangler.toml` to your project, run `functions/accounts.sql` and `server/schema.sql` on your database, add the secret `SIP_SERVER_SECRET`, and publish `dist`.

Check that your AI provider's terms let you do this before you let other people use your server.
