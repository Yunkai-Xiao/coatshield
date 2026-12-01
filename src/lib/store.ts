// Demo storage, sandboxed per visitor.
//
// The default salon and the seed cards are constants and are never written to disk.
// The store file holds only per-visitor sandboxes (keyed by the `cs_demo_sid` cookie):
// each visitor's own intakes, their salon-policy overrides, and their patches to seed
// cards. A visitor's view = seed (with their patches) + their own intakes, so nothing a
// visitor does is visible to anyone else.
//
// Not guaranteed (acceptable for a demo; Phase 3 replaces this with a database):
// serverless instances each have their own /tmp, and a cold start wipes it.
import fs from "fs";
import path from "path";
import { IntakeRecord, IntakeStatus, SalonConfig } from "./types";
import { DEMO_SIGNATURES } from "./waiver-template";
import { DEMO_TTL_MS, parseDemoSid } from "@/server/demo-sid";
import type { SalonPolicyUpdate } from "@/shared/schemas/salon";

interface SeedPatch {
  status?: IntakeStatus;
  internalGroomerNote?: string;
  deleted?: true;
}

interface Sandbox {
  issuedAt: number;
  updatedAt: number;
  salon: SalonPolicyUpdate;
  intakes: IntakeRecord[];
  seedPatches: Record<string, SeedPatch>;
}

interface StoreData {
  version: 3;
  sandboxes: Record<string, Sandbox>;
}

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS ? "/tmp" : path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "coatshield-store-v3.json");
// The pre-sandbox store held every visitor's submissions in one shared file.
const LEGACY_STORE_FILE = path.join(DATA_DIR, "coatshield-store-v2.json");

// GET /api/intakes returns every card with its photo and signature. Each intake can be up to
// ~1.2 MB (BODY_LIMITS.intakeCreate), so 3 own cards plus the seed cards stay under Vercel's
// 4.5 MB function response limit.
const MAX_INTAKES_PER_SANDBOX = 3;
const MAX_SANDBOXES = 200;
const STORE_MAX_BYTES = 16_000_000;

// Held on globalThis so every route bundle in this process shares one copy
// (the fallback when the filesystem is read-only).
declare global {
  var __coatshieldStore: StoreData | undefined;
  var __coatshieldLegacyRemoved: boolean | undefined;
  // Set once a write fails: from then on the in-memory copy is newer than the file.
  var __coatshieldWriteFailed: boolean | undefined;
}

const DEFAULT_SALON: SalonConfig = {
  slug: "kumo-atelier",
  name: "Kumo Pet Atelier",
  city: "Cambie Village, Vancouver, BC",
  address: "3088 Cambie St, Vancouver, BC V5Z 2V9",
  phone: "(604) 555-0194",
  currency: "CAD",
  dematRatePer15Min: 20,
  cancellationHours: 48,
  noShowFeePercent: 100,
  seniorSurcharge: 25,
  threeStrikeMattingRule: true,
  languages: ["en", "zh", "ja", "ko"],
};

