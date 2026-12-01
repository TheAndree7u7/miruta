import { STELLAR_NETWORKS } from "./config.js";
import { isValidStellarPublicKey } from "./fareEngine.js";

/**
 * Lightweight Horizon & Soroban RPC client built on native fetch.
 */
export class StellarTransitClient {
  constructor(network = "testnet", fetchImpl = globalThis.fetch) {
    this.network = STELLAR_NETWORKS[network] || STELLAR_NETWORKS.testnet;
    this.fetch = fetchImpl;
  }

  async getAccount(publicKey) {
    if (!isValidStellarPublicKey(publicKey)) {
      throw new Error("Invalid Stellar public key");
    }

    const res = await this.fetch(
      `${this.network.horizonUrl}/accounts/${publicKey}`,
    );
    if (!res.ok) {
      return { exists: false, status: res.status, publicKey };
    }

    const data = await res.json();
    const nativeBalance =
      data.balances?.find((b) => b.asset_type === "native")?.balance ?? "0";

    return {
      exists: true,
      publicKey: data.account_id,
      sequence: data.sequence,
      xlmBalance: nativeBalance,
      subentryCount: data.subentry_count,
    };
  }

  async getXlmBalance(publicKey) {
    const account = await this.getAccount(publicKey);
    return account.exists ? account.xlmBalance : "0";
  }

  async fundTestnetAccount(publicKey) {
    if (!this.network.friendbotUrl) {
      throw new Error("Friendbot is only available on testnet");
    }
    if (!isValidStellarPublicKey(publicKey)) {
      throw new Error("Invalid Stellar public key");
    }

    const res = await this.fetch(
      `${this.network.friendbotUrl}?addr=${encodeURIComponent(publicKey)}`,
    );
    if (!res.ok) {
      const text = await res.text();
      return { funded: false, status: res.status, error: text };
    }

    const data = await res.json();
    return {
      funded: true,
      hash: data.hash,
      ledger: data.ledger,
    };
  }

  async getTransaction(txHash) {
    if (!txHash || typeof txHash !== "string") {
      throw new Error("Transaction hash is required");
    }

    const res = await this.fetch(
      `${this.network.horizonUrl}/transactions/${encodeURIComponent(txHash)}`,
    );
    if (!res.ok) {
      return { found: false, status: res.status, hash: txHash };
    }

    const tx = await res.json();
    return {
      found: true,
      hash: tx.hash,
      successful: tx.successful,
      ledger: tx.ledger,
      memo: tx.memo ?? null,
      memoType: tx.memo_type ?? null,
      sourceAccount: tx.source_account,
      createdAt: tx.created_at,
    };
  }

  async verifyFareTransaction(txHash, expectedMemo) {
    const tx = await this.getTransaction(txHash);
    if (!tx.found) {
      return { verified: false, reason: "TRANSACTION_NOT_FOUND", tx };
    }
    if (!tx.successful) {
      return { verified: false, reason: "TRANSACTION_FAILED", tx };
    }
    if (expectedMemo && tx.memo !== expectedMemo) {
      return { verified: false, reason: "MEMO_MISMATCH", tx };
    }
    return { verified: true, reason: "VERIFIED", tx };
  }

  async getSorobanHealth() {
    const res = await this.fetch(this.network.sorobanRpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getHealth",
      }),
    });

    if (!res.ok) {
      return { healthy: false, status: res.status };
    }

    const payload = await res.json();
    return {
      healthy: payload?.result?.status === "healthy",
      result: payload?.result ?? null,
    };
  }
}
