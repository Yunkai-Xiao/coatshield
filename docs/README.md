# GroomShield — Research, Strategy & Architecture Documentation

This `docs/` directory archives the complete market research, bilingual industry glossary, competitive analysis, product strategy decisions, integration architecture, and deployment notes behind **GroomShield** ([groomshield.aokanalab.com](https://groomshield.aokanalab.com); the old `coatshield.vercel.app` was retired on 2026-12-07, with no redirect).

> **Naming:** the product was renamed from CoatShield to GroomShield on 2026-12-01. The repository, database names, the `COATSHIELD_DATA_DIR` variable and browser storage keys keep the old `coatshield` identifier on purpose; see [`docs/plans/2026-12-02-rename-groomshield.md`](./plans/2026-12-02-rename-groomshield.md).

---

## Documentation Index

1. **[01 — Vancouver Pet Grooming Market Research & Data Playbook](./01-vancouver-market-research.md)**
   - Why top Vancouver grooming salons suffer from **capacity, admin-drag, and margin-protection pain** rather than lead generation.
   - Audit of real Vancouver salons (pricing, 48-hour no-show rules, 3-strike matting policies, waitlists).
   - Six high-leverage local pain points (anxious/senior quiet slots, EN/ZH/JA/KO Asian Fusion styling specs, vaccine OCR, cat scarcity, condo rain-season washes, photo-first quoting).
   - 6-source public & semi-public data pipeline (`opendata.vancouver.ca`, website fingerprinting, review mining, Reddit/Xiaohongshu, hiring signals, mystery-shop benchmark).

2. **[02 — Bilingual Grooming & Matting Glossary (English / 中文)](./02-industry-glossary-en-zh.md)**
   - Plain-language English and Chinese explanations of core grooming concepts: **Mat / Matting (毛结 / 打结 / 板结 / 毡化)**, **Dematting (开结 / 解结)**, **Pelt / Felted Coat (全身毡化毛壳)**, **Humane Shave-Down (人道剃短)**, **Double-Coated Breeds (双层毛犬种)**, and **Asian Fusion Styling (日韩萌系精修)**.

3. **[03 — 2026 Competitive Landscape & 7-Stage Pet Shop Opportunity Map](./03-competitive-landscape-and-lifecycle.md)**
   - Verified 2026 matrix across **MoeGo (Dorea AI)**, **Groomify**, **Talopet**, **Teddy**, **AgentZap**, **BarkReply**, **RunLoyal (Scout AI)**, **Gingr**, **DaySmart**, **Makeover.so**, **eTailPet**, and **Franpos**.
   - Why generic "AI phone receptionists" are commoditizing—and the 4 real white-space wedges.
   - Full 7-stage pet shop lifecycle map beyond intake (Drop-Off, Grooming Table Voice-to-CRM, Checkout "Table-to-Shelf" Retail Cross-Sell, Post-Visit Retention, True Revenue-per-Table-Hour, Staff Burnout Prevention).

4. **[04 — Software Adoption & MoeGo Pain Points: Vancouver vs. North America](./04-software-adoption-vancouver-vs-north-america.md)**
   - Quantitative comparison of software penetration in **Metro Vancouver** vs. **US & Canada (~65–70% software adoption in 2026)**.
   - Real groomer frustrations with **MoeGo** and legacy booking tools (USD pricing & tier lock-in, Canadian SMS/payment friction, blind text-only booking for matted coats, English-only intake in multicultural hubs, CRM bloat).

5. **[05 — Zero-Cold-Call Starter Wedges & Option 1 vs. Option 3 Strategy](./05-product-strategy-and-starter-evaluation.md)**
   - Product-led starter options that do **not** require walking door-to-door pitching shop owners cold.
   - Deep strategic comparison between **Option 1 (Pre-Groom Photo Intake & Matting Shield)** and **Option 3 (Voice-Note Groomer Memory + Retail Report Card)**: which solves the sharpest immediate gap and how Option 1 expands into the full operating platform.

6. **[06 — Product Architecture, Booking Integration, UX Separation & Deployment](./06-product-architecture-integration-and-deployment.md)**
   - **Plugin / Integration Roadmap** for MoeGo, Square Appointments, Vagaro, and Setmore (SMS link injection → Chrome Extension calendar overlay → Square/Webhook sync).
   - **Photo-First AI Breed Auto-Detection + Structured Selector** design.
   - **Strict Audience Separation**: White-labeled, warm zero-shame Pet Parent intake vs. blunt operational triage in the Private Groomer Prep Desk.
   - Vision AI unit economics (~$0.40–$3.50 per 1,000 intakes) and **deployment notes (Cloudflare Workers via GitHub Actions; why Git SHA-256 rules out Git integrations)**.

7. **[07 — Engineering & Product Handoff: Remaining Work & Next Steps](./07-handoff-roadmap-and-next-steps.md)**
   - **Start here if taking over the codebase:** Complete codebase directory map, Git SHA-256 deployment note, ready-to-run **Supabase Postgres multi-tenant SQL schema + RLS policies**, Salon Auth vs. `/demo` vs. passwordless Pet Parent architecture, live Vision AI & rate-limiting checklist, and the **SEO + AEO** growth backlog.
