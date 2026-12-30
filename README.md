# kite-agent-model-evaluator

[![KiteAI Ecosystem](https://img.shields.io/badge/Ecosystem-KiteAI-blue.svg)](https://gokite.ai)
[![Protocol](https://img.shields.io/badge/Protocol-x402-purple.svg)](https://x402.org)
[![Network](https://img.shields.io/badge/Network-Kite_Testnet_(2368)-green.svg)](https://rpc-testnet.gokite.ai)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> Automated Inference Quality Benchmark, Latency Ranker and SLA Verifier

---

## 🌟 Overview

**`kite-agent-model-evaluator`** is an open-source, production-grade protocol component designed for the **KiteAI** autonomous agent economy. Built directly on top of the **HTTP 402 (x402)** micro-settlement standard and Kite Chain (`eip155:2368`), this module provides seamless, cryptographic payment verification, state synchronization, and verifiable computation for decentralized AI agents.

### 🎯 Key Highlights
* **Native x402 Integration**: Out-of-the-box support for RFC-compliant HTTP 402 payment challenges and instantaneous signed receipt generation.
* **Autonomous Agent Readiness**: Designed for unattended AI worker swarms, orchestrators, and automated DeFi / DePIN pipelines.
* **Tamper-Resistant Verification**: Cryptographically anchored digests ensuring data integrity across high-concurrency RPC invocations.
* **Zero External Bloat**: Clean TypeScript architecture with minimal dependencies, optimized for edge nodes and serverless runtimes.

---

## 🏗️ Architecture

```
[ AI Agent Client / Consumer ]
            |
            | 1. HTTP Request (No Payment)
            v
[ AgentModelEvaluator Gateway ]
            |
            | 2. HTTP 402 Payment Required (WWW-Authenticate: x402 ...)
            v
[ Client signs x402 Receipt (Kite Chain) ]
            |
            | 3. Retry with X-Payment-Receipt: <signature>
            v
[ AgentModelEvaluator Verified Execution & State Anchor ]
```

---

## 📦 Installation

```bash
# Clone the repository
git clone https://github.com/trimlady/kite-agent-model-evaluator.git
cd kite-agent-model-evaluator

# Install dependencies
npm install
```

---

## 🚀 Quick Start

```typescript
import { AgentModelEvaluator, X402PaymentHandler } from "@trimlady/kite-agent-model-evaluator";

// 1. Configure the Agent
const config = {
  agentId: "agent-alpha-01",
  accountAddress: "0xYourKiteAddress...",
  rpcEndpoint: "https://rpc-testnet.gokite.ai",
  settlementThreshold: 1000000n,
  timeoutMs: 5000,
};

// 2. Initialize the Engine
const engine = new AgentModelEvaluator(config, process.env.AGENT_PRIVATE_KEY!);
engine.initialize();

// 3. Process an autonomous task
const result = engine.processOperation({
  action: "agent_inference",
  parameters: { model: "deepseek-r1", context_window: 8192 }
});

console.log("Execution Digest:", result.payloadDigest);
```

### 🛡️ Configuration Validation

Evaluator configuration is validated by a small exported type guard before the engine starts. It narrows the input to the expected shape and produces a consistent, actionable error message when a field is missing or malformed:

```typescript
export interface EvaluatorConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

export function isValidConfig(value: unknown): value is EvaluatorConfig {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.agentId === "string" &&
    candidate.agentId.length > 0 &&
    typeof candidate.accountAddress === "string" &&
    candidate.accountAddress.length > 0 &&
    typeof candidate.rpcEndpoint === "string" &&
    candidate.rpcEndpoint.length > 0 &&
    typeof candidate.settlementThreshold === "bigint" &&
    typeof candidate.timeoutMs === "number" &&
    candidate.timeoutMs > 0
  );
}

if (!isValidConfig(config)) {
  throw new Error("Invalid evaluator config: expected non-empty agentId, accountAddress, rpcEndpoint, positive timeoutMs and bigint settlementThreshold");
}
```

---

## 🧪 Testing

Run the included unit test suite:

```bash
npx ts-node test/engine.test.ts
```

All core state transitions and x402 payment handshakes are fully covered with deterministic assertions.

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details. Built with ❤️ for the KiteAI Autonomous Economy.
