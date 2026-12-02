import "server-only";
import {
  AIProviderMode,
  CoatAssessment,
  Locale,
  LocalizedText,
  MattingRisk,
  VaccineRecord,
} from "@/lib/types";
import { CoatAssessmentCoreSchema, VaccineModelOutputSchema } from "@/shared/schemas/ai";
import { LocalizedTextSchema } from "@/shared/schemas/common";
import { normalizeVaccine } from "@/shared/schemas/intake";
import { serverEnv } from "@/server/config/env";
import { ProviderHttpError } from "@/server/errors";
import { errorFields, logEvent } from "@/server/log";
import type { AiPort, AnalyzeCoatInput, DetectBreedLLMResult } from "./types";

export function getActiveProvider(): AIProviderMode {
  const configured = serverEnv.aiProvider();
  if (configured === "gemini" && serverEnv.aiKey("gemini")) return "gemini";
  if (configured === "openai" && serverEnv.aiKey("openai")) return "openai";
  if (configured === "anthropic" && serverEnv.aiKey("anthropic"))
    return "anthropic";
  return "demo";
}

function parseDataUrl(dataUrl?: string): { mimeType: string; base64: string } | null {
  if (!dataUrl || !dataUrl.startsWith("data:")) return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function extractJsonObject<T>(rawText: string): T | null {
  try {
    return JSON.parse(rawText) as T;
  } catch {
    const start = rawText.indexOf("{");
    const end = rawText.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(rawText.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callVisionLLM<T>(
  prompt: string,
  imageDataUrl?: string
): Promise<{ data: T | null; provider: AIProviderMode }> {
  const provider = getActiveProvider();
  if (provider === "demo") {
    return { data: null, provider: "demo" };
  }

  const parsedImg = parseDataUrl(imageDataUrl);

  try {
    const geminiKey = serverEnv.aiKey("gemini");
    if (provider === "gemini" && geminiKey) {
      const model = serverEnv.aiModel("gemini");
      const parts: Array<Record<string, unknown>> = [{ text: prompt }];
      if (parsedImg) {
        parts.push({
          inline_data: {
            mime_type: parsedImg.mimeType,
            data: parsedImg.base64,
          },
        });
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );
      if (!res.ok) throw new ProviderHttpError("gemini", res.status);
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return { data: extractJsonObject<T>(text), provider: "gemini" };
    }

    const openaiKey = serverEnv.aiKey("openai");
    if (provider === "openai" && openaiKey) {
      const model = serverEnv.aiModel("openai");
      const content: Array<Record<string, unknown>> = [
        { type: "text", text: prompt },
      ];
      if (parsedImg && imageDataUrl) {
        content.push({
          type: "image_url",
          image_url: { url: imageDataUrl },
        });
      }
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content }],
        }),
      });
      if (!res.ok) throw new ProviderHttpError("openai", res.status);
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content || "";
      return { data: extractJsonObject<T>(text), provider: "openai" };
    }

    const anthropicKey = serverEnv.aiKey("anthropic");
    if (provider === "anthropic" && anthropicKey) {
      const model = serverEnv.aiModel("anthropic");
      const content: Array<Record<string, unknown>> = [];
      if (parsedImg) {
        content.push({
          type: "image",
          source: {
            type: "base64",
            media_type: parsedImg.mimeType,
            data: parsedImg.base64,
          },
        });
      }
      content.push({ type: "text", text: prompt });
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": anthropicKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          messages: [{ role: "user", content }],
        }),
      });
      if (!res.ok) throw new ProviderHttpError("anthropic", res.status);
      const json = await res.json();
      const text = json?.content?.[0]?.text || "";
      return { data: extractJsonObject<T>(text), provider: "anthropic" };
    }
  } catch (err) {
    // Never the message: a parse or header error can quote the provider's response or a key.
    logEvent("warn", "ai.provider_failed", {
      provider,
      ...errorFields(err),
      ...(err instanceof ProviderHttpError ? { status: err.status } : {}),
    });
  }

  return { data: null, provider: "demo" };
}

