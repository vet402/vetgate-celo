import { encodeFunctionData, keccak256, stringToHex, slice, type Hex } from "viem";

/** Custom error selector for VetGatePayGuard.NonceAlreadyUsed(). */
export const NONCE_ALREADY_USED_SELECTOR = slice(keccak256(stringToHex("NonceAlreadyUsed()")), 0, 4);

const PAY_ABI = [
  {
    type: "function",
    name: "payWithPermit",
    stateMutability: "nonpayable",
    inputs: [
      { name: "payTo", type: "address" },
      { name: "token", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "maxAmount", type: "uint256" },
      { name: "expiresAt", type: "uint256" },
      { name: "nonce", type: "bytes32" },
      { name: "verdict", type: "uint8" },
      { name: "signature", type: "bytes" },
      { name: "attributionTag", type: "bytes" },
    ],
    outputs: [],
  },
] as const;

export const ROOT_FIELDS = [
  "name",
  "description",
  "endpoints",
  "repo",
  "network",
  "payGuard",
  "selfAgentId",
  "erc8004",
] as const;

export function rootDocumentOk(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const rec = body as Record<string, unknown>;
  return ROOT_FIELDS.every((key) => rec[key] !== undefined && rec[key] !== null && rec[key] !== "");
}

/** A payWithPermit call that reaches the nonce check: ALLOW, in date, amount within max, dummy signature. */
export function replayPayWithPermitCalldata(params: {
  payTo: `0x${string}`;
  token: `0x${string}`;
  nonce: Hex;
  nowSec: number;
}): Hex {
  return encodeFunctionData({
    abi: PAY_ABI,
    functionName: "payWithPermit",
    args: [
      params.payTo,
      params.token,
      1n,
      1n,
      BigInt(params.nowSec + 3600),
      params.nonce,
      1,
      `0x${"11".repeat(65)}`,
      "0x",
    ],
  });
}

export function revertIsNonceAlreadyUsed(data: string | undefined | null): boolean {
  if (!data) return false;
  return data.toLowerCase().startsWith(NONCE_ALREADY_USED_SELECTOR.toLowerCase());
}
