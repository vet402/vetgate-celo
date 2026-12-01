import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

import { permitSignerForMint } from "../src/mainnet-executor.js";
import { loadOperatorKey, loadOracleKey, permitSignerFileName } from "../src/oracle-bootstrap.js";

describe("permit signer is not the operator key", () => {
  const prevNetwork = process.env.VETGATE_CELO_NETWORK;
  const prevPk = process.env.VETGATE_ORACLE_SIGNER_PK;
  const dirs: string[] = [];

  afterEach(() => {
    if (prevNetwork === undefined) delete process.env.VETGATE_CELO_NETWORK;
    else process.env.VETGATE_CELO_NETWORK = prevNetwork;
    if (prevPk === undefined) delete process.env.VETGATE_ORACLE_SIGNER_PK;
    else process.env.VETGATE_ORACLE_SIGNER_PK = prevPk;
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  function secretRoot(): string {
    const root = mkdtempSync(join(tmpdir(), "oracle-signer-"));
    mkdirSync(join(root, ".secrets"), { mode: 0o700 });
    dirs.push(root);
    return root;
  }

  it("names the mainnet permit file oracle-signer.key", () => {
    expect(permitSignerFileName("mainnet")).toBe("oracle-signer.key");
    expect(permitSignerFileName("testnet")).toBe("testnet.key");
  });

  it("reads the mainnet permit file and leaves the operator file for payments", () => {
    delete process.env.VETGATE_ORACLE_SIGNER_PK;
    process.env.VETGATE_CELO_NETWORK = "mainnet";
    const root = secretRoot();
    const permitPk = generatePrivateKey();
    const operatorPk = generatePrivateKey();
    writeFileSync(join(root, ".secrets", "oracle-signer.key"), `${permitPk}\n`, { mode: 0o600 });
    writeFileSync(join(root, ".secrets", "mainnet-admin.key"), `${operatorPk}\n`, { mode: 0o600 });

    expect(loadOracleKey(root)).toBe(permitPk);
    expect(loadOperatorKey(root)).toBe(operatorPk);
    expect(privateKeyToAccount(loadOracleKey(root)!).address).not.toBe(
      privateKeyToAccount(operatorPk).address,
    );
  });

  it("reads testnet.key on testnet", () => {
    delete process.env.VETGATE_ORACLE_SIGNER_PK;
    process.env.VETGATE_CELO_NETWORK = "testnet";
    const root = secretRoot();
    const testPk = generatePrivateKey();
    const mainnetPermit = generatePrivateKey();
    writeFileSync(join(root, ".secrets", "testnet.key"), `${testPk}\n`, { mode: 0o600 });
    writeFileSync(join(root, ".secrets", "oracle-signer.key"), `${mainnetPermit}\n`, { mode: 0o600 });
    expect(loadOracleKey(root)).toBe(testPk);
  });

  it("keeps the operator key when VETGATE_ORACLE_SIGNER_PK is the permit signer", () => {
    process.env.VETGATE_CELO_NETWORK = "mainnet";
    const root = secretRoot();
    const permitPk = generatePrivateKey();
    const operatorPk = generatePrivateKey();
    process.env.VETGATE_ORACLE_SIGNER_PK = permitPk;
    writeFileSync(join(root, ".secrets", "mainnet-admin.key"), `${operatorPk}\n`, { mode: 0o600 });
    expect(loadOracleKey(root)).toBe(permitPk);
    expect(loadOperatorKey(root)).toBe(operatorPk);
  });

  it("mints daily permits for the operator buyer with the other signer", () => {
    const operatorPk = generatePrivateKey();
    const permitPk = generatePrivateKey();
    const parties = permitSignerForMint(operatorPk, permitPk);
    expect(parties.buyer).toBe(privateKeyToAccount(operatorPk).address);
    expect(parties.oracleAccount.address).toBe(privateKeyToAccount(permitPk).address);
    expect(parties.buyer).not.toBe(parties.oracleAccount.address);
  });
});
