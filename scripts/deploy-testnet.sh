#!/usr/bin/env bash
set -euo pipefail

echo "==> 1. Generating / verifying Stellar Testnet identities..."
stellar keys generate miruta-admin --network testnet --fund || true
stellar keys generate miruta-treasury --network testnet --fund || true

ADMIN_ADDR=$(stellar keys address miruta-admin)
TREASURY_ADDR=$(stellar keys address miruta-treasury)

echo "==> 2. Building Soroban MiRutaTransitContract..."
stellar contract build

WASM_PATH="target/wasm32v1-none/release/miruta_transit.wasm"
if [ ! -f "$WASM_PATH" ]; then
  WASM_PATH="target/wasm32-unknown-unknown/release/miruta_transit.wasm"
fi

echo "==> 3. Deploying contract to Stellar Testnet..."
CONTRACT_ID=$(stellar contract deploy \
  --wasm "$WASM_PATH" \
  --source miruta-admin \
  --network testnet)

echo "Contract deployed: $CONTRACT_ID"

XLM_SAC_ID=$(stellar contract id asset --asset native --network testnet)

echo "==> 4. Initializing contract..."
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source miruta-admin \
  --network testnet \
  -- initialize \
  --admin "$ADMIN_ADDR" \
  --token "$XLM_SAC_ID" \
  --treasury "$TREASURY_ADDR"

echo "==> 5. Registering CORREDOR-301 route..."
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source miruta-admin \
  --network testnet \
  -- register_route \
  --code C301 \
  --name "Corredor Azul 301" \
  --fare_stroops 6500000 \
  --operator "$ADMIN_ADDR"

echo "Done! MiRuta Soroban contract ready on Testnet: $CONTRACT_ID"
