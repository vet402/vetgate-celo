#!/usr/bin/env npx tsx
/**
 * Idempotent daily run (MAINNET_RUN.md UTC day):
 * 1. one x402 purchase (scripts/daily-buy.ts). It takes /v1/permit and checks it
 *    before signing. This runs before the PayGuard transfer.
 * 2. operator payWithPermit through PayGuard (vet402 ALLOW + locally minted permit, tagged tx).
 *    That 0.01 USDC transfer is not the purchase and is not a second paid permit.
 */
import { spawnSync } from "node:child_process";
import { runOperatorDay } from "../src/daily-run.js";

const dry = process.argv.includes("--dry");
const extra = dry ? ["--dry"] : ["--i-understand-mainnet"];

function run(script: string, args: string[]): number {
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "./scripts/register-relay-attribution.mjs",
      "./node_modules/tsx/dist/cli.mjs",
      script,
      ...args,
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        VETGATE_CELO_NETWORK:
          process.env.VETGATE_CELO_NETWORK ?? process.env.VETGATE_NETWORK ?? "mainnet",
      },
      stdio: "inherit",
    },
  );
  return result.status ?? 1;
}

const code = await runOperatorDay({
  purchase: async () => run("scripts/daily-buy.ts", dry ? [] : ["--i-understand-mainnet"]),
  dailySmallUse: async () => run("scripts/mainnet-run.ts", ["--step", "7", "--daily", ...extra]),
});
process.exit(code);
