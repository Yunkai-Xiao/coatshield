import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// The Cloudflare Workers build (docs/plans/2026-12-07-cloudflare-workers.md). No route
// revalidates, so prerendered pages are read from Workers Static Assets (read-only): no R2, KV,
// D1 or Durable Objects. Cache interception serves them without loading the Next server.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
