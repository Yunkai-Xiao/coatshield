// Screenshots of every page at desktop and mobile widths, plus automatic layout checks, for UI review.
//
// Usage: node scripts/ui/snapshots.mjs [baseUrl] [outDir]
//   baseUrl  default http://localhost:3000 (a running `npm run dev` or `npm start`)
//   outDir   default .reviews/ui-snapshots (git-ignored)
//
// Writes, per page and viewport:
//   <page>-<viewport>-NN.png   the page cut into viewport-height tiles (readable, unlike one tall image)
// and one report:
//   checks.md                  horizontal overflow, text that wraps inside nav/buttons/badges, missing alt
//                              text, and font sizes below 12px. Exit code 1 if any check fails.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const outDir = process.argv[3] ?? ".reviews/ui-snapshots";

// The intake's later steps are reached by clicking through it with the prefilled sample (as tests/e2e/intake.spec.ts does).
const toStep2 = ["#step1-continue-btn", "#step2-continue-btn"];
const toStep3 = [...toStep2, "#step2-continue-btn", "#step3-continue-btn"];
const toStep4 = [...toStep3, "#step3-continue-btn", "#submit-intake-btn"]; // skips the vaccine upload

// Every distinct page layout: [name, route, clicks, only]. `clicks` alternates "click this" / "wait for this";
// `only` limits an entry to some viewports.
const PAGES = [
  ["home", "/"],
  ["home-zh", "/zh"],
  ["home-ja", "/ja"],
  ["home-ko", "/ko"],
  ["home-menu", "/", ["#nav-menu-btn", "#mobile-nav"], ["mobile"]],
  ["templates", "/templates"],
  ["template", "/templates/dog-grooming-matting-waiver"],
  ["template-ko", "/ko/templates/dog-grooming-matting-waiver"],
  ["waiver-generator", "/waiver-generator"],
  ["intake", "/intake/kumo-atelier"],
  ["intake-step2", "/intake/kumo-atelier", toStep2],
  ["intake-step3", "/intake/kumo-atelier", toStep3],
  ["intake-step3-vaccine", "/intake/kumo-atelier", [...toStep3, "#sample-vaccine-btn", "#vaccine-result"]],
  ["intake-step4", "/intake/kumo-atelier", toStep4],
  ["intake-step4-typed", "/intake/kumo-atelier", [...toStep4, "#signature-mode-type", "#signature-typed-preview"]],
  ["demo-desk", "/demo"],
  ["demo-desk-signed", "/demo", ["#view-signed-btn", "#signed-waiver-doc"]],
  ["demo-desk-settings", "/demo", ["#dash-tab-settings", "#dash-tabpanel-settings"]],
  ["login", "/login"],
  ["dashboard", "/dashboard"],
  ["not-found", "/this-page-does-not-exist"],
];

const VIEWPORTS = [
  ["desktop", { width: 1440, height: 900 }],
  ["laptop", { width: 1024, height: 768 }],
  ["mobile", { width: 390, height: 844 }],
];

const MAX_TILES = 12;

// Runs in the page. Returns a list of human-readable problems.
function layoutChecks(isMobile) {
  const problems = [];
  const vw = document.documentElement.clientWidth;
  const describe = (el) => {
    const cls = typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).join(".") : "";
    const text = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    return `<${el.tagName.toLowerCase()}${cls}>${text ? ` "${text}"` : ""}`;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
  };

  if (document.documentElement.scrollWidth > vw + 1) {
    problems.push(`page scrolls sideways: content is ${document.documentElement.scrollWidth}px wide in a ${vw}px viewport`);
    const offenders = [...document.querySelectorAll("body *")]
      .filter((el) => visible(el) && el.getBoundingClientRect().right > vw + 1)
      // keep the outermost offenders only
      .filter((el, _, all) => !all.some((o) => o !== el && o.contains(el)))
      .slice(0, 5);
    for (const el of offenders) problems.push(`  overflowing: ${describe(el)} (right edge ${Math.round(el.getBoundingClientRect().right)}px)`);
  }

  // Short labels that should sit on one line: nav links, buttons, badges, tabs, chips.
  const singleLine =
    "nav a, header a, header button, header summary, .btn, .badge, .chip, .tab, .segmented button, .step-tab, .nav-link, [role=tab]";
  for (const el of document.querySelectorAll(singleLine)) {
    if (!visible(el)) continue;
    // Count the text's own line boxes, so a tall tap target (min-height: 44px) is not taken for a wrap.
    const fontSize = parseFloat(getComputedStyle(el).fontSize);
    const tops = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      // Skip screen-reader-only text: .visually-hidden clips it to a 1px box.
      const box = node.parentElement.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.width > 0) tops.push(rect.top);
    }
    tops.sort((a, b) => a - b);
    const lines = tops.filter((t, i) => i === 0 || t - tops[i - 1] > fontSize * 0.6).length;
    if (lines > 1) problems.push(`label wraps onto ${lines} lines: ${describe(el)}`);
  }

  // Touch targets: controls are at least 44 x 44px on a phone (checklist rule 20).
  if (isMobile) {
    if (!matchMedia("(pointer: coarse)").matches) problems.push("phone run is not a touch device: (pointer: coarse) does not match");
    const controls = "button, .btn, summary, [role=tab], select, input:not([type=checkbox]):not([type=radio]):not([type=file])";
    const small = new Set();
    for (const el of document.querySelectorAll(controls)) {
      const r = el.getBoundingClientRect();
      if (!visible(el) || r.width <= 1 || r.height <= 1) continue; // screen-reader-only inputs
      if (r.height < 43.5 || r.width < 43.5) small.add(`${describe(el)} (${Math.round(r.width)}x${Math.round(r.height)})`);
    }
    for (const d of [...small].slice(0, 8)) problems.push(`touch target under 44px: ${d}`);
  }

  // iOS zooms into inputs with text smaller than 16px.
  if (isMobile) {
    for (const el of document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea")) {
      if (visible(el) && parseFloat(getComputedStyle(el).fontSize) < 16) problems.push(`input text below 16px on mobile: ${describe(el)}`);
    }
  }

  for (const img of document.querySelectorAll("img")) {
    if (visible(img) && !img.hasAttribute("alt")) problems.push(`image without alt: ${img.currentSrc || img.src}`);
  }

  const tiny = new Set();
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el) || !el.childNodes.length) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (hasText && parseFloat(getComputedStyle(el).fontSize) < 12) tiny.add(describe(el));
  }
  for (const d of [...tiny].slice(0, 5)) problems.push(`text smaller than 12px: ${d}`);

  return problems;
}

