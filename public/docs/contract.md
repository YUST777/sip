# Contract

A Soroban contract in Rust holds the money: [`contract/src/lib.rs`](https://github.com/YUST777/sip/blob/main/contract/src/lib.rs). On testnet it is [`CAUEKHQKW6JCQZNHZ2A3ZSLS73ZKEEJLAUBVOC76I66OECTQBXD5HGGX`](https://stellar.expert/explorer/testnet/contract/CAUEKHQKW6JCQZNHZ2A3ZSLS73ZKEEJLAUBVOC76I66OECTQBXD5HGGX). The [proof page](/proof) checks that it is the same program as on GitHub.

## What it can do

| Function | Who can call it | What it does |
|---|---|---|
| `deposit(owner, amount)` | The owner | Moves XLM in |
| `withdraw(owner, amount)` | The owner | Moves XLM back out |
| `set_key(owner, key, limit)` | The owner | Makes a key or changes its limit. 0 turns it off |
| `charge(key, total)` | Only the Sip server | Charges a key up to a new total |
| `balance(owner)` | Anyone | What the owner has inside |
| `key(key)` | Anyone | A key's owner, limit and use |
| `keys(owner)` | Anyone | All keys of an owner |

Amounts are whole numbers of stroops. 1 XLM is 10,000,000 stroops.

## How it protects you

- It never sees a key, only the key's SHA-256 hash.
- `charge` takes the total so far, not an amount to add. Sending the same charge twice takes the money once.
- A charge over the key's limit, or over the balance, fails.
- The server can't withdraw, make keys or raise a limit.

## Errors

| Number | Name | Why |
|---|---|---|
| 1 | `BadAmount` | The amount is zero or less. For a limit, less than zero |
| 2 | `NotEnough` | Not enough money inside |
| 3 | `NotYourKey` | That key belongs to someone else |
| 4 | `NoKey` | No key with that hash |
| 5 | `OverLimit` | Over the key's limit |
| 6 | `TooManyKeys` | 20 keys is the most |

## Events

`deposited`, `withdrawn`, `key_set` and `charged`. The live list on the [home page](/#contract) reads them from Stellar.
