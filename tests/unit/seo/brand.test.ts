import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { MARKETING } from "@/content/marketing";
import { getTemplateCopy, TEMPLATE_SLUGS } from "@/content/templates";
import { UI } from "@/lib/i18n";
import { buildLlmsTxt } from "@/lib/seo/llms";
import { MARKETING_LOCALES } from "@/lib/seo/locales";
import { buildMetadata, HOME_TITLE } from "@/lib/seo/metadata";
import { GENERATOR_TITLE } from "@/lib/seo/pages";
import { SITE_NAME } from "@/lib/seo/site";

// The product was renamed to GroomShield (docs/plans/2026-12-02-rename-groomshield.md).
// The old name must not come back in anything a visitor or crawler can read. It survives only
// in lowercase, as an internal identifier (storage keys, env var, store files, globals), in
// exactly these files.
const KEPT_IDENTIFIER_FILES = [
  "src/components/LocaleProvider.tsx",
  "src/lib/use-session-state.ts",
  "src/server/config/env.ts",
  "src/server/repos/json/store.ts",
  "src/server/repos/postgres/client.ts",
];

const OLD_NAME_ANY_CASE = /coat[\s_-]?shield/i;
// Case-sensitive: the old site URL (coatshield.vercel.app, now a redirect) and internal identifiers
// legitimately contain the lowercase form.
const OLD_NAME_VISIBLE = /Coat ?Shield/;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return entry.isFile() ? [full] : [];
  });
}

describe("GroomShield brand", () => {
  test("SITE_NAME is GroomShield", () => {
    expect(SITE_NAME).toBe("GroomShield");
  });

  test("/llms.txt names GroomShield and not the old name", () => {
    const txt = buildLlmsTxt();
    expect(txt.startsWith("# GroomShield\n")).toBe(true);
    expect(txt).not.toMatch(OLD_NAME_VISIBLE);
  });

  test("copy in every language uses the new name only", () => {
    const blobs: unknown[] = [MARKETING, UI, HOME_TITLE, GENERATOR_TITLE];
    for (const locale of MARKETING_LOCALES) {
      for (const slug of TEMPLATE_SLUGS) blobs.push(getTemplateCopy(locale, slug));
      expect(MARKETING[locale].entityDescription).toContain("GroomShield");
    }
    for (const blob of blobs) expect(JSON.stringify(blob)).not.toMatch(OLD_NAME_ANY_CASE);
  });

  test("subpage share titles carry the brand; home titles are not doubled", () => {
    const sub = buildMetadata({ locale: "en", path: "/templates/x", title: "Some Template", description: "d" });
    expect(sub.openGraph?.title).toBe("Some Template | GroomShield");
    const home = buildMetadata({
      locale: "en",
      path: "/",
      title: HOME_TITLE.en,
      description: "d",
      absoluteTitle: true,
    });
    expect(home.openGraph?.title).toBe(HOME_TITLE.en);
  });

  test("src/ has no visible old name; the lowercase identifier stays in the allowlisted files", () => {
    const root = process.cwd();
    const files = sourceFiles(path.join(root, "src")).map((file) => ({
      rel: path.relative(root, file).split(path.sep).join("/"),
      text: fs.readFileSync(file, "utf8"),
    }));
    expect(files.filter((f) => OLD_NAME_VISIBLE.test(f.text)).map((f) => f.rel)).toEqual([]);
    const withIdentifier = files
      .filter((f) => OLD_NAME_ANY_CASE.test(f.text))
      .map((f) => f.rel)
      .sort();
    expect(withIdentifier).toEqual([...KEPT_IDENTIFIER_FILES].sort());
  });
});
