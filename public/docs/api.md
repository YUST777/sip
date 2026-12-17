# API

The server speaks the same language as OpenAI's chat API. Its address is `https://sipx.pages.dev/v1`. Send your key with every request:

```bash
curl https://sipx.pages.dev/v1/chat/completions \
  -H "Authorization: Bearer $SIP_API_KEY" -H "Content-Type: application/json" \
  -d '{"model": "gpt-oss-120b", "messages": [{"role": "user", "content": "Hello"}]}'
```

| Address | What it does |
|---|---|
| `GET /v1/models` | The models. Needs no key |
| `POST /v1/chat/completions` | Asks an AI. Streaming works |
| `POST /v1/pay` | Calls an API and pays it with x402. Takes `url`, `method`, `body` and `max_xlm` |
| `GET /v1/balance` | What the key can still spend, in XLM |
| `GET /v1/usage` | What a wallet used. Needs a signature from that wallet, not a key |
| `POST /mcp` | The [MCP server](/docs/agents) |

## Errors

Errors look like `{"error": {"message": "…", "code": 402}}`.

| Code | Why |
|---|---|
| 400 | Something in the request is wrong |
| 401 | The key is missing or unknown |
| 402 | The key is at its limit, the money is gone, or the price is above `max_xlm` |
| 404 | No model or address with that name |
| 413 | The request is over 1 MB |
| 429 | Today's free AI is used up. It starts again at 00:00 UTC |
| 502 | The AI or the other API didn't answer |

## How a request is charged

1. The server reads the key's limit and your balance from the contract.
2. It sets aside the most this request could cost. If the key can't cover it, the answer gets shorter or the request is refused.
3. The AI answers and reports how many tokens it used.
4. The server adds the real cost to what the key owes, rounded up to 0.0000001 XLM.
5. Right after the answer it charges the contract, which takes 5 to 10 seconds. The charge has the token counts in it. If that fails, it tries again after 11 seconds, and then with every next request to the server.
