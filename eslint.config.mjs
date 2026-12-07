import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Layer boundaries (docs/plans/2026-12-01-phase-2-foundations.md, step 10).
//
// Flat config does not merge a rule's options across blocks: for a file matched by several
// blocks, the last matching block wins. So every block below sets the complete list for its files,
// built from the named groups; boundary() adds the filesystem and environment bans to every block
// unless it opts out, and block 0 applies them to any file in src/** no other block covers.
// tests/** is outside all blocks on purpose.

// ---- no-restricted-imports: paths ----
const FS = [
  { name: "fs", message: "Only src/server/repos/** may touch the filesystem." },
  { name: "node:fs", message: "Only src/server/repos/** may touch the filesystem." },
  { name: "fs/promises", message: "Only src/server/repos/** may touch the filesystem." },
  { name: "node:fs/promises", message: "Only src/server/repos/** may touch the filesystem." },
];

// ---- no-restricted-imports: patterns ----
const SERVER = {
  regex: "^(@|\\.\\.?)(/.*)?/server(/|$)",
  message: "UI and shared code must call the HTTP API (/api/v1), not import src/server/**.",
};

const AI_MODELS = {
  group: ["@tensorflow/*", "@tensorflow-models/*", "@/lib/vision-breed-detector"],
  message: "Marketing and template pages must not load AI models or server storage.",
};

const UI_MODULES = {
  group: [
    "react",
    "react/*",
    "react-dom",
    "react-dom/*",
    "next/link",
    "next/navigation",
    "next/image",
    "next/font/*",
    "next/og",
    "next/script",
    "next/dynamic",
    "lucide-react",
    "qrcode",
    "@tensorflow/*",
    "@tensorflow-models/*",
    "@/app/**",
    "@/components/**",
    "@/content/**",
    "@/lib/seo/**",
    "@/lib/fonts",
    "@/lib/vision-breed-detector",
    "@/lib/use-session-state",
    "@/lib/image-downscale",
  ],
  message: "Server code must not import UI modules.",
};

const NEXT = {
  group: ["next", "next/*"],
  message:
    "Only src/server/http.ts, src/server/demo-session.ts and src/server/auth/session.ts may import Next.",
};

// Concrete implementations, by alias or by any relative path (e.g. "../repos/json").
const IMPLS_MESSAGE =
  "Depend on the interfaces; only src/server/container.ts picks implementations.";
const IMPLS = {
  group: [
    "@/server/repos/json",
    "@/server/repos/json/**",
    "@/server/repos/memory",
    "@/server/ai/provider",
    "@/server/repos/postgres",
    "@/server/repos/postgres/**",
    "@/server/auth/supabase",
    "@/server/auth/supabase/**",
    "**/repos/json",
    "**/repos/json/**",
    "**/repos/memory",
    "**/ai/provider",
    "**/repos/postgres",
    "**/repos/postgres/**",
    "**/auth/supabase",
    "**/auth/supabase/**",
  ],
  message: IMPLS_MESSAGE,
};
const IMPLS_RELATIVE = {
  regex: "^\\.\\.?/(.*/)?(repos/(json|memory|postgres)|ai/provider|auth/supabase)(/.*)?$",
  message: IMPLS_MESSAGE,
};

const HANDLER_MESSAGE =
  "Route handlers use @/server/container, @/server/http, @/server/demo-session, @/server/auth/session and @/server/dto only.";
const HANDLER_INTERNALS = {
  group: [
    "@/server/repos/**",
    "@/server/ai/**",
    "@/server/services/**",
    "@/server/config/**",
    "@/server/log",
    "@/server/errors",
    "@/server/demo-sid",
    "@/server/demo",
    "@/server/demo/**",
    "@/server/auth/types",
    "@/server/auth/token",
    "@/server/auth/supabase",
    "@/server/auth/supabase/**",
  ],
  message: HANDLER_MESSAGE,
};
// The same modules by relative path (e.g. "../../../../server/config/env").
const HANDLER_INTERNALS_RELATIVE = {
  regex:
    "^\\.\\.?/(.*/)?server/((repos|ai|services|config|demo)(/.*)?|log|errors|demo-sid|auth/(types|token|supabase(/.*)?))$",
  message: HANDLER_MESSAGE,
};

