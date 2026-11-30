import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import type { RequestHandler } from "express";

import { createApp } from "../src/app.js";
import { OnchainStats } from "../src/onchain-stats.js";
import { resetSharedStoreUnsetWarningForTests } from "../src/shared-store.js";

const ORACLE_PK = generatePrivateKey();
const oracleAddr = privateKeyToAccount(ORACLE_PK).address;
const payGuard = "0x00000000000000000000000000000000000000aa" as const;
const STORE_URL = "https://store.example/upstash";
const STORE_TOKEN = "test-token";

const permitQuery = {
  payTo: "0x2222222222222222222222222222222222222222",
  buyer: "0x3333333333333333333333333333333333333333",
  sellerUrl: "https://example.com/seller",
};

function mockSelfAgent(address: string, nullifier: string): RequestHandler {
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

function quietChain(): OnchainStats {
  return new OnchainStats({
    reader: {
      getBlockNumber: async () => 0n,
      getGuardedPaymentLogs: async () => [],
    },
    teamWallets: new Set(),
    fromBlock: 0n,
  });
}

function clearStoreEnv(): void {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("KV_REST_API_URL", "");
  vi.stubEnv("KV_REST_API_TOKEN", "");
}

function setStoreEnv(): void {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", STORE_URL);
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", STORE_TOKEN);
  vi.stubEnv("KV_REST_API_URL", "");
  vi.stubEnv("KV_REST_API_TOKEN", "");
}

function appFor(nullifier: string) {
  return createApp({
    payTo: oracleAddr,
    payGuardAddress: payGuard,
    oraclePrivateKey: ORACLE_PK,
    selfAuth: mockSelfAgent("0x5555555555555555555555555555555555555555", nullifier),
    vet402Fetch: vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ recommendation: "ALLOW" }),
    }) as unknown as typeof fetch,
    readPayGuardNonceUsed: async () => false,
    enableX402: false,
    onchainStats: quietChain(),
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("shared store env", () => {
  it("uses in-memory quota when the shared store env is unset (200 then 402)", async () => {
    clearStoreEnv();
    resetSharedStoreUnsetWarningForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const app = appFor("77");

    const first = await request(app).get("/v1/permit").query(permitQuery);
    const second = await request(app).get("/v1/permit").query(permitQuery);
    const otherInstance = await request(appFor("77")).get("/v1/permit").query(permitQuery);
    const stats = await request(app).get("/v1/stats");

    expect(first.status).toBe(200);
    expect(first.body.tier).toBe("free");
    expect(first.body.permit?.signature).toMatch(/^0x/);
    expect(second.status).toBe(402);
    expect(second.body.error).toBe("x402_payment_required");
    expect(otherInstance.status).toBe(200);
    expect(otherInstance.body.tier).toBe("free");
    expect(stats.status).toBe(200);
    expect(stats.body.stats.error).toBeUndefined();
    expect(stats.body.stats.total.free).toBe(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/in-memory/);
  });

  it("uses the shared store when the env is set and the store is healthy", async () => {
    setStoreEnv();
    resetSharedStoreUnsetWarningForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const kv = new Map<string, string>();
    vi.stubGlobal("fetch", (async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(STORE_URL);
      expect(new Headers(init?.headers).get("authorization")).toBe(`Bearer ${STORE_TOKEN}`);
      const args = JSON.parse(String(init?.body)) as string[];
      const [cmd, key, value] = args;
      if (cmd === "SET") {
        if (kv.has(key)) return Response.json({ result: null });
        kv.set(key, value);
        return Response.json({ result: "OK" });
      }
      if (cmd === "GET") return Response.json({ result: kv.get(key) ?? null });
      if (cmd === "INCR") {
        const next = Number(kv.get(key) ?? "0") + 1;
        kv.set(key, String(next));
        return Response.json({ result: next });
      }
      throw new Error(`unexpected command ${cmd}`);
    }) as typeof fetch);

    const first = await request(appFor("88")).get("/v1/permit").query(permitQuery);
    const second = await request(appFor("88")).get("/v1/permit").query(permitQuery);
    const stats = await request(appFor("88")).get("/v1/stats");

    expect(first.status).toBe(200);
    expect(first.body.tier).toBe("free");
    expect(second.status).toBe(402);
    expect(second.body.permit).toBeUndefined();
    expect(stats.status).toBe(200);
    expect(stats.body.stats.total.free).toBe(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it("returns 402 when the shared store env is set and the store fails", async () => {
    setStoreEnv();
    resetSharedStoreUnsetWarningForTests();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let calls = 0;
    vi.stubGlobal("fetch", (async () => {
      calls += 1;
      return new Response("down", { status: 500 });
    }) as typeof fetch);

    const res = await request(appFor("99")).get("/v1/permit").query(permitQuery);

    expect(res.status).toBe(402);
    expect(res.body.error).toBe("x402_payment_required");
    expect(res.body.permit).toBeUndefined();
    expect(calls).toBeGreaterThan(0);
    expect(warn).not.toHaveBeenCalled();
  });
});