export async function analyzeCoatPhoto(
  input: AnalyzeCoatInput
): Promise<CoatAssessment> {
  const dematRate = input.dematRatePer15Min ?? 20;

  const prompt = `You are a master Japanese/Asian Fusion pet grooming triage specialist in Vancouver, BC.
Analyze the dog photo (if provided) and metadata:
- Breed: ${input.breed || "Unknown"}
- Weight: ${input.weightLbs} lbs
- Age: ${input.ageYears} years
- Weeks since last groom: ${input.weeksSinceLastGroom}
- Brushing frequency: ${input.brushFrequency}
- Salon dematting rate: $${dematRate} CAD per 15 min

Return ONLY strict JSON matching:
{
  "detectedBreed": "string",
  "coatType": "curly" | "long_silky" | "double_coat" | "short_smooth" | "wire",
  "mattingRisk": "low" | "moderate" | "high",
  "mattingZones": ["string"],
  "estimatedMinutes": number,
  "extraDematMinutes": number,
  "estimatedPriceMinCAD": number,
  "estimatedPriceMaxCAD": number,
  "shaveDownWarningRequired": boolean,
  "summary": { "en": "string", "zh": "string", "ja": "string", "ko": "string" },
  "groomerActionNote": { "en": "string", "zh": "string", "ja": "string", "ko": "string" }
}`;

  const llmRes = await callVisionLLM<Omit<CoatAssessment, "providerUsed">>(
    prompt,
    input.imageDataUrl
  );
  // Model output is untrusted: use it only if it matches the schema, else fall back to the heuristic.
  const parsedAssessment = CoatAssessmentCoreSchema.safeParse(llmRes.data);
  if (parsedAssessment.success) {
    return { ...parsedAssessment.data, providerUsed: llmRes.provider };
  }

  // Deterministic, realistic boutique Vancouver heuristic Demo Mode
  const breedLower = (input.breed || "mixed breed").toLowerCase();
  const isCurly =
    /doodle|poodle|bichon|poo|water dog|lagotto|puli/.test(breedLower);
  const isDouble =
    /husky|malamute|samoyed|pom|spitz|shiba|corgi|golden|shepherd|chow|akita/.test(
      breedLower
    );
  const isLong =
    /maltese|shih|yorkie|lhasa|havanese|cavalier|spaniel|papillon|ragdoll|persian/.test(
      breedLower
    );
  const isShort =
    /french|pug|beagle|chihuahua|boston|boxer|labrador|dachshund/.test(
      breedLower
    );

  const coatType: CoatAssessment["coatType"] = isCurly
    ? "curly"
    : isDouble
      ? "double_coat"
      : isLong
        ? "long_silky"
        : isShort
          ? "short_smooth"
          : "curly";

  let riskScore = 0;
  if (isCurly) riskScore += 2;
  if (isLong || isDouble) riskScore += 1;
  if (input.weeksSinceLastGroom >= 8) riskScore += 2;
  else if (input.weeksSinceLastGroom >= 6) riskScore += 1;
  if (input.brushFrequency === "rarely") riskScore += 2;
  else if (input.brushFrequency === "weekly") riskScore += 1;
  if (isShort) riskScore = 0;

  const mattingRisk: MattingRisk =
    riskScore >= 4 ? "high" : riskScore >= 2 ? "moderate" : "low";

  const basePrice =
    input.weightLbs <= 15
      ? 105
      : input.weightLbs <= 30
        ? 125
        : input.weightLbs <= 55
          ? 150
          : 185;
  const coatPremium = isCurly || isDouble ? 15 : 0;
  const extraDematMinutes =
    mattingRisk === "high" ? 45 : mattingRisk === "moderate" ? 15 : 0;
  const dematCost = Math.round((extraDematMinutes / 15) * dematRate);
  const baseMinutes =
    input.weightLbs <= 15 ? 95 : input.weightLbs <= 35 ? 120 : 150;

  const estimatedPriceMinCAD = basePrice + coatPremium + (mattingRisk === "high" ? 20 : 0);
  const estimatedPriceMaxCAD = estimatedPriceMinCAD + 25 + dematCost;
  const shaveDownWarningRequired = mattingRisk === "high";

  const mattingZones =
    mattingRisk === "high"
      ? ["Behind ears", "Collar & chest friction", "Lower legs & belly"]
      : mattingRisk === "moderate"
        ? ["Behind ears", "Harness / armpit friction"]
        : [];

  const breedLabel = input.breed.trim() || "Boutique Companion Dog";

  const summary: LocalizedText =
    mattingRisk === "high"
      ? {
          en: `${breedLabel} (${input.weightLbs} lbs, ${input.weeksSinceLastGroom} wks since last groom) shows high matting risk in friction zones. Allow +${extraDematMinutes} min buffer; humane shorter clip may be advised at drop-off.`,
          zh: `${breedLabel}（${input.weightLbs} 磅，距上次美容 ${input.weeksSinceLastGroom} 周）摩擦部位存在高打结/板结风险。建议预留 +${extraDematMinutes} 分钟，到店后可能需与家长确认人道剃短方案。`,
          ja: `${breedLabel}（${input.weightLbs} lbs・前回から${input.weeksSinceLastGroom}週）は摩擦部位に重度の毛玉リスクがあります。+${extraDematMinutes}分の余裕を確保し、負担軽減の短め仕上げをご案内ください。`,
          ko: `${breedLabel}(${input.weightLbs} lbs, 마지막 미용 ${input.weeksSinceLastGroom}주 경과) 마찰 부위의 심한 엉킴 위험이 높습니다. +${extraDematMinutes}분 여유 시간 확보 및 짧은 클리핑 사전 안내가 필요합니다.`,
        }
      : mattingRisk === "moderate"
        ? {
            en: `${breedLabel} (${input.weightLbs} lbs) shows light-to-moderate tangling likely behind ears or harness lines. +${extraDematMinutes} min gentle detangling buffer recommended.`,
            zh: `${breedLabel}（${input.weightLbs} 磅）耳后及胸背带摩擦区可能有轻中度缠结，建议预留 +${extraDematMinutes} 分钟温和开结时间。`,
            ja: `${breedLabel}（${input.weightLbs} lbs）は耳裏やハーネス付近に軽〜中度の絡まりが見込まれます。+${extraDematMinutes}分の優しいブラッシング枠を推奨します。`,
            ko: `${breedLabel}(${input.weightLbs} lbs) 귀 뒤와 하네스 부위에 가벼운~중간 엉킴이 예상됩니다. +${extraDematMinutes}분 엉킴 케어 시간을 권장합니다.`,
          }
        : {
            en: `${breedLabel} (${input.weightLbs} lbs) appears well-maintained with low matting risk. Ready for precision scissoring or Asian Fusion styling in a standard slot.`,
            zh: `${breedLabel}（${input.weightLbs} 磅）日常打理良好、打结风险低，适合标准时段进行精致手剪或日韩造型。`,
            ja: `${breedLabel}（${input.weightLbs} lbs）は被毛状態が良好で毛玉リスクが低く、通常枠で繊細なシザー仕上げに対応可能です。`,
            ko: `${breedLabel}(${input.weightLbs} lbs) 모질 관리가 양호하고 엉킴 위험이 낮아 기본 타임으로 정교한 가위컷 진행이 가능합니다.`,
          };

  const groomerActionNote: LocalizedText =
    mattingRisk === "high"
      ? {
          en: "Perform 60-second comb check with owner at lobby check-in before starting clippers. Matting waiver signed.",
          zh: "建议在进店交接时当面用排梳检查1分钟并确认留毛长度；电子开结协议已留档。",
          ja: "お預かり時にフロントでコームチェックを実施し、仕上がり長さを最終合意してください。",
          ko: "체크인 시 보호자 앞에서 1분 콤 체크 후 길이를 최종 합의하세요. 전자 동의서 서명 완료.",
        }
      : input.ageYears >= 9
        ? {
            en: "Senior pet: schedule calm 1-on-1 slot with cushioned table mat and seated breaks.",
            zh: "老年宠物：建议安排安静一对一时段，准备防滑软垫并分段休息。",
            ja: "シニア犬：静かな1対1枠とクッションマット、こまめな休憩を確保してください。",
            ko: "노령견: 조용한 1:1 타임과 쿠션 매트, 짧은 휴식을 배정해 주세요.",
          }
        : {
            en: "Standard 1-on-1 boutique slot. Confirm ear & muzzle roundness preference at drop-off.",
            zh: "标准一对一精品时段即可，到店快速核对耳部与嘴部圆润度偏好。",
            ja: "通常の1対1枠で問題ありません。お耳・マズルの丸み好みをお預かり時にご確認ください。",
            ko: "기본 1:1 타임 배정 가능. 체크인 시 귀와 머즐 둥근 정도만 가볍게 확인하세요.",
          };

  return {
    detectedBreed: breedLabel,
    coatType,
    mattingRisk,
    mattingZones,
    estimatedMinutes: baseMinutes + extraDematMinutes,
    extraDematMinutes,
    estimatedPriceMinCAD,
    estimatedPriceMaxCAD,
    shaveDownWarningRequired,
    summary,
    groomerActionNote,
    providerUsed: "demo",
  };
}