const NO_APP = { group: ["@/app/**"], message: "Library and shared code must not import app code." };

const SHARED_UI = {
  group: [
    "react",
    "react/*",
    "react-dom",
    "react-dom/*",
    "lucide-react",
    "@/app/**",
    "@/components/**",
    "@/content/**",
  ],
  message: "src/shared is used by both sides: no React, no UI, no app code.",
};

// ---- no-restricted-syntax ----
const NO_ENV = {
  selector: "MemberExpression[object.name='process'][property.name='env']",
  message: "Only src/server/config/env.ts reads environment variables.",
};
const NO_USE_CLIENT = {
  selector: "ExpressionStatement[directive='use client']",
  message: "Server and shared code must not be a client module.",
};
const INSTRUMENTATION_MESSAGE =
  "src/instrumentation.ts may import only ./server/log, and types from next.";
// Allowlist: any import source other than exactly "./server/log" or "next" is restricted.
const ONLY_LOGGER = { regex: "^(?!([.]/server/log|next)$)", message: INSTRUMENTATION_MESSAGE };
const INSTRUMENTATION_SYNTAX = [
  { selector: "ImportDeclaration[source.value='next'][importKind!='type']", message: INSTRUMENTATION_MESSAGE },
  // Re-exports count too: `export * from "next"`, `export { default } from "next"`.
  { selector: "ExportNamedDeclaration[source.value='next'][exportKind!='type']", message: INSTRUMENTATION_MESSAGE },
  { selector: "ExportAllDeclaration[source.value='next']", message: INSTRUMENTATION_MESSAGE },
  { selector: "ImportExpression", message: INSTRUMENTATION_MESSAGE },
  // Type-level imports too: `typeof import("./server/container")`.
  { selector: "TSImportType", message: INSTRUMENTATION_MESSAGE },
  { selector: "CallExpression[callee.name='require']", message: INSTRUMENTATION_MESSAGE },
];
const NO_DYNAMIC_SERVER = {
  selector: "ImportExpression[source.value=/^[@.]+[/](.*[/])?server([/]|$)/]",
  message: "UI and shared code must call the HTTP API (/api/v1), not import src/server/**.",
};
// Dynamic import() of the same modules the static rules ban. esquery cannot parse "|" inside a
// regex, so there is one selector per module.
const dynamicImportBan = (pattern, message) => ({
  selector: `ImportExpression[source.value=/${pattern}/]`,
  message,
});
const NO_DYNAMIC_IMPLS = [
  "[/]repos[/]json([/].*)?$",
  "[/]repos[/]memory$",
  "[/]ai[/]provider$",
  "[/]repos[/]postgres([/].*)?$",
  "[/]auth[/]supabase([/].*)?$",
].map((p) => dynamicImportBan(p, IMPLS_MESSAGE));
const NO_DYNAMIC_HANDLER_INTERNALS = [
  "server[/]repos([/].*)?$",
  "server[/]ai([/].*)?$",
  "server[/]services([/].*)?$",
  "server[/]config([/].*)?$",
  "server[/]log$",
  "server[/]errors$",
  "server[/]demo-sid$",
  "server[/]demo([/].*)?$",
  "server[/]auth[/]types$",
  "server[/]auth[/]token$",
  "server[/]auth[/]supabase([/].*)?$",
].map((p) => dynamicImportBan(p, HANDLER_MESSAGE));

// src/proxy.ts runs before every matched request: an optimistic cookie check, nothing more.
const PROXY_MESSAGE = "src/proxy.ts may import only next/server and @/shared/auth/constants.";
const ONLY_PROXY_IMPORTS = { regex: "^(?!(next/server|@/shared/auth/constants)$)", message: PROXY_MESSAGE };

