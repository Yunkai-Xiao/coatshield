// Guards for docs/design/design-system.md: readable color pairs, type sizes from the scale only,
// no `transition: all`, and no use of an undefined custom property (a typo silently falls back).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

const STYLES = path.join(process.cwd(), "src", "app", "styles");
const files = fs.readdirSync(STYLES).filter((f) => f.endsWith(".css"));
const read = (f: string) => fs.readFileSync(path.join(STYLES, f), "utf8");
const tokensCss = read("tokens.css");

/** Custom properties declared in :root (the first block of tokens.css). */
function rootTokens(): Record<string, string> {
  const root = tokensCss.slice(tokensCss.indexOf(":root {"), tokensCss.indexOf("\n}") + 2);
  const out: Record<string, string> = {};
  for (const m of root.matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

const tokens = rootTokens();

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg: string, bg: string): number {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

const hex = (name: string) => {
  const value = name.startsWith("#") ? name : tokens[name];
  expect(value, `${name} must be a hex color in tokens.css`).toMatch(/^#[0-9a-f]{6}$/i);
  return value;
};

describe("color contrast (WCAG AA, 4.5:1 for text)", () => {
  const pairs: [string, string][] = [
    ...["--ink-primary", "--ink-secondary", "--ink-muted"].flatMap((fg) =>
      ["--bg-canvas", "--bg-surface", "--bg-muted"].map((bg) => [fg, bg] as [string, string])
    ),
    ["--sage", "--sage-soft"],
    ["--amber", "--amber-soft"],
    ["--rust", "--rust-soft"],
    ["--accent", "--bg-canvas"],
    ["--accent", "--bg-surface"],
    ["#ffffff", "--accent"],
    ["--bg-canvas", "--ink-primary"],
  ];
  test.each(pairs)("%s on %s", (fg, bg) => {
    expect(contrast(hex(fg), hex(bg))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("stylesheets", () => {
  test.each(files)("%s has no `transition: all`", (f) => {
    expect(read(f)).not.toMatch(/transition:\s*all\b/);
  });

  test.each(files.filter((f) => f !== "tokens.css"))("%s uses only type-scale font sizes", (f) => {
    const bad = [...read(f).matchAll(/font-size:\s*([^;]+);/g)]
      .map((m) => m[1].trim())
      .filter((v) => !/^var\(--text-[\w-]+\)$/.test(v) && v !== "inherit" && v !== "1em" && v !== "100%");
    expect(bad).toEqual([]);
  });

  // A component has one home: the same class styled at top level in two files is how the intake and
  // the desk ended up squashing each other's signature image (review round 1, R17).
  test("no class has a top-level rule in two stylesheets", () => {
    const homes = new Map<string, Set<string>>();
    for (const f of files) {
      for (const m of read(f).matchAll(/^(\.[\w-]+)\s*\{/gm)) {
        homes.set(m[1], (homes.get(m[1]) ?? new Set()).add(f));
      }
    }
    const shared = [...homes].filter(([, where]) => where.size > 1).map(([cls, where]) => `${cls}: ${[...where].join(", ")}`);
    expect(shared).toEqual([]);
  });

  test("every var(--name) used is defined", () => {
    const all = files.map(read).join("\n");
    const defined = new Set([...all.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
    // next/font variables are set on <html> by the font loader.
    for (const v of ["--font-cormorant", "--font-jakarta"]) defined.add(v);
    const used = new Set([...all.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]));
    expect([...used].filter((v) => !defined.has(v))).toEqual([]);
  });

  test("TSX files do not reference undefined custom properties", () => {
    const all = files.map(read).join("\n");
    const defined = new Set([...all.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
    const missing: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith(".tsx")) {
          for (const m of fs.readFileSync(full, "utf8").matchAll(/var\((--[\w-]+)/g)) {
            if (!defined.has(m[1])) missing.push(`${path.relative(process.cwd(), full)}: ${m[1]}`);
          }
        }
      }
    };
    walk(path.join(process.cwd(), "src"));
    expect(missing).toEqual([]);
  });
});
