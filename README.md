# CoatShield — Pre-Groom Intake & Matting Shield

A full-stack Next.js MVP built for boutique and Asian Fusion pet grooming salons across North America (EN · 中文 · 日本語 · 한국어).

## Features

1. **60-Second Pet Owner Intake Link (`/intake/[slug]`)**
   - Upload a coat photo (or test with realistic demo dogs) to get an AI matting risk score, dematting time buffer, transparent CAD/USD price range, and Humane Shave-Down Advisory.
   - Asian Fusion / Japanese Master / Comfort cut specifications + temperament & quiet 1-on-1 slot triage.
   - Vet vaccine receipt photo OCR extracting Rabies, DHPP, and Bordetella expiry dates.
   - Tailored Matting, Senior & Cancellation Waiver with live touch/mouse e-signature pad.
2. **Groomer Prep Desk (`/dashboard`)**
   - Live incoming Prep Card queue persisted in `data/store.json`.
   - One-click **4-Language Stylist Translator** (`EN / 中文 / 日本語 / 한국어`) so English, Chinese, Japanese, and Korean stylists read client requests accurately.
   - Slot approval, quiet 1-on-1 assignment, pre-groom call flags, customizable salon policies, and scannable QR code generator.
3. **Free Viral Lead-Magnet Tool (`/waiver-generator`)**
   - 4-language Dog Grooming Matting, Senior & Cancellation Policy Generator with instant copy and Print/PDF export.

## Switching From Demo Mode to Live Vision AI

CoatShield works out of the box in **Demo Mode** (`AI_PROVIDER=demo`). To enable live multimodal vision analysis, copy `.env.example` to `.env.local` and configure any of the three supported providers:

```bash
cp .env.example .env.local
```

- **Google Gemini**: `AI_PROVIDER=gemini` + `GEMINI_API_KEY=...`
- **OpenAI**: `AI_PROVIDER=openai` + `OPENAI_API_KEY=...`
- **Anthropic Claude**: `AI_PROVIDER=anthropic` + `ANTHROPIC_API_KEY=...`

## Running Locally

```bash
npm install
npm run dev
```
