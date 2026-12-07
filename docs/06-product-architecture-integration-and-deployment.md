# GroomShield Architecture: Booking Software Integration, UX Separation, AI Costs & Deployment

> **Summary:** Captures all product design refinements, integration architecture for existing salon software, AI unit economics, and production deployment details for GroomShield.

---

## 1. How GroomShield Integrates With Existing Booking Software ("Plugin Strategy")

Salons rarely want to rip out **MoeGo**, **Square Appointments**, **Vagaro**, **Setmore**, or **Gingr**. GroomShield integrates alongside them in three progressive layers:

### Layer 1: Zero-Code "Smart Link" Drop-In (Works Today with 100% of Salons)
* Every salon gets a clean, white-labeled URL (e.g., `/intake/kumo-atelier?booking_id=...`) + printable counter QR code.
* **Where salons paste it (takes 2 minutes):**
  1. Inside **MoeGo / Square / Vagaro / Setmore's automated Booking Confirmation SMS/Email template**: *"Thanks for booking! Please complete your 60-second Coat & Style Check 24h before drop-off: [link]"*.
  2. As the **"New Client Request"** button on Instagram bio, WeChat, Xiaohongshu, and Google Business Profile (replacing messy DM threads).
* Zero API keys or IT setup needed by the shop owner.

### Layer 2: Browser Extension "Calendar Overlay" (Best "Plugin" UX for MoeGo & Web Calendars)
* Because closed SaaS tools like MoeGo restrict public write APIs on lower plans, the highest-leverage next engineering step is a lightweight **GroomShield Chrome/Edge Extension** for the salon's front-desk computer/tablet:
  - Reads the client phone number or pet name visible on the open **MoeGo / Vagaro / Gingr / DaySmart** calendar screen.
  - Injects a compact **GroomShield Prep Pill** right next to the appointment (`🔴 HIGH MAT +45m`, `🟢 Vax Verified`, `🇯🇵/🇨🇳 Translated Spec`) and opens the full GroomShield slide-over drawer in one click—feeling 100% native inside their existing calendar.

### Layer 3: Official Webhooks & Sync (Square Appointments, Acuity, Zapier)
* **Square Appointments** offers free, open OAuth + Webhooks (`booking.created`, `booking.updated`) and Customer Custom Attributes:
  - When a booking is created in Square → GroomShield automatically texts the white-labeled intake link → once signed, GroomShield writes the **Estimated Duration Buffer, Vaccine Expiry, and Translated Cut Recipe** straight back into the Square Appointment Note!

---

## 2. Photo-First Breed Auto-Detection & Structured Selector

### Problem Identified During UX Review
Free-text `"Breed / Mix"` inputs cause constant spelling variations (*"golden doddle"*, *"miniature poodel"*, *"teddy"*, *"マルプー"*), breaking automated coat-group pricing and slowing mobile pet parents down on their phones.

### Solution Built (`src/lib/vision-breed-detector.ts`, `src/lib/breeds.ts` & `/api/detect-breed`)
1. **Photo-First Step:** The very first action on `/intake/[slug]` is snapping or uploading the pet's photo.
2. **Real 2-Stage Neural Computer Vision (Zero API Keys Needed + Optional Multimodal LLM Upgrade):**
   - **When `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` is configured:** `/api/detect-breed` runs Multimodal LLM Vision directly on the uploaded photo.
   - **Out-of-the-Box Free Tier (Zero API Keys):** Runs a genuine two-stage WebGL neural pipeline directly in the browser (`@tensorflow/tfjs`):
     1. **`COCO-SSD` (`lite_mobilenet_v2`) Object Localization:** Detects the `dog` or `cat` bounding box inside wide indoor/outdoor photos (ignoring kitchen ovens, furniture, and background clutter), estimates indoor scale cues (`isSmallIndoorPet`), and crops a zoomed-in `256×256` focus thumbnail of the pet.
     2. **`MobileNetV2` (`1.0`, 1,000 ImageNet classes) Cropped Breed Classification:** Classifies the cropped pet across all 120 Stanford dog & cat synsets with composite disambiguation rules (e.g., distinguishing *Japanese Spitz / American Eskimo* vs *Pomeranian* vs *Samoyed*, and *Goldendoodle* vs *Toy Poodle* vs *Maltese*) and surfaces **Top-3 Closest AI Photo Matches** as 1-tap chips.
3. **One-Tap Popular Breed Chips + 25-Breed Localized Dropdown:**
   - 8 quick-tap pills for top urban boutique breeds (*Goldendoodle, Toy/Mini Poodle, Bichon Frise, Maltese, Japanese Spitz / American Eskimo, Pomeranian, Maltipoo/Cavapoo, Shih Tzu*).
   - Full 25-option dropdown mapped to coat groups (`curly`, `long_silky`, `double_coat`, `wire`, `short_smooth`).

---

## 3. Strict Audience Separation: Pet Parents vs. Groomers