// The SEO exception: only these public, non-secret variables, and only as process.env.NAME.
const PUBLIC_SEO_ENV = [
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_SIGN_IN_ENABLED",
  "VERCEL_PROJECT_PRODUCTION_URL",
  "VERCEL_ENV",
  "GOOGLE_SITE_VERIFICATION",
  "BING_SITE_VERIFICATION",
];
const PUBLIC_ENV_MESSAGE = `Only public env vars may be read here: ${PUBLIC_SEO_ENV.join(", ")}.`;
const ONLY_PUBLIC_ENV = [
  {
    selector:
      "MemberExpression[object.object.name='process'][object.property.name='env']" +
      PUBLIC_SEO_ENV.map((name) => `:not([property.name='${name}'])`).join(""),
    message: PUBLIC_ENV_MESSAGE,
  },
  {
    selector: "MemberExpression[object.object.name='process'][object.property.name='env'][computed=true]",
    message: PUBLIC_ENV_MESSAGE,
  },
  {
    // `const { X } = process.env`, `const env = process.env`, `f(process.env)`, …
    selector: ":not(MemberExpression) > MemberExpression[object.name='process'][property.name='env']",
    message: PUBLIC_ENV_MESSAGE,
  },
];

// Relative spellings of the UI modules (e.g. "../../components/Navbar" from src/server/services).
const UI_MODULES_RELATIVE = {
  regex:
    "^\.\.?/(.*/)?(app|components|content|lib/seo|lib/fonts|lib/vision-breed-detector|lib/use-session-state|lib/image-downscale)(/.*)?$",
  message: UI_MODULES.message,
};
// Dynamic import() of UI code (alias or relative) and of React, one selector per module.
const NO_DYNAMIC_UI = [
  "^(@|[.][.]?)[/](.*[/])?app([/].*)?$",
  "^(@|[.][.]?)[/](.*[/])?components([/].*)?$",
  "^(@|[.][.]?)[/](.*[/])?content([/].*)?$",
  "^(@|[.][.]?)[/](.*[/])?lib[/]seo([/].*)?$",
  "^react(-dom)?([/].*)?$",
].map((p) => dynamicImportBan(p, UI_MODULES.message));

// ---- Applied by boundary() to every block unless the block opts out ----
const FS_MESSAGE = "Only src/server/repos/** may touch the filesystem.";
// fs, node:fs, fs/promises, node:fs/promises by import(), and by require().
const NO_DYNAMIC_FS = [
  { selector: "ImportExpression[source.value=/^(node:)?fs([/]promises)?$/]", message: FS_MESSAGE },
  {
    selector: "CallExpression[callee.name='require'][arguments.0.value=/^(node:)?fs([/]promises)?$/]",
    message: FS_MESSAGE,
  },
];

const ENV_MESSAGE = NO_ENV.message;
// The process module is another way to reach env (`import { env } from "node:process"`).
const PROCESS_MODULE = [
  { name: "process", message: ENV_MESSAGE },
  { name: "node:process", message: ENV_MESSAGE },
];
const NO_PROCESS_MODULE = [
  { selector: "ImportExpression[source.value=/^(node:)?process$/]", message: ENV_MESSAGE },
  {
    selector: "CallExpression[callee.name='require'][arguments.0.value=/^(node:)?process$/]",
    message: ENV_MESSAGE,
  },
  // globalThis.process.env, window.process.env, global.process.env
  {
    selector: "MemberExpression[object.type='MemberExpression'][object.property.name='process'][property.name='env']",
    message: ENV_MESSAGE,
  },
];

// The database driver: only src/server/repos/postgres/** may load it (static, import(), require()).
const DB_MESSAGE = "Only src/server/repos/postgres/** may import the database driver.";
const DB_DRIVER = [{ name: "postgres", message: DB_MESSAGE }];
const DB_DRIVER_SUBPATHS = { group: ["postgres/*"], message: DB_MESSAGE };
const NO_DYNAMIC_DB = [
  { selector: "ImportExpression[source.value=/^postgres([/].*)?$/]", message: DB_MESSAGE },
  {
    selector: "CallExpression[callee.name='require'][arguments.0.value=/^postgres([/].*)?$/]",
    message: DB_MESSAGE,
  },
];
// Inside the Postgres repos: tagged templates only, so every value is a parameter.
const NO_SQL_UNSAFE = {
  selector: "CallExpression[callee.property.name='unsafe']",
  message: "No raw SQL strings in src: use the tagged template.",
};

