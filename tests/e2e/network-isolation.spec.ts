// The browser under test reaches 127.0.0.1 only, even through a redirect (which the request
// router does not see). Proven with two throwaway local servers: one on 127.0.0.1 that redirects,
// one that counts the hits it receives under another host name ("localhost").
import http from "node:http";
import type { AddressInfo } from "node:net";
import { chromium, expect, test } from "@playwright/test";
import { blockExternalRequests } from "./helpers";

let redirector: http.Server;
let target: http.Server;
let targetHits = 0;

function listen(server: http.Server): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port));
  });
}

let redirectUrl = "";

test.beforeAll(async () => {
  target = http.createServer((_req, res) => {
    targetHits += 1;
    res.end("reached");
  });
  const targetPort = await listen(target);
  redirector = http.createServer((_req, res) => {
    // "localhost" is not 127.0.0.1 to the route predicate or the host-resolver rule.
    res.writeHead(302, { location: `http://localhost:${targetPort}/` }).end();
  });
  redirectUrl = `http://127.0.0.1:${await listen(redirector)}/`;
});

test.afterAll(async () => {
  await Promise.all(
    [redirector, target].map((s) => new Promise((resolve) => s.close(() => resolve(undefined))))
  );
});

test.beforeEach(() => {
  targetHits = 0;
});

test("a redirect to another host is not followed", async ({ page, context }) => {
  await blockExternalRequests(context);
  await expect(page.goto(redirectUrl)).rejects.toThrow(/ERR_NAME_NOT_RESOLVED/);
  expect(targetHits).toBe(0);
});

test("control: with only the request router, the same redirect is followed", async () => {
  // @playwright/test applies the config's launchOptions to chromium.launch(); clear the args.
  const browser = await chromium.launch({ args: [] });
  try {
    const context = await browser.newContext();
    await blockExternalRequests(context);
    const page = await context.newPage();
    const res = await page.goto(redirectUrl);
    expect(await res?.text()).toBe("reached");
    expect(targetHits).toBe(1);
  } finally {
    await browser.close();
  }
});
