// The Cloudflare Worker's entry (wrangler.jsonc `main`): the request-body guard, then OpenNext's
// generated worker (.open-next/worker.js, built by `opennextjs-cloudflare build`).
// docs/plans/2026-12-07-cloudflare-workers.md
import { rejectOversizedBody } from "./body-guard.mjs";
import openNext from "../.open-next/worker.js";

// OpenNext's Durable Object classes must be exported by the entry (none is bound today).
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "../.open-next/worker.js";

const worker = {
  async fetch(request, env, ctx) {
    return rejectOversizedBody(request) ?? openNext.fetch(request, env, ctx);
  },
};

export default worker;
