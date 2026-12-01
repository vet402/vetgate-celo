/**
 * Human-proof gate for /v1/permit.
 *
 * @selfxyz/agent-sdk 0.3.1 SelfAgentVerifier.verify reads the registry's
 * isProofFresh and proofExpiresAt (SelfAgentVerifier.js, the "Proof freshness"
 * step). An expired proof comes back valid:false with
 * "Agent's human proof has expired". A missing or revoked registration comes
 * back "Agent not verified on-chain". The SDK's auth() turns both into HTTP 401
 * and does not copy proofExpiresAt, the provider, or the strength onto req.agent.
 * VetGate maps those two failures to 403 human_proof_expired and puts the human
 * view on the permit response.
 */

export const HUMAN_DISCLOSURES = ["age>=18", "OFAC"] as const;

export type HumanProof = {
  agentId: string;
  proofProvider: string;
  strength: string;
  /** ISO-8601 timestamp. */
  proofExpiresAt: string;
  disclosures: string[];
  revoked?: boolean;
};

export type PublicHuman = {
  agentId: string;
  proofProvider: string;
  strength: string;
  proofExpiresAt: string;
  disclosures: string[];
};

export function publicHuman(human: HumanProof): PublicHuman {
  return {
    agentId: human.agentId,
    proofProvider: human.proofProvider,
    strength: human.strength,
    proofExpiresAt: human.proofExpiresAt,
    disclosures: [...human.disclosures],
  };
}

export function evaluateHumanProof(
  human: HumanProof,
  nowMs: number,
): { ok: boolean; human: PublicHuman } {
  const view = publicHuman(human);
  const exp = Date.parse(human.proofExpiresAt);
  if (human.revoked || !Number.isFinite(exp) || exp <= nowMs) {
    return { ok: false, human: view };
  }
  return { ok: true, human: view };
}

/** SDK verify() error strings that mean the human proof cannot be used. */
export function humanProofFailure(error: string | undefined): "expired" | "revoked" | null {
  if (!error) return null;
  if (/expired/i.test(error)) return "expired";
  if (/not verified/i.test(error)) return "revoked";
  return null;
}
