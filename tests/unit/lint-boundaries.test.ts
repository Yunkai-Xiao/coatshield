// Proves the layer boundaries in eslint.config.mjs fail when crossed (and stay quiet when not),
// by linting virtual files at real paths. "zz-probe" files do not exist on disk.
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../", import.meta.url));
const eslint = new ESLint({ cwd: root });

async function boundaryErrors(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: root + filePath });
  return result.messages
    .filter((m) => m.ruleId === "no-restricted-imports" || m.ruleId === "no-restricted-syntax")
    .map((m) => `${m.ruleId}: ${m.message}`);
}

const USE_CLIENT = '"use client";\n';

const mustFail: [string, string][] = [
  ["src/app/(default)/dashboard/zz-probe.tsx", 'import { intakeService } from "@/server/container";\nexport const x = intakeService;\n'],
  ["src/components/zz-probe.tsx", USE_CLIENT + 'import { logEvent } from "../server/log";\nexport const x = logEvent;\n'],
  ["src/components/zz-probe.tsx", USE_CLIENT + 'import fs from "node:fs";\nexport const x = fs;\n'],
  ["src/components/zz-probe.tsx", USE_CLIENT + "export const x = process.env.GEMINI_API_KEY;\n"],
  ["src/app/(default)/zz-probe.tsx", 'export async function f() {\n  return await import("@/server/container");\n}\n'],
  ["src/components/marketing/zz-probe.tsx", 'import * as tf from "@tensorflow/tfjs";\nexport const x = tf;\n'],
  ["src/lib/zz-probe.ts", 'import { logEvent } from "@/server/log";\nexport const x = logEvent;\n'],
  ["src/shared/zz-probe.ts", 'import { useState } from "react";\nexport const x = useState;\n'],
  ["src/shared/zz-probe.ts", USE_CLIENT + "export const x = 1;\n"],
  ["src/app/api/v1/zz/route.ts", 'import { jsonRepos } from "@/server/repos/json";\nexport const x = jsonRepos;\n'],
  ["src/app/api/v1/zz/route.ts", 'import fs from "fs";\nexport const x = fs;\n'],
  ["src/app/api/v1/zz/route.ts", 'import { liveAi } from "@/server/ai/provider";\nexport const x = liveAi;\n'],
  ["src/app/api/v1/zz/route.ts", 'import { createIntakeService } from "@/server/services/intakes";\nexport const x = createIntakeService;\n'],
  ["src/server/services/zz-probe.ts", 'import { NextResponse } from "next/server";\nexport const x = NextResponse;\n'],
  ["src/server/services/zz-probe.ts", 'import { useState } from "react";\nexport const x = useState;\n'],
  ["src/server/services/zz-probe.ts", 'import fs from "fs";\nexport const x = fs;\n'],
  ["src/server/services/zz-probe.ts", 'import { jsonRepos } from "@/server/repos/json";\nexport const x = jsonRepos;\n'],
  ["src/server/services/zz-probe.ts", 'import { jsonRepos } from "../repos/json";\nexport const x = jsonRepos;\n'],
  ["src/server/services/zz-probe.ts", "export const x = process.env.X;\n"],
  ["src/server/services/zz-probe.ts", USE_CLIENT + "export const x = 1;\n"],
  ["src/server/ai/zz-probe.ts", 'import fs from "fs";\nexport const x = fs;\n'],
  ["src/server/zz-probe.ts", 'import { Navbar } from "@/components/Navbar";\nexport const x = Navbar;\n'],
  // Relative and dynamic spellings of the same boundaries (review round 1).
  ["src/app/api/v1/intakes/route.ts", 'import { serverEnv } from "../../../../server/config/env";\nexport const x = serverEnv;\n'],
  ["src/app/api/v1/intakes/route.ts", 'import { logEvent } from "../../../../server/log";\nexport const x = logEvent;\n'],
  ["src/app/api/v1/intakes/route.ts", 'export const f = () => import("@/server/services/intakes");\n'],
  ["src/app/api/v1/intakes/route.ts", 'export const f = () => import("../../../../server/repos/json/store");\n'],
  ["src/server/services/zz-probe.ts", 'export const f = () => import("../repos/json");\n'],
  ["src/server/services/zz-probe.ts", 'export const f = () => import("@/server/ai/provider");\n'],
  ["src/server/zz-probe.ts", 'import { jsonRepos } from "./repos/json";\nexport const x = jsonRepos;\n'],
  // The SEO env exception is an allowlist of public names.
  ["src/lib/seo/site.ts", "export const x = process.env.OPENAI_API_KEY;\n"],
  ["src/lib/seo/site.ts", 'export const x = process.env["NEXT_PUBLIC_SITE_URL"];\n'],
  ["src/lib/seo/metadata.ts", "const { GEMINI_API_KEY } = process.env;\nexport const x = GEMINI_API_KEY;\n"],
  ["src/lib/seo/metadata.ts", "const env = process.env;\nexport const x = env.NEXT_PUBLIC_SITE_URL;\n"],
  ["src/lib/seo/site.ts", "export const x = process.env.VERCEL_ENV;\n"],
  ["src/lib/seo/metadata.ts", "export const x = process.env.VERCEL_PROJECT_PRODUCTION_URL;\n"],
  // Content and SEO code must not import app code (blocks 3 and 4 keep block 2's rule).
  ["src/content/zz-probe.ts", 'import Page from "@/app/(default)/page";\nexport const x = Page;\n'],
  ["src/lib/seo/zz-probe.ts", 'import Page from "@/app/(default)/page";\nexport const x = Page;\n'],
  ["src/lib/seo/site.ts", 'import Page from "@/app/(default)/page";\nexport const x = Page;\n'],
  // Environment reads everywhere in src, by any spelling (review round 2).
  ["src/lib/seo/site.ts", 'import { env } from "node:process";\nexport const x = env.OPENAI_API_KEY;\n'],
  ["src/instrumentation.ts", "export const x = process.env.OPENAI_API_KEY;\n"],
  ["src/proxy.ts", "export const x = process.env.ANTHROPIC_API_KEY;\n"],
  ["src/middleware.ts", 'import process from "process";\nexport const x = process.env.X;\n'],
  ["src/server/services/zz-probe.ts", 'const p = require("node:process");\nexport const x = p.env.X;\n'],
  ["src/server/services/zz-probe.ts", 'export const f = () => import("node:process");\n'],
  ["src/lib/zz-probe.ts", "export const x = globalThis.process.env.X;\n"],
  // Filesystem by import() / require(), and UI code by relative path or import().
  ["src/server/services/zz-probe.ts", 'export async function f() {\n  return await import("node:fs/promises");\n}\n'],
  ["src/server/services/zz-probe.ts", 'const fs = require("fs");\nexport const x = fs;\n'],
  ["src/instrumentation.ts", 'import fs from "node:fs";\nexport const x = fs;\n'],
  ["src/server/services/zz-probe.ts", 'import { Navbar } from "../../components/Navbar";\nexport const x = Navbar;\n'],
  ["src/server/services/zz-probe.ts", 'import { UI } from "../../content/marketing";\nexport const x = UI;\n'],
  ["src/server/zz-probe.ts", 'export const f = () => import("../components/Navbar");\n'],
  ["src/app/api/v1/zz/route.ts", 'import { Navbar } from "../../../../components/Navbar";\nexport const x = Navbar;\n'],
  // Next's instrumentation hook may import only the logger (and types from next).
  ["src/instrumentation.ts", 'import { intakeService } from "./server/container";\nexport const x = intakeService;\n'],
  ["src/instrumentation.ts", 'import { serverEnv } from "./server/config/env";\nexport const x = serverEnv;\n'],
  ["src/instrumentation.ts", 'import { handle } from "./server/http";\nexport const x = handle;\n'],
  ["src/instrumentation.ts", 'import { logEvent } from "@/server/log";\nexport const x = logEvent;\n'],
  ["src/instrumentation.ts", 'import { NextResponse } from "next/server";\nexport const x = NextResponse;\n'],
  ["src/instrumentation.ts", 'import React from "react";\nexport const x = React;\n'],
  ["src/instrumentation.ts", 'import { type Instrumentation } from "next";\nexport type X = Instrumentation.onRequestError;\n'],
  ["src/instrumentation.ts", 'export const f = () => import("./server/log");\n'],
  ["src/instrumentation.ts", 'export * from "next";\n'],
  [
    "src/instrumentation.ts",
    'export type IntakeService = typeof import("./server/container").intakeService;\n',
  ],
  ["src/instrumentation.ts", 'export { default } from "next";\n'],
  ["src/instrumentation.ts", USE_CLIENT + "export const x = 1;\n"],
  // The database driver only in src/server/repos/postgres/**, and no raw SQL there (Phase 3a).
  ["src/server/services/zz-probe.ts", 'import postgres from "postgres";\nexport const x = postgres;\n'],
  ["src/app/api/v1/zz/route.ts", 'import postgres from "postgres";\nexport const x = postgres;\n'],
  ["src/components/zz-probe.tsx", USE_CLIENT + 'import postgres from "postgres";\nexport const x = postgres;\n'],
  ["src/server/services/zz-probe.ts", 'import { postgresRepos } from "@/server/repos/postgres";\nexport const x = postgresRepos;\n'],
  ["src/server/services/zz-probe.ts", 'export const f = () => import("../repos/postgres");\n'],
  ["src/server/services/zz-probe.ts", 'export const f = () => import("postgres");\n'],
  ["src/server/repos/json/zz-probe.ts", 'const pg = require("postgres");\nexport const x = pg;\n'],
  ["src/server/repos/postgres/zz-probe.ts", 'declare const sql: { unsafe(q: string): unknown };\nexport const x = sql.unsafe("x");\n'],
  ["src/server/repos/postgres/zz-probe.ts", "export const x = process.env.DATABASE_URL;\n"],
  ["src/server/repos/postgres/zz-probe.ts", 'import fs from "node:fs";\nexport const x = fs;\n'],
  // Route handlers do not reach the demo seed data or limits (review round 1).
  ["src/app/api/v1/zz/route.ts", 'import { DEMO_SALON } from "@/server/demo/seed-data";\nexport const x = DEMO_SALON;\n'],
  ["src/app/api/v1/intakes/route.ts", 'import { MAX_SANDBOXES } from "../../../../server/demo/limits";\nexport const x = MAX_SANDBOXES;\n'],
  ["src/app/api/v1/intakes/route.ts", 'export const f = () => import("@/server/demo/seed-data");\n'],
  // Phase 4a: the identity adapter is an implementation; handlers reach auth only through the
  // session module and the container; src/proxy.ts imports next/server and the cookie name only.
  ["src/server/services/zz-probe.ts", 'import { createSupabaseIdentity } from "@/server/auth/supabase/identity";\nexport const x = createSupabaseIdentity;\n'],
  ["src/server/services/zz-probe.ts", 'export const f = () => import("../auth/supabase/identity");\n'],
  ["src/app/api/v1/zz/route.ts", 'import { newSessionToken } from "@/server/auth/token";\nexport const x = newSessionToken;\n'],
  ["src/app/api/v1/auth/email/route.ts", 'import { createSupabaseIdentity } from "../../../../../server/auth/supabase/identity";\nexport const x = createSupabaseIdentity;\n'],
  ["src/app/api/v1/zz/route.ts", 'export const f = () => import("@/server/auth/types");\n'],
  ["src/server/services/zz-probe.ts", 'import { cookies } from "next/headers";\nexport const x = cookies;\n'],
  ["src/proxy.ts", 'import { authService } from "@/server/container";\nexport const x = authService;\n'],
  ["src/proxy.ts", 'export const x = process.env.SUPABASE_URL;\n'],
  ["src/proxy.ts", 'import { safeNextPath } from "@/shared/auth/next-path";\nexport const x = safeNextPath;\n'],
  ["src/proxy.ts", 'export const f = () => import("next/server");\n'],
  ["src/components/zz-probe.tsx", USE_CLIENT + 'import { authCookies } from "@/server/auth/session";\nexport const x = authCookies;\n'],
  ["src/server/auth/supabase/zz-probe.ts", 'export const x = process.env.X;\n'],
  // Static inline styles belong in a class (docs/design/design-system.md).
  ["src/components/zz-probe.tsx", 'export const X = () => <div style={{ fontSize: "0.8rem" }} />;\n'],
  ["src/app/(default)/zz-probe.tsx", "export const X = () => <div style={{ padding: 12 }} />;\n"],
  ["src/components/marketing/zz-probe.tsx", "export const X = () => <div style={{ margin: `0 auto` }} />;\n"],
];

