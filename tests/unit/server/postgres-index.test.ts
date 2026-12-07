// postgresRepos() / postgresAccounts(): built once by the container, they resolve the current
// client on every call (per request on Workers), and build the real repos once per client.
import { afterEach, describe, expect, test, vi } from "vitest";

const state = vi.hoisted(() => ({ sql: { name: "a" } as object, getSqlCalls: 0 }));

vi.mock("@/server/repos/postgres/client", () => ({
  getSql: () => {
    state.getSqlCalls += 1;
    return state.sql;
  },
}));

const factories = vi.hoisted(() => ({
  repos: vi.fn((opts: { sql: object }) => ({
    intakes: {
      list: async () => [opts.sql],
      exists: async () => true,
      add: async () => opts.sql,
      update: async () => null,
      remove: async () => true,
    },
    salons: { get: async () => opts.sql, updatePolicy: async () => opts.sql },
    vaccineVerifications: { issue: async () => {}, find: async () => null },
  })),
  accounts: vi.fn((opts: { sql: object }) => ({
    signIn: async () => {},
    findSessionUser: async () => opts.sql,
    touchSession: async () => {},
    deleteSession: async () => {},
    hit: async () => 1,
  })),
}));

vi.mock("@/server/repos/postgres/repos", () => ({ createPostgresRepos: factories.repos }));
vi.mock("@/server/repos/postgres/accounts", () => ({ createPostgresAccounts: factories.accounts }));

import { postgresAccounts, postgresRepos } from "@/server/repos/postgres";

const scope = { sid: "s" } as never;

afterEach(() => {
  factories.repos.mockClear();
  factories.accounts.mockClear();
  state.getSqlCalls = 0;
});

describe("postgresRepos", () => {
  test("building it does not touch the client", () => {
    postgresRepos();
    postgresAccounts();
    expect(state.getSqlCalls).toBe(0);
  });

  test("one set of repos per client; a new client gets new repos", async () => {
    const repos = postgresRepos();
    state.sql = { name: "first" };
    expect(await repos.intakes.list(scope)).toEqual([state.sql]);
    await repos.salons.get(scope);
    expect(factories.repos).toHaveBeenCalledTimes(1);

    const second = { name: "second" };
    state.sql = second;
    expect(await repos.salons.get(scope)).toBe(second);
    expect(factories.repos).toHaveBeenCalledTimes(2);
    expect(factories.repos.mock.calls[1][0]).toMatchObject({ sql: second });
  });

  test("accounts follow the current client too", async () => {
    const accounts = postgresAccounts();
    const first = { name: "acc-1" };
    state.sql = first;
    expect(await accounts.findSessionUser("x", new Date())).toBe(first);
    await accounts.hit("k", 1000, new Date());
    expect(factories.accounts).toHaveBeenCalledTimes(1);
    const second = { name: "acc-2" };
    state.sql = second;
    expect(await accounts.findSessionUser("x", new Date())).toBe(second);
    expect(factories.accounts).toHaveBeenCalledTimes(2);
  });
});
