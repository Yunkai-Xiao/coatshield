// The test database target (scripts/lib/test-database.mjs) refuses anything that could reach a
// database other than a local *_test one, because the tests drop schema app there.
import { describe, expect, test } from "vitest";
import { parseTestDatabaseUrl, testDatabaseUrlOf } from "../../scripts/lib/test-database.mjs";

const OK = "postgres://postgres:postgres@127.0.0.1:54329/coatshield_test";

describe("parseTestDatabaseUrl", () => {
  test("a plain local _test URL becomes explicit fields", () => {
    expect(parseTestDatabaseUrl(OK)).toEqual({
      host: "127.0.0.1",
      port: 54329,
      database: "coatshield_test",
      username: "postgres",
      password: "postgres",
    });
    expect(parseTestDatabaseUrl("postgresql://u@[::1]/x_test")).toMatchObject({ host: "::1", port: 5432 });
    expect(parseTestDatabaseUrl("postgres://postgres:postgres@postgres:5432/coatshield_test").host).toBe("postgres");
  });

  test.each([
    // Query options can override the host, the database or startup parameters in postgres.js.
    `${OK}?host=db.example.com`,
    `${OK}?database=coatshield`,
    `${OK}?dbname=coatshield`,
    `${OK}?options=-c%20search_path%3Dpublic`,
    `${OK}?sslmode=disable`,
    `${OK}?`,
    `${OK}#x`,
    // Other hosts, several hosts, other databases.
    "postgres://postgres:postgres@db.example.com:5432/coatshield_test",
    "postgres://postgres:postgres@127.0.0.1:5432,10.0.0.1:5432/coatshield_test",
    "postgres://postgres:postgres@127.0.0.1:54329/coatshield",
    "postgres://postgres:postgres@127.0.0.1:54329/",
    "postgres://postgres:postgres@127.0.0.1:54329/a_test/b",
    "mysql://root@127.0.0.1/x_test",
    "not a url",
  ])("refuses %s", (url) => {
    expect(() => parseTestDatabaseUrl(url)).toThrow(/TEST_DATABASE_URL/);
  });

  test("error messages never contain the URL", () => {
    const secret = "postgres://user:s3cret@db.example.com/prod_test";
    try {
      parseTestDatabaseUrl(secret);
      expect.unreachable();
    } catch (err) {
      expect((err as Error).message).not.toContain("s3cret");
      expect((err as Error).message).not.toContain("db.example.com");
    }
  });

  test("testDatabaseUrlOf gives back a URL without options that parses to the same target", () => {
    const target = parseTestDatabaseUrl("postgres://us%40er:p%3Ass@[::1]:6000/coatshield_test");
    const url = testDatabaseUrlOf(target);
    expect(url).not.toContain("?");
    expect(parseTestDatabaseUrl(url)).toEqual(target);
  });
});