const SEED_INTAKES: IntakeRecord[] = [
  {
    id: "cs-101",
    salonSlug: "kumo-atelier",
    createdAt: "2026-11-30T09:15:00-08:00",
    status: "pending",
    clientLocale: "en",
    ownerName: "Claire Henderson",
    ownerPhone: "(604) 555-0142",
    ownerEmail: "claire.h@example.ca",
    preferredDate: "Sat, Dec 5 · 10:00 AM",
    petName: "Boba",
    petBreed: "Medium Goldendoodle",
    petWeightLbs: 38,
    petAgeYears: 3,
    weeksSinceLastGroom: 10,
    brushFrequency: "rarely",
    coatPhotoUrl: "/images/boba.jpg",
    assessment: {
      detectedBreed: "Medium Goldendoodle (Wavy-Curly Fleece Coat)",
      coatType: "curly",
      mattingRisk: "high",
      mattingZones: ["Behind ears", "Collar / friction chest", "Front legs & hocks"],
      estimatedMinutes: 165,
      extraDematMinutes: 45,
      estimatedPriceMinCAD: 175,
      estimatedPriceMaxCAD: 225,
      shaveDownWarningRequired: true,
      summary: {
        en: "Overgrown 10-week curly doodle coat with visible clumping around ears and lower legs. High likelihood of tight skin-level matting under the outer fluff; humane short clip (#7 or #5 blade) may be required.",
        zh: "10周未修剪的卷毛涂鸦犬，耳后与四肢已有明显结团。表层毛发下极可能存在贴皮死结，为避免疼痛可能需要人道剃短（5号或7号刀头）。",
        ja: "10週間経過したカール系ドゥードル。耳裏と四肢に絡まりが見られ、皮膚付近にフェルト状毛玉の可能性が高いです。負担軽減のため短め仕上げ（#5〜#7）が必要な場合があります。",
        ko: "10주 경과된 곱슬 골든두들 모질로 귀 뒤와 다리 쪽에 뭉침이 보입니다. 피부 밀착 엉킴 가능성이 높아 스트레스 방지를 위해 짧은 클리핑(#5~#7)이 필요할 수 있습니다.",
      },
      groomerActionNote: {
        en: "Allocate 2h 45m morning slot (10am). Perform comb-check with Claire at drop-off before starting; matting waiver already e-signed.",
        zh: "请预留上午 2小时45分钟时段（10点）。到店交接时与家长当面用排梳确认；开结与人道剃短协议已电子签署。",
        ja: "午前10時枠で2時間45分確保してください。お預かり時にコームチェックを実施（毛玉同意書は電子署名済み）。",
        ko: "오전 10시 타임 2시간 45분 배정 권장. 픽업 전 콤 체크로 길이 최종 확인 (엉킴 동의서 전자 서명 완료).",
      },
      providerUsed: "demo",
    },
    temperament: {
      isSenior: false,
      isAnxious: false,
      dryerSensitive: true,
      pawSensitive: false,
      reactiveToDogs: false,
      medicalNotes: "Friendly and wiggly; dislikes high-velocity dryer near face.",
    },
    styleSpec: {
      preset: "asian_teddy",
      bodyLength: "1/2 inch if possible (understands shorter clip if matted)",
      facePreference: "Soft teddy muzzle, clear eyes",
      earPreference: "Trimmed neat to leather if tangled",
      keepWhiskers: false,
      customNotes:
        "We'd love to keep him fluffy if possible, especially his face, but totally understand if his legs/ears need to go shorter after rainy hikes!",
      translatedNotes: {
        en: "Wants fluffy teddy face if possible, understands shorter clip on legs/ears if matted after rainy hikes.",
        zh: "家长希望尽可能保留蓬松泰迪熊脸，但如果雨季徒步后耳后和腿部打结严重，完全理解需要剪短。",
        ja: "できればお顔はふんわりテディ風を希望。雨天散歩による足・耳の毛玉があれば短め仕上げも了承済み。",
        ko: "가능하면 얼굴은 풍성한 테디 느낌을 원하나, 비 오는 날 산책 후 다리·귀 엉킴이 심하면 짧게 밀어도 괜찮다고 동의함.",
      },
    },
    vaccine: {
      status: "verified",
      clinicName: "Cambie Animal Hospital · Vancouver",
      rabiesExpiry: "2028-04-18",
      dhppExpiry: "2027-04-18",
      bordetellaExpiry: "2027-02-10",
      confidence: 0.98,
      providerUsed: "demo",
    },
    waiver: {
      signedByName: "Claire Henderson",
      signedAt: "2026-11-30T09:14:22-08:00",
      signatureDataUrl: DEMO_SIGNATURES.claire,
      acceptedMattingClause: true,
      acceptedSeniorClause: false,
      acceptedCancellationClause: true,
    },
  },
  {
    id: "cs-102",
    salonSlug: "kumo-atelier",
    createdAt: "2026-11-30T08:40:00-08:00",
    status: "approved",
    clientLocale: "zh",
    ownerName: "Vivian Lin (林女士)",
    ownerPhone: "(778) 555-0188",
    ownerEmail: "vivian.lin@example.ca",
    preferredDate: "Fri, Dec 4 · 1:30 PM",
    petName: "Mochi",
    petBreed: "Toy Poodle (Apricot)",
    petWeightLbs: 8,
    petAgeYears: 2,
    weeksSinceLastGroom: 5,
    brushFrequency: "daily",
    coatPhotoUrl: "/images/mochi.jpg",
    assessment: {
      detectedBreed: "Apricot Toy Poodle (Plush Curly Coat)",
      coatType: "curly",
      mattingRisk: "low",
      mattingZones: [],
      estimatedMinutes: 110,
      extraDematMinutes: 0,
      estimatedPriceMinCAD: 115,
      estimatedPriceMaxCAD: 130,
      shaveDownWarningRequired: false,
      summary: {
        en: "Well-maintained 5-week plush poodle coat brushed daily. Ideal canvas for full hand-scissored Asian Fusion teddy bear styling with zero dematting buffer needed.",
        zh: "日常坚持每天梳毛，5周毛况极佳、蓬松无结，非常适合纯手剪日韩泰迪熊精修造型，无需额外开结时间。",
        ja: "毎日ブラッシングされた良好なプードル被毛（5週経過）。毛玉なしのためオールシザーのアジアンフュージョン・テディ仕上げに最適です。",
        ko: "매일 빗질 관리가 잘 된 5주 경과 푸들 모질입니다. 엉킴이 없어 올가위 아시안 퓨전 테디베어 컷에 이상적입니다.",
      },
      groomerActionNote: {
        en: "Great fit for Japanese Master / Asian Fusion stylist (Kaori or Saki). Standard 110m slot.",
        zh: "推荐分配给日韩精修造型师（Kaori 或 Saki），标准 110 分钟时段即可。",
        ja: "アジアンフュージョン担当（KaoriまたはSaki）推奨。通常110分枠で対応可能。",
        ko: "아시안 퓨전 전문 스타일리스트(Kaori 또는 Saki) 배정 권장. 기본 110분 타임.",
      },
      providerUsed: "demo",
    },
    temperament: {
      isSenior: false,
      isAnxious: false,
      dryerSensitive: false,
      pawSensitive: false,
      reactiveToDogs: false,
      medicalNotes: "Very calm on table, loves warm bath and treats.",
    },
    styleSpec: {
      preset: "japanese_round",
      bodyLength: "Hand-scissored plush 3/4 inch",
      facePreference: "High round Japanese dome, donut muzzle",
      earPreference: "Fluffy bell-shaped ears blended into head",
      keepWhiskers: true,
      customNotes:
        "想要日式圆圆的小熊头，耳朵保留蓬松微卷的铃铛耳，四肢修成直筒喇叭腿，不要把嘴巴剃太尖，保留可爱圆润感。",
      translatedNotes: {
        en: "Requests Japanese round teddy head with fluffy bell-shaped ears and straight plush column legs; do NOT shave muzzle pointy—keep soft rounded cheeks.",
        zh: "想要日式圆圆的小熊头，耳朵保留蓬松微卷的铃铛耳，四肢修成直筒喇叭腿，不要把嘴巴剃太尖，保留可爱圆润感。",
        ja: "丸いジャパニーズ・テディヘッド希望。耳はふんわりベル型、脚はストレートブーツ風に。マズルは細くせず丸みを残してください。",
        ko: "둥근 일본식 테디베어 헤드와 풍성한 벨 모양 귀, 일자 통다리(부츠컷) 요청. 머즐을 뾰족하게 밀지 말고 둥글고 귀엽게 유지해 주세요.",
      },
    },
    vaccine: {
      status: "verified",
      clinicName: "Yaletown Pet Hospital · Vancouver",
      rabiesExpiry: "2028-09-12",
      dhppExpiry: "2027-09-12",
      bordetellaExpiry: "2027-05-01",
      confidence: 0.99,
      providerUsed: "demo",
    },
    waiver: {
      signedByName: "Vivian Lin",
      signedAt: "2026-11-30T08:38:10-08:00",
      signatureDataUrl: DEMO_SIGNATURES.vivian,
      acceptedMattingClause: true,
      acceptedSeniorClause: false,
      acceptedCancellationClause: true,
    },
  },
  {
    id: "cs-103",
    salonSlug: "kumo-atelier",
    createdAt: "2026-11-29T19:22:00-08:00",
    status: "quiet_slot",
    clientLocale: "ko",
    ownerName: "Minji Park (박민지)",
    ownerPhone: "(604) 555-0177",
    ownerEmail: "minji.park@example.ca",
    preferredDate: "Thu, Dec 3 · 9:00 AM (Quiet Open)",
    petName: "Yuzu",
    petBreed: "Senior Maltese",
    petWeightLbs: 9,
    petAgeYears: 12,
    weeksSinceLastGroom: 6,
    brushFrequency: "weekly",
    coatPhotoUrl: "/images/yuzu.jpg",
    assessment: {
      detectedBreed: "Senior White Maltese (Fine Silky Coat)",
      coatType: "long_silky",
      mattingRisk: "moderate",
      mattingZones: ["Armpits / harness area", "Under chin"],
      estimatedMinutes: 105,
      extraDematMinutes: 15,
      estimatedPriceMinCAD: 115,
      estimatedPriceMaxCAD: 140,
      shaveDownWarningRequired: false,
      summary: {
        en: "12-year-old senior Maltese with fine silky hair and mild harness tangles. Prioritize low-noise drying, orthopedic table mat, and short standing intervals.",
        zh: "12岁高龄马尔济斯，丝质细软毛，腋下胸背带摩擦处轻度缠结。需优先安排低噪吹风、防滑软垫及分段休息。",
        ja: "12歳のシニア・マルチーズ。ハーネス摩擦部（脇）に軽度の絡まりあり。低騒音ドライヤー・休憩を挟んだ優しい施術を優先してください。",
        ko: "12세 노령 말티즈로 하네스 마찰 부위(겨드랑이)에 가벼운 엉킴이 있습니다. 저소음 드라이어와 휴식을 병행한 편안한 케어를 우선해 주세요.",
      },
      groomerActionNote: {
        en: "Assign 9:00 AM first quiet 1-on-1 slot. Senior comfort waiver signed; +$25 senior care buffer applies.",
        zh: "建议安排早9:00首个安静一对一时段。老年犬舒适优先协议已签；含 $25 老年关怀加时。",
        ja: "朝9:00の静かな1対1枠を推奨。シニア犬同意書署名済み（+$25 シニアケア加算）。",
        ko: "오전 9:00 첫 1:1 조용한 타임 배정 권장. 노령견 안전 동의서 서명 완료 (+$25 시니어 케어).",
      },
      providerUsed: "demo",
    },
    temperament: {
      isSenior: true,
      isAnxious: true,
      dryerSensitive: true,
      pawSensitive: true,
      reactiveToDogs: false,
      medicalNotes: "Mild hind-leg arthritis; needs support sling or seated breaks. Sensitive to loud barking.",
    },
    styleSpec: {
      preset: "comfort_short",
      bodyLength: "Short comfortable 1/4 inch (#4F blade)",
      facePreference: "Neat clean eyes & soft short beard",
      earPreference: "Short tidy rounded ears",
      keepWhiskers: false,
      customNotes:
        "나이가 많고 뒷다리가 약해서 오래 서 있기 힘들어해요. 드라이어 소리를 무서워하니 약풍으로 부탁드리고, 예쁜 것보다 편하고 짧게 관리해 주세요.",
      translatedNotes: {
        en: "Senior with weak hind legs—cannot stand long. Afraid of loud dryers, please use low airflow; prioritize short comfort trim over cosmetic perfection.",
        zh: "狗狗年纪大后腿较弱，不能久站。害怕大声吹水机请用轻柔弱风，以舒适短剪为主，不追求造型完美。",
        ja: "高齢で後ろ足が弱く長時間の起立が負担です。ドライヤー音が苦手なため弱風希望。見た目より快適さ重視の短めカットをお願いします。",
        ko: "나이가 많고 뒷다리가 약해서 오래 서 있기 힘들어해요. 드라이어 소리를 무서워하니 약풍으로 부탁드리고, 편하고 짧게 관리해 주세요.",
      },
    },
    vaccine: {
      status: "expiring_soon",
      clinicName: "Oakridge Veterinary Clinic · Vancouver",
      rabiesExpiry: "2026-12-20",
      dhppExpiry: "2027-06-15",
      bordetellaExpiry: "2027-01-30",
      confidence: 0.96,
      providerUsed: "demo",
    },
    waiver: {
      signedByName: "Minji Park",
      signedAt: "2026-11-29T19:21:05-08:00",
      signatureDataUrl: DEMO_SIGNATURES.minji,
      acceptedMattingClause: true,
      acceptedSeniorClause: true,
      acceptedCancellationClause: true,
    },
  },
];

