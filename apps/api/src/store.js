import crypto from "node:crypto";
import {
  DEFAULT_ROUTES,
  TRANSIT_TREASURY_PUBLIC_KEY,
  buildTransitMemo,
  calculateFareSplit,
  createPaymentUri,
  isValidStellarPublicKey,
  stroopsToXlm,
} from "../../../packages/stellar-sdk/src/index.js";

export class TransitStore {
  constructor(network = "testnet") {
    this.network = network;
    this.routes = new Map(
      DEFAULT_ROUTES.map((route) => [
        route.code,
        {
          ...route,
          stops: [...route.stops],
          totalRides: 0,
          totalCollectedStroops: 0,
        },
      ]),
    );
    this.receipts = [];
    this.commuters = new Map();
  }

  listRoutes() {
    return Array.from(this.routes.values()).map((r) => ({
      ...r,
      totalCollectedXlm: stroopsToXlm(r.totalCollectedStroops),
    }));
  }

  getRoute(code) {
    const route = this.routes.get(String(code || "").toUpperCase());
    if (!route) return null;
    return {
      ...route,
      totalCollectedXlm: stroopsToXlm(route.totalCollectedStroops),
    };
  }

  quoteFare({ routeCode, busId, commuterPublicKey }) {
    const route = this.getRoute(routeCode);
    if (!route) {
      return { error: "ROUTE_NOT_FOUND", status: 404 };
    }
    if (!route.active) {
      return { error: "ROUTE_INACTIVE", status: 400 };
    }
    if (!busId || typeof busId !== "string" || !busId.trim()) {
      return { error: "INVALID_BUS_ID", status: 400 };
    }
    if (commuterPublicKey && !isValidStellarPublicKey(commuterPublicKey)) {
      return { error: "INVALID_COMMUTER_KEY", status: 400 };
    }

    const memo = buildTransitMemo(route.code, busId);
    const split = calculateFareSplit(route.fareStroops);
    const paymentUri = createPaymentUri({
      destination: route.operatorPublicKey,
      amountXlm: route.fareXlm,
      memo,
      routeCode: route.code,
      busId,
      network: this.network,
    });

    return {
      status: 200,
      quote: {
        network: this.network,
        routeCode: route.code,
        routeName: route.name,
        busId: busId.trim().toUpperCase(),
        commuterPublicKey: commuterPublicKey || null,
        operatorPublicKey: route.operatorPublicKey,
        treasuryPublicKey: TRANSIT_TREASURY_PUBLIC_KEY,
        farePen: route.farePen,
        memo,
        paymentUri,
        split,
      },
    };
  }

  settleFare({ routeCode, busId, commuterPublicKey, txHash }) {
    if (!isValidStellarPublicKey(commuterPublicKey)) {
      return { error: "INVALID_COMMUTER_KEY", status: 400 };
    }

    const quoted = this.quoteFare({ routeCode, busId, commuterPublicKey });
    if (quoted.error) {
      return quoted;
    }

    const route = this.routes.get(quoted.quote.routeCode);
    const resolvedHash =
      typeof txHash === "string" && /^[a-fA-F0-9]{64}$/.test(txHash.trim())
        ? txHash.trim().toLowerCase()
        : crypto.randomBytes(32).toString("hex");

    const { split, memo, busId: normalizedBusId } = quoted.quote;

    route.totalRides += 1;
    route.totalCollectedStroops += split.fareStroops;

    const prevCommuter = this.commuters.get(commuterPublicKey) || {
      publicKey: commuterPublicKey,
      ridesCount: 0,
      loyaltyPoints: 0,
      lastRideAt: null,
    };

    const now = new Date().toISOString();
    const updatedCommuter = {
      publicKey: commuterPublicKey,
      ridesCount: prevCommuter.ridesCount + 1,
      loyaltyPoints: prevCommuter.loyaltyPoints + split.loyaltyPoints,
      lastRideAt: now,
    };
    this.commuters.set(commuterPublicKey, updatedCommuter);

    const receipt = {
      id: `rcpt_${crypto.randomBytes(6).toString("hex")}`,
      network: this.network,
      txHash: resolvedHash,
      mode: txHash ? "onchain" : "testnet-simulated",
      routeCode: route.code,
      routeName: route.name,
      busId: normalizedBusId,
      commuterPublicKey,
      operatorPublicKey: route.operatorPublicKey,
      treasuryPublicKey: TRANSIT_TREASURY_PUBLIC_KEY,
      memo,
      farePen: route.farePen,
      ...split,
      commuterLoyaltyPoints: updatedCommuter.loyaltyPoints,
      settledAt: now,
    };

    this.receipts.unshift(receipt);
    if (this.receipts.length > 100) {
      this.receipts.length = 100;
    }

    return { status: 201, receipt };
  }

  listReceipts(limit = 20) {
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
    return this.receipts.slice(0, safeLimit);
  }

  getStats() {
    let totalRides = 0;
    let totalCollectedStroops = 0;
    let activeRoutes = 0;

    for (const route of this.routes.values()) {
      if (route.active) activeRoutes += 1;
      totalRides += route.totalRides;
      totalCollectedStroops += route.totalCollectedStroops;
    }

    const totalOperatorStroops = this.receipts.reduce(
      (sum, r) => sum + r.operatorStroops,
      0,
    );
    const totalTreasuryStroops = this.receipts.reduce(
      (sum, r) => sum + r.treasuryStroops,
      0,
    );

    return {
      network: this.network,
      activeRoutes,
      totalRides,
      uniqueCommuters: this.commuters.size,
      totalCollectedStroops,
      totalCollectedXlm: stroopsToXlm(totalCollectedStroops),
      totalOperatorXlm: stroopsToXlm(totalOperatorStroops),
      totalTreasuryXlm: stroopsToXlm(totalTreasuryStroops),
    };
  }
}
