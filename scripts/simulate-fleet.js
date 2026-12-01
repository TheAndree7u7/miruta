import { SAMPLE_COMMUTER_PUBLIC_KEY } from "../packages/stellar-sdk/src/index.js";
import { TransitStore } from "../apps/api/src/store.js";

const store = new TransitStore("testnet");

const simulatedTrips = [
  { routeCode: "CORREDOR-301", busId: "BUS-301A" },
  { routeCode: "METRO-EX1", busId: "BUS-EX04" },
  { routeCode: "ROJO-201", busId: "BUS-201B" },
  { routeCode: "ALIM-PUCP", busId: "BUS-PU07" },
];

const rows = [];
for (const trip of simulatedTrips) {
  const result = store.settleFare({
    routeCode: trip.routeCode,
    busId: trip.busId,
    commuterPublicKey: SAMPLE_COMMUTER_PUBLIC_KEY,
  });

  if (result.error) {
    console.error("Simulation failed:", result);
    process.exit(1);
  }

  const { receipt } = result;
  rows.push({
    route: receipt.routeCode,
    bus: receipt.busId,
    memo: receipt.memo,
    fareXlm: receipt.fareXlm,
    operator95: receipt.operatorXlm,
    treasury5: receipt.treasuryXlm,
    loyaltyPts: receipt.commuterLoyaltyPoints,
  });
}

console.log("=== MiRuta Stellar Fleet Settlement Simulation (Testnet) ===");
console.table(rows);
console.log("Network stats:", store.getStats());