/** The labelled sample record ("Use sample receipt", and every check in demo mode). */
const SAMPLE_VACCINE_RECORD: VaccineRecord = {
  status: "verified",
  clinicName: "Vancouver Westside Veterinary Clinic · BC",
  rabiesExpiry: "2028-06-15",
  dhppExpiry: "2027-06-15",
  bordetellaExpiry: "2027-03-22",
  confidence: 0.97,
  providerUsed: "demo",
};

export async function verifyVaccineReceipt(
  imageDataUrl?: string
): Promise<VaccineRecord> {
  // No document means the sample was requested: never ask a live model to "read" nothing.
  if (!imageDataUrl || getActiveProvider() === "demo") {
    return { ...SAMPLE_VACCINE_RECORD };
  }

  const prompt = `You are a veterinary vaccination certificate OCR engine for a Canadian/US pet grooming salon.
Extract the clinic name and expiry dates (YYYY-MM-DD) for Rabies, DHPP/DA2PP, and Bordetella from the uploaded document.
Return ONLY strict JSON:
{
  "status": "verified" | "expiring_soon" | "missing",
  "clinicName": "string",
  "rabiesExpiry": "YYYY-MM-DD",
  "dhppExpiry": "YYYY-MM-DD",
  "bordetellaExpiry": "YYYY-MM-DD",
  "confidence": 0.0 to 1.0
}`;

  const llmRes = await callVisionLLM<Omit<VaccineRecord, "providerUsed">>(
    prompt,
    imageDataUrl
  );
  // Model output is untrusted: validate it, then derive the status from the dates.
  const parsedVaccine = VaccineModelOutputSchema.safeParse(llmRes.data);
  if (parsedVaccine.success) {
    return normalizeVaccine(parsedVaccine.data, llmRes.provider, new Date());
  }

  // A live provider that could not read the document must not produce a sample record that
  // could later pass for a real one: report it as missing instead.
  return normalizeVaccine(undefined, getActiveProvider(), new Date());
}

