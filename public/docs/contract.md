# Contract

A Soroban contract in Rust holds the money: [`contract/src/lib.rs`](https://github.com/YUST777/sip/blob/main/contract/src/lib.rs). On testnet it is [`CDXQHUETRFZOBWRXBBSKKHWIY2J3MFD45FLIMJVNMZ4IUKIRVXJ6E656`](https://stellar.expert/explorer/testnet/contract/CDXQHUETRFZOBWRXBBSKKHWIY2J3MFD45FLIMJVNMZ4IUKIRVXJ6E656). The [proof page](/proof) checks that it is the same program as on GitHub.

## What it can do

| Function | Who can call it | What it does |
|---|---|---|
| `deposit(owner, amount)` | The owner | Moves XLM in |
| `withdraw(owner, amount)` | The owner | Moves XLM back out, except what is promised to keys |
| `set_key(owner, key, limit)` | The owner | Makes a key or changes its limit. 0 turns it off |
| `charge(key, total, read, written)` | Only the Sip server | Charges a key up to a new total, and says how many tokens it was for |
| `balance(owner)` | Anyone | What the owner has inside |
| `free(owner)` | Anyone | What the owner can take out now |
| `key(key)` | Anyone | A key's owner, limit and use |
| `keys(owner)` | Anyone | All keys of an owner |

Amounts are whole numbers of stroops. 1 XLM is 10,000,000 stroops.

## How it protects you

- It never sees a key, only the key's SHA-256 hash.
- `charge` takes the total so far, not an amount to add. Sending the same charge twice takes the money once.
- A charge over the key's limit, or over the balance, fails.
- The server can't withdraw, make keys or raise a limit.
- The token counts of every charge are public, so anyone can compare them with the price.

## Why the last minutes wait

An answer comes first and its charge a few seconds later. Without a rule, someone could take all their money out in between. So money up to what a key may still spend is promised to it and stays inside. Turn the key off, or lower its limit, and the server has 84 ledgers, about 7 minutes, to charge what was used before. After that the money is free, even if the server is gone.

## Errors

| Number | Name | Why |
|---|---|---|
| 1 | `BadAmount` | The amount is zero or less. For a limit, less than zero |
| 2 | `NotEnough` | Not enough money inside |
| 3 | `NotYourKey` | That key belongs to someone else |
| 4 | `NoKey` | No key with that hash |
| 5 | `OverLimit` | Over the key's limit |
| 6 | `TooManyKeys` | 20 keys is the most |
| 7 | `Promised` | That money is promised to keys |

## Events

`deposited`, `withdrawn`, `key_set` and `charged`. The live list on the [home page](/#contract) reads them from Stellar.
