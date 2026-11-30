import { describe, expect, it } from "vitest";

import {
  NONCE_ALREADY_USED_SELECTOR,
  replayPayWithPermitCalldata,
  revertIsNonceAlreadyUsed,
  rootDocumentOk,
} from "../src/judge-checks.js";

describe("judge checks", () => {
  it("accepts a root document that has every public field", () => {
    expect(
      rootDocumentOk({
        name: "VetGate",
        description: "x",
        endpoints: { health: "/health" },
        repo: "https://github.com/vet402/vetgate-celo",
        network: { chainId: 42220 },
        payGuard: "0xde00a2f23792e3cadbf0088a1b93276748a5666c",
        selfAgentId: "194",
        erc8004: { tokenId: "9907" },
      }),
    ).toBe(true);
    expect(rootDocumentOk({ name: "VetGate" })).toBe(false);
  });

  it("recognises a NonceAlreadyUsed revert and ignores a different selector", () => {
    expect(revertIsNonceAlreadyUsed(NONCE_ALREADY_USED_SELECTOR)).toBe(true);
    expect(revertIsNonceAlreadyUsed("0xdeadbeef")).toBe(false);
    const data = replayPayWithPermitCalldata({
      payTo: "0x0000000000000000000000000000000000000001",
      token: "0xcebA9300f2b948710d2653dD7B07f33A8B32118C",
      nonce: `0x${"ab".repeat(32)}`,
      nowSec: 1_700_000_000,
    });
    expect(data.startsWith("0x")).toBe(true);
    expect(data.length).toBeGreaterThan(10);
  });
});
