// CI sets REQUIRE_DB_TESTS=1, which turns "no database, suites skipped" into a failure.
import { expect, test } from "vitest";
import { TEST_DB } from "./env";

test("a test database is configured when REQUIRE_DB_TESTS=1", () => {
  if (process.env.REQUIRE_DB_TESTS === "1") expect(TEST_DB).toBeDefined();
});
