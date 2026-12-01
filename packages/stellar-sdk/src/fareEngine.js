import {
  LOYALTY_POINTS_PER_RIDE,
  OPERATOR_SHARE_BPS,
  STELLAR_NETWORKS,
  STROOPS_PER_XLM,
} from "./config.js";

const STELLAR_PUBLIC_KEY_RE = /^G[A-Z2-7]{55}$/;
const MAX_MEMO_BYTES = 28;

/**
 * Validates a Stellar G-address public key format.
 */
export function isValidStellarPublicKey(key) {
  return typeof key === "string" && STELLAR_PUBLIC_KEY_RE.test(key.trim());
}

/**
 * Converts XLM amount (string or number) to integer stroops.
 */
export function xlmToStroops(xlm) {
  const numeric = typeof xlm === "string" ? Number.parseFloat(xlm) : xlm;
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new RangeError("XLM amount must be a positive finite number");
  }
  return Math.round(numeric * STROOPS_PER_XLM);
}

/**
 * Converts integer stroops to a 7-decimal XLM string.
 */
export function stroopsToXlm(stroops) {
  if (!Number.isFinite(stroops) || stroops < 0) {
    throw new RangeError("Stroops must be a non-negative finite number");
  }
  return (Math.trunc(stroops) / STROOPS_PER_XLM).toFixed(7);
}

/**
 * Calculates the 95% operator / 5% treasury split in stroops plus loyalty points.
 */
export function calculateFareSplit(
  fareStroops,
  operatorBps = OPERATOR_SHARE_BPS,
) {
  if (!Number.isInteger(fareStroops) || fareStroops <= 0) {
    throw new RangeError("fareStroops must be a positive integer");
  }
  if (!Number.isInteger(operatorBps) || operatorBps < 0 || operatorBps > 10_000) {
    throw new RangeError("operatorBps must be an integer between 0 and 10000");
  }

  const operatorStroops = Math.floor((fareStroops * operatorBps) / 10_000);
  const treasuryStroops = fareStroops - operatorStroops;

  return {
    fareStroops,
    fareXlm: stroopsToXlm(fareStroops),
    operatorStroops,
    operatorXlm: stroopsToXlm(operatorStroops),
    treasuryStroops,
    treasuryXlm: stroopsToXlm(treasuryStroops),
    loyaltyPoints: LOYALTY_POINTS_PER_RIDE,
  };
}

/**
 * Builds a Stellar MemoText (<= 28 UTF-8 bytes) formatted as MR:<CODE>:<BUS>.
 */
export function buildTransitMemo(routeCode, busId) {
  const cleanRoute = String(routeCode ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 12);
  const cleanBus = String(busId ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 10);

  if (!cleanRoute || !cleanBus) {
    throw new Error("Both routeCode and busId are required to build a memo");
  }

  let memo = `MR:${cleanRoute}:${cleanBus}`;
  const encoder = new TextEncoder();
  while (encoder.encode(memo).length > MAX_MEMO_BYTES) {
    memo = memo.slice(0, -1);
  }
  return memo;
}

/**
 * Creates a SEP-0007 compatible web+stellar:pay URI for bus fare checkout.
 */
export function createPaymentUri({
  destination,
  amountXlm,
  memo,
  routeCode,
  busId,
  network = "testnet",
}) {
  if (!isValidStellarPublicKey(destination)) {
    throw new Error("Invalid destination Stellar public key");
  }

  const resolvedMemo = memo || buildTransitMemo(routeCode, busId);
  if (new TextEncoder().encode(resolvedMemo).length > MAX_MEMO_BYTES) {
    throw new Error("Memo exceeds Stellar 28-byte limit");
  }

  const normalizedAmount = stroopsToXlm(xlmToStroops(amountXlm));
  const netConfig = STELLAR_NETWORKS[network] || STELLAR_NETWORKS.testnet;

  const params = new URLSearchParams({
    destination: destination.trim(),
    amount: normalizedAmount,
    memo: resolvedMemo,
    memo_type: "MEMO_TEXT",
    msg: `MiRuta Bus Fare (${routeCode || resolvedMemo})`,
    network_passphrase: netConfig.networkPassphrase,
  });

  return `web+stellar:pay?${params.toString()}`;
}

/**
 * Parses and validates a SEP-0007 web+stellar:pay URI.
 */
export function parsePaymentUri(uri) {
  if (typeof uri !== "string" || !uri.startsWith("web+stellar:pay?")) {
    throw new Error("Unsupported Stellar payment URI");
  }

  const query = uri.slice("web+stellar:pay?".length);
  const params = new URLSearchParams(query);
  const destination = params.get("destination") || "";
  const amount = params.get("amount") || "";
  const memo = params.get("memo") || "";
  const memoType = params.get("memo_type") || "MEMO_TEXT";
  const msg = params.get("msg") || "";
  const networkPassphrase = params.get("network_passphrase") || "";

  if (!isValidStellarPublicKey(destination)) {
    throw new Error("Invalid destination in payment URI");
  }

  const fareStroops = xlmToStroops(amount);

  return {
    destination,
    amount,
    fareStroops,
    memo,
    memoType,
    msg,
    networkPassphrase,
  };
}
