use super::*;
use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    token::StellarAssetClient,
    IntoVal,
};

struct World {
    env: Env,
    sip: SipClient<'static>,
    money: TokenClient<'static>,
    server: Address,
    ann: Address,
    key: BytesN<32>,
}

/// Ann has 100, puts 50 in, and makes a key that can spend 20.
fn world() -> World {
    let env = Env::default();
    env.mock_all_auths();
    let token = env.register_stellar_asset_contract_v2(Address::generate(&env)).address();
    let (server, ann) = (Address::generate(&env), Address::generate(&env));
    StellarAssetClient::new(&env, &token).mint(&ann, &100);
    let sip = SipClient::new(&env, &env.register(Sip, (token.clone(), server.clone())));
    let key = BytesN::from_array(&env, &[7; 32]);
    sip.deposit(&ann, &50);
    sip.set_key(&ann, &key, &20);
    World { money: TokenClient::new(&env, &token), env, sip, server, ann, key }
}

#[test]
fn pay_for_use_and_take_the_rest() {
    let w = world();
    assert_eq!(w.sip.charge(&w.key, &5), 5);
    assert_eq!(w.sip.charge(&w.key, &12), 7);
    assert_eq!((w.money.balance(&w.server), w.sip.balance(&w.ann)), (12, 38));
    w.sip.withdraw(&w.ann, &38);
    assert_eq!((w.money.balance(&w.ann), w.money.balance(&w.sip.address)), (88, 0));
}

#[test]
fn the_same_charge_twice_takes_money_once() {
    let w = world();
    assert_eq!(w.sip.charge(&w.key, &5), 5);
    assert_eq!(w.sip.charge(&w.key, &5), 0);
    assert_eq!(w.sip.charge(&w.key, &3), 0);
    assert_eq!(w.sip.charge(&w.key, &-1), 0);
    assert_eq!(w.money.balance(&w.server), 5);
}

#[test]
fn a_key_never_passes_its_limit() {
    let w = world();
    assert_eq!(w.sip.try_charge(&w.key, &21), Err(Ok(Error::OverLimit)));
    w.sip.charge(&w.key, &20);
    assert_eq!(w.sip.try_charge(&w.key, &21), Err(Ok(Error::OverLimit)));
    assert_eq!(w.sip.balance(&w.ann), 30);
}

#[test]
fn turning_a_key_off_and_on_keeps_what_it_spent() {
    let w = world();
    w.sip.charge(&w.key, &5);
    w.sip.set_key(&w.ann, &w.key, &0);
    assert_eq!(w.sip.try_charge(&w.key, &6), Err(Ok(Error::OverLimit)));
    w.sip.set_key(&w.ann, &w.key, &10);
    assert_eq!(w.sip.key(&w.key).unwrap().spent, 5);
    assert_eq!(w.sip.charge(&w.key, &10), 5);
}

#[test]
fn nobody_spends_another_persons_money() {
    let w = world();
    let bob = Address::generate(&w.env);
    assert_eq!(w.sip.try_withdraw(&bob, &1), Err(Ok(Error::NotEnough)));
    assert_eq!(w.sip.try_set_key(&bob, &w.key, &50), Err(Ok(Error::NotYourKey)));
    // Bob has a key but no money. Ann's 50 sit in the same contract and stay there.
    let bobs = BytesN::from_array(&w.env, &[8; 32]);
    w.sip.set_key(&bob, &bobs, &50);
    assert_eq!(w.sip.try_charge(&bobs, &1), Err(Ok(Error::NotEnough)));
    assert_eq!(w.sip.balance(&w.ann), 50);
}

#[test]
fn bad_amounts_and_unknown_keys_are_refused() {
    let w = world();
    for n in [0, -1] {
        assert_eq!(w.sip.try_deposit(&w.ann, &n), Err(Ok(Error::BadAmount)));
        assert_eq!(w.sip.try_withdraw(&w.ann, &n), Err(Ok(Error::BadAmount)));
    }
    assert_eq!(w.sip.try_withdraw(&w.ann, &51), Err(Ok(Error::NotEnough)));
    assert_eq!(w.sip.try_set_key(&w.ann, &w.key, &-1), Err(Ok(Error::BadAmount)));
    assert_eq!(w.sip.try_charge(&BytesN::from_array(&w.env, &[9; 32]), &1), Err(Ok(Error::NoKey)));
}

/// Only the right person's signature counts. Here Mallory signs, and every call must fail.
#[test]
fn signatures_are_checked() {
    let w = world();
    let mallory = Address::generate(&w.env);
    let signed = |f: &'static str, args: soroban_sdk::Vec<soroban_sdk::Val>| {
        w.env.mock_auths(&[MockAuth {
            address: &mallory,
            invoke: &MockAuthInvoke { contract: &w.sip.address, fn_name: f, args, sub_invokes: &[] },
        }]);
    };
    signed("withdraw", (&w.ann, 1i128).into_val(&w.env));
    assert!(w.sip.try_withdraw(&w.ann, &1).is_err());
    signed("deposit", (&w.ann, 1i128).into_val(&w.env));
    assert!(w.sip.try_deposit(&w.ann, &1).is_err());
    signed("set_key", (&w.ann, &w.key, 50i128).into_val(&w.env));
    assert!(w.sip.try_set_key(&w.ann, &w.key, &50).is_err());
    signed("charge", (&w.key, 1i128).into_val(&w.env));
    assert!(w.sip.try_charge(&w.key, &1).is_err());
    assert_eq!((w.sip.balance(&w.ann), w.money.balance(&w.server)), (50, 0));
}

#[test]
fn keys_are_listed_once_and_have_a_maximum() {
    let w = world();
    w.sip.set_key(&w.ann, &w.key, &30); // a new limit is not a new key
    for n in 100..119 {
        w.sip.set_key(&w.ann, &BytesN::from_array(&w.env, &[n; 32]), &1);
    }
    let keys = w.sip.keys(&w.ann);
    assert_eq!((keys.len(), keys.get(0).unwrap().1.limit), (20, 30));
    let extra = BytesN::from_array(&w.env, &[200; 32]);
    assert_eq!(w.sip.try_set_key(&w.ann, &extra, &1), Err(Ok(Error::TooManyKeys)));
    w.sip.set_key(&w.ann, &w.key, &0); // the old ones still work
    assert_eq!(w.sip.keys(&w.server).len(), 0);
}
