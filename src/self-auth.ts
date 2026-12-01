import type { RequestHandler } from "express";
import { HEADERS, SelfAgentVerifier } from "@selfxyz/agent-sdk";

import type { CeloRuntime } from "./chain.js";
import { HUMAN_DISCLOSURES, humanProofFailure, publicHuman, type HumanProof } from "./human-proof.js";

type AgentInfo = {
  proofProvider?: string;
  verificationStrength?: number;
  strengthLabel?: string;
  proofExpiresAt?: string;
  isVerified?: boolean;
  isProofFresh?: boolean;
};

const infoCache = new Map<string, { at: number; info: AgentInfo | null }>();

async function readAgentInfo(chainId: number, agentId: bigint): Promise<AgentInfo | null> {
  const key = `${chainId}:${agentId.toString()}`;
  const hit = infoCache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.info;
  try {
    const res = await fetch(`https://agent-api.self.xyz/api/agent/info/${chainId}/${agentId.toString()}`);
    if (!res.ok) {
      infoCache.set(key, { at: Date.now(), info: null });
      return null;
    }
    const info = (await res.json()) as AgentInfo;
    infoCache.set(key, { at: Date.now(), info });
    return info;
  } catch {
    return null;
  }
}

function humanFrom(agentId: bigint, proofExpiresAt: Date | undefined, info: AgentInfo | null, revoked: boolean): HumanProof {
  const exp = proofExpiresAt?.toISOString() ?? info?.proofExpiresAt ?? "";
  return {
    agentId: agentId.toString(),
    proofProvider: info?.proofProvider ?? "self",
    strength: info?.strengthLabel ?? (info?.verificationStrength != null ? String(info.verificationStrength) : "self"),
    proofExpiresAt: exp,
    disclosures: [...HUMAN_DISCLOSURES],
    revoked: revoked || info?.isVerified === false || info?.isProofFresh === false,
  };
}

/**
 * Default Self middleware. Same checks as SelfAgentVerifier.auth, plus a 403
 * when the SDK reports an expired or unverified human proof, and req.humanProof
 * on success so the permit response can show it.
 */
export function createDefaultSelfAuth(celo: CeloRuntime): RequestHandler {
  const verifier = SelfAgentVerifier.create()
    .network(celo.selfNetwork)
    .rpc(celo.rpc)
    .sybilLimit(0)
    .requireAge(18)
    .requireOFAC()
    .build();

  return async (req, res, next) => {
    const signature = req.headers[HEADERS.SIGNATURE];
    const timestamp = req.headers[HEADERS.TIMESTAMP];
    const keytype = req.headers[HEADERS.KEYTYPE];
    const agentKey = req.headers[HEADERS.KEY];
    if (typeof signature !== "string" || typeof timestamp !== "string") {
      res.status(401).json({
        error: "self_agent_required",
        message: "Missing or invalid Self Agent ID request signature (x-self-agent-signature, x-self-agent-timestamp).",
      });
      return;
    }
    const raw = (req as { rawBody?: unknown }).rawBody ?? req.body;
    let body: string | undefined;
    if (typeof raw === "string") body = raw;
    else if (Buffer.isBuffer(raw)) body = raw.toString("utf8");

    let result;
    try {
      result = await verifier.verify({
        signature,
        timestamp,
        method: req.method,
        url: req.originalUrl || req.url,
        body,
        keytype: typeof keytype === "string" ? keytype : undefined,
        agentKey: typeof agentKey === "string" ? agentKey : undefined,
      });
    } catch {
      res.status(503).json({ error: "self_verification_unavailable" });
      return;
    }

    const failure = humanProofFailure(result.error);
    if (!result.valid && failure) {
      const info = result.agentId > 0n ? await readAgentInfo(celo.chainId, result.agentId) : null;
      const human = humanFrom(result.agentId, result.proofExpiresAt, info, failure === "revoked");
      res.status(403).json({ error: "human_proof_expired", human: publicHuman(human) });
      return;
    }
    if (!result.valid) {
      res.status(401).json({
        error: "self_verification_failed",
        message: result.error ?? "Self agent verification failed.",
      });
      return;
    }

    const info = await readAgentInfo(celo.chainId, result.agentId);
    const human = humanFrom(result.agentId, result.proofExpiresAt, info, false);
    req.agent = {
      address: result.agentAddress,
      agentKey: result.agentKey,
      agentId: result.agentId,
      agentCount: result.agentCount,
      nullifier: result.nullifier,
      credentials: result.credentials,
    };
    req.humanProof = human;
    next();
  };
}

declare global {
  namespace Express {
    interface Request {
      humanProof?: HumanProof;
    }
  }
}
