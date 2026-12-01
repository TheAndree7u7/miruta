#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token, Address, Env,
    String, Symbol,
};

const OPERATOR_SHARE_BPS: i128 = 9_500;
const BPS_DENOMINATOR: i128 = 10_000;
const LOYALTY_POINTS_PER_RIDE: u64 = 10;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum TransitError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    RouteAlreadyExists = 3,
    RouteNotFound = 4,
    RouteInactive = 5,
    InvalidFare = 6,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Admin,
    Token,
    Treasury,
    Route(Symbol),
    Commuter(Address),
    TotalFares,
    TotalRides,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RouteInfo {
    pub code: Symbol,
    pub name: String,
    pub fare_stroops: i128,
    pub operator: Address,
    pub active: bool,
    pub total_rides: u64,
    pub total_collected: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CommuterStats {
    pub rides_count: u64,
    pub loyalty_points: u64,
    pub last_ride_ts: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RideReceipt {
    pub commuter: Address,
    pub route_code: Symbol,
    pub bus_id: Symbol,
    pub fare_stroops: i128,
    pub operator_share: i128,
    pub treasury_share: i128,
    pub timestamp: u64,
}

#[contract]
pub struct MiRutaTransitContract;

#[contractimpl]
impl MiRutaTransitContract {
    /// Initializes the transit contract with admin, payment token (e.g. XLM SAC), and treasury.
    pub fn initialize(
        env: Env,
        admin: Address,
        token: Address,
        treasury: Address,
    ) -> Result<(), TransitError> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(TransitError::AlreadyInitialized);
        }

        admin.require_auth();

        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage().instance().set(&DataKey::Treasury, &treasury);
        env.storage().instance().set(&DataKey::TotalFares, &0_i128);
        env.storage().instance().set(&DataKey::TotalRides, &0_u64);

        Ok(())
    }

    /// Registers a new public transit bus route with its fare in stroops and operator payout address.
    pub fn register_route(
        env: Env,
        code: Symbol,
        name: String,
        fare_stroops: i128,
        operator: Address,
    ) -> Result<RouteInfo, TransitError> {
        let admin = Self::require_admin(&env)?;
        admin.require_auth();

        if fare_stroops <= 0 {
            return Err(TransitError::InvalidFare);
        }

        let route_key = DataKey::Route(code.clone());
        if env.storage().persistent().has(&route_key) {
            return Err(TransitError::RouteAlreadyExists);
        }

        let route = RouteInfo {
            code: code.clone(),
            name,
            fare_stroops,
            operator,
            active: true,
            total_rides: 0,
            total_collected: 0,
        };

        env.storage().persistent().set(&route_key, &route);
        env.events().publish((symbol_short!("route"), code), true);

        Ok(route)
    }

    /// Enables or pauses a bus route.
    pub fn set_route_status(
        env: Env,
        code: Symbol,
        active: bool,
    ) -> Result<RouteInfo, TransitError> {
        let admin = Self::require_admin(&env)?;
        admin.require_auth();

        let route_key = DataKey::Route(code.clone());
        let mut route: RouteInfo = env
            .storage()
            .persistent()
            .get(&route_key)
            .ok_or(TransitError::RouteNotFound)?;

        route.active = active;
        env.storage().persistent().set(&route_key, &route);
        env.events().publish((symbol_short!("status"), code), active);

        Ok(route)
    }

    /// Updates the fare (in stroops) for an existing route.
    pub fn update_fare(
        env: Env,
        code: Symbol,
        new_fare_stroops: i128,
    ) -> Result<RouteInfo, TransitError> {
        let admin = Self::require_admin(&env)?;
        admin.require_auth();

        if new_fare_stroops <= 0 {
            return Err(TransitError::InvalidFare);
        }

        let route_key = DataKey::Route(code.clone());
        let mut route: RouteInfo = env
            .storage()
            .persistent()
            .get(&route_key)
            .ok_or(TransitError::RouteNotFound)?;

        route.fare_stroops = new_fare_stroops;
        env.storage().persistent().set(&route_key, &route);
        env.events()
            .publish((symbol_short!("fare_upd"), code), new_fare_stroops);

        Ok(route)
    }

    /// Pays a bus fare atomically: 95% goes to the bus operator and 5% goes to the transit treasury.
    pub fn pay_fare(
        env: Env,
        commuter: Address,
        route_code: Symbol,
        bus_id: Symbol,
    ) -> Result<RideReceipt, TransitError> {
        if !env.storage().instance().has(&DataKey::Admin) {
            return Err(TransitError::NotInitialized);
        }

        commuter.require_auth();

        let route_key = DataKey::Route(route_code.clone());
        let mut route: RouteInfo = env
            .storage()
            .persistent()
            .get(&route_key)
            .ok_or(TransitError::RouteNotFound)?;

        if !route.active {
            return Err(TransitError::RouteInactive);
        }

        let fare = route.fare_stroops;
        let operator_share = (fare * OPERATOR_SHARE_BPS) / BPS_DENOMINATOR;
        let treasury_share = fare - operator_share;

        let token_addr: Address = env
            .storage()
            .instance()
            .get(&DataKey::Token)
            .ok_or(TransitError::NotInitialized)?;
        let treasury_addr: Address = env
            .storage()
            .instance()
            .get(&DataKey::Treasury)
            .ok_or(TransitError::NotInitialized)?;

        let token_client = token::Client::new(&env, &token_addr);
        if operator_share > 0 {
            token_client.transfer(&commuter, &route.operator, &operator_share);
        }
        if treasury_share > 0 {
            token_client.transfer(&commuter, &treasury_addr, &treasury_share);
        }

        route.total_rides += 1;
        route.total_collected += fare;
        env.storage().persistent().set(&route_key, &route);

        let now = env.ledger().timestamp();
        let commuter_key = DataKey::Commuter(commuter.clone());
        let mut commuter_stats: CommuterStats = env
            .storage()
            .persistent()
            .get(&commuter_key)
            .unwrap_or(CommuterStats {
                rides_count: 0,
                loyalty_points: 0,
                last_ride_ts: 0,
            });
        commuter_stats.rides_count += 1;
        commuter_stats.loyalty_points += LOYALTY_POINTS_PER_RIDE;
        commuter_stats.last_ride_ts = now;
        env.storage().persistent().set(&commuter_key, &commuter_stats);

        let total_rides: u64 = env
            .storage()
            .instance()
            .get(&DataKey::TotalRides)
            .unwrap_or(0);
        let total_fares: i128 = env
            .storage()
            .instance()
            .get(&DataKey::TotalFares)
            .unwrap_or(0);
        env.storage()
            .instance()
            .set(&DataKey::TotalRides, &(total_rides + 1));
        env.storage()
            .instance()
            .set(&DataKey::TotalFares, &(total_fares + fare));

        let receipt = RideReceipt {
            commuter: commuter.clone(),
            route_code: route_code.clone(),
            bus_id: bus_id.clone(),
            fare_stroops: fare,
            operator_share,
            treasury_share,
            timestamp: now,
        };

        env.events()
            .publish((symbol_short!("fare"), route_code), receipt.clone());

        Ok(receipt)
    }

    pub fn get_route(env: Env, code: Symbol) -> Result<RouteInfo, TransitError> {
        env.storage()
            .persistent()
            .get(&DataKey::Route(code))
            .ok_or(TransitError::RouteNotFound)
    }

    pub fn get_commuter_stats(env: Env, commuter: Address) -> CommuterStats {
        env.storage()
            .persistent()
            .get(&DataKey::Commuter(commuter))
            .unwrap_or(CommuterStats {
                rides_count: 0,
                loyalty_points: 0,
                last_ride_ts: 0,
            })
    }

    pub fn get_network_stats(env: Env) -> (u64, i128) {
        let total_rides: u64 = env
            .storage()
            .instance()
            .get(&DataKey::TotalRides)
            .unwrap_or(0);
        let total_fares: i128 = env
            .storage()
            .instance()
            .get(&DataKey::TotalFares)
            .unwrap_or(0);
        (total_rides, total_fares)
    }

    fn require_admin(env: &Env) -> Result<Address, TransitError> {
        env.storage()
            .instance()
            .get(&DataKey::Admin)
            .ok_or(TransitError::NotInitialized)
    }
}

#[cfg(test)]
mod test;