function emptyStore(): StoreData {
  return { version: 3, sandboxes: {} };
}

function isStoreData(value: unknown): value is StoreData {
  if (!value || typeof value !== "object") return false;
  const v = value as { version?: unknown; sandboxes?: unknown };
  return (
    v.version === 3 &&
    typeof v.sandboxes === "object" &&
    v.sandboxes !== null &&
    !Array.isArray(v.sandboxes)
  );
}

function removeLegacyStore(): void {
  if (globalThis.__coatshieldLegacyRemoved) return;
  globalThis.__coatshieldLegacyRemoved = true;
  try {
    fs.rmSync(LEGACY_STORE_FILE, { force: true });
  } catch {
    // Read-only filesystem: nothing to remove.
  }
}

function writeFile(data: StoreData, serialized = JSON.stringify(data)): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmp, serialized, "utf-8");
    fs.renameSync(tmp, STORE_FILE);
    globalThis.__coatshieldWriteFailed = false;
  } catch {
    // Read-only or failing filesystem: the globalThis copy is authoritative until a write succeeds.
    globalThis.__coatshieldWriteFailed = true;
  }
}

/** Loads the store and drops sandboxes whose 24-hour life is over. */
function load(): StoreData {
  removeLegacyStore();
  let data: StoreData;
  if (globalThis.__coatshieldWriteFailed && globalThis.__coatshieldStore) {
    // The file is older than what this process already acknowledged to visitors.
    data = globalThis.__coatshieldStore;
  } else {
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(STORE_FILE, "utf-8"));
      data = isStoreData(parsed) ? parsed : emptyStore();
    } catch {
      data = globalThis.__coatshieldStore ?? emptyStore();
    }
  }

  const now = Date.now();
  let expired = false;
  for (const [sid, sandbox] of Object.entries(data.sandboxes)) {
    if (sandbox.issuedAt + DEMO_TTL_MS <= now) {
      delete data.sandboxes[sid];
      expired = true;
    }
  }
  globalThis.__coatshieldStore = data;
  if (expired) writeFile(data);
  return data;
}