### Problem Identified During UX Review
Showing a pet parent a bright red **`HIGH MATTING RISK`** badge or blunt staff triage instructions (*"Likely pelted—shave with #7 blade"*) feels judgmental and shaming, causing owners to abandon the intake form or arrive defensive. Also, pet parents clicking a salon's check-in link should never see B2B SaaS navigation (`Overview`, `Groomer Desk`, `Free Waiver Tool`).

### Solution Built
| Surface | Audience | Header / Branding | Tone & Information Shown |
| :--- | :--- | :--- | :--- |
| **`/intake/[slug]`** | **Pet Parent (Client)** | **100% White-Labeled Salon Header** (`Kumo Pet Atelier · Cambie Village, Vancouver` + `EN/中文/日本語/한국어` toggle only; zero GroomShield SaaS tabs) | **Warm, Zero-Shame Care Guidance:**<br>• High risk → *"Extra-TLC Fluffy Coat / 需要温柔加时护理"* (*"Your stylist will reserve an extra ~45 min of gentle coat-care time..."*)<br>• Moderate → *"Gentle Detangling Care / 建议轻柔顺毛加时"*<br>• Low → *"Plush & Styling-Ready / 毛况极佳 · 适合精致造型"* |
| **`/dashboard`** | **Groomer & Front-Desk Staff (Private)** | Full **GroomShield** Staff Navigation + Queue Counters | **Blunt Operational & Margin Triage:**<br>• Red `HIGH MATTING RISK` alerts, `+$45m demat` buffer warnings, `#5/#7 Humane Shave-Down` advisories<br>• `Quiet 1-on-1`, `Senior Comfort`, `Dryer Sensitive` flags<br>• 1-click **Stylist Reading Language** translator (`EN / 中文 / 日本語 / 한국어`)<br>• Vaccine OCR status + timestamped e-signature proof |

---

## 4. Provider-Agnostic Vision AI & Unit Economics

Implemented in `src/server/ai/provider.ts` using native `fetch` (zero heavy SDK bloat):
* **`AI_PROVIDER=demo`** (Default): Instant deterministic coat & vaccine simulation—zero API cost, safe for public demos.
* **`AI_PROVIDER=gemini`**: Uses `gemini-2.5-flash` multimodal vision.
* **`AI_PROVIDER=openai`**: Uses `gpt-4o-mini` multimodal vision.
* **`AI_PROVIDER=anthropic`**: Uses `claude-3-5-haiku-latest` multimodal vision.

**Unit Economics at Scale:**
* 1 coat photo + 1 vaccine receipt + 4-language cut translation ≈ **1,500–2,500 input tokens + 400 output tokens**.
* Cost on Gemini Flash / GPT-4o-mini: **~$0.0005 to $0.003 per completed intake** (**~$0.50–$3.00 per 1,000 dogs!**).
* Against a **$49–$99/month** SaaS subscription per salon (averaging 150–400 grooms/month = <$1.20/mo AI COGS), gross software margin exceeds **97%**.

---

## 5. Production Deployment & Git SHA-256 Engineering Note

* **Live Production URL:** [https://groomshield.aokanalab.com](https://groomshield.aokanalab.com) (the old `coatshield.vercel.app` was retired on 2026-12-07, with no redirect).
* **Hosting (since 2026-12-07):** a Cloudflare Worker (`groomshield`) built with OpenNext (`@opennextjs/cloudflare`) and deployed from GitHub Actions (**Deploy (Cloudflare)**, `.github/workflows/deploy-cloudflare.yml`); plan `docs/plans/2026-12-07-cloudflare-workers.md`. Production data is in Supabase Postgres; on Workers the JSON demo store is memory only.
* **Serverless Storage (`src/server/repos/json/store.ts`), historical (Vercel):**
  - On Vercel's read-only `/var/task` Lambda filesystem, `store.ts` automatically writes to `/tmp/coatshield-store.json` with an in-memory fallback (`memoryFallback`) so demo submissions never throw `EROFS`.
  - **Next Step Before First Paying Salon:** Replace `store.ts` with **Supabase (Postgres + Storage)** free tier + Clerk/Supabase Auth so salon data persists permanently across serverless cold starts.
* **Why deploys run in GitHub Actions (Git SHA-256, Important Repo Note):**
  - `Yunkai-Xiao/coatshield` was initialized on GitHub with Git's newer **`extensions.objectformat=sha256`** hash format (`git rev-parse --show-object-format` → `sha256`).
  - As of late 2026, Vercel's GitHub webhook cloner only supports standard `sha1` Git repos (`Cloning failed: There was a permanent problem cloning the repo`), whereas deploying via **Vercel CLI (`npx vercel --prod`)** uploads source files directly and builds in ~26 seconds!
  - The same limit rules out Cloudflare's Git integration, but GitHub Actions clones the repository fine, so production is built and deployed there: GitHub → Actions → **Deploy (Cloudflare)** → Run workflow on `main` (see `README.md`, Deploys).
