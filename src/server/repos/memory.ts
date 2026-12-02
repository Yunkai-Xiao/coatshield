// Repo implementation 2: in memory, for tests (and proof the interfaces can be implemented twice).
// Same visible behaviour as the JSON store for the repo contract; no caps, no TTL, no files.
import type { IntakeRecord, SalonConfig } from "@/lib/types";
import { pickPolicyFields, type SalonPolicyUpdate } from "@/shared/schemas/salon";
import type { AccountRepo, IntakePatch, ReadScope, Repos, UserRecord } from "./types";

interface MemorySandbox {
  intakes: IntakeRecord[];
  salon: SalonPolicyUpdate;
  patches: Map<string, IntakePatch>;
  deleted: Set<string>;
}

const copy = <T>(value: T): T => structuredClone(value);

function definedOnly<T extends object>(patch: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined)
  ) as Partial<T>;
}

export function createMemoryRepos(init: {
  salon: SalonConfig;
  seedIntakes?: IntakeRecord[];
}): Repos {
  const seeds = copy(init.seedIntakes ?? []);
  const sandboxes = new Map<string, MemorySandbox>();

  const sandboxFor = (sandboxId: string): MemorySandbox => {
    let sandbox = sandboxes.get(sandboxId);
    if (!sandbox) {
      sandbox = { intakes: [], salon: {}, patches: new Map(), deleted: new Set() };
      sandboxes.set(sandboxId, sandbox);
    }
    return sandbox;
  };

  const view = (scope: ReadScope): IntakeRecord[] => {
    const sandbox = scope.sandboxId ? sandboxes.get(scope.sandboxId) : undefined;
    const visibleSeeds = seeds
      .filter((seed) => !sandbox?.deleted.has(seed.id))
      .map((seed) => ({ ...copy(seed), ...definedOnly(sandbox?.patches.get(seed.id) ?? {}) }));
    const own = (sandbox?.intakes ?? []).map(copy);
    return [...visibleSeeds, ...own].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  };

  const isVisibleSeed = (sandboxId: string, id: string) =>
    seeds.some((seed) => seed.id === id) && !sandboxes.get(sandboxId)?.deleted.has(id);

  const salonView = (scope: ReadScope): SalonConfig => {
    const sandbox = scope.sandboxId ? sandboxes.get(scope.sandboxId) : undefined;
    return copy({ ...init.salon, ...pickPolicyFields(sandbox?.salon ?? {}) });
  };

  return {
    intakes: {
      list: async (scope) => view(scope),
      exists: async (scope, id) => view(scope).some((intake) => intake.id === id),
      add: async (scope, record) => {
        const sandbox = sandboxFor(scope.sandboxId);
        sandbox.intakes = [copy(record), ...sandbox.intakes];
        return copy(record);
      },
      update: async (scope, id, patch) => {
        const own = sandboxes.get(scope.sandboxId)?.intakes.findIndex((i) => i.id === id) ?? -1;
        if (own === -1 && !isVisibleSeed(scope.sandboxId, id)) return null;
        const sandbox = sandboxFor(scope.sandboxId);
        const changes = definedOnly({ status: patch.status, internalGroomerNote: patch.internalGroomerNote });
        if (own !== -1) {
          sandbox.intakes[own] = { ...sandbox.intakes[own], ...changes };
        } else {
          sandbox.patches.set(id, { ...sandbox.patches.get(id), ...changes });
        }
        return view(scope).find((intake) => intake.id === id) ?? null;
      },
      remove: async (scope, id) => {
        const own = sandboxes.get(scope.sandboxId)?.intakes.findIndex((i) => i.id === id) ?? -1;
        if (own === -1 && !isVisibleSeed(scope.sandboxId, id)) return false;
        const sandbox = sandboxFor(scope.sandboxId);
        if (own !== -1) sandbox.intakes.splice(own, 1);
        else sandbox.deleted.add(id);
        return true;
      },
    },
    salons: {
      get: async (scope) => salonView(scope),
      updatePolicy: async (scope, patch) => {
        const sandbox = sandboxFor(scope.sandboxId);
        sandbox.salon = { ...sandbox.salon, ...pickPolicyFields(patch) };
        return salonView(scope);
      },
    },
  };
}

/** Accounts in memory, for tests: the same semantics as the Postgres implementation. */
export function createMemoryAccounts(): AccountRepo {
  const users = new Map<string, UserRecord & { lastSignInAt: Date }>();
  const sessions = new Map<
    string,
    { userId: string; createdAt: Date; lastSeenAt: Date; expiresAt: Date; seq: number }
  >();
  const limits = new Map<string, { windowStart: Date; count: number }>();
  let seq = 0;

  return {
    async signIn({ user, sessionId, expiresAt, replaceSessionId, maxSessions, now }) {
      users.set(user.id, { id: user.id, email: user.email, lastSignInAt: now });
      if (replaceSessionId) sessions.delete(replaceSessionId);
      seq += 1;
      sessions.set(sessionId, { userId: user.id, createdAt: now, lastSeenAt: now, expiresAt, seq });
      const mine = [...sessions.entries()].filter(([, s]) => s.userId === user.id);
      for (const [id, s] of mine) if (s.expiresAt <= now) sessions.delete(id);
      const live = mine
        .filter(([id]) => sessions.has(id))
        .sort(([, a], [, b]) => b.createdAt.getTime() - a.createdAt.getTime() || b.seq - a.seq);
      for (const [id] of live.slice(maxSessions)) sessions.delete(id);
      for (const [key, l] of limits) {
        if (l.windowStart.getTime() < now.getTime() - 24 * 60 * 60 * 1000) limits.delete(key);
      }
    },
    async findSessionUser(sessionId, now) {
      const session = sessions.get(sessionId);
      if (!session || session.expiresAt <= now) return null;
      const user = users.get(session.userId);
      return user ? { id: user.id, email: user.email } : null;
    },
    async touchSession(sessionId, now, minIntervalMs) {
      const session = sessions.get(sessionId);
      if (session && session.lastSeenAt.getTime() < now.getTime() - minIntervalMs) {
        session.lastSeenAt = now;
      }
    },
    async deleteSession(sessionId) {
      sessions.delete(sessionId);
    },
    async hit(key, windowMs, now) {
      const current = limits.get(key);
      if (!current || current.windowStart.getTime() <= now.getTime() - windowMs) {
        limits.set(key, { windowStart: now, count: 1 });
        return 1;
      }
      current.count += 1;
      return current.count;
    },
  };
}
