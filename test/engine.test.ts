import assert from "assert";
import { AgentModelEvaluator } from "../src/core/engine";
import { X402PaymentHandler } from "../src/x402/client";
import { X402PaymentRequirement } from "../src/types";

/**
 * End-to-end smoke tests for the kite-agent-model-evaluator package.
 *
 * The suite exercises three cooperating pieces of the system:
 *
 * 1. `AgentModelEvaluator` — operation lifecycle (PENDING -> VERIFIED) and
 *    aggregate stats reporting. A freshly submitted operation must be PENDING
 *    with a generated `op_` id; supplying a valid receipt must transition it to
 *    VERIFIED and increment `verifiedCount` in `getStats()`.
 * 2. `X402PaymentHandler` — receipt generation plus verification, including
 *    negative cases (expired requirement, tampered amount, mismatched payee).
 *    A receipt is only valid when it matches the requirement it was produced
 *    from and that requirement has not expired.
 * 3. Wiring between the two — a verified receipt unlocks a VERIFIED operation.
 *
 * Usage: `npm test` (or `ts-node test/engine.test.ts`). The script exits non-zero
 * via `assert` if any expectation fails, so it can be used directly in CI.
 */
function runTests() {
  console.log("Running test suite for kite-agent-model-evaluator...");

  // Shared configuration for the evaluator under test.
  const config = {
    agentId: "test-agent-001",
    accountAddress: "0x1111111111111111111111111111111111111111",
    rpcEndpoint: "https://rpc-testnet.gokite.ai",
    settlementThreshold: 1000000n,
    timeoutMs: 5000,
  };

  const engine = new AgentModelEvaluator(config, "mock-private-key-12345");
  engine.initialize();

  // Test 1: Operation processing
  // A freshly submitted operation should be PENDING and carry a generated id.
  const op = engine.processOperation({ action: "test_inference", query: "kite-protocol" });
  assert.strictEqual(op.status, "PENDING");
  assert.ok(op.id.startsWith("op_"));

  // Test 1b: Boundary check for an empty operation payload
  // Submitting an operation with no action/query must still be defensively
  // handled: it should yield a PENDING record with a generated `op_` id rather
  // than throwing or producing a blank identifier.
  const emptyOp = engine.processOperation({});
  assert.strictEqual(emptyOp.status, "PENDING");
  assert.ok(emptyOp.id.startsWith("op_"));
  assert.ok(emptyOp.id.length > "op_".length);

  // Test 1c: Consecutive operations must receive distinct ids so that
  // aggregate record counting remains accurate.
  const nextOp = engine.processOperation({ action: "second_inference" });
  assert.notStrictEqual(nextOp.id, emptyOp.id);
  assert.notStrictEqual(nextOp.id, op.id);

  // Test 2: x402 receipt generation & verification
  // Build a payment requirement the handler can satisfy.
  const handler = new X402PaymentHandler("test-key", config.accountAddress);
  const requirement: X402PaymentRequirement = {
    scheme: "x402",
    network: "kite-testnet",
    chainId: 2368,
    payee: "0x2222222222222222222222222222222222222222",
    amount: 500000n,
    tokenAddress: "0x0000000000000000000000000000000000000000",
    nonce: "nonce-9988",
    expiry: Date.now() + 60000,
  };

  // A generated receipt should be attributed to the configured payer and verify
  // against the requirement it was produced from.
  const receipt = handler.generateReceipt(requirement);
  assert.strictEqual(receipt.payer, config.accountAddress);
  assert.ok(handler.verifyReceipt(receipt, requirement));

  // Test 2b: Expired payment requirement must not verify
  // Verification must reject a requirement whose expiry is in the past, even
  // when the receipt was generated from that same requirement.
  const expiredRequirement: X402PaymentRequirement = {
    ...requirement,
    nonce: "nonce-expired",
    expiry: Date.now() - 1000,
  };
  const expiredReceipt = handler.generateReceipt(expiredRequirement);
  assert.strictEqual(handler.verifyReceipt(expiredReceipt, expiredRequirement), false);

  // Test 2c: Receipt whose amount does not match the requirement must not verify
  // Any drift between the receipt amount and the requirement amount is rejected.
  const tamperedReceipt = { ...receipt, amount: requirement.amount + 1n };
  assert.strictEqual(handler.verifyReceipt(tamperedReceipt, requirement), false);

  // Test 2d: Receipt whose payee does not match the requirement must not verify
  // A receipt bound to a different payee cannot satisfy this requirement.
  const wrongPayeeRequirement: X402PaymentRequirement = {
    ...requirement,
    payee: "0x3333333333333333333333333333333333333333",
  };
  assert.strictEqual(handler.verifyReceipt(receipt, wrongPayeeRequirement), false);

  // Test 3: Verified operation processing
  // Supplying a valid receipt transitions the operation to VERIFIED, and stats
  // should reflect one verified record out of four total records (op, emptyOp,
  // nextOp, verifiedOp).
  const verifiedOp = engine.processOperation({ action: "paid_execution" }, receipt);
  assert.strictEqual(verifiedOp.status, "VERIFIED");

  const stats = engine.getStats();
  assert.strictEqual(stats.totalRecords, 4);
  assert.strictEqual(stats.verifiedCount, 1);

  console.log("✅ All kite-agent-model-evaluator test assertions passed successfully!");
}

runTests();
