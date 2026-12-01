import { hashTypedData, recoverTypedDataAddress, type Address, type Hex } from "viem";

import type { VetGatePermitPayload } from "./permit.js";

export type VetgatePermitBody = {
  verdict?: string;
  permit: VetGatePermitPayload | null;
};

export type PermitVerification = {
  ok: boolean;
  problems: string[];
  permitHash: Hex | null;
  signer: Address | null;
};

const PERMIT_TYPES = {
  VetGatePermit: [
    { name: "buyer", type: "address" },
    { name: "payTo", type: "address" },
    { name: "token", type: "address" },
    { name: "maxAmount", type: "uint256" },
    { name: "expiresAt", type: "uint256" },
    { name: "nonce", type: "bytes32" },
    { name: "verdict", type: "uint8" },
  ],
} as const;

/**
 * Local check before an x402 signature. Every condition is required:
 * EIP-712 signer equals oracleSigner, verdict is ALLOW (1), not expired,
 * payTo equals the 402 offer, and the offer amount is within maxAmount.
 */
export async function verifyVetgatePermit(params: {
  response: VetgatePermitBody;
  offerPayTo: Address;
  offerAmount: bigint;
  oracleSigner: Address;
  chainId: number;
  payGuard: Address;
  nowSec: number;
}): Promise<PermitVerification> {
  const problems: string[] = [];
  const permit = params.response.permit;
  const verdictOk =
    params.response.verdict === "ALLOW" && permit !== null && permit.verdictCode === 1;
  if (!verdictOk) problems.push("verdict");
  if (!permit) {
    return { ok: false, problems, permitHash: null, signer: null };
  }

  const message = {
    buyer: permit.buyer,
    payTo: permit.payTo,
    token: permit.token,
    maxAmount: BigInt(permit.maxAmount),
    expiresAt: BigInt(permit.expiresAt),
    nonce: permit.nonce,
    verdict: permit.verdictCode,
  };
  const typed = {
    domain: {
      name: "VetGatePayGuard",
      version: "1",
      chainId: params.chainId,
      verifyingContract: params.payGuard,
    },
    types: PERMIT_TYPES,
    primaryType: "VetGatePermit" as const,
    message,
  };
  const permitHash = hashTypedData(typed);

  let signer: Address | null = null;
  try {
    signer = await recoverTypedDataAddress({ ...typed, signature: permit.signature });
    if (signer.toLowerCase() !== params.oracleSigner.toLowerCase()) problems.push("signer");
  } catch {
    problems.push("signer");
  }

  if (params.nowSec > Number(permit.expiresAt)) problems.push("expired");
  if (permit.payTo.toLowerCase() !== params.offerPayTo.toLowerCase()) problems.push("payTo");
  if (params.offerAmount <= 0n || params.offerAmount > BigInt(permit.maxAmount)) problems.push("amount");

  return { ok: problems.length === 0, problems, permitHash, signer };
}
