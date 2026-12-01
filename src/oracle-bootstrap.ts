import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Express } from "express";
import { createApp } from "./app.js";
import { resolveCeloRuntime, type VetgateCeloNetwork } from "./chain.js";

/** PayGuard permit signer. The operator EOA stays in mainnet-admin.key. */
export function permitSignerFileName(network: VetgateCeloNetwork): string {
  return network === "mainnet" ? "oracle-signer.key" : "testnet.key";
}

export function loadOracleKey(root: string = process.cwd()): `0x${string}` | undefined {
  if (process.env.VETGATE_ORACLE_SIGNER_PK) {
    return process.env.VETGATE_ORACLE_SIGNER_PK as `0x${string}`;
  }
  const runtime = resolveCeloRuntime();
  const file = join(root, ".secrets", permitSignerFileName(runtime.network));
  if (existsSync(file)) {
    return readFileSync(file, "utf8").trim() as `0x${string}`;
  }
  return undefined;
}

/** Operator EOA (transactions, Self agent 194). Not the PayGuard permit signer. */
export function loadOperatorKey(root: string = process.cwd()): `0x${string}` | undefined {
  const file = join(root, ".secrets", "mainnet-admin.key");
  if (!existsSync(file)) return undefined;
  return readFileSync(file, "utf8").trim() as `0x${string}`;
}

export function buildOracleApp(): Express {
  const celo = resolveCeloRuntime();
  const oraclePk = loadOracleKey();
  if (!oraclePk) {
    throw new Error(
      `Missing oracle key: set VETGATE_ORACLE_SIGNER_PK or create .secrets/${permitSignerFileName(celo.network)}`,
    );
  }

  const payTo = (process.env.VETGATE_PAYTO_ADDRESS ??
    "0x0000000000000000000000000000000000000001") as `0x${string}`;
  const payGuard = (process.env.VETGATE_PAY_GUARD_ADDRESS ??
    "0x0000000000000000000000000000000000000001") as `0x${string}`;

  return createApp({
    payTo,
    payGuardAddress: payGuard,
    oraclePrivateKey: oraclePk,
    teamWalletsCsv: process.env.VETGATE_TEAM_WALLETS,
    x402ApiKey: process.env.X402_API_KEY,
    facilitatorUrl: process.env.CELO_FACILITATOR_URL,
    enableX402: Boolean(process.env.X402_API_KEY),
  });
}