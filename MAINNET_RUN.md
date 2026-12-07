# Celo mainnet run log (chain 42220)

**Status:** PayGuard deployed at `0xde00a2f23792e3cadbf0088a1b93276748a5666c`. Altana buyer **0xCDb0…9941**. Oracle signer **0x4e9E…E632**. Self and ERC-8004 **0x970b…0435** (agentId **9907** skip).

```bash
# Dry run (relay quote, no broadcast)
VETGATE_CELO_NETWORK=mainnet VETGATE_PAY_GUARD_ADDRESS=0xde00a2f23792e3cadbf0088a1b93276748a5666c \
  npx tsx scripts/mainnet-run.ts --step 3 --dry
# Step 5 BLOCK (direct EOA, gas 200000) dry run
VETGATE_CELO_NETWORK=mainnet VETGATE_PAY_GUARD_ADDRESS=0xde00a2f23792e3cadbf0088a1b93276748a5666c \
  npx tsx scripts/mainnet-run.ts --step 5 --dry
# Live broadcast (owner approval required)
VETGATE_CELO_NETWORK=mainnet VETGATE_PAY_GUARD_ADDRESS=0xde00a2f23792e3cadbf0088a1b93276748a5666c \
  npx tsx scripts/mainnet-run.ts --i-understand-mainnet --step 5
# Daily operator payWithPermit (UTC day, vet402 ALLOW, no Altana re-grant)
VETGATE_CELO_NETWORK=mainnet VETGATE_PAY_GUARD_ADDRESS=0xde00a2f23792e3cadbf0088a1b93276748a5666c \
  npx tsx scripts/daily.ts --dry
VETGATE_CELO_NETWORK=mainnet VETGATE_PAY_GUARD_ADDRESS=0xde00a2f23792e3cadbf0088a1b93276748a5666c \
  npx tsx scripts/daily.ts --i-understand-mainnet
```