// Static inline styles: a fixed value belongs in a class (docs/design/design-system.md). Inline
// style stays legal for values computed at run time (`style={{ width: w }}`).
const STYLE_MESSAGE =
  "Static styles belong in a class (docs/design/design-system.md). Inline style is only for values computed at run time.";
const NO_STATIC_STYLE = [
  {
    selector: "JSXAttribute[name.name='style'] ObjectExpression > Property[value.type='Literal']",
    message: STYLE_MESSAGE,
  },
  {
    selector:
      "JSXAttribute[name.name='style'] ObjectExpression > Property[value.type='TemplateLiteral'][value.expressions.length=0]",
    message: STYLE_MESSAGE,
  },
];

/**
 * One block's complete no-restricted-imports / no-restricted-syntax lists. By default it also
 * bans the filesystem (static, import() and require()) and every environment read (process.env,
 * the process module); `fs: "allow"` is for the repos, `env: "public"` for the two SEO files and
 * `env: "allow"` for src/server/config/env.ts. The database driver is banned too unless
 * `db: "allow"` (src/server/repos/postgres/** only). Static inline styles are banned too unless
 * `style: "allow"` (the Open Graph image, which next/og renders from inline styles only).
 */
function boundary(
  files,
  { patterns = [], syntax = [], ignores, fs = "deny", env = "deny", db = "deny", style = "deny" } = {}
) {
  const paths = [
    ...(fs === "deny" ? FS : []),
    ...(env === "allow" ? [] : PROCESS_MODULE),
    ...(db === "deny" ? DB_DRIVER : []),
  ];
  const allPatterns = [...patterns, ...(db === "deny" ? [DB_DRIVER_SUBPATHS] : [])];
  const allSyntax = [
    ...syntax,
    ...(fs === "deny" ? NO_DYNAMIC_FS : []),
    ...(db === "deny" ? NO_DYNAMIC_DB : []),
    ...(env === "deny" ? [NO_ENV] : env === "public" ? ONLY_PUBLIC_ENV : []),
    ...(env === "allow" ? [] : NO_PROCESS_MODULE),
    ...(style === "deny" ? NO_STATIC_STYLE : []),
  ];
  return {
    files,
    ...(ignores ? { ignores } : {}),
    rules: {
      "no-restricted-imports": ["error", { paths, patterns: allPatterns }],
      "no-restricted-syntax": ["error", ...allSyntax],
    },
  };
}

