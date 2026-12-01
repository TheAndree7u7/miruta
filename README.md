# MiRuta Stellar

Decentralized public transit & bus fare settlement platform built on **Stellar** and **Soroban**.

MiRuta enables commuters to pay bus fares with instant finality, verifiable on-chain route registries, automatic **95% operator / 5% transit treasury** revenue splits, and on-chain commuter loyalty rewards.

## Core Capabilities

- **Soroban Transit Smart Contract (`contracts/miruta-transit`)**: On-chain route registry, fare enforcement, atomic 95/5 token split, ride receipts, and commuter loyalty points.
- **Stellar Fare SDK (`packages/stellar-sdk`)**: Stroops/XLM fare math, 28-byte Stellar memo builder (`MR:<ROUTE>:<BUS>`), SEP-0007 `web+stellar:pay` URI generation/parsing, and Horizon + Soroban RPC client.
- **Settlement & Telemetry API (`apps/api`)**: Zero-dependency Node.js HTTP API for fare quotes, settlement recording, route catalog, and network telemetry.
- **Commuter & Bus Console (`apps/web`)**: Dark-mode web UI for selecting Lima transit routes, generating SEP-0007 tap-to-pay QR/URIs, simulating bus fare settlements, and inspecting receipts.

> Architecture details: see [docs/architecture.md](docs/architecture.md).