| Step | Tx hash | Note | UTC |
|---|---|---|---|
| deploy_pay_guard | [0x3e15259a34df3b115d1d47f6f96a931f18f6a8558682ddb99d8a32fa0fb0f0b8](https://celoscan.io/tx/0x3e15259a34df3b115d1d47f6f96a931f18f6a8558682ddb99d8a32fa0fb0f0b8) | PayGuard CREATE + ERC-8021 suffix | 2026-11-23T10:40:02.551Z |
| register_erc8004_seller | _—_ | skip if agentId 9907 owned by admin | — |
| altana_wallet_and_session | [0x3c5589e853ca01191373d325c22479602fe90cefb7ed4addde25a0f5ef991549](https://celoscan.io/tx/0x3c5589e853ca01191373d325c22479602fe90cefb7ed4addde25a0f5ef991549) | grantSession PayGuard.payWithPermit cap 1 USDC/day | 2026-11-23T11:36:50.645Z |
| usdc_approve_pay_guard | [0x592c67953e4968f936ccb734d5cc22004a5c791c857a53b441449b5a56ca65ee](https://celoscan.io/tx/0x592c67953e4968f936ccb734d5cc22004a5c791c857a53b441449b5a56ca65ee) | USDC approve PayGuard 10000 units | 2026-11-23T11:43:03.756Z |
| demo_allow_payment | [0xf1ddb4f25a50b905ef4dd3ce7bf0b8225132eda63a093abedf52793d6a5b0731](https://celoscan.io/tx/0xf1ddb4f25a50b905ef4dd3ce7bf0b8225132eda63a093abedf52793d6a5b0731) | ALLOW payWithPermit vet402 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-11-23T11:43:11.537Z |
| revoke_session | [0xfda5d955f808b9637961f6945cd9ee1704502bf31746677fc0912f2bd65aeeb7](https://celoscan.io/tx/0xfda5d955f808b9637961f6945cd9ee1704502bf31746677fc0912f2bd65aeeb7) | revokeSession | 2026-11-23T11:43:23.431Z |
| demo_block_revert | [0x385d54da5f82f863e055e9edfa4057478f399cf8df28a5ce81b734accdf0d15e](https://celoscan.io/tx/0x385d54da5f82f863e055e9edfa4057478f399cf8df28a5ce81b734accdf0d15e) | BLOCK direct EOA payWithPermit verdict=0 (VerdictNotAllow), status 0, gas=200000, ERC-8021 suffix | 2026-11-23T11:49:23.012Z |
| usdc_approve_pay_guard | `0x63aaa101597cce77ea42739872538142d86207bff8a886b5c6dd0da2a3cb8a9d` | operator USDC approve PayGuard cap 50000 units (daily) | 2026-11-23T13:05:21.974Z |
| daily_small_use | `0xd78bd93201bc0514e1551550f4d38b58842fc57e2fbcca30e109d47908b6e12b` | daily operator ALLOW payWithPermit vet402 utc=2026-11-23 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-11-23T13:05:26.944Z |
| buy_purchase | `0x94c15cc3da1522d26df00e66129ddf2376210c25b2ee4989ae036f13b02264c2` | x402 usebuy bodySha256=0x9a00e598768d23cceb8686f6cc561c46520ec948589df3df49e40af428d05ae5 units=5000 | 2026-11-23T23:10:39.467Z |
| daily_small_use | `0xa5a9a11195763c782d85cf38edcd4105438b3fba499859dd0d07abca188b03a5` | daily operator ALLOW payWithPermit vet402 utc=2026-11-24 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-11-24T01:01:45.924Z |
| daily_small_use | `0xbcdc6f7ea49197d17f8d3d7a495dfa614112cffb5ae64c04deaf1bdbcf844649` | daily operator ALLOW payWithPermit vet402 utc=2026-11-25 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-11-25T01:01:51.106Z |
| daily_small_use | `0x6ae3d06b455b14d91f11c20f3a5114fe2aee63604c6bd8f2bf06d0219ac782f6` | daily operator ALLOW payWithPermit vet402 utc=2026-11-26 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-11-26T01:01:56.753Z |
| daily_buy | `0xd5be396f1ea528df5ef9e2096a803bccfd60a0f82bca992ca574d5adcf0a3ae6` | x402 https://gateway.usebuy.ai/v1/social/tiktok/profile after vet402 ALLOW utc=2026-11-26 units=5000 bodyKeccak256=0xd945bba3310fd71580c41213a9e436af7f16b502b18f2c1b7cf4c10c5308d174 evidence=evidence/daily-buy/2026-11-26.json | 2026-11-26T12:24:51.885Z |
| daily_small_use | `0x1071f3b3d3520f25af57bbd90b8d604aac37738d984730abb037cc1518272317` | daily operator ALLOW payWithPermit vet402 utc=2026-11-27 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-11-27T01:01:56.975Z |
| daily_buy | `0x76a8b7c6762de71ba375e1364566d0ec90282a53a42f744a860730b5649f843d` | x402 https://gateway.usebuy.ai/v1/social/tiktok/profile after vet402 ALLOW utc=2026-11-27 units=5000 bodyKeccak256=0xcad834e425ace09eeaa38d3f759a7e374262ddac506bb0d8d971bb640585b63f evidence=evidence/daily-buy/2026-11-27.json | 2026-11-27T01:02:05.720Z |
| usdc_approve_pay_guard | `0x6357ba7b1f470cc34cfaa4d772918cc1f7566ad898efd0ea6af8285d2f0ca2f1` | operator USDC approve PayGuard cap 50000 units (daily) | 2026-11-28T01:01:58.416Z |
| daily_buy | `0x913832ac9ef7e564be9f648b895db36162fcf5b9286e357ed9a71271289ec963` | x402 https://gateway.usebuy.ai/v1/social/tiktok/profile after vet402 ALLOW utc=2026-11-28 units=5000 bodyKeccak256=0xd17630bef8a77caaa742928490eadb5b5fe8499960bf775f0096e96c3d4de700 evidence=evidence/daily-buy/2026-11-28.json | 2026-11-28T01:02:07.498Z |
| daily_small_use | `0x10b9c22c779bdcb617242f2d0aa7a9ff3d159a4a2c5db6bbaa774983ffa01751` | daily operator ALLOW payWithPermit vet402 utc=2026-11-28 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-11-28T01:02:27.723Z |
| daily_small_use | `0x384b7f65348e4319d30cbac681569f43b243f68e4965e7a36351b99db48e62e8` | daily operator ALLOW payWithPermit vet402 utc=2026-11-29 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-11-29T01:02:01.729Z |
| daily_buy | `0x31e944fd11701128f3c5797c72ad9bf4f86d9975aaf2b78549931c5c709de6fc` | x402 https://gateway.usebuy.ai/v1/social/tiktok/profile after vet402 ALLOW utc=2026-11-29 units=5000 bodyKeccak256=0x92b31f05812357c9767c9646b4d76f310090385c0b1f464a51554a1971f0fc42 evidence=evidence/daily-buy/2026-11-29.json | 2026-11-29T01:02:12.007Z |
| daily_small_use | `0x97372a263ce43728aadc6303e2b918bc303577ac5893c2c1f409a69da6bcccb8` | daily operator ALLOW payWithPermit vet402 utc=2026-11-30 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-11-30T01:02:02.970Z |
| daily_buy | `0x86a43b5a47a598863f0affe999ce910d1be93e4b9beb2b06ce5dd080892140b0` | x402 https://gateway.usebuy.ai/v1/social/tiktok/profile after vet402 ALLOW utc=2026-11-30 units=5000 bodyKeccak256=0xb505cc030c10f5ffbc78ce3965fe6bc7c1c24c0ea01f7ecefe3af4e9648c90d6 evidence=evidence/daily-buy/2026-11-30.json | 2026-11-30T01:02:18.664Z |
| daily_small_use | `0x757190d8a9fbacaf88bc53136c529f7433ca65e5756b7a2191547616f2d904e8` | daily operator ALLOW payWithPermit vet402 utc=2026-12-01 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-12-01T01:02:07.241Z |
| daily_buy | `0x44074f13e764e119c2ce641759d9fbd5d570fc116e78b61e533a8196dd66be79` | x402 https://gateway.usebuy.ai/v1/social/tiktok/profile after vet402 ALLOW utc=2026-12-01 units=5000 bodyKeccak256=0x42f5bd675006200d15453680ebf3c3457e2c0a682e2d0a115dd548dd86e9e755 evidence=evidence/daily-buy/2026-12-01.json | 2026-12-01T01:02:18.531Z |
| set_oracle_signer | [0xa4290a1609111123227998c3f41e37cd2b13bcb718937d98b7b84ecc9bbe7493](https://celoscan.io/tx/0xa4290a1609111123227998c3f41e37cd2b13bcb718937d98b7b84ecc9bbe7493) | setOracleSigner 0x4e9E2726cb9144b6BcCE2Eb36DA4F9eb2C69E632 (owner stays 0x970b…0435) | 2026-12-01T03:14:18Z |
| daily_buy | `0xd4ad1f8f31291518d0bb5a2dbc7e80d42cb446cc8f4eeebca40fe56a8edd5a6e` | x402 https://gateway.usebuy.ai/v1/social/tiktok/profile after vet402 ALLOW utc=2026-12-02 units=5000 bodyKeccak256=0x0650be8f55d26f896145c34541f0f69e1ac6e7494df67ba6d714a1db6807aa2b evidence=evidence/daily-buy/2026-12-02.json | 2026-12-02T01:02:21.147Z |
| daily_small_use | `0x2036edba8d30e6671fc1b9f07a639c419cac498395cab878726484df5ec8a4e8` | daily operator ALLOW payWithPermit vet402 utc=2026-12-02 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-12-02T01:02:22.813Z |
| usdc_approve_pay_guard | `0x58957d54201e6ca37d6a8e9513c4fc9c3805692c4c34fd8cd966751a41f61555` | operator USDC approve PayGuard cap 50000 units (daily) | 2026-12-03T01:02:20.049Z |
| daily_small_use | `0xe61496d7a12ff6da131061ed81b253d69ffa8688c0b73ffbca8d1f4ced4b0286` | daily operator ALLOW payWithPermit vet402 utc=2026-12-03 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-12-03T01:28:56.054Z |
| daily_small_use | `0xd255095b80d5785f90ef569494030cc990e4f3fa1cf2ada34718b895aff223bd` | daily operator ALLOW payWithPermit vet402 utc=2026-12-04 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-12-04T01:02:20.920Z |
| daily_buy | `0x54e38a182d704085d9ed10c03ebc9ef5b4212ee1a5044dcf642499ca8be7b692` | x402 https://gateway.usebuy.ai/v1/social/tiktok/profile after vet402 ALLOW utc=2026-12-05 units=5000 bodyKeccak256=0xa6dcc9c829dad073dd2c427aaae151b35b375d5d1eef43fb45ef49a686adbbb8 evidence=evidence/daily-buy/2026-12-05.json | 2026-12-05T01:02:40.779Z |
| daily_small_use | `0x62de6d262bcb3b541248493e67eb16053b147b0c746bfcc469c63f5a00087b1d` | daily operator ALLOW payWithPermit vet402 utc=2026-12-05 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-12-05T01:02:42.372Z |
| daily_buy | `0xf8f65eee62a0a82f3ca6e3a135c9103b5d951316f771d36de54667eaffeb843d` | x402 https://gateway.usebuy.ai/v1/social/tiktok/profile after vet402 ALLOW utc=2026-12-06 units=5000 bodyKeccak256=0x024fe92d436b1e46990e88193056bb67609053c529975b5bd6042d0458fa6345 evidence=evidence/daily-buy/2026-12-06.json | 2026-12-06T01:02:42.891Z |
| daily_small_use | `0x36e2943c867d717facf474e6c2d82aceabc7d9401a258325ac975392620177ba` | daily operator ALLOW payWithPermit vet402 utc=2026-12-06 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-12-06T01:02:44.428Z |
| daily_buy | `0x57962fe293ccd8ecd2e70e25731fd946e91d058a4b3ff7526e2e184ecb2c4d71` | x402 https://gateway.usebuy.ai/v1/social/tiktok/profile after vet402 ALLOW utc=2026-12-07 units=5000 bodyKeccak256=0x5ce1a023dac7b31cd26220b5289d01b653e85bb6483eb05a447572649e559409 evidence=evidence/daily-buy/2026-12-07.json | 2026-12-07T01:02:45.734Z |
| daily_small_use | `0x6a5a5eaa1a34cd5bda4904788f4b1dae0e7d7fdbe82c7e2075aaf8775c1460f6` | daily operator ALLOW payWithPermit vet402 utc=2026-12-07 → 0x20faaca5f980e29639a0fcc6dca6988e18ed333b | 2026-12-07T01:02:47.342Z |

Each successful `scripts/mainnet-run.ts` run appends a row to this table.

## Run state

- demo_seller_source: `vet402`
- demo_seller_payto: `0x20faaca5f980e29639a0fcc6dca6988e18ed333b`
- buyer_wallet: `0xCDb0FF6e6Dfc33F9d75288772c8EfFaa13df9941`
- pay_guard: `0xde00a2f23792e3cadbf0088a1b93276748a5666c`
- attribution: `celo_56284feb7672`
- oracle_signer: `0x4e9E2726cb9144b6BcCE2Eb36DA4F9eb2C69E632`
- altana_admin: `0xCDb0FF6e6Dfc33F9d75288772c8EfFaa13df9941`
- erc8004_agent: `9907` (step 2 skip)
- self_agent: `194` (https://agent-api.self.xyz/api/agent/info/42220/194)
- erc8004_scan: https://8004scan.io/agents/celo/9907
- demo_seller_default: `https://gateway.usebuy.ai/v1/social/tiktok/profile` (vet402 ALLOW → payTo on Celo)