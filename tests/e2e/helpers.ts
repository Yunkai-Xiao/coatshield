// Shared helpers for the browser tests. Plain functions, no custom fixtures: a fixture's
// `use(...)` callback trips react-hooks/rules-of-hooks in this repo's ESLint config.
import http from "node:http";
import type { APIRequestContext, BrowserContext, Page } from "@playwright/test";
import { apiPaths } from "../../src/shared/api/paths";
import { validIntakeBody } from "../helpers/fixtures";

export const LOCAL_HOST = "127.0.0.1";
export const PORT = 3100;
export const BASE_URL = `http://${LOCAL_HOST}:${PORT}`;

const isHttp = (url: URL) => url.protocol === "http:" || url.protocol === "https:";

/**
 * Aborts every HTTP(S) request to a host other than the app. The intake page pre-warms
 * TensorFlow models from Google hosts; the suite must not depend on them (or on anything else
 * external). Redirects are not routed again; the browser's host-resolver rule in
 * playwright.config.ts stops those.
 */
export async function blockExternalRequests(context: BrowserContext): Promise<void> {
  await context.route(
    (url) => isHttp(url) && url.hostname !== LOCAL_HOST,
    (route) => route.abort()
  );
}

/** Collects the URL of every request to another host that actually finished. */
export function trackExternalRequests(page: Page): string[] {
  const external: string[] = [];
  page.on("requestfinished", (request) => {
    const url = new URL(request.url());
    if (isHttp(url) && url.hostname !== LOCAL_HOST) {
      external.push(request.url());
    }
  });
  return external;
}

/**
 * Opens the intake page and waits until it is hydrated: the salon request is sent from the
 * page's mount effect, so once it has answered, clicks are handled by React.
 */
export async function gotoIntake(page: Page): Promise<void> {
  const salonLoaded = page.waitForResponse(
    (r) => new URL(r.url()).pathname === apiPaths.salon && r.request().method() === "GET"
  );
  await page.goto("/intake/kumo-atelier");
  await salonLoaded;
}

/**
 * A valid intake body whose agreement is built from the policies this request context's visitor
 * sees (GET /api/v1/salon), so a direct POST passes the server's agreement check (A2).
 */
export async function signedIntakeBody(
  request: APIRequestContext,
  overrides: Record<string, unknown> = {}
): Promise<Record<string, unknown>> {
  const { salon } = await (await request.get(apiPaths.salon)).json();
  return validIntakeBody(overrides, salon);
}

/** Draws one stroke on the waiver signature pad with the mouse. */
export async function drawSignature(page: Page): Promise<void> {
  const canvas = page.locator("#waiver-signature-canvas");
  // Scrolls the canvas into view and fails if the sticky header covers this point.
  await canvas.hover({ position: { x: 40, y: 40 } });
  const box = await canvas.boundingBox();
  if (!box) throw new Error("signature canvas has no bounding box");
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 80, { steps: 5 });
  await page.mouse.move(box.x + 200, box.y + 50, { steps: 5 });
  await page.mouse.up();
}

/**
 * POSTs `body` with `Transfer-Encoding: chunked` (no Content-Length) in 64 KB slices, the way a
 * streaming client uploads, and returns the status and parsed JSON body.
 */
export function postChunked(
  path: string,
  body: string
): Promise<{ status: number; json: unknown; hadContentLength: boolean }> {
  return new Promise((resolve, reject) => {
    let responded = false;
    const req = http.request(
      {
        host: LOCAL_HOST,
        port: PORT,
        path,
        method: "POST",
        headers: { "Content-Type": "application/json", "Transfer-Encoding": "chunked" },
      },
      (res) => {
        responded = true;
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          try {
            resolve({
              status: res.statusCode ?? 0,
              json: JSON.parse(Buffer.concat(chunks).toString("utf8")),
              hadContentLength: req.hasHeader("content-length"),
            });
          } catch (err) {
            reject(err);
          }
        });
        res.on("error", reject);
      }
    );
    req.on("error", (err) => {
      if (!responded) reject(err);
    });
    const bytes = Buffer.from(body, "utf8");
    const SLICE = 65_536;
    for (let offset = 0; offset < bytes.byteLength; offset += SLICE) {
      req.write(bytes.subarray(offset, offset + SLICE));
    }
    req.end();
  });
}
