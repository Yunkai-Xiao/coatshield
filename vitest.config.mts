import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: `${root}src/` },
      // Next resolves these itself; outside Next they need stand-ins.
      { find: /^server-only$/, replacement: `${root}tests/helpers/empty.ts` },
      { find: /^next\/headers$/, replacement: `${root}tests/helpers/fake-next-headers.ts` },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/api/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    pool: "forks",
  },
});
