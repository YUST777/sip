#![no_std]
//! Sip: holds a person's money and lets the AI server charge it, never past the limit of the key that was used.
//! An API key is only known here by its SHA-256 hash. Reading the chain never reveals a key.
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token::TokenClient,
    Address, BytesN, Env, Vec,
};

const MAX_KEYS: u32 = 20; // `keys` reads them all in one call

#[contracterror]
#[derive(Copy, Clone, Debug, PartialEq)]
pub enum Error {
    BadAmount = 1,
    NotEnough = 2,
    NotYourKey = 3,
    NoKey = 4,
    OverLimit = 5,
    TooManyKeys = 6,
    /// That money is promised to keys. Turn one off, or wait until its last charges are in.
    Promised = 7,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct ApiKey {
    pub owner: Address,
    /// The most this key can ever spend. 0 turns it off.
    pub limit: i128,
    pub spent: i128,
    /// After a limit goes down, use from before can still be charged up to the old one, until this ledger.
    pub old_limit: i128,
    pub until: u32,
}

impl ApiKey {
    /// The most that can be charged right now.
    fn ceiling(&self, env: &Env) -> i128 {
        if env.ledger().sequence() <= self.until { self.limit.max(self.old_limit) } else { self.limit }
    }
}

#[contracttype]
pub enum Slot {
    Token,
    Server,
    Grace,
    Balance(Address),
    Key(BytesN<32>),
    Keys(Address),
}

#[contractevent]
pub struct Deposited {
    #[topic]
    pub owner: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Withdrawn {
    #[topic]
    pub owner: Address,
    pub amount: i128,
}

#[contractevent]
pub struct KeySet {
    #[topic]
    pub owner: Address,
    #[topic]
    pub key: BytesN<32>,
    pub limit: i128,
}

#[contractevent]
pub struct Charged {
    #[topic]
    pub owner: Address,
    #[topic]
    pub key: BytesN<32>,
    pub amount: i128,
    /// The tokens this paid for: read by the AI and written by it. 0 when it paid for something else.
    pub read: u64,
    pub written: u64,
}

#[contract]
pub struct Sip;

#[contractimpl]
impl Sip {
    /// `token` is the one asset held here. `server` is the only address that can charge, and it gets the money.
    /// `grace` is how many ledgers the server has to charge what a key used before its limit went down.
    pub fn __constructor(env: Env, token: Address, server: Address, grace: u32) {
        env.storage().instance().set(&Slot::Token, &token);
        env.storage().instance().set(&Slot::Server, &server);
        env.storage().instance().set(&Slot::Grace, &grace);
    }

    pub fn deposit(env: Env, owner: Address, amount: i128) -> Result<(), Error> {
        owner.require_auth();
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        set_balance(&env, &owner, balance(&env, &owner) + amount);
        token(&env).transfer(&owner, &env.current_contract_address(), &amount);
        Deposited { owner, amount }.publish(&env);
        Ok(())
    }

    /// Takes out what isn't promised to a key. The server can't stop it: turning a key off always frees its money
    /// after the grace time.
    pub fn withdraw(env: Env, owner: Address, amount: i128) -> Result<(), Error> {
        owner.require_auth();
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        let left = balance(&env, &owner) - amount;
        if left < 0 {
            return Err(Error::NotEnough);
        }
        if left < promised(&env, &owner) {
            return Err(Error::Promised);
        }
        set_balance(&env, &owner, left);
        token(&env).transfer(&env.current_contract_address(), &owner, &amount);
        Withdrawn { owner, amount }.publish(&env);
        Ok(())
    }

