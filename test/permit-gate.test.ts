import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

import { CELO_MAINNET_USDC } from "../src/chain.js";
import { mintVetGatePermit } from "../src/permit.js";
import { MemoryIntentStore } from "../src/pay-guard.js";
import { runDailyBuy } from "../src/x402-buy-once.js";

const SELLER = "0x20faaca5f980e29639a0fcc6dca6988e18ed333b" as const;
const OTHER = "0x1111111111111111111111111111111111111111" as const;
const GUARD = "0x00000000000000000000000000000000000000ab" as const;
const future = new Date("2099-01-01T00:00:00Z");

function sellerFetch(): { fetchImpl: typeof fetch; paid: () => number } {
  let paidCalls = 0;
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("vet402.com/api/v1/check")) {
      return Response.json({
        recommendation: "ALLOW",
        verified_pay_to_by_network: [{ network: "eip155:42220", payTo: SELLER }],
      });
    }
    if (url.includes("gateway.usebuy.ai")) {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (Object.keys(headers).some((h) => /payment|x-payment/i.test(h))) {
        paidCalls += 1;
      }
      return Response.json(
        {
          x402Version: 1,
          accepts: [
            {
              scheme: "exact",
              network: "celo",
              maxAmountRequired: "5000",
              payTo: SELLER,
              asset: CELO_MAINNET_USDC,
              extra: { name: "USDC", version: "2" },
            },
          ],
        },
        { status: 402 },
      );
    }
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
  return { fetchImpl, paid: () => paidCalls };
}

describe("daily buy permit gate", () => {
  const payerPk = generatePrivateKey();
  const payer = privateKeyToAccount(payerPk).address;
  const oracle = privateKeyToAccount(generatePrivateKey());
  const other = privateKeyToAccount(generatePrivateKey());

  async function signed(opts: { signer?: typeof oracle; payTo?: `0x${string}`; ttlSeconds?: number }) {
    const permit = await mintVetGatePermit({
      buyer: payer,
      payTo: opts.payTo ?? SELLER,
      maxAmount: 5000n,
      payGuardAddress: GUARD,
      oracleAccount: opts.signer ?? oracle,
      ttlSeconds: opts.ttlSeconds ?? 3_000_000_000,
    });
    return { verdict: "ALLOW" as const, permit };
  }

  async function buy(loadPermit: () => Promise<{ verdict?: string; permit: Awaited<ReturnType<typeof signed>>["permit"] | null }>) {
    const evidenceDir = mkdtempSync(join(tmpdir(), "permit-gate-"));
    const seller = sellerFetch();
    const store = new MemoryIntentStore();
    const result = await runDailyBuy({
      live: true,
      payerPrivateKey: payerPk,
      fetchImpl: seller.fetchImpl,
      now: future,
      intentStore: store,
      readAuthorizationState: async () => false,
      evidenceDir,
      recordRun: false,
      loadPermit,
      oracleSigner: oracle.address,
      payGuardAddress: GUARD,
    });
    return { result, seller, store, evidenceDir };
  }

  async function expectRefusal(
    loadPermit: () => Promise<{ verdict?: string; permit: Awaited<ReturnType<typeof signed>>["permit"] | null }>,
    problem: string,
  ) {
    const { result, seller, store } = await buy(loadPermit);
    expect(result.mode).toBe("refused");
    if (result.mode !== "refused") return;
    expect(result.problems).toContain(problem);
    expect(seller.paid()).toBe(0);
    expect(store.list()).toHaveLength(0);
    const doc = JSON.parse(readFileSync(result.evidencePath, "utf8")) as {
      signed: boolean;
      tx: null;
      permitHash: string | null;
      permitVerification: { ok: boolean; problems: string[] };
    };
    expect(doc.signed).toBe(false);
    expect(doc.tx).toBeNull();
    expect(doc.permitVerification.ok).toBe(false);
    expect(doc.permitVerification.problems).toContain(problem);
    if (problem !== "verdict") expect(doc.permitHash).toMatch(/^0x/);
  }

  it("does not sign a BLOCK permit", async () => {
    await expectRefusal(async () => ({ verdict: "BLOCK", permit: null }), "verdict");
  });

  it("does not sign when payTo differs from the 402 offer", async () => {
    await expectRefusal(async () => signed({ payTo: OTHER }), "payTo");
  });

  it("does not sign an expired permit", async () => {
    await expectRefusal(async () => signed({ ttlSeconds: -3600 }), "expired");
  });

  it("does not sign when the EIP-712 signer is not oracleSigner", async () => {
    await expectRefusal(async () => signed({ signer: other }), "signer");
  });
});
