# VetGate Celo (Self Agent ID + Altana PayGuard)

## Judge in 5 minutes

No key and no wallet. From a fresh clone:

```bash
npm ci
npm run judge
```

The command checks four things and prints PASS or FAIL. It uses only the public VetGate URL, the public Celo RPC, and vet402's public API.

1. `GET /` and `GET /health`
2. `GET /v1/permit` with no signature is 401
3. A free nonce already used today reverts `NonceAlreadyUsed` on `payWithPermit` (`eth_call`)
4. `npx tsx scripts/verify-bundle.ts` on the latest `evidence/daily-buy/*.bundle.json` is ok

Override the service with `VETGATE_BASE_URL` (default `https://vetgate-celo-orcin.vercel.app`).

[![test](https://github.com/vet402/vetgate-celo/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/vet402/vetgate-celo/actions/workflows/test.yml)

## Judge quick card (mainnet 42220)

| Item | Value |
|---|---|
| Live VetGate HTTP (Vercel) | https://vetgate-celo-orcin.vercel.app |
| Network | Celo mainnet `42220` (test harness `11142220` in [chain.ts](src/chain.ts)) |
| PayGuard | `0xde00a2f23792e3cadbf0088a1b93276748a5666c` ([MAINNET_RUN.md](MAINNET_RUN.md)) |
| Session grant (step 3) | [0x3c5589e853ca01191373d325c22479602fe90cefb7ed4addde25a0f5ef991549](https://celoscan.io/tx/0x3c5589e853ca01191373d325c22479602fe90cefb7ed4addde25a0f5ef991549) (`2026-11-23T11:36:50.645Z`) |
| ALLOW payWithPermit (step 4) | [0xf1ddb4f25a50b905ef4dd3ce7bf0b8225132eda63a093abedf52793d6a5b0731](https://celoscan.io/tx/0xf1ddb4f25a50b905ef4dd3ce7bf0b8225132eda63a093abedf52793d6a5b0731) (`2026-11-23T11:43:11.537Z`) |
| revokeSession (step 6) | [0xfda5d955f808b9637961f6945cd9ee1704502bf31746677fc0912f2bd65aeeb7](https://celoscan.io/tx/0xfda5d955f808b9637961f6945cd9ee1704502bf31746677fc0912f2bd65aeeb7) (`2026-11-23T11:43:23.431Z`, **before** step 5 BLOCK) |
| BLOCK revert (step 5) | [0x385d54da5f82f863e055e9edfa4057478f399cf8df28a5ce81b734accdf0d15e](https://celoscan.io/tx/0x385d54da5f82f863e055e9edfa4057478f399cf8df28a5ce81b734accdf0d15e) (`2026-11-23T11:49:23.012Z`, direct EOA `0xCDb0…9941`, status 0, `VerdictNotAllow`) |
| Paid permit via x402 (2nd call, 0.01 USDC) | [0xd8e7142afe97dfd2441f3e5efcdd9a8017e468e93d58aa50adb3a29e080162cd](https://celoscan.io/tx/0xd8e7142afe97dfd2441f3e5efcdd9a8017e468e93d58aa50adb3a29e080162cd) (`2026-11-27T22:12:39Z`, settled by the Celo facilitator, `tier: paid`; payer `0xBf77…79bF` and payee `0x970b…0435` are both my wallets, so this proves the paid path works and is not counted as outside use) |
| Oracle / Self agent 194 / ERC-8004 #9907 | `0x970b37B3C58eDc62Cccb7BeeaB5972bC7c6b0435` |
| Altana buyer admin | `0xCDb0FF6e6Dfc33F9d75288772c8EfFaa13df9941` |
| Self agent registry | https://agent-api.self.xyz/api/agent/info/42220/194 |
| ERC-8004 agent | https://8004scan.io/agents/celo/9907 |
| ERC-8021 attribution | `celo_56284feb7672` |
| x402 facilitator | https://api.x402.celo.org |
| vet402 seller check | https://vet402.com/api/v1/check?url= |
| Demo video | https://youtu.be/ODViPUwuWuk (2:57, one chapter per Self and Altana requirement, table below). Earlier cut: https://youtu.be/uhBd42S8o1I |

```bash
forge test --summary && npm test && npm run check-no-keys
VETGATE_CELO_NETWORK=mainnet VETGATE_PAY_GUARD_ADDRESS=0xde00a2f23792e3cadbf0088a1b93276748a5666c \
  npx tsx scripts/mainnet-run.ts --step 5 --dry
```

### Video chapters (requirement → time → evidence)

| Requirement | Time | Shown on screen |
|---|---|---|
| Self 1 · agentId 194 | [00:03](https://youtu.be/ODViPUwuWuk?t=3) | https://agent-api.self.xyz/api/agent/info/42220/194 |
| Self 2 · x402 via Celo's facilitator | [00:17](https://youtu.be/ODViPUwuWuk?t=17) | [0x94c15cc3…64c2](https://celoscan.io/tx/0x94c15cc3da1522d26df00e66129ddf2376210c25b2ee4989ae036f13b02264c2), daily buy [0x44074f13…be79](https://celoscan.io/tx/0x44074f13e764e119c2ce641759d9fbd5d570fc116e78b61e533a8196dd66be79), setOracleSigner [0xa4290a16…7493](https://celoscan.io/tx/0xa4290a1609111123227998c3f41e37cd2b13bcb718937d98b7b84ecc9bbe7493) |
| Self 3 · identity changes behaviour | [00:48](https://youtu.be/ODViPUwuWuk?t=48) | live `GET /` 200, unsigned `/v1/permit` 401, [src/app.ts](src/app.ts) |
| Self 4 · two agents, one person (Celo Sepolia mock passport) | [01:17](https://youtu.be/ODViPUwuWuk?t=77) | [scripts/two-agent-demo.ts](scripts/two-agent-demo.ts) |
| Self 5 · ERC-8004 token 9907 | [01:37](https://youtu.be/ODViPUwuWuk?t=97) | https://8004scan.io/agents/celo/9907 |
| Self 6 · X post | [01:49](https://youtu.be/ODViPUwuWuk?t=109) | https://x.com/vet402_com/status/2127597887609843738 |
| Altana 1 · wallet on Celo mainnet | [02:01](https://youtu.be/ODViPUwuWuk?t=121) | `0xCDb0FF6e6Dfc33F9d75288772c8EfFaa13df9941` |
| Altana 2 · grantSession | [02:13](https://youtu.be/ODViPUwuWuk?t=133) | [0x3c5589e8…1549](https://celoscan.io/tx/0x3c5589e853ca01191373d325c22479602fe90cefb7ed4addde25a0f5ef991549) |
| Altana 3 · revokeSession, then the relay refuses the same key | [02:28](https://youtu.be/ODViPUwuWuk?t=148) | [0xfda5d955…aeeb7](https://celoscan.io/tx/0xfda5d955f808b9637961f6945cd9ee1704502bf31746677fc0912f2bd65aeeb7) |
| Altana 4 · ERC-8004 token 9907 | [02:45](https://youtu.be/ODViPUwuWuk?t=165) | https://8004scan.io/agents/celo/9907 |

### Live deployment checks

| Route | Expected |
|---|---|
| `GET /health` | `{"ok":true,"network":"mainnet","chainId":42220}` |
| `GET /v1/stats` | `{"network":"eip155:42220","stats":{...},"onchain":{...}}` (no Self headers required). `stats` counts calls since the instance started (resets on redeploy). `onchain` counts PayGuard `GuardedPayment` events on Celo mainnet from deploy block `83529645` to `toBlock`: `payments`, `amount` (raw token units per token), `payers` (distinct buyers), `team` / `independent` split, `fromBlock`, `toBlock`, `asOf` (UTC). Cached 60 s. If the RPC fails it returns `"onchain":{"error":"rpc_unavailable"}`, never zeros. |
| `GET /v1/permit?...` without Self headers | HTTP `401`, JSON error `self_agent_required` |
| `GET /v1/permit?...` with ERC-8004 headers (`x-erc8004-agent-id`, `x-erc8004-signature`, `x-erc8004-timestamp`) | For agents registered on the Celo ERC-8004 registry by any team, without a Self Agent ID. The signer must be the agent owner or its agent wallet; the EIP-191 message is `VetGate ERC-8004 request\nagent: <id>\nGET <path?query>\nts: <unix seconds>` (within 300 s). No free tier: the permit is paid via x402 (HTTP `402`, then 0.01 USDC). See [src/erc8004-auth.ts](src/erc8004-auth.ts). |
| `GET /v1/permit?...` with valid Self agent 194 signature | HTTP `200` with `verdict`, `permit`, `tier`, `freeQuota` (free tier), and vet402 fields when ALLOW |

### Self-signed permit demo (read-only HTTP)

Requires `VETGATE_SELF_AGENT_PK` or a local `.secrets/mainnet-admin.key` (Self agent 194, the operator EOA).

```bash
VETGATE_CELO_NETWORK=mainnet npx tsx scripts/self-permit-demo.ts
```

Expected JSON shape on stdout (single object):

```json
{
  "status": 200,
  "body": {
    "tier": "free",
    "verdict": "ALLOW",
    "freeQuota": {
      "key": "0x…",
      "used": false,
      "scope": "per human per UTC day, shared across all agents of that human"
    },
    "permit": {
      "payTo": "0x…",
      "token": "0xcebA9300f2b948710d2653dD7B07f33A8B32118C",
      "maxAmount": "…",
      "expiresAt": "…",
      "nonce": "0x…",
      "verdictCode": 1,
      "signature": "0x…"
    },
    "vet402": { "recommendation": "ALLOW", "…": "…" }
  }
}
```

Each human (Self nullifier) gets one free permit per UTC day across all of their agents. The free permit `nonce` is deterministic (`vetgate-free-v1` + nullifier + UTC day) and shared with PayGuard’s `usedNonces` on Celo mainnet. After that nonce is used on-chain—or when the oracle cannot confirm it is free—the same call may return HTTP `402` with `x402_payment_required` and `freeQuota.used: true` (no nullifier in the JSON).

### Same human, two agents

The oracle verifies Self agents with `.sybilLimit(0)` and counts the free tier per human (nullifier), not per agent. Two agents registered by the same person get the same free `nonce`. Issuing that permit claims the slot in the shared store, and PayGuard accepts the nonce once on chain. This is covered in [test/free-quota-chain.test.ts](test/free-quota-chain.test.ts).

### Two agents, one person (Celo Sepolia mock passport)

**Testnet only** — demonstrates the hackathon “verified agent + second agent turned away, shared per-person limit” using two Self agents on **Celo Sepolia** (mock passport, same human / nullifier: `agent-a`, `agent-b`). This is **not** mainnet Self agent 194; mainnet production behavior is described in the sections above.

Export keys with the Self agent CLI (`register` + `export --out-key`) into `.self/agent-a.key` and `.self/agent-b.key`. The script starts VetGate locally (`VETGATE_CELO_NETWORK=testnet`), verifies agents on Sepolia, and reads **mainnet** PayGuard `usedNonces` over RPC (read-only) at `0xde00a2f23792e3cadbf0088a1b93276748a5666c` without pointing `CELO_RPC_URL` at mainnet (that would mix RPC with testnet Self signing). Also needs `.secrets/testnet.key` (or `VETGATE_ORACLE_SIGNER_PK`) for the oracle.

```bash
VETGATE_CELO_NETWORK=testnet npx tsx scripts/two-agent-demo.ts
# optional: --agent-a-key path --agent-b-key path
# or VETGATE_AGENT_A_KEY_FILE / VETGATE_AGENT_B_KEY_FILE
```

Expected stdout (one line per step, for demo video): `(1)` HTTP `401` without signature; `(2)` `agent-a` HTTP `200` `tier=free`; `(3)` `agent-b` HTTP `402` `x402_payment_required` with the same `freeQuota.key` as step 2. Missing key files → exit code `2` and a single guidance line.

### One-shot x402 buyer (default dry)

Default dry needs no key: it prints HTTP `402` `accepts[]`, the selected Celo mainnet exact offer, and an unsigned EIP-3009 template (`eip3009SignPreview`; payer defaults to the operator address unless `VETGATE_BUY_ONCE_PAYER` is set). Add `--with-signed-payload` (or run live) to emit `paymentPayloadV2`; those paths need `.secrets/mainnet-admin.key` (the operator EOA, not the permit signer).

```bash
VETGATE_CELO_NETWORK=mainnet npx tsx scripts/buy-once.ts
```

Live payment requires `--i-understand-mainnet` and records `buy_purchase` in [MAINNET_RUN.md](MAINNET_RUN.md).

Mainnet scripts require `--i-understand-mainnet` for live broadcast. See [MAINNET_RUN.md](MAINNET_RUN.md) for the full tx table.

The Altana session demo is mainnet steps **3**, **4**, and **6** (grant, ALLOW `payWithPermit`, `revokeSession`). Step **5** is a direct EOA `0xCDb0…9941` `payWithPermit` BLOCK revert (`VerdictNotAllow`), not an Altana session `execute`. `revokeSession` (step 6) mined at `2026-11-23T11:43:23.431Z`, before the BLOCK tx at `2026-11-23T11:49:23.012Z`. The daily loop (`scripts/daily.ts`) runs the x402 purchase first. That purchase takes `/v1/permit` and checks it locally before it signs. The guarded 0.01 USDC payment (step 7, `daily_small_use`) runs after that. It is a separate operator payment, not the purchase, and it does not add a second paid permit. Daily on-chain traffic is intentional operator use, not buyer-session automation.

## Accounting (operator vs independent)

| Actor | Wallet | Role on chain |
|---|---|---|
| Operator | `0x970b37B3C58eDc62Cccb7BeeaB5972bC7c6b0435` | Self agent 194, ERC-8004 token 9907, sends transactions |
| PayGuard oracle | `0x4e9E2726cb9144b6BcCE2Eb36DA4F9eb2C69E632` | Signs VetGatePermit. `VETGATE_ORACLE_SIGNER_PK` on Vercel, `.secrets/oracle-signer.key` locally |
| Buyer admin (operated by me, separate key) | `0xCDb0FF6e6Dfc33F9d75288772c8EfFaa13df9941` | Altana EIP-7702 buyer, grantSession, execute, revokeSession, step 5 direct BLOCK tx |
| Payment recipient: the payTo address that gateway.usebuy.ai advertises in its x402 terms | `0x20faaca5f980e29639a0fcc6dca6988e18ed333b` | Receives the guarded 0.01 USDC transfer after vet402's public check returns ALLOW for this seller. The x402 purchase settled by Celo's facilitator is `buy_purchase` in [MAINNET_RUN.md](MAINNET_RUN.md) |

The operator wallet deploys PayGuard and sends the guarded payments. Permits are signed by the separate oracle signer. The buyer admin wallet is a separate EOA that holds the session key material under `.secrets/session.key`. Neither wallet is the vet402 seller payTo.

## Track requirement checklist

| Requirement | Implementation |
|---|---|
| PayGuard enforces ALLOW permits | [VetGatePayGuard.sol](contracts/VetGatePayGuard.sol#L97-L100) |
| Self sybilLimit(0) on `/v1/permit` | [app.ts](src/app.ts#L122-L130) |
| Daily human quota | Deterministic free nonce, a shared-store claim, and PayGuard `usedNonces` ([daily-quota.ts](src/daily-quota.ts), [shared-store.ts](src/shared-store.ts), [app.ts](src/app.ts)) |
| x402 facilitator wiring | [chain.ts](src/chain.ts#L15-L16), [oracle-bootstrap.ts](src/oracle-bootstrap.ts) |
| ERC-8021 on relay + calls | [attributed-altana-client.ts](src/attributed-altana-client.ts), [attribution.ts](src/attribution.ts) |
| Mainnet step runner | [mainnet-executor.ts](src/mainnet-executor.ts), [scripts/mainnet-run.ts](scripts/mainnet-run.ts) |
| Daily idempotent loop | [scripts/daily.ts](scripts/daily.ts), operator EOA `payWithPermit` in [mainnet-executor.ts](src/mainnet-executor.ts) step 7 |
| No double payment on retry | Before the signed x402 payment leaves the process, its EIP-3009 nonce is stored under an intent key (UTC day, seller, payTo, asset, amount). A retry reads `authorizationState(payer, nonce)` on Celo USDC: used means stop, still valid means wait, unreadable means stop. It signs again only after the old authorization expired unused (with 300 s of slack), and any other unresolved authorization blocks a new one. The intent key is the UTC day and the payer, so a changed seller or price after a crash does not open a second payment. The 402 at payment time must keep the quoted payTo and asset at no higher price. [src/pay-guard.ts](src/pay-guard.ts), [test/pay-guard.test.ts](test/pay-guard.test.ts) (a dropped connection, then a retry that signs nothing) |
| Bundle receipt `pay-guard.bundle.v1` | Each paid daily buy writes `evidence/daily-buy/<UTC day>.bundle.json`. It holds vet402's signed verdict from before payment, vet402's chain read of the payment, the buyer's statement of what came back (status, content type, body SHA-256 and size, never the body), and the agent's EIP-191 signature over all of it. Anyone can check one with no key: `npx tsx scripts/verify-bundle.ts <file>`. It checks the agent signature, that the verdict is ALLOW and signed by vet402's receipt key `0x01fF…3117` (`POST https://vet402.com/api/v1/receipts/verify`), that the verdict is older than the payment block, and a fresh `POST /api/v1/payment-proof`. It does not recompute vet402's `input_sha256`, so the link between the verdict and the seller rests on vet402's signature |
| Vercel deploy | [vercel.json](vercel.json), [src/vercel-api.ts](src/vercel-api.ts), [scripts/build-vercel-api.mjs](scripts/build-vercel-api.mjs) |
| Fly deploy (optional) | [fly.toml](fly.toml), [Dockerfile](Dockerfile), health [app.ts](src/app.ts) |
| Secret leak guard | [scripts/check-no-keys.mjs](scripts/check-no-keys.mjs) |

## Hosting on Vercel

The Express app is bundled to `api/index.mjs` at build time from [src/vercel-api.ts](src/vercel-api.ts) (esbuild, ESM) so `@noble/ed25519` is not loaded via `require()` on Vercel. [vercel.json](vercel.json) rewrites all paths to `/api`.

**Production environment variables** (set in the Vercel dashboard or CLI):

| Variable | Example / note |
|---|---|
| `VETGATE_CELO_NETWORK` | `mainnet` (scripts fall back to `VETGATE_NETWORK` when unset) |
| `VETGATE_PAY_GUARD_ADDRESS` | `0xde00a2f23792e3cadbf0088a1b93276748a5666c` |
| `VETGATE_ORACLE_SIGNER_PK` | PayGuard permit signer. Not the operator key (never commit) |
| `UPSTASH_REDIS_REST_URL` | Shared store URL. `KV_REST_API_URL` is the Vercel KV name for the same value |
| `UPSTASH_REDIS_REST_TOKEN` | Shared store token. `KV_REST_API_TOKEN` is the Vercel KV name for the same value |
| `VETGATE_PAYTO_ADDRESS` | x402 payTo for paid tier |
| `CELO_ATTRIBUTION_TAG` | `celo_56284feb7672` |
| `X402_API_KEY` | Optional, enables paid quota settlement |
| `CELO_FACILITATOR_URL` | Optional, defaults to mainnet facilitator when network is mainnet |

**Daily quota on Vercel:** before a free permit is returned, VetGate claims `nullifier + UTC day` in the shared store with SET NX ([shared-store.ts](src/shared-store.ts)). A second instance, including one that just cold-started, gets HTTP 402 when the store is configured. If `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (or the `KV_REST_API_*` pair) is unset, the free slot and `/v1/stats` stay in memory for that instance and startup logs one warning. If the env is set and the store errors, the free path is 402. PayGuard `usedNonces` is the settlement lock: the same nonce can settle once. [DailyHumanQuota](src/daily-quota.ts) is only a same-process cache.

Local dev: `npm start` (reads `.secrets/oracle-signer.key` on mainnet, or `.secrets/testnet.key` on testnet, when `VETGATE_ORACLE_SIGNER_PK` is unset).

## Keys (local only, never committed)

| File | Address | Use |
|---|---|---|
| `.secrets/mainnet-admin.key` | 0x970b…0435 | Operator EOA, Self agent 194, ERC-8004 #9907. Sends transactions. |
| `.secrets/oracle-signer.key` | 0x4e9E…E632 | PayGuard permit signer only. Does not send transactions. |
| `.secrets/altana-admin.key` | 0xCDb0…9941 | Altana admin for steps 3 to 6 |
| `.secrets/session.key` | generated | Session key after grant |

Vercel production sets `VETGATE_ORACLE_SIGNER_PK` and related env from the Vercel project settings (see `.env.example`).

## Known limitations

- **S1.** `setOracleSigner` does not reject the zero address, and there is no two-step owner transfer. [VetGatePayGuard.sol](contracts/VetGatePayGuard.sol#L61-L65). The operator checks the new signer before sending. There is no redeploy for this.
- **S2.** `ecrecover` is malleable. A used nonce cannot be replayed (`usedNonces`). The `GuardedPayment` event is emitted after the token transfer. [VetGatePayGuard.sol](contracts/VetGatePayGuard.sol#L79-L86) and [L111](contracts/VetGatePayGuard.sol#L111).
- **S3.** An ERC-8004 signature can be submitted again for 300 seconds. That path is paid, so a replay does not mint a second free permit. [erc8004-auth.ts](src/erc8004-auth.ts#L12).
- **F5.** A BLOCK `payWithPermit` reverts on `verdict != 1` before the signature is recovered. The revert shows the verdict, not which key signed. [VetGatePayGuard.sol](contracts/VetGatePayGuard.sol#L100). The tx [0x385d…d15e](https://celoscan.io/tx/0x385d54da5f82f863e055e9edfa4057478f399cf8df28a5ce81b734accdf0d15e) was sent by an EOA, not by an Altana session.
- **Free slot.** The decision to issue a free permit is once per human per UTC day (shared store). The settlement of that nonce is also once (`usedNonces`). A paid permit is a different nonce.
- **Shared store unset.** When the shared store is not configured, the free-slot decision is per instance. Settlement is still once, on chain, via `usedNonces`.

## Claims

| Claim | Where |
|---|---|
| Service index is `GET /` | [app.ts L214](src/app.ts#L214) |
| Missing Self signature is 401 `self_agent_required` | [app.ts L302](src/app.ts#L302) |
| Free permit is one claim per nullifier per UTC day | [shared-store.ts L24](src/shared-store.ts#L24), [app.ts L405](src/app.ts#L405) |
| Same human, same UTC day, same free nonce | [daily-quota.ts L12](src/daily-quota.ts#L12) |
| PayGuard pays only when verdict is ALLOW, unexpired, unused, and oracle-signed | [VetGatePayGuard.sol L89-L109](contracts/VetGatePayGuard.sol#L89-L109) |
| A used nonce reverts `NonceAlreadyUsed` | [VetGatePayGuard.sol L102](contracts/VetGatePayGuard.sol#L102) |
| Expired or revoked human proof is 403 `human_proof_expired` | [human-proof.ts](src/human-proof.ts), [app.ts L361](src/app.ts#L361) |
| SDK 0.3.1 checks proof freshness (`isProofFresh`) and VetGate maps expiry to 403 | [human-proof.ts](src/human-proof.ts) |
| Daily x402 buy signs only after a local permit check | [x402-buy-once.ts L856](src/x402-buy-once.ts#L856) |
| The guarded 0.01 USDC transfer is not the x402 purchase | [scripts/daily.ts](scripts/daily.ts), [MAINNET_RUN.md](MAINNET_RUN.md) |
| PayGuard deployment | [0x3e15…f0b8](https://celoscan.io/tx/0x3e15259a34df3b115d1d47f6f96a931f18f6a8558682ddb99d8a32fa0fb0f0b8) |
| Self agent 194 | https://agent-api.self.xyz/api/agent/info/42220/194 |
| ERC-8004 token 9907 | https://8004scan.io/agents/celo/9907 |
| No double x402 payment on retry | [pay-guard.ts](src/pay-guard.ts), [test/pay-guard.test.ts](test/pay-guard.test.ts) |

## License

[MIT](LICENSE)