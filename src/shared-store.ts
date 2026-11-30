/**
 * Shared free-quota and stats store.
 * Production uses the Upstash / Vercel KV REST API (SET NX, INCR, GET).
 * When that env is unset, callers keep an in-memory store for this instance.
 * When the env is set and a command fails, the free quota fails closed.
 */

export interface SharedStore {
  /** SET key value NX. True only when this call created the key. */
  setNx(key: string, value: string): Promise<boolean>;
  get(key: string): Promise<string | null>;
  /** Atomic increment. Returns the value after the increment. */
  incr(key: string): Promise<number>;
}

export function freeSlotKey(nullifier: string, utcDay: string): string {
  return `vetgate:free:v1:${nullifier}:${utcDay}`;
}

export function statsKey(bucket: "team" | "independent", kind: "free" | "paid"): string {
  return `vetgate:stats:v1:${bucket}:${kind}`;
}

export async function claimFreeSlot(
  store: SharedStore,
  nullifier: string,
  utcDay: string,
): Promise<"claimed" | "taken" | "unavailable"> {
  try {
    const won = await store.setNx(freeSlotKey(nullifier, utcDay), "1");
    return won ? "claimed" : "taken";
  } catch {
    return "unavailable";
  }
}

/** In-process stand-in for tests. One instance shared by two apps is a cold start. */
export class MemorySharedStore implements SharedStore {
  private readonly kv = new Map<string, string>();

  async setNx(key: string, value: string): Promise<boolean> {
    if (this.kv.has(key)) return false;
    this.kv.set(key, value);
    return true;
  }

  async get(key: string): Promise<string | null> {
    return this.kv.get(key) ?? null;
  }

  async incr(key: string): Promise<number> {
    const next = Number(this.kv.get(key) ?? "0") + 1;
    this.kv.set(key, String(next));
    return next;
  }
}

/** Every operation throws. Free quota then answers 402. */
export class FailClosedStore implements SharedStore {
  async setNx(): Promise<boolean> {
    throw new Error("store_unavailable");
  }

  async get(): Promise<string | null> {
    throw new Error("store_unavailable");
  }

  async incr(): Promise<number> {
    throw new Error("store_unavailable");
  }
}

export class UpstashRestStore implements SharedStore {
  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async command(args: unknown[]): Promise<unknown> {
    const res = await this.fetchImpl(this.url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`store_http_${res.status}`);
    const body = (await res.json()) as { result?: unknown; error?: string };
    if (body.error) throw new Error("store_command_failed");
    return body.result;
  }

  async setNx(key: string, value: string): Promise<boolean> {
    const result = await this.command(["SET", key, value, "NX"]);
    return result === "OK";
  }

  async get(key: string): Promise<string | null> {
    const result = await this.command(["GET", key]);
    if (result === null || result === undefined) return null;
    return String(result);
  }

  async incr(key: string): Promise<number> {
    const result = await this.command(["INCR", key]);
    const n = Number(result);
    if (!Number.isFinite(n)) throw new Error("store_incr_failed");
    return n;
  }
}

/**
 * Env (either pair, Upstash names first):
 * UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
 * KV_REST_API_URL + KV_REST_API_TOKEN
 * Returns null when either value of the pair is missing.
 */
export function sharedStoreFromEnv(
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): SharedStore | null {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return new UpstashRestStore(url, token, fetchImpl);
}

export function sharedStoreEnvConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return sharedStoreFromEnv(env) !== null;
}

let warnedSharedStoreUnset = false;

/** One line, once per process, when this instance will not use a shared store. */
export function warnSharedStoreUnset(): void {
  if (warnedSharedStoreUnset) return;
  warnedSharedStoreUnset = true;
  console.warn(
    "VetGate: shared store env is unset; free quota and /v1/stats are in-memory for this instance.",
  );
}

export function resetSharedStoreUnsetWarningForTests(): void {
  warnedSharedStoreUnset = false;
}

/**
 * Injected store, else Upstash when configured, else in-memory.
 * A configured store that throws still fails closed at claim time.
 */
export function openSharedStore(
  injected?: SharedStore,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): SharedStore {
  if (injected) return injected;
  const fromEnv = sharedStoreFromEnv(env, fetchImpl);
  if (fromEnv) return fromEnv;
  warnSharedStoreUnset();
  return new MemorySharedStore();
}
