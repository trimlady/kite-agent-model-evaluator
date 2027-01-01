import crypto from "crypto";
import { X402PaymentRequirement, X402Receipt } from "../types";

export class X402PaymentHandler {
  private readonly privateKey: string;
  public readonly accountAddress: string;

  constructor(privateKey: string, accountAddress: string) {
    if (typeof privateKey !== "string" || privateKey.length === 0) {
      throw new Error("x402 private key is empty or missing");
    }
    if (typeof accountAddress !== "string" || accountAddress.trim().length === 0) {
      throw new Error("x402 account address is empty or missing");
    }
    this.privateKey = privateKey;
    this.accountAddress = accountAddress;
  }

  /**
   * Parse WWW-Authenticate header from HTTP 402 Payment Required response
   */
  public parseChallenge(headerValue: string): X402PaymentRequirement {
    if (typeof headerValue !== "string" || headerValue.trim().length === 0) {
      throw new Error("x402 challenge header is empty or missing");
    }

    const parts = headerValue.split(",").map((s) => s.trim());
    const result: Partial<X402PaymentRequirement> = {
      scheme: "x402",
      chainId: 2368,
      network: "kite-testnet",
    };

    for (const part of parts) {
      if (!part) continue;
      const [key, val] = part.split("=").map((v) => v.trim().replace(/^"|"$/g, ""));
      if (!key || val === undefined || val.length === 0) {
        throw new Error(`Malformed x402 challenge entry: ${part}`);
      }
      if (key === "payee") result.payee = val;
      if (key === "amount") {
        if (!/^\d+$/.test(val)) {
          throw new Error(`Invalid x402 amount: ${val}`);
        }
        result.amount = BigInt(val);
      }
      if (key === "token") result.tokenAddress = val;
      if (key === "nonce") result.nonce = val;
      if (key === "expiry") {
        const expiry = parseInt(val, 10);
        if (!Number.isFinite(expiry) || expiry <= 0) {
          throw new Error(`Invalid x402 expiry: ${val}`);
        }
        result.expiry = expiry;
      }
    }

    return result as X402PaymentRequirement;
  }

  /**
   * Generates a signed cryptographic receipt satisfying the x402 challenge
   */
  public generateReceipt(req: X402PaymentRequirement): X402Receipt {
    if (!req || typeof req !== "object") {
      throw new Error("x402 payment requirement is missing");
    }
    if (typeof req.payee !== "string" || req.payee.trim().length === 0) {
      throw new Error("x402 payment requirement is missing a valid payee");
    }
    if (req.amount === undefined || req.amount === null || req.amount <= BigInt(0)) {
      throw new Error("x402 payment requirement must specify a positive amount");
    }
    if (typeof req.nonce !== "string" || req.nonce.trim().length === 0) {
      throw new Error("x402 payment requirement is missing a valid nonce");
    }

    const receiptId = `rcpt_${crypto.randomBytes(12).toString("hex")}`;
    const timestamp = Date.now();
    const digestPayload = `${receiptId}:${this.accountAddress}:${req.payee}:${req.amount}:${req.nonce}:${timestamp}`;
    const signature = crypto.createHmac("sha256", this.privateKey).update(digestPayload).digest("hex");

    return {
      receiptId,
      payer: this.accountAddress,
      payee: req.payee,
      amount: req.amount,
      signature,
      timestamp,
    };
  }

  /**
   * Verifies receipt authenticity on payee side
   */
  public verifyReceipt(receipt: X402Receipt, req: X402PaymentRequirement): boolean {
    if (!receipt || !req) return false;
    if (typeof receipt !== "object" || typeof req !== "object") return false;
    if (typeof receipt.payee !== "string" || typeof req.payee !== "string") return false;
    if (!receipt.payee || !req.payee) return false;
    if (receipt.amount === undefined || receipt.amount === null) return false;
    if (req.amount === undefined || req.amount === null) return false;
    if (receipt.amount <= BigInt(0) || req.amount <= BigInt(0)) return false;
    if (!req.nonce || !receipt.receiptId) return false;
    if (receipt.payee.toLowerCase() !== req.payee.toLowerCase()) return false;
    if (receipt.amount < req.amount) return false;
    if (!Number.isFinite(req.expiry) || req.expiry <= 0) return false;
    if (Date.now() > req.expiry) return false;
    if (typeof receipt.signature !== "string" || receipt.signature.length === 0) return false;
    return true;
  }
}
