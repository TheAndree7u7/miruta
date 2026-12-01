$ErrorActionPreference = "Stop"

Write-Host "==> 1. Generating / verifying Stellar Testnet identities..."
stellar keys generate miruta-admin --network testnet --fund 2>$null
if ($LASTEXITCODE -ne 0) { Write-Host "Using existing miruta-admin key." }

stellar keys generate miruta-treasury --network testnet --fund 2>$null
if ($LASTEXITCODE -ne 0) { Write-Host "Using existing miruta-treasury key." }

$AdminAddr = stellar keys address miruta-admin
$TreasuryAddr = stellar keys address miruta-treasury

Write-Host "==> 2. Building Soroban MiRutaTransitContract..."
stellar contract build

$WasmPath = "target/wasm32v1-none/release/miruta_transit.wasm"
if (-not (Test-Path $WasmPath)) {
    $WasmPath = "target/wasm32-unknown-unknown/release/miruta_transit.wasm"
}

Write-Host "==> 3. Deploying contract to Stellar Testnet..."
$ContractId = stellar contract deploy `
    --wasm $WasmPath `
    --source miruta-admin `
    --network testnet

Write-Host "Contract deployed: $ContractId"

$XlmSacId = stellar contract id asset --asset native --network testnet

Write-Host "==> 4. Initializing contract..."
stellar contract invoke `
    --id $ContractId `
    --source miruta-admin `
    --network testnet `
    -- initialize `
    --admin $AdminAddr `
    --token $XlmSacId `
    --treasury $TreasuryAddr

Write-Host "==> 5. Registering CORREDOR-301 route..."
stellar contract invoke `
    --id $ContractId `
    --source miruta-admin `
    --network testnet `
    -- register_route `
    --code C301 `
    --name "Corredor Azul 301" `
    --fare_stroops 6500000 `
    --operator $AdminAddr

Write-Host "Done! MiRuta Soroban contract ready on Testnet: $ContractId"