const mustPass: [string, string][] = [
  ["src/server/repos/json/zz-probe.ts", 'import fs from "fs";\nexport const x = fs;\n'],
  ["src/server/repos/json/zz-probe.ts", 'import { listIntakes } from "./store";\nexport const x = listIntakes;\n'],
  ["src/server/config/env.ts", "export const x = process.env.X;\n"],
  ["src/server/http.ts", 'import { NextResponse } from "next/server";\nexport const x = NextResponse;\n'],
  ["src/server/demo-session.ts", 'import { cookies } from "next/headers";\nexport const x = cookies;\n'],
  [
    "src/server/container.ts",
    'import { jsonRepos } from "@/server/repos/json";\nimport { liveAi } from "@/server/ai/provider";\nexport const x = [jsonRepos, liveAi];\n',
  ],
  [
    "src/app/api/v1/zz/route.ts",
    'import { intakeService } from "@/server/container";\nimport { handle } from "@/server/http";\nimport { toIntakeDTO } from "@/server/dto";\nimport { BODY_LIMITS } from "@/shared/schemas";\nexport const x = [intakeService, handle, toIntakeDTO, BODY_LIMITS];\n',
  ],
  [
    "src/app/(default)/zz-probe.tsx",
    'import { apiPaths } from "@/shared/api/paths";\nimport { UI } from "@/lib/i18n";\nimport { NextResponse } from "next/server";\nexport const x = [apiPaths, UI, NextResponse];\n',
  ],
  ["src/lib/seo/site.ts", "export const x = process.env.NEXT_PUBLIC_SITE_URL;\n"],
  [
    "src/lib/seo/metadata.ts",
    "export const x = [\n  process.env.NEXT_PUBLIC_SIGN_IN_ENABLED,\n  process.env.GOOGLE_SITE_VERIFICATION,\n  process.env.BING_SITE_VERIFICATION,\n];\n",
  ],
  ["src/server/services/zz-probe.ts", 'export const f = () => import("../repos/types");\n'],
  ["src/app/api/v1/zz/route.ts", 'export const f = () => import("@/server/container");\n'],
  ["src/server/config/env.ts", 'import { env } from "node:process";\nexport const x = env.X;\n'],
  ["src/server/repos/json/zz-probe.ts", 'export const f = () => import("node:fs/promises");\n'],
  ["src/instrumentation.ts", 'export type { Instrumentation } from "next";\n'],
  ["src/server/services/zz-probe.ts", 'import type { IntakeRecord } from "../../lib/types";\nexport type X = IntakeRecord;\n'],
  ["src/instrumentation.ts", 'import { logEvent } from "./server/log";\nexport const x = logEvent;\n'],
  [
    "src/instrumentation.ts",
    'import type { Instrumentation } from "next";\nimport { errorFields, logEvent } from "./server/log";\nexport const x: [Instrumentation.onRequestError | null, unknown, unknown] = [null, errorFields, logEvent];\n',
  ],
  [
    "src/server/services/zz-probe.ts",
    'import type { Repos } from "@/server/repos/types";\nimport type { IntakeRecord } from "@/lib/types";\nexport type X = [Repos, IntakeRecord];\n',
  ],
  ["src/server/repos/postgres/zz-probe.ts", 'import postgres from "postgres";\nexport const x = postgres;\n'],
  ["src/server/repos/postgres/zz-probe.ts", 'import { sandboxKey } from "./mapping";\nexport const x = sandboxKey;\n'],
  [
    "src/server/container.ts",
    'import { postgresRepos } from "@/server/repos/postgres";\nexport const x = postgresRepos;\n',
  ],
  ["src/app/api/v1/zz/route.ts", 'import { authCookies } from "@/server/auth/session";\nexport const x = authCookies;\n'],
  ["src/server/auth/session.ts", 'import { cookies } from "next/headers";\nexport const x = cookies;\n'],
  ["src/proxy.ts", 'import { NextResponse } from "next/server";\nimport { SESSION_COOKIE } from "@/shared/auth/constants";\nexport const x = [NextResponse, SESSION_COOKIE];\n'],
  ["src/server/container.ts", 'import { createSupabaseIdentity } from "@/server/auth/supabase/identity";\nexport const x = createSupabaseIdentity;\n'],
  ["src/server/services/zz-probe.ts", 'import type { AuthCookies } from "@/server/auth/session";\nimport { sessionIdOf } from "@/server/auth/token";\nexport type X = AuthCookies;\nexport const y = sessionIdOf;\n'],
  // A style computed at run time is fine; the Open Graph image may use inline styles.
  ["src/components/zz-probe.tsx", "export const X = ({ w }: { w: number }) => <div style={{ width: w }} />;\n"],
  ["src/app/opengraph-image.tsx", 'export const X = () => <div style={{ fontSize: 64, color: "#000" }} />;\n'],
];

describe("lint boundaries", () => {
  test.each(mustFail)("fails: %s\n%s", async (filePath, code) => {
    expect(await boundaryErrors(filePath, code)).not.toEqual([]);
  });

  test.each(mustPass)("passes: %s\n%s", async (filePath, code) => {
    expect(await boundaryErrors(filePath, code)).toEqual([]);
  });
});