await mkdir(outDir, { recursive: true });
const report = [`# UI checks: ${base}`, ""];
let failures = 0;
const browser = await chromium.launch();
try {
  for (const [vpName, viewport] of VIEWPORTS) {
    // The phone run is a touch device, so `(pointer: coarse)` styles (44px targets) apply as on a phone.
    const touch = vpName === "mobile" ? { hasTouch: true, isMobile: true } : {};
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...touch });
    const page = await context.newPage();
    for (const [name, route, clicks = [], only] of PAGES) {
      if (only && !only.includes(vpName)) continue;
      await page.goto(base + route, { waitUntil: "networkidle" });
      let unreachable = null;
      try {
        for (let i = 0; i < clicks.length; i += 2) {
          await page.locator(clicks[i]).click({ timeout: 15_000 });
          await page.locator(clicks[i + 1]).waitFor({ state: "visible", timeout: 30_000 });
        }
      } catch (err) {
        unreachable = `could not reach this state (${clicks.join(" → ")}): ${String(err.message).split("\n")[0]}`;
      }
      if (clicks.length) await page.evaluate(() => window.scrollTo(0, 0));
      // Hide the Next.js dev-tools badge; it is not part of the product.
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      // Lazy images below the fold would otherwise be blank in the tiles.
      await page.evaluate(() => document.querySelectorAll("img[loading=lazy]").forEach((img) => (img.loading = "eager")));
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(300);

      const problems = await page.evaluate(layoutChecks, vpName === "mobile");
      if (unreachable) problems.unshift(unreachable);
      failures += problems.filter((p) => !p.startsWith("  ")).length;
      report.push(`## ${name} (${route}) @ ${vpName} ${viewport.width}px`, "");
      report.push(...(problems.length ? problems.map((p) => (p.startsWith("  ") ? `  - ${p.trim()}` : `- ${p}`)) : ["- ok"]), "");

      // Tiles from the top; past MAX_TILES the last tile is always the bottom of the page (footer,
      // closing actions) and the report names the stretch that was skipped.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const needed = Math.ceil(height / viewport.height);
      const tops = Array.from({ length: Math.min(MAX_TILES, needed) }, (_, i) => i * viewport.height);
      if (needed > MAX_TILES) {
        tops[tops.length - 1] = Math.max(0, height - viewport.height);
        const from = (MAX_TILES - 1) * viewport.height;
        report.push(`  (screenshots skip ${from}-${tops[tops.length - 1]}px of ${height}px; open the page to see it)`, "");
      }
      for (const [i, y] of tops.entries()) {
        const file = path.join(outDir, `${name}-${vpName}-${String(i + 1).padStart(2, "0")}.png`);
        await page.screenshot({
          path: file,
          fullPage: true,
          clip: { x: 0, y, width: viewport.width, height: Math.min(viewport.height, height - y) },
        });
      }
      console.log(`${name} @ ${vpName}: ${tops.length} tile(s), ${problems.length ? problems.length + " problem(s)" : "ok"}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
}

report.splice(2, 0, `${failures} problem(s) found.`, "");
await writeFile(path.join(outDir, "checks.md"), report.join("\n"), "utf8");
console.log(`\n${failures} problem(s). Report: ${path.join(outDir, "checks.md")}`);
process.exit(failures ? 1 : 0);
