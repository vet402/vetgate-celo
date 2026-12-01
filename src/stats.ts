import { statsKey, type SharedStore } from "./shared-store.js";

export type CallKind = "free" | "paid";

export type StatsSnapshot = {
  team: { free: number; paid: number };
  independent: { free: number; paid: number };
  total: { free: number; paid: number };
};

export class StatsStore {
  private teamFree = 0;
  private teamPaid = 0;
  private independentFree = 0;
  private independentPaid = 0;

  constructor(
    private readonly teamWallets: ReadonlySet<string>,
    private readonly store?: SharedStore,
  ) {}

  async record(callerWallet: string, kind: CallKind): Promise<void> {
    const team = this.teamWallets.has(callerWallet.toLowerCase());
    if (this.store) {
      await this.store.incr(statsKey(team ? "team" : "independent", kind));
      return;
    }
    if (team) {
      if (kind === "free") this.teamFree += 1;
      else this.teamPaid += 1;
    } else if (kind === "free") this.independentFree += 1;
    else this.independentPaid += 1;
  }

  async snapshot(): Promise<StatsSnapshot> {
    if (!this.store) {
      return this.fromCounts(this.teamFree, this.teamPaid, this.independentFree, this.independentPaid);
    }
    const [teamFree, teamPaid, independentFree, independentPaid] = await Promise.all([
      this.readCount("team", "free"),
      this.readCount("team", "paid"),
      this.readCount("independent", "free"),
      this.readCount("independent", "paid"),
    ]);
    return this.fromCounts(teamFree, teamPaid, independentFree, independentPaid);
  }

  private async readCount(bucket: "team" | "independent", kind: "free" | "paid"): Promise<number> {
    const raw = await this.store!.get(statsKey(bucket, kind));
    const n = raw === null ? 0 : Number(raw);
    if (!Number.isFinite(n)) throw new Error("store_unavailable");
    return n;
  }

  private fromCounts(teamFree: number, teamPaid: number, independentFree: number, independentPaid: number): StatsSnapshot {
    return {
      team: { free: teamFree, paid: teamPaid },
      independent: { free: independentFree, paid: independentPaid },
      total: {
        free: teamFree + independentFree,
        paid: teamPaid + independentPaid,
      },
    };
  }
}

export function parseTeamWallets(csv: string | undefined): Set<string> {
  const set = new Set<string>();
  for (const part of (csv ?? "").split(",")) {
    const w = part.trim().toLowerCase();
    if (w.startsWith("0x") && w.length === 42) set.add(w);
  }
  return set;
}