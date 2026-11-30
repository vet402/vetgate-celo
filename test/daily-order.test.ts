import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import type { RequestHandler } from "express";

import { createApp } from "../src/app.js";
import { CELO_MAINNET_USDC } from "../src/chain.js";
import { runOperatorDay } from "../src/daily-run.js";
import { MemoryIntentStore } from "../src/pay-guard.js";
import { MemorySharedStore } from "../src/shared-store.js";
import { runDailyBuy } from "../src/x402-buy-once.js";

const SELLER = "0x20faaca5f980e29639a0fcc6dca6988e18ed333b" as const;
const GUARD = "0x00000000000000000000000000000000000000ab" as const;
const TX = `0x${"c".repeat(64)}` as const;
const PAID_PERMIT_UNITS = 10_000n;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function sellerFetch(): { fetchImpl: typeof fetch; paid: () => number } {
  let paidCalls = 0;
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/v1/permit")) throw new Error("purchase asked VetGate for another permit");
    if (url.includes("vet402.com/api/v1/check")) {
      return json({
        recommendation: "ALLOW",
        verified_pay_to_by_network: [{ network: "eip155:42220", payTo: SELLER }],
      });
    }
    if (url.includes("gateway.usebuy.ai")) {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      const paying = Object.keys(headers).some((h) => /payment|x-payment/i.test(h));
      if (!paying) {
        return json(
          {
            x402Version: 1,
            accepts: [
              {
                scheme: "exact",
                network: "celo",
                maxAmountRequired: "5000",
                resource: url,
                payTo: SELLER,
                maxTimeoutSeconds: 300,
                asset: CELO_MAINNET_USDC,
                extra: { name: "USDC", version: "2" },
              },
            ],
          },
          402,
        );
      }
      paidCalls += 1;
      const settle = Buffer.from(
        JSON.stringify({ success: true, transaction: TX, network: "celo", payer: "0x0" }),
      ).toString("base64");
      return json({ profile: "ok" }, 200, { "X-PAYMENT-RESPONSE": settle });
    }
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
  return { fetchImpl, paid: () => paidCalls };
}

function mockSelf(address: string, nullifier: string): RequestHandler {
  return (req, _res, next) => {
    req.agent = {
      address,
      agentKey: "0x",
      agentId: 1n,
      agentCount: 1n,
      nullifier: BigInt(nullifier),
    };
    next();
  };
}

describe("daily purchase before daily_small_use", () => {
  it("buys at the seller price with the permit taken before daily_small_use", async () => {
    const oraclePk = generatePrivateKey();
    const oracle = privateKeyToAccount(oraclePk);
    const payerPk = generatePrivateKey();
    const payer = privateKeyToAccount(payerPk).address;
    let nonceUsed = false;
    const nullifier = "515151";
    const permitQuery = {
      payTo: SELLER,
      buyer: payer,
      sellerUrl: "https://gateway.usebuy.ai/v1/social/tiktok/profile",
      maxAmount: "5000",
    };
    const app = () =>
      createApp({
        payTo: oracle.address,
        payGuardAddress: GUARD,
        oraclePrivateKey: oraclePk,
        selfAuth: mockSelf(payer, nullifier),
        sharedStore: new MemorySharedStore(),
        vet402Fetch: (async () =>
          json({ recommendation: "ALLOW" })) as unknown as typeof fetch,
        readPayGuardNonceUsed: async () => nonceUsed,
        enableX402: false,
      });

    const order: string[] = [];
    const seller = sellerFetch();
    const evidenceDir = mkdtempSync(join(tmpdir(), "daily-order-"));
    const code = await runOperatorDay({
      purchase: async () => {
        order.push("purchase");
        const taken = await request(app()).get("/v1/permit").query(permitQuery);
        expect(taken.status).toBe(200);
        expect(taken.body.tier).toBe("free");
        const buy = await runDailyBuy({
          live: true,
          payerPrivateKey: payerPk,
          fetchImpl: seller.fetchImpl,
          now: new Date(),
          intentStore: new MemoryIntentStore(),
          readAuthorizationState: async () => false,
          evidenceDir,
          recordRun: false,
          alreadyBought: () => false,
          loadPermit: async () => taken.body,
          oracleSigner: oracle.address,
          payGuardAddress: GUARD,
        });
        expect(buy.mode).toBe("live");
        if (buy.mode !== "live") return 1;
        expect(buy.units).toBe(5000n);
        expect(buy.units).not.toBe(PAID_PERMIT_UNITS);
        expect(seller.paid()).toBe(1);
        return 0;
      },
      dailySmallUse: async () => {
        order.push("daily_small_use");
        nonceUsed = true;
        return 0;
      },
    });

    expect(code).toBe(0);
    expect(order).toEqual(["purchase", "daily_small_use"]);

    const late = await request(app()).get("/v1/permit").query(permitQuery);
    expect(late.status).toBe(402);
    const afterBurn = sellerFetch();
    const refused = await runDailyBuy({
      live: true,
      payerPrivateKey: payerPk,
      fetchImpl: afterBurn.fetchImpl,
      now: new Date(),
      intentStore: new MemoryIntentStore(),
      readAuthorizationState: async () => false,
      evidenceDir: mkdtempSync(join(tmpdir(), "daily-order-late-")),
      recordRun: false,
      alreadyBought: () => false,
      loadPermit: async () => ({ verdict: late.body.verdict ?? "BLOCK", permit: null }),
      oracleSigner: oracle.address,
      payGuardAddress: GUARD,
    });
    expect(refused.mode).toBe("refused");
    expect(afterBurn.paid()).toBe(0);
  });

  it("keeps the purchase ahead of daily_small_use in scripts/daily.ts", () => {
    const src = readFileSync(join(process.cwd(), "scripts/daily.ts"), "utf8");
    const purchase = src.indexOf("purchase:");
    const small = src.indexOf("dailySmallUse:");
    expect(src).toContain("runOperatorDay");
    expect(purchase).toBeGreaterThan(0);
    expect(small).toBeGreaterThan(purchase);
  });
});
