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
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct ApiKey {
    pub owner: Address,
    /// The most this key can ever spend. 0 turns it off.
    pub limit: i128,
    pub spent: i128,
}

#[contracttype]
pub enum Slot {
    Token,
    Server,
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
}

#[contract]
pub struct Sip;

#[contractimpl]
impl Sip {
    /// `token` is the one asset held here. `server` is the only address that can charge, and it gets the money.
    pub fn __constructor(env: Env, token: Address, server: Address) {
        env.storage().instance().set(&Slot::Token, &token);
        env.storage().instance().set(&Slot::Server, &server);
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

    /// Works at any time. Neither the server nor a key can stop it.
    pub fn withdraw(env: Env, owner: Address, amount: i128) -> Result<(), Error> {
        owner.require_auth();
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        let left = balance(&env, &owner) - amount;
        if left < 0 {
            return Err(Error::NotEnough);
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
        let spent = old.map_or(0, |k| k.spent);
        env.storage().persistent().set(&slot, &ApiKey { owner: owner.clone(), limit, spent });
        KeySet { owner, key, limit }.publish(&env);
        Ok(())
    }

    /// The server takes what a key used. `total` is everything the key has spent so far, not just
    /// the new part, so sending the same charge twice takes the money once. Returns what was taken.
    pub fn charge(env: Env, key: BytesN<32>, total: i128) -> Result<i128, Error> {
        let server: Address = env.storage().instance().get(&Slot::Server).unwrap();
        server.require_auth();
        let slot = Slot::Key(key.clone());
        let mut api: ApiKey = env.storage().persistent().get(&slot).ok_or(Error::NoKey)?;
        let amount = total.checked_sub(api.spent).ok_or(Error::BadAmount)?;
        if amount <= 0 {
            return Ok(0);
        }
        if total > api.limit {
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
        Charged { owner: api.owner, key, amount }.publish(&env);
        Ok(amount)
    }

    pub fn balance(env: Env, owner: Address) -> i128 {
        balance(&env, &owner)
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