export async function translateCustomNotes(
  text: string,
  sourceLocale: Locale
): Promise<LocalizedText> {
  const clean = text.trim();
  if (!clean) {
    return {
      en: "No additional custom notes provided.",
      zh: "无额外备注。",
      ja: "追加のご要望はありません。",
      ko: "추가 요청 사항 없음.",
    };
  }

  const prompt = `Translate this pet grooming haircut & handling note accurately into English (en), Simplified Chinese (zh), Japanese (ja), and Korean (ko), preserving exact grooming terminology (teddy bear trim, hand scissoring, blade numbers, whiskers, ears, dematting).
Source note (${sourceLocale}): "${clean}"
Return ONLY strict JSON: { "en": "...", "zh": "...", "ja": "...", "ko": "..." }`;

  const llmRes = await callVisionLLM<LocalizedText>(prompt);
  // Untrusted model output: four non-empty strings, or the fallback below.
  const parsedNotes = LocalizedTextSchema.safeParse(llmRes.data);
  if (parsedNotes.success) {
    return parsedNotes.data;
  }

  // Clean demo fallback preserving original text clearly across locales
  return {
    en: sourceLocale === "en" ? clean : `[Client Note (${sourceLocale.toUpperCase()})] ${clean} — (Connect Gemini/OpenAI/Claude key in .env.local for instant neural translation)`,
    zh: sourceLocale === "zh" ? clean : `[宠主原话 (${sourceLocale.toUpperCase()})] ${clean} —（配置 API Key 后可自动神经翻译）`,
    ja: sourceLocale === "ja" ? clean : `[お客様メモ (${sourceLocale.toUpperCase()})] ${clean} —（APIキー設定で自動翻訳）`,
    ko: sourceLocale === "ko" ? clean : `[보호자 메모 (${sourceLocale.toUpperCase()})] ${clean} — (API 키 연결 시 자동 번역)`,
  };
}