/** Evicts the least recently updated other sandboxes when over the bounds, then persists. */
function save(data: StoreData, currentSid: string): void {
  // Size is measured in UTF-8 bytes (zh/ja/ko text is up to 3 bytes per character).
  let serialized = JSON.stringify(data);
  while (
    Object.keys(data.sandboxes).length > MAX_SANDBOXES ||
    Buffer.byteLength(serialized, "utf8") > STORE_MAX_BYTES
  ) {
    let oldest: string | null = null;
    for (const [sid, sandbox] of Object.entries(data.sandboxes)) {
      if (sid === currentSid) continue;
      if (oldest === null || sandbox.updatedAt < data.sandboxes[oldest].updatedAt) oldest = sid;
    }
    if (oldest === null) break;
    delete data.sandboxes[oldest];
    serialized = JSON.stringify(data);
  }

  globalThis.__coatshieldStore = data;
  writeFile(data, serialized);
}

function getSandbox(data: StoreData, sid: string | null): Sandbox | undefined {
  return sid ? data.sandboxes[sid] : undefined;
}

function createSandbox(data: StoreData, sid: string): Sandbox {
  const existing = data.sandboxes[sid];
  if (existing) return existing;
  const now = Date.now();
  const sandbox: Sandbox = {
    issuedAt: parseDemoSid(sid, now)?.issuedAt ?? now,
    updatedAt: now,
    salon: {},
    intakes: [],
    seedPatches: {},
  };
  data.sandboxes[sid] = sandbox;
  return sandbox;
}

