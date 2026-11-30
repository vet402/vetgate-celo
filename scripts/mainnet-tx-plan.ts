#!/usr/bin/env npx tsx
/**
 * Unsigned plan for the approved mainnet transactions. Prints calldata and,
 * with --estimate, an eth_estimateGas figure. Does not sign and does not broadcast.
 *
 *   NEW_ORACLE_SIGNER=0x... npx tsx scripts/mainnet-tx-plan.ts
 *   npx tsx scripts/mainnet-tx-plan.ts --estimate
 */
import { encodeFunctionData, isAddress, zeroAddress, createPublicClient, http, type Hex } from "viem";

import { appendAttributionSuffix, attributionSuffix } from "../src/attribution.js";
import { CELO_MAINNET_RPC, MAINNET_ADMIN_ADDRESS, PLACEHOLDER_ATTRIBUTION_TAG } from "../src/chain.js";
import { CELO_ERC8004_REGISTRY } from "../src/erc8004-auth.js";
import { MAINNET_PAY_GUARD_ADDRESS } from "../src/onchain-stats.js";

const AGENT_URI =
  process.env.VETGATE_AGENT_URI ?? "https://vet402.com/.well-known/vetgate-agent-registration.json";

function requireSigner(): `0x${string}` {
  const raw = process.env.NEW_ORACLE_SIGNER ?? "";
  if (!isAddress(raw) || raw.toLowerCase() === zeroAddress) {
    console.error("refusing: NEW_ORACLE_SIGNER must be a non-zero address");
    process.exit(2);
  }
  return raw;
}

function tagged(data: Hex): Hex {
  return appendAttributionSuffix(data, PLACEHOLDER_ATTRIBUTION_TAG);
}

async function maybeEstimate(to: `0x${string}`, data: Hex, from: `0x${string}`): Promise<string> {
  if (!process.argv.includes("--estimate")) return "not requested";
  const client = createPublicClient({
    transport: http(process.env.CELO_RPC_URL ?? CELO_MAINNET_RPC, { timeout: 8_000 }),
  });
  try {
    const gas = await client.estimateGas({ account: from, to, data });
    return gas.toString();
  } catch (err) {
    return `unavailable: ${err instanceof Error ? err.message : String(err)}`;
  }
}

async function main(): Promise<void> {
  const signer = requireSigner();
  const tag = attributionSuffix(PLACEHOLDER_ATTRIBUTION_TAG);
  const setOracle = tagged(
    encodeFunctionData({
      abi: [{ type: "function", name: "setOracleSigner", stateMutability: "nonpayable", inputs: [{ name: "newSigner", type: "address" }], outputs: [] }],
      functionName: "setOracleSigner",
      args: [signer],
    }),
  );
  const setUri = tagged(
    encodeFunctionData({
      abi: [
        {
          type: "function",
          name: "setAgentURI",
          stateMutability: "nonpayable",
          inputs: [
            { name: "agentId", type: "uint256" },
            { name: "newURI", type: "string" },
          ],
          outputs: [],
        },
      ],
      functionName: "setAgentURI",
      args: [9907n, AGENT_URI],
    }),
  );

  const plan = [
    {
      id: "T9 setOracleSigner",
      to: MAINNET_PAY_GUARD_ADDRESS,
      from: MAINNET_ADMIN_ADDRESS,
      note: "Owner stays 0x970b…0435. New signer must not be the zero address. This call does not move USDC.",
      data: setOracle,
      tagAtEnd: setOracle.toLowerCase().endsWith(tag.slice(2).toLowerCase()),
      gas: await maybeEstimate(MAINNET_PAY_GUARD_ADDRESS, setOracle, MAINNET_ADMIN_ADDRESS),
    },
    {
      id: "T14 setAgentURI",
      to: CELO_ERC8004_REGISTRY,
      from: MAINNET_ADMIN_ADDRESS,
      note: "Proxy 0x8004A169…a432, implementation setAgentURI(uint256,string). Token 9907. Tag is the calldata suffix.",
      data: setUri,
      tagAtEnd: setUri.toLowerCase().endsWith(tag.slice(2).toLowerCase()),
      gas: await maybeEstimate(CELO_ERC8004_REGISTRY, setUri, MAINNET_ADMIN_ADDRESS),
    },
    {
      id: "T12 grantSession / revokeSession",
      to: "Altana relay (not sent by this script)",
      from: "0xCDb0FF6e6Dfc33F9d75288772c8EfFaa13df9941",
      note: "Dry shape is scripts/mainnet-run.ts --step 3 and --step 6 --dry. Those commands load a local key, so this plan does not run them. The relay execute calldata must end with the tag below. A session revert (over cap, off allowlist) is a PayGuard call through the session, not an EOA.",
      data: tag,
      tagAtEnd: true,
      gas: "relay quote, not estimated here",
    },
  ];

  console.log(JSON.stringify({ tag: PLACEHOLDER_ATTRIBUTION_TAG, suffix: tag, plan }, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