    /// Makes a key, or changes the limit of one you own. What it already spent still counts.
    pub fn set_key(env: Env, owner: Address, key: BytesN<32>, limit: i128) -> Result<(), Error> {
        owner.require_auth();
        if limit < 0 {
            return Err(Error::BadAmount);
        }
        let slot = Slot::Key(key.clone());
        let old: Option<ApiKey> = env.storage().persistent().get(&slot);
        if old.as_ref().is_some_and(|k| k.owner != owner) {
            return Err(Error::NotYourKey);
        }
        if old.is_none() {
            let list = Slot::Keys(owner.clone());
            let mut mine: Vec<BytesN<32>> = env.storage().persistent().get(&list).unwrap_or(Vec::new(&env));
            if mine.len() >= MAX_KEYS {
                return Err(Error::TooManyKeys);
            }
            mine.push_back(key.clone());
            env.storage().persistent().set(&list, &mine);
        }
        let mut api = old.unwrap_or(ApiKey { owner: owner.clone(), limit: 0, spent: 0, old_limit: 0, until: 0 });
        if limit < api.limit {
            let grace: u32 = env.storage().instance().get(&Slot::Grace).unwrap();
            api.old_limit = api.ceiling(&env);
            api.until = env.ledger().sequence() + grace;
        }
        api.limit = limit;
        env.storage().persistent().set(&slot, &api);
        KeySet { owner, key, limit }.publish(&env);
        Ok(())
    }

    /// The server takes what a key used. `total` is everything the key has spent so far, not just
    /// the new part, so sending the same charge twice takes the money once. `read` and `written` are the tokens
    /// in the new part, for everyone to see. Returns what was taken.
    pub fn charge(env: Env, key: BytesN<32>, total: i128, read: u64, written: u64) -> Result<i128, Error> {
        let server: Address = env.storage().instance().get(&Slot::Server).unwrap();
        server.require_auth();
        let slot = Slot::Key(key.clone());
        let mut api: ApiKey = env.storage().persistent().get(&slot).ok_or(Error::NoKey)?;
        let amount = total.checked_sub(api.spent).ok_or(Error::BadAmount)?;
        if amount <= 0 {
            return Ok(0);
        }
        if total > api.ceiling(&env) {
            return Err(Error::OverLimit);
        }
        let left = balance(&env, &api.owner) - amount;
        if left < 0 {
            return Err(Error::NotEnough);
        }
        api.spent = total;
        env.storage().persistent().set(&slot, &api);
        set_balance(&env, &api.owner, left);
        token(&env).transfer(&env.current_contract_address(), &server, &amount);
        Charged { owner: api.owner, key, amount, read, written }.publish(&env);
        Ok(amount)
    }

    pub fn balance(env: Env, owner: Address) -> i128 {
        balance(&env, &owner)
    }

    /// What `owner` can take out now.
    pub fn free(env: Env, owner: Address) -> i128 {
        (balance(&env, &owner) - promised(&env, &owner)).max(0)
    }

    pub fn key(env: Env, key: BytesN<32>) -> Option<ApiKey> {
        env.storage().persistent().get(&Slot::Key(key))
    }

    /// Every key of `owner`, oldest first, so a forgotten one can always be found and turned off.
    pub fn keys(env: Env, owner: Address) -> Vec<(BytesN<32>, ApiKey)> {
        let store = env.storage().persistent();
        let mut out = Vec::new(&env);
        for hash in store.get::<_, Vec<BytesN<32>>>(&Slot::Keys(owner)).unwrap_or(Vec::new(&env)) {
            let key = store.get(&Slot::Key(hash.clone())).unwrap();
            out.push_back((hash, key));
        }
        out
    }
}

fn token(env: &Env) -> TokenClient<'_> {
    let id: Address = env.storage().instance().get(&Slot::Token).unwrap();
    TokenClient::new(env, &id)
}

/// What the keys of `owner` can still take.
fn promised(env: &Env, owner: &Address) -> i128 {
    let store = env.storage().persistent();
    let mine: Vec<BytesN<32>> = store.get(&Slot::Keys(owner.clone())).unwrap_or(Vec::new(env));
    mine.iter().fold(0i128, |sum, hash| {
        let key: ApiKey = store.get(&Slot::Key(hash)).unwrap();
        sum.saturating_add((key.ceiling(env) - key.spent).max(0))
    })
}

// No extend_ttl on purpose: it makes whoever calls pay rent for everyone.
// Entries that expire are archived, not deleted, and the next transaction that needs one restores it.
fn balance(env: &Env, owner: &Address) -> i128 {
    env.storage().persistent().get(&Slot::Balance(owner.clone())).unwrap_or(0)
}

fn set_balance(env: &Env, owner: &Address, amount: i128) {
    env.storage().persistent().set(&Slot::Balance(owner.clone()), &amount);
}

#[cfg(test)]
mod test;
