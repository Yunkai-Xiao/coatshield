# coatshield.vercel.app → groomshield.aokanalab.com

A redirect-only deployment for the existing Vercel project `coatshield`. Every path answers
`308` to the same path and query on `https://groomshield.aokanalab.com`. Nothing is built; the
page in `public/` is never served while the redirect matches.

Promote it only after the Worker is live and checked (docs/plans/2026-12-07-cloudflare-workers.md,
step 18), from this directory:

```
npx --yes vercel@latest link --yes --project coatshield
npx --yes vercel@latest deploy --prod
```

Rollback: `npx --yes vercel@latest promote <last app deployment URL> --yes` (the URL is in the
plan's Review log).
