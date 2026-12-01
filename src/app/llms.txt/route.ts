import { buildLlmsTxt } from "@/lib/seo/llms";

// Built once at build time from the content modules.
export const dynamic = "force-static";

export function GET() {
  return new Response(buildLlmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