export async function detectBreedWithLLM(
  imageDataUrl: string,
  allowedBreedIds: string[]
): Promise<DetectBreedLLMResult> {
  const provider = getActiveProvider();
  if (provider === "demo") {
    return { providerUsed: "demo", petFound: false };
  }

  const prompt = `Inspect this pet photo carefully (note background room/furniture scale if the pet is small vs large).
Identify whether a dog or cat is visible, and pick the closest matching breed IDs from this exact list:
${allowedBreedIds.join(", ")}

Return ONLY strict JSON:
{
  "petFound": boolean,
  "primaryBreedId": "one ID from list",
  "candidateBreedIds": ["up to 3 closest IDs from list starting with primaryBreedId"],
  "estimatedWeightLbs": number,
  "confidence": 0.0 to 1.0
}`;

  const llmRes = await callVisionLLM<{
    petFound: boolean;
    primaryBreedId: string;
    candidateBreedIds: string[];
    estimatedWeightLbs?: number;
    confidence?: number;
  }>(prompt, imageDataUrl);

  if (
    llmRes.data &&
    typeof llmRes.data.petFound === "boolean" &&
    llmRes.data.primaryBreedId &&
    allowedBreedIds.includes(llmRes.data.primaryBreedId)
  ) {
    const validCandidates = (llmRes.data.candidateBreedIds || [])
      .filter((id) => allowedBreedIds.includes(id))
      .slice(0, 3);
    if (!validCandidates.includes(llmRes.data.primaryBreedId)) {
      validCandidates.unshift(llmRes.data.primaryBreedId);
    }
    return {
      providerUsed: llmRes.provider,
      petFound: llmRes.data.petFound,
      primaryBreedId: llmRes.data.primaryBreedId,
      candidateBreedIds: validCandidates.slice(0, 3),
      estimatedWeightLbs: llmRes.data.estimatedWeightLbs,
      // Passed on only when the model gave a value in range; never a made-up default.
      confidence:
        typeof llmRes.data.confidence === "number" && llmRes.data.confidence >= 0 && llmRes.data.confidence <= 1
          ? llmRes.data.confidence
          : undefined,
    };
  }

  return { providerUsed: "demo", petFound: false };
}

/** The live provider (demo mode when no key is configured), as the services' AI port. */
export const liveAi: AiPort = {
  activeProvider: getActiveProvider,
  analyzeCoat: analyzeCoatPhoto,
  verifyVaccine: verifyVaccineReceipt,
  translateNotes: translateCustomNotes,
  detectBreed: detectBreedWithLLM,
};