function definedOnly<T extends object>(patch: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined)
  ) as Partial<T>;
}

function viewIntakes(sandbox: Sandbox | undefined): IntakeRecord[] {
  const seeds = SEED_INTAKES.filter((seed) => !sandbox?.seedPatches[seed.id]?.deleted).map(
    (seed) => {
      const patch = sandbox?.seedPatches[seed.id];
      if (!patch) return { ...seed };
      const { status, internalGroomerNote } = patch;
      return { ...seed, ...definedOnly({ status, internalGroomerNote }) };
    }
  );
  const own = (sandbox?.intakes ?? []).map((intake) => ({ ...intake }));
  return [...seeds, ...own].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/** The default salon plus this visitor's own policy overrides. */
export function getSalonConfig(sid: string | null): SalonConfig {
  const sandbox = getSandbox(load(), sid);
  return { ...DEFAULT_SALON, ...definedOnly(sandbox?.salon ?? {}) };
}

/** Stores policy overrides in this visitor's sandbox only. */
export function updateSalonPolicy(sid: string, patch: SalonPolicyUpdate): SalonConfig {
  const data = load();
  const sandbox = createSandbox(data, sid);
  const round2 = (n: number | undefined) => (n === undefined ? undefined : Math.round(n * 100) / 100);
  const round0 = (n: number | undefined) => (n === undefined ? undefined : Math.round(n));
  sandbox.salon = {
    ...sandbox.salon,
    ...definedOnly({
      ...patch,
      dematRatePer15Min: round2(patch.dematRatePer15Min),
      seniorSurcharge: round2(patch.seniorSurcharge),
      cancellationHours: round0(patch.cancellationHours),
      noShowFeePercent: round0(patch.noShowFeePercent),
    }),
  };
  sandbox.updatedAt = Date.now();
  save(data, sid);
  return { ...DEFAULT_SALON, ...definedOnly(sandbox.salon) };
}

/** Seed cards (with this visitor's patches, minus their deletions) plus their own intakes. */
export function listIntakes(sid: string | null): IntakeRecord[] {
  return viewIntakes(getSandbox(load(), sid));
}

export function isKnownIntakeId(sid: string | null, id: string): boolean {
  return listIntakes(sid).some((intake) => intake.id === id);
}

export function addIntake(sid: string, record: IntakeRecord): IntakeRecord {
  const data = load();
  const sandbox = createSandbox(data, sid);
  sandbox.intakes = [record, ...sandbox.intakes].slice(0, MAX_INTAKES_PER_SANDBOX);
  sandbox.updatedAt = Date.now();
  save(data, sid);
  return record;
}

export function updateIntake(
  sid: string,
  id: string,
  patch: { status?: IntakeStatus; internalGroomerNote?: string }
): IntakeRecord | null {
  const data = load();
  const changes = definedOnly(patch);
  const existing = getSandbox(data, sid);

  const ownIndex = existing?.intakes.findIndex((intake) => intake.id === id) ?? -1;
  const isVisibleSeed =
    SEED_INTAKES.some((seed) => seed.id === id) && !existing?.seedPatches[id]?.deleted;
  if (ownIndex === -1 && !isVisibleSeed) return null;

  const sandbox = createSandbox(data, sid);
  if (ownIndex !== -1) {
    sandbox.intakes[ownIndex] = { ...sandbox.intakes[ownIndex], ...changes };
  } else {
    sandbox.seedPatches[id] = { ...sandbox.seedPatches[id], ...changes };
  }
  sandbox.updatedAt = Date.now();
  save(data, sid);
  return viewIntakes(sandbox).find((intake) => intake.id === id) ?? null;
}

export function deleteIntake(sid: string, id: string): boolean {
  const data = load();
  const existing = getSandbox(data, sid);

  const ownIndex = existing?.intakes.findIndex((intake) => intake.id === id) ?? -1;
  const isVisibleSeed =
    SEED_INTAKES.some((seed) => seed.id === id) && !existing?.seedPatches[id]?.deleted;
  if (ownIndex === -1 && !isVisibleSeed) return false;

  const sandbox = createSandbox(data, sid);
  if (ownIndex !== -1) {
    sandbox.intakes.splice(ownIndex, 1);
  } else {
    sandbox.seedPatches[id] = { deleted: true };
  }
  sandbox.updatedAt = Date.now();
  save(data, sid);
  return true;
}
