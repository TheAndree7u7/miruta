# MiRuta Stellar

Decentralized public transit & bus fare settlement platform built on **Stellar** and **Soroban**.

MiRuta enables commuters to pay bus fares with instant finality, verifiable on-chain route registries, automatic **95% operator / 5% transit treasury** revenue splits, and on-chain commuter loyalty rewards (`+10` points per validated trip).

## Project Structure

```text
miruta/
├── apps/
│   ├── api/                  # Zero-dependency Node.js HTTP settlement & telemetry API
│   └── web/                  # Dark-mode Commuter & Bus Tap-to-Pay console UI
├── contracts/
│   └── miruta-transit/       # Soroban Rust smart contract (routes, 95/5 split, loyalty)
├── docs/
│   └── architecture.md       # System & Stellar transaction flow
├── packages/
│   └── stellar-sdk/          # Fare math (stroops), <=28B memo, SEP-0007 URI, Horizon RPC
├── scripts/
│   ├── deploy-testnet.ps1    # Stellar CLI deploy script (PowerShell)
│   ├── deploy-testnet.sh     # Stellar CLI deploy script (Bash)
│   └── simulate-fleet.js     # CLI fleet settlement simulator
└── .github/workflows/ci.yml  # Automated test & simulator CI
```

## Quickstart (Node.js >= 20, Zero External Dependencies)

```bash
# 1. Run all SDK and API tests
npm test

# 2. Simulate 4 Lima bus corridor fare settlements
node scripts/simulate-fleet.js

# 3. Start the MiRuta API + Web Console (http://localhost:3030)
npm start
```

## REST API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Service health & active Stellar network (`testnet` / `mainnet`) |
| `GET` | `/api/routes` | List active bus corridors with live ride & XLM totals |
| `GET` | `/api/routes/:code` | Fetch details for a single bus route |
| `POST` | `/api/fares/quote` | Compute 95/5 split, Stellar `MR:<CODE>:<BUS>` memo, and SEP-0007 URI |
| `POST` | `/api/fares/settle` | Settle a bus ride, update route totals, and award commuter loyalty points |
| `GET` | `/api/receipts` | List recent fare settlement receipts |
| `GET` | `/api/stats` | Aggregated rides, XLM collected, operator payouts, and treasury share |

## Soroban Smart Contract (`contracts/miruta-transit`)

The `MiRutaTransitContract` implements:
- `initialize(admin, token, treasury)`
- `register_route(code, name, fare_stroops, operator)`
- `set_route_status(code, active)` / `update_fare(code, new_fare_stroops)`
- `pay_fare(commuter, route_code, bus_id)` -> atomic 95% operator / 5% treasury split + `+10` loyalty points
- `get_route(code)` / `get_commuter_stats(commuter)` / `get_network_stats()`

Deploy to Stellar Testnet with the Stellar CLI:

```powershell
./scripts/deploy-testnet.ps1
```

Or on Linux/macOS:

```bash
./scripts/deploy-testnet.sh
```

> Architecture details: see [docs/architecture.md](docs/architecture.md).
