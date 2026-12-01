# MiRuta Stellar Architecture

## System Overview

MiRuta Stellar connects bus commuters, fleet operators, and a municipal transit treasury using Stellar payment rails and Soroban smart contracts.

```
+-------------------+        SEP-0007 / REST         +-----------------------+
| Commuter / Bus UI | -----------------------------> | MiRuta Settlement API |
|   (apps/web)      |                                |      (apps/api)       |
+-------------------+                                +-----------+-----------+
                                                                 |
                                                     packages/stellar-sdk
                                                                 |
                              +----------------------------------+----------------------------------+
                              v                                                                     v
                +---------------------------+                                         +---------------------------+
                |  Horizon & Soroban RPC    |                                         |  MiRutaTransitContract    |
                |  (Stellar Testnet/Mainnet)|                                         |  (Soroban Smart Contract) |
                +---------------------------+                                         +---------------------------+
                                                                                                    |
                                                                               +--------------------+--------------------+
                                                                               v                                         v
                                                                      95% Bus Operator                          5% Transit Treasury
```

## Fare Flow

1. **Route Discovery**: The commuter selects an active bus corridor (e.g., `CORREDOR-301`, `METRO-EX1`, `ROJO-201`, `ALIM-PUCP`).
2. **Fare Quote & Memo**: `packages/stellar-sdk` calculates the fare in stroops (`1 XLM = 10,000,000 stroops`), computes the 95%/5% split, formats a `<= 28 byte` memo (`MR:<CODE>:<BUS>`), and builds a SEP-0007 `web+stellar:pay` URI.
3. **Atomic Settlement**:
   - **On-chain (Soroban)**: `MiRutaTransitContract::pay_fare` verifies `commuter.require_auth()`, transfers `95%` to the route's bus operator and `5%` to the transit treasury, records a `RideReceipt`, and awards `+10` loyalty points.
   - **Horizon Verification**: `StellarTransitClient` queries Horizon (`/accounts`, `/transactions`) and Soroban RPC (`getHealth`) to verify testnet accounts and transaction memos.
