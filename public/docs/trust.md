# Safety and limits

## What the contract makes sure of

- Only your wallet can take money out.
- A key can't spend more than its limit, even if the agent or our server goes wrong.
- If our server disappears, you turn your keys off and take everything out about 7 minutes later.
- What you used gets paid. Money promised to a key can't leave before its last charges are in.

## What you still trust us with

- **Counting tokens.** The contract can't see how many tokens an answer used. Below your limit, you trust the server's count. Every charge has its counts on Stellar, so you can compare them with your answers.
- **Test wallets made with Google sign-in.** Sip keeps their secret, encrypted, so the wallet opens on any computer. We could open it. That is only OK for test money. With Varial, only you hold it.

## What isn't ready

- Nothing runs on Stellar's main network.
- The AI is Cloudflare Workers AI, within its free daily share. Before charging real money, we need to clear with Cloudflare that this is allowed.
- Sip adds nothing to the price yet, so it earns nothing.
- If an AI doesn't say how many tokens it used, the server guesses from the length of the text.
- The Windows app was only opened by GitHub's computers, not by a person.

## What agents can't reach

`sip_pay_api` and `sip pay` only open public `https://` addresses. Private and local ones are refused, so an agent can't use Sip to look inside your network.
