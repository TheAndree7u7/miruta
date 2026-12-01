use super::*;
use soroban_sdk::{testutils::Address as _, token, Env, String};

fn setup_test_env() -> (
    Env,
    MiRutaTransitContractClient<'static>,
    Address,
    Address,
    Address,
    Address,
    Address,
) {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(MiRutaTransitContract, ());
    let client = MiRutaTransitContractClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    let treasury = Address::generate(&env);
    let operator = Address::generate(&env);
    let commuter = Address::generate(&env);

    let token_admin = Address::generate(&env);
    let token_contract = env.register_stellar_asset_contract_v2(token_admin);
    let token_address = token_contract.address();
    let token_sac = token::StellarAssetClient::new(&env, &token_address);
    token_sac.mint(&commuter, &100_000_000);

    client.initialize(&admin, &token_address, &treasury);

    (
        env,
        client,
        admin,
        token_address,
        treasury,
        operator,
        commuter,
    )
}

#[test]
fn test_initialize_and_register_route() {
    let (env, client, _admin, _token, _treasury, operator, _commuter) = setup_test_env();
    let code = symbol_short!("C301");
    let name = String::from_str(&env, "Corredor Azul 301");

    let route = client.register_route(&code, &name, &6_500_000, &operator);
    assert_eq!(route.code, code);
    assert_eq!(route.fare_stroops, 6_500_000);
    assert!(route.active);
    assert_eq!(route.total_rides, 0);

    let fetched = client.get_route(&code);
    assert_eq!(fetched, route);
}

#[test]
fn test_pay_fare_splits_and_loyalty() {
    let (env, client, _admin, token_address, treasury, operator, commuter) = setup_test_env();
    let code = symbol_short!("EX1");
    let bus_id = symbol_short!("BUS104");
    let name = String::from_str(&env, "Metropolitano Expreso 1");

    client.register_route(&code, &name, &10_000_000, &operator);
    let receipt = client.pay_fare(&commuter, &code, &bus_id);

    assert_eq!(receipt.fare_stroops, 10_000_000);
    assert_eq!(receipt.operator_share, 9_500_000);
    assert_eq!(receipt.treasury_share, 500_000);

    let token_client = token::Client::new(&env, &token_address);
    assert_eq!(token_client.balance(&operator), 9_500_000);
    assert_eq!(token_client.balance(&treasury), 500_000);
    assert_eq!(token_client.balance(&commuter), 90_000_000);

    let stats = client.get_commuter_stats(&commuter);
    assert_eq!(stats.rides_count, 1);
    assert_eq!(stats.loyalty_points, 10);

    let (total_rides, total_fares) = client.get_network_stats();
    assert_eq!(total_rides, 1);
    assert_eq!(total_fares, 10_000_000);
}

#[test]
fn test_inactive_route_rejected() {
    let (env, client, _admin, _token, _treasury, operator, commuter) = setup_test_env();
    let code = symbol_short!("R201");
    let bus_id = symbol_short!("BUS22");
    let name = String::from_str(&env, "Corredor Rojo 201");

    client.register_route(&code, &name, &7_000_000, &operator);
    client.set_route_status(&code, &false);

    let result = client.try_pay_fare(&commuter, &code, &bus_id);
    assert!(result.is_err());
}
