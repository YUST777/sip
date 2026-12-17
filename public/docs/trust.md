# Safety and limits

## What the contract makes sure of

- Only your wallet can take money out.
- A key can't spend more than its limit, even if the agent or our server goes wrong.

## What you still trust us with

- **Counting tokens.** The contract can't see how many tokens an answer used. Below your limit, you trust the server's count.
- **Test wallets made with Google sign-in.** Sip keeps their secret, encrypted, so the wallet opens on any computer. We could open it. That is only OK for test money. With Varial, only you hold it.

## What isn't ready

- Nothing runs on Stellar's main network.
- Our AI server isn't public. Our AI provider doesn't allow reselling without its approval, and we don't have that yet.
- Prices are drafts.
- If the server stops in the seconds between paying an API and writing it down, Sip pays for that one itself.
- Charges reach Stellar about once a minute. Someone who turns off a key or withdraws before that doesn't pay for that last minute. Before real money, the contract needs a short wait on both.
- If an AI doesn't say how many tokens it used, nothing is charged.
- The Windows app was only opened by GitHub's computers, not by a person.

## What agents can't reach

`sip_pay_api` and `sip pay` only open public `https://` addresses. Private and local ones are refused, so an agent can't use Sip to look inside your network.
