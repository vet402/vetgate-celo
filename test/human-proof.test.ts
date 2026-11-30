import request from "supertest";
import { describe, it, expect, vi } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import type { RequestHandler } from "express";

import { createApp } from "../src/app.js";
import { MemorySharedStore } from "../src/shared-store.js";
import { HUMAN_DISCLOSURES, type HumanProof } from "../src/human-proof.js";

const ORACLE_PK = generatePrivateKey();
const oracleAddr = privateKeyToAccount(ORACLE_PK).address;
const payGuard = "0x00000000000000000000000000000000000000aa" as const;

function withHuman(human: HumanProof): RequestHandler {
  return (req, _res, next) => {
    req.agent = {
      address: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      agentKey: "0x",
      agentId: 194n,
      agentCount: 1n,
      nullifier: 42n,
    };
    req.humanProof = human;
    next();
  };
}

const query = {
  payTo: "0x2222222222222222222222222222222222222222",
  buyer: "0x3333333333333333333333333333333333333333",
  sellerUrl: "https://example.com/seller",
};

function base(human: HumanProof) {
  return createApp({
    payTo: oracleAddr,
    payGuardAddress: payGuard,
    oraclePrivateKey: ORACLE_PK,
    selfAuth: withHuman(human),
    sharedStore: new MemorySharedStore(),
    vet402Fetch: vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ recommendation: "ALLOW" }),
    }) as unknown as typeof fetch,
    readPayGuardNonceUsed: async () => false,
  });
}

const fresh: HumanProof = {
  agentId: "194",
  proofProvider: "0x4b036aFD959B457A208F676cf44Ea3ef73Ea3E3d",
  strength: "passport",
  proofExpiresAt: "2027-10-14T07:19:50.000Z",
  disclosures: [...HUMAN_DISCLOSURES],
};

describe("human proof on the permit", () => {
  it("returns the human view on a fresh proof", async () => {
    const res = await request(base(fresh)).get("/v1/permit").query(query);
    expect(res.status).toBe(200);
    expect(res.body.human).toEqual({
      agentId: "194",
      proofProvider: fresh.proofProvider,
      strength: "passport",
      proofExpiresAt: "2027-10-14T07:19:50.000Z",
      disclosures: ["age>=18", "OFAC"],
    });
    expect(res.body.permit?.signature).toMatch(/^0x/);
  });

  it("returns 403 human_proof_expired when the proof has lapsed", async () => {
    const res = await request(base({ ...fresh, proofExpiresAt: "2020-01-01T00:00:00.000Z" }))
      .get("/v1/permit")
      .query(query);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("human_proof_expired");
    expect(res.body.permit).toBeUndefined();
    expect(res.body.human.proofExpiresAt).toBe("2020-01-01T00:00:00.000Z");
  });

  it("returns 403 human_proof_expired when the proof is revoked", async () => {
    const res = await request(base({ ...fresh, revoked: true })).get("/v1/permit").query(query);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("human_proof_expired");
    expect(res.body.human.agentId).toBe("194");
    expect(res.body.permit).toBeUndefined();
  });
});
