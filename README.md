# CoatShield — AI Pre-Groom Intake, Breed Selector & Matting Shield

**Live Production App:** [https://coatshield.vercel.app](https://coatshield.vercel.app)

A full-stack 4-language (`EN` · `中文` · `日本語` · `한국어`) Next.js MVP built for boutique and Asian Fusion pet grooming salons across Vancouver and North America—designed to plug alongside **MoeGo**, **Square Appointments**, **Vagaro**, or **Setmore** without replacing a salon's existing calendar.

---

## Live Routes

| Route | Audience | What It Does |
| :--- | :--- | :--- |
| **[`/`](https://coatshield.vercel.app)** | Salon Owners | Product overview, 3-step workflow, and live Vancouver boutique scenarios (*Boba*, *Mochi*, *Yuzu*). |
| **[`/intake/kumo-atelier`](https://coatshield.vercel.app/intake/kumo-atelier)** | **Pet Parents (White-Labeled)** | Clean salon-branded 60-second check-in: **Photo-First AI Breed Auto-Detection** + 7 quick-tap popular breed pills + 20-breed localized dropdown, **warm zero-shame coat-care guidance** (*"Extra-TLC Fluffy Coat"*), 4-language cut & comfort notes, vaccine receipt OCR, and touch/mouse e-signature waiver. |
| **[`/dashboard`](https://coatshield.vercel.app/dashboard)** | **Groomers & Staff (Private)** | Blunt operational triage (`HIGH MATTING RISK`, `+45m demat`, humane shave-down advisories, quiet 1-on-1 flags), **1-click 4-Language Stylist Translator**, salon policy settings, and scannable counter QR code. |
| **[`/waiver-generator`](https://coatshield.vercel.app/waiver-generator)** | Public / Lead Magnet | Free 4-Language Grooming Matting, Senior & 48h Cancellation Policy Generator with 1-click copy and Print/PDF export. |

---

## Research, Strategy & Architecture Docs (`./docs`)

All market research, bilingual glossary notes, competitor analyses, product evaluations, and deployment guides from our discovery process are archived in [`./docs`](./docs/README.md):

* **[`docs/01-vancouver-market-research.md`](./docs/01-vancouver-market-research.md)** — Deep Research: Vancouver Pet Grooming Market & 6-Source Public Data Playbook
* **[`docs/02-industry-glossary-en-zh.md`](./docs/02-industry-glossary-en-zh.md)** — Bilingual Grooming & Matting Glossary (`Mat`, `Dematting`, `Pelt`, `Humane Shave-Down`, `Asian Fusion` in English & 中文)
* **[`docs/03-competitive-landscape-and-lifecycle.md`](./docs/03-competitive-landscape-and-lifecycle.md)** — 2026 Competitive Matrix & 7-Stage Pet Shop AI Lifecycle Map
* **[`docs/04-software-adoption-vancouver-vs-north-america.md`](./docs/04-software-adoption-vancouver-vs-north-america.md)** — Software Penetration & MoeGo Pain Points: Vancouver vs. US & Canada
* **[`docs/05-product-strategy-and-starter-evaluation.md`](./docs/05-product-strategy-and-starter-evaluation.md)** — Zero-Cold-Call Starter Wedges & Option 1 vs. Option 3 Platform Comparison
* **[`docs/06-product-architecture-integration-and-deployment.md`](./docs/06-product-architecture-integration-and-deployment.md)** — MoeGo/Square Plugin Roadmap, Audience Separation UX, Vision AI Unit Economics & Vercel Deployment Guide
* **[`docs/07-handoff-roadmap-and-next-steps.md`](./docs/07-handoff-roadmap-and-next-steps.md)** — **START HERE FOR HANDOFF:** What's built vs. remaining backlog, ready-to-run Supabase multi-tenant SQL + RLS schema, Salon Auth plan, SEO/AEO checklist & deployment gotchas

---

## Switching From Demo Mode to Live Vision AI

CoatShield works out of the box in **Demo Mode** (`AI_PROVIDER=demo`). To enable live multimodal vision analysis, copy `.env.example` to `.env.local` (or set Environment Variables in Vercel) for any supported provider:

```bash
cp .env.example .env.local
```

- **Google Gemini**: `AI_PROVIDER=gemini` + `GEMINI_API_KEY=...`
- **OpenAI**: `AI_PROVIDER=openai` + `OPENAI_API_KEY=...`
- **Anthropic Claude**: `AI_PROVIDER=anthropic` + `ANTHROPIC_API_KEY=...`

## Local Development & Deployment

```bash
npm install
npm run dev

# Production deploy to Vercel (recommended while GitHub repo uses SHA-256 object format):
npx vercel --prod
```