const SERVER_UI = [UI_MODULES, UI_MODULES_RELATIVE];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // 0. Default for all of src (e.g. src/proxy.ts): no env, no fs.
  boundary(["src/**"]),
  // 1. UI: pages, layouts, components. Data only over HTTP.
  boundary(["src/app/**", "src/components/**"], {
    ignores: ["src/app/api/**"],
    patterns: [SERVER],
    syntax: [NO_DYNAMIC_SERVER],
  }),
  // 1b. The Open Graph image: next/og (Satori) takes inline styles only.
  boundary(["src/app/opengraph-image.tsx"], {
    patterns: [SERVER],
    syntax: [NO_DYNAMIC_SERVER],
    style: "allow",
  }),
  // 2. Isomorphic library and shared code.
  boundary(["src/lib/**", "src/shared/**", "src/content/**"], {
    patterns: [SERVER, NO_APP],
    syntax: [NO_DYNAMIC_SERVER],
  }),
  // 3. Marketing and template pages stay light: no AI models, no server code.
  boundary(["src/components/marketing/**", "src/content/**", "src/lib/seo/**"], {
    patterns: [SERVER, NO_APP, AI_MODELS],
    syntax: [NO_DYNAMIC_SERVER],
  }),
  // 4. The two SEO files that read public, non-secret env vars (site URL, Vercel environment,
  //    search-console verification tokens rendered as public meta tags): an allowlist, not NO_ENV.
  boundary(["src/lib/seo/site.ts", "src/lib/seo/metadata.ts"], {
    patterns: [SERVER, NO_APP, AI_MODELS],
    syntax: [NO_DYNAMIC_SERVER],
    env: "public",
  }),
  // 5. Shared by both sides: no Next, no React, never a client module.
  boundary(["src/shared/**"], {
    patterns: [SERVER, NEXT, SHARED_UI],
    syntax: [NO_USE_CLIENT, NO_DYNAMIC_SERVER],
  }),
  // 6. Route handlers: parse → one service call → DTO.
  boundary(["src/app/api/**"], {
    patterns: [...SERVER_UI, HANDLER_INTERNALS, HANDLER_INTERNALS_RELATIVE, IMPLS, IMPLS_RELATIVE],
    syntax: [NO_USE_CLIENT, ...NO_DYNAMIC_UI, ...NO_DYNAMIC_HANDLER_INTERNALS, ...NO_DYNAMIC_IMPLS],
  }),
  // 7. Server code: no UI, no Next, no concrete implementations, no env.
  boundary(["src/server/**"], {
    patterns: [...SERVER_UI, NEXT, IMPLS, IMPLS_RELATIVE],
    syntax: [NO_USE_CLIENT, ...NO_DYNAMIC_UI, ...NO_DYNAMIC_IMPLS],
  }),
  // 8. The three server files that wrap Next (responses, cookies).
  boundary(["src/server/http.ts", "src/server/demo-session.ts", "src/server/auth/session.ts"], {
    patterns: [...SERVER_UI, IMPLS, IMPLS_RELATIVE],
    syntax: [NO_USE_CLIENT, ...NO_DYNAMIC_UI, ...NO_DYNAMIC_IMPLS],
  }),
  // 9. Repo implementations: the only place that touches the filesystem (9b narrows Postgres).
  boundary(["src/server/repos/**"], {
    patterns: [...SERVER_UI, NEXT],
    syntax: [NO_USE_CLIENT, ...NO_DYNAMIC_UI],
    fs: "allow",
  }),
  // 9b. The Postgres repos: the only place that loads the database driver. No filesystem, no
  //     environment (the URL comes from config/env.ts through client.ts), no raw SQL strings.
  boundary(["src/server/repos/postgres/**"], {
    patterns: [...SERVER_UI, NEXT],
    syntax: [NO_USE_CLIENT, ...NO_DYNAMIC_UI, NO_SQL_UNSAFE],
    db: "allow",
  }),
  // 10. The only file that reads environment variables.
  boundary(["src/server/config/env.ts"], {
    patterns: [...SERVER_UI, NEXT, IMPLS, IMPLS_RELATIVE],
    syntax: [NO_USE_CLIENT, ...NO_DYNAMIC_UI, ...NO_DYNAMIC_IMPLS],
    env: "allow",
  }),
  // 11. The composition root: the only file that picks implementations.
  boundary(["src/server/container.ts"], {
    patterns: [...SERVER_UI, NEXT],
    syntax: [NO_USE_CLIENT, ...NO_DYNAMIC_UI],
  }),
  // 12. Next's instrumentation hook: the logger and nothing else.
  boundary(["src/instrumentation.ts"], {
    patterns: [ONLY_LOGGER],
    syntax: [NO_USE_CLIENT, ...INSTRUMENTATION_SYNTAX],
  }),
  // 13. Next's Proxy (the /dashboard redirect): the cookie name and next/server only. No server
  //     code, no database, no environment (block 0's bans apply too).
  boundary(["src/proxy.ts"], {
    patterns: [ONLY_PROXY_IMPORTS],
    syntax: [NO_USE_CLIENT, { selector: "ImportExpression", message: PROXY_MESSAGE }],
  }),

  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Test and report output.
    "coverage/**",
    "playwright-report/**",
    "playwright-report-auth/**",
    "test-results/**",
    // Cloudflare Workers build output and Wrangler state.
    ".open-next/**",
    ".wrangler/**",
  ]),
]);

export default eslintConfig;
