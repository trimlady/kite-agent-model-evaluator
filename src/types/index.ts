/**
 * Core Type Definitions for kite-agent-model-evaluator
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

export interface X402PaymentRequirement {
  scheme: "x402";
  network: "kite-testnet" | "kite-mainnet";
  chainId: number; // 2368 for Kite Testnet
  payee: string;
  amount: bigint;
  tokenAddress: string;
  nonce: string;
  expiry: number;
}

export interface X402Receipt {
  receiptId: string;
  payer: string;
  payee: string;
  amount: bigint;
  signature: string;
  timestamp: number;
  blockNumber?: number;
}

export interface AgentConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

export interface ExecutionRecord {
  id: string;
  status: "PENDING" | "VERIFIED" | "FAILED";
  timestamp: number;
  payloadDigest: string;
  receipt?: X402Receipt;
}

/**
 * Boundary validation helpers for x402 payment requirements.
 * Guards against malformed or expired requirements before settlement.
 */
export function isValidX402PaymentRequirement(
  req: X402PaymentRequirement,
  now: number = Date.now(),
): boolean {
  if (!req || req.scheme !== "x402") return false;
  if (req.network !== "kite-testnet" && req.network !== "kite-mainnet") {
    return false;
  }
  if (!Number.isInteger(req.chainId) || req.chainId <= 0) return false;
  if (typeof req.payee !== "string" || req.payee.trim().length === 0) {
    return false;
  }
  if (typeof req.tokenAddress !== "string" || req.tokenAddress.trim().length === 0) {
    return false;
  }
  if (typeof req.nonce !== "string" || req.nonce.trim().length === 0) {
    return false;
  }
  if (typeof req.amount !== "bigint" || req.amount <= 0n) return false;
  if (!Number.isFinite(req.expiry) || req.expiry <= now) return false;
  return true;
}

/**
 * Boundary validation helper for agent configuration.
 * Ensures identifiers are non-empty and timeouts are within a sane range.
 */
export function isValidAgentConfig(config: AgentConfig): boolean {
  if (!config) return false;
  if (typeof config.agentId !== "string" || config.agentId.trim().length === 0) {
    return false;
  }
  if (
    typeof config.accountAddress !== "string" ||
    config.accountAddress.trim().length === 0
  ) {
    return false;
  }
  if (
    typeof config.rpcEndpoint !== "string" ||
    config.rpcEndpoint.trim().length === 0
  ) {
    return false;
  }
  if (
    typeof config.settlementThreshold !== "bigint" ||
    config.settlementThreshold < 0n
  ) {
    return false;
  }
  if (
    !Number.isFinite(config.timeoutMs) ||
    config.timeoutMs <= 0 ||
    config.timeoutMs > 24 * 60 * 60 * 1000
  ) {
    return false;
  }
  return true;
}

/**
 * Boundary validation helper for execution records.
 * VERIFIED records must carry a receipt; FAILED/PENDING records must not.
 */
export function isValidExecutionRecord(record: ExecutionRecord): boolean {
  if (!record) return false;
  if (typeof record.id !== "string" || record.id.trim().length === 0) {
    return false;
  }
  if (
    record.status !== "PENDING" &&
    record.status !== "VERIFIED" &&
    record.status !== "FAILED"
  ) {
    return false;
  }
  if (!Number.isFinite(record.timestamp) || record.timestamp <= 0) return false;
  if (
    typeof record.payloadDigest !== "string" ||
    record.payloadDigest.trim().length === 0
  ) {
    return false;
  }
  if (record.status === "VERIFIED" && !record.receipt) return false;
  if (record.status !== "VERIFIED" && record.receipt) return false;
  return true;
}
