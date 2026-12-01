#!/usr/bin/env npx tsx
/**
 * Judge in 5 minutes. No key. Public HTTP, public Celo RPC, and vet402's public API only.
 *
 *   npm run judge
 *   VETGATE_BASE_URL=http://127.0.0.1:3001 npm run judge
 *   VETGATE_ROOT_URL=http://127.0.0.1:3001 npm run judge
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createPublicClient, decodeEventLog, http, type Hex } from "viem";

import { CELO_MAINNET_RPC, CELO_MAINNET_USDC } from "../src/chain.js";
import {
  replayPayWithPermitCalldata,
  revertIsNonceAlreadyUsed,
  rootDocumentOk,
} from "../src/judge-checks.js";
import { GUARDED_PAYMENT_EVENT, MAINNET_PAY_GUARD_ADDRESS } from "../src/onchain-stats.js";
import { verifyBundleReceipt } from "../src/pay-guard.js";

const base = (process.env.VETGATE_BASE_URL ?? "https://vetgate-celo-orcin.vercel.app").replace(/\/$/, "");
// Public GET / is whatever is already deployed. CI points this at a server
// started from the commit under test. The pass rule is the same either way.
const rootBase = (process.env.VETGATE_ROOT_URL ?? base).replace(/\/$/, "");
const rpc = process.env.CELO_RPC_URL ?? CELO_MAINNET_RPC;

type Step = { name: string; pass: boolean; detail: string };

function revertDataFrom(err: unknown): string | undefined {
  const rec = err as {
    data?: unknown;
    cause?: { data?: unknown };
    walk?: (fn: (item: unknown) => boolean) => { data?: unknown } | null;
  };
  if (typeof rec?.data === "string") return rec.data;
  if (typeof rec?.cause?.data === "string") return rec.cause.data;
  if (typeof rec?.walk === "function") {
    const found = rec.walk((item) => typeof (item as { data?: unknown }).data === "string");
    if (typeof found?.data === "string") return found.data;
  }
  return undefined;
}

async function getJson(url: string): Promise<{ status: number; body: unknown }> {
  const res = await fetch(url);
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* keep text */
  }
  return { status: res.status, body };
}

function latestBundle(): string | null {
  const dir = join(process.cwd(), "evidence", "daily-buy");
  const files = readdirSync(dir)
    .filter((name) => name.endsWith(".bundle.json"))
    .sort();
  const last = files.at(-1);
  return last ? join(dir, last) : null;
}

async function usedNonceToday(): Promise<Hex | null> {
  const client = createPublicClient({ transport: http(rpc, { timeout: 8_000 }) });
  const head = await client.getBlockNumber();
  const dayStart = Math.floor(new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z").getTime() / 1000);
  const chunk = 5000n;
  let from = head > 100_000n ? head - 100_000n : 0n;
  let chosen: { nonce: Hex; block: bigint } | null = null;
  for (let start = from; start <= head; start += chunk) {
    const end = start + chunk - 1n > head ? head : start + chunk - 1n;
    const logs = await client.getLogs({
      address: MAINNET_PAY_GUARD_ADDRESS,
      event: GUARDED_PAYMENT_EVENT,
      fromBlock: start,
      toBlock: end,
      strict: true,
    });
    for (const log of logs) {
      const decoded = decodeEventLog({
        abi: [GUARDED_PAYMENT_EVENT],
        data: log.data,
        topics: log.topics,
      });
      const nonce = decoded.args.nonce;
      if (!nonce) continue;
      const block = await client.getBlock({ blockNumber: log.blockNumber });
      if (Number(block.timestamp) >= dayStart) {
        chosen = { nonce, block: log.blockNumber ?? 0n };
      }
    }
  }
  return chosen?.nonce ?? null;
}

async function main(): Promise<void> {
  const steps: Step[] = [];

  const root = await getJson(`${rootBase}/`);
  const health = await getJson(`${rootBase}/health`);
  const rootOk = root.status === 200 && rootDocumentOk(root.body);
  const healthBody = health.body as { ok?: boolean };
  const healthOk = health.status === 200 && healthBody?.ok === true;
  steps.push({
    name: "GET / and /health",
    pass: rootOk && healthOk,
    detail: `root=${root.status} health=${health.status}${rootBase === base ? "" : ` via ${rootBase}`}`,
  });

  const permit = await getJson(`${base}/v1/permit`);
  const permitBody = permit.body as { error?: string };
  steps.push({
    name: "unsigned /v1/permit",
    pass: permit.status === 401 && permitBody?.error === "self_agent_required",
    detail: `status=${permit.status} error=${permitBody?.error ?? ""}`,
  });

  try {
    const nonce = await usedNonceToday();
    if (!nonce) {
      steps.push({ name: "NonceAlreadyUsed", pass: false, detail: "no GuardedPayment in the current UTC day" });
    } else {
      const client = createPublicClient({ transport: http(rpc, { timeout: 8_000 }) });
      const data = replayPayWithPermitCalldata({
        payTo: "0x0000000000000000000000000000000000000001",
        token: CELO_MAINNET_USDC,
        nonce,
        nowSec: Math.floor(Date.now() / 1000),
      });
      let revertData: string | undefined;
      try {
        await client.call({ to: MAINNET_PAY_GUARD_ADDRESS, data });
      } catch (err) {
        revertData = revertDataFrom(err);
      }
      steps.push({
        name: "NonceAlreadyUsed",
        pass: revertIsNonceAlreadyUsed(revertData),
        detail: `nonce=${nonce} revert=${revertData ?? "none"}`,
      });
    }
  } catch (err) {
    steps.push({
      name: "NonceAlreadyUsed",
      pass: false,
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  const bundlePath = latestBundle();
  if (!bundlePath) {
    steps.push({ name: "verify-bundle", pass: false, detail: "no bundle file" });
  } else {
    try {
      const bundle = JSON.parse(readFileSync(bundlePath, "utf8"));
      const checked = await verifyBundleReceipt(bundle);
      steps.push({
        name: "verify-bundle",
        pass: checked.ok === true,
        detail: `${bundlePath} ok=${checked.ok}`,
      });
    } catch (err) {
      steps.push({
        name: "verify-bundle",
        pass: false,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }

  let failed = 0;
  for (const step of steps) {
    const mark = step.pass ? "PASS" : "FAIL";
    if (!step.pass) failed += 1;
    console.log(`${mark}  ${step.name}  ${step.detail}`);
  }
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
