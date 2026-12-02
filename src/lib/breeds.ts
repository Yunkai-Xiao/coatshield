import { Locale } from "./types";

export interface BreedOption {
  id: string;
  defaultWeightLbs: number;
  coatGroup: "curly" | "long_silky" | "double_coat" | "short_smooth" | "wire";
  popular?: boolean;
  label: Record<Locale, string>;
}

export const BREED_OPTIONS: BreedOption[] = [
  {
    id: "goldendoodle",
    defaultWeightLbs: 38,
    coatGroup: "curly",
    popular: true,
    label: {
      en: "Goldendoodle",
      zh: "金毛涂鸦犬 (Goldendoodle)",
      ja: "ゴールデンドゥードル",
      ko: "골든두들",
    },
  },
  {
    id: "toy_poodle",
    defaultWeightLbs: 8,
    coatGroup: "curly",
    popular: true,
    label: {
      en: "Toy / Mini Poodle",
      zh: "玩具/迷你贵宾犬 (泰迪)",
      ja: "トイ・ミニチュアプードル",
      ko: "토이 / 미니어처 푸들",
    },
  },
  {
    id: "bichon_frise",
    defaultWeightLbs: 13,
    coatGroup: "curly",
    popular: true,
    label: {
      en: "Bichon Frise",
      zh: "比熊犬 (Bichon Frise)",
      ja: "ビションフリーゼ",
      ko: "비숑 프리제",
    },
  },
  {
    id: "maltese",
    defaultWeightLbs: 8,
    coatGroup: "long_silky",
    popular: true,
    label: {
      en: "Maltese",
      zh: "马尔济斯犬 (Maltese)",
      ja: "マルチーズ",
      ko: "말티즈",
    },
  },
  {
    id: "japanese_spitz",
    defaultWeightLbs: 16,
    coatGroup: "double_coat",
    popular: true,
    label: {
      en: "Japanese Spitz / American Eskimo",
      zh: "日本尖嘴犬 / 银狐犬 / 爱斯基摩犬",
      ja: "日本スピッツ / アメリカンエスキモー",
      ko: "재패니즈 스피츠 / 아메리칸 에스키모",
    },
  },
  {
    id: "pomeranian",
    defaultWeightLbs: 7,
    coatGroup: "double_coat",
    popular: true,
    label: {
      en: "Pomeranian",
      zh: "博美犬 (Pomeranian)",
      ja: "ポメラニアン",
      ko: "포메라니안",
    },
  },
  {
    id: "maltipoo",
    defaultWeightLbs: 11,
    coatGroup: "curly",
    popular: true,
    label: {
      en: "Maltipoo / Cavapoo",
      zh: "马尔泰 / 查理王泰迪混血",
      ja: "マルプー / キャバプー",
      ko: "말티푸 / 카바푸",
    },
  },
  {
    id: "shih_tzu",
    defaultWeightLbs: 13,
    coatGroup: "long_silky",
    popular: true,
    label: {
      en: "Shih Tzu",
      zh: "西施犬 (Shih Tzu)",
      ja: "シーズー",
      ko: "시츄",
    },
  },
  {
    id: "samoyed_husky",
    defaultWeightLbs: 52,
    coatGroup: "double_coat",
    label: {
      en: "Samoyed / Husky / Malamute",
      zh: "萨摩耶 / 哈士奇 / 阿拉斯加",
      ja: "サモエド / ハスキー / マラミュート",
      ko: "사모예드 / 허스키 / 말라뮤트",
    },
  },
  {
    id: "corgi",
    defaultWeightLbs: 26,
    coatGroup: "double_coat",
    label: {
      en: "Welsh Corgi",
      zh: "威尔士柯基犬 (Corgi)",
      ja: "ウェルシュ・コーギー",
      ko: "웰시코기",
    },
  },
  {
    id: "shiba_inu",
    defaultWeightLbs: 22,
    coatGroup: "double_coat",
    label: {
      en: "Shiba Inu",
      zh: "柴犬 (Shiba Inu)",
      ja: "柴犬",
      ko: "시바견",
    },
  },
  {
    id: "yorkshire_terrier",
    defaultWeightLbs: 7,
    coatGroup: "long_silky",
    label: {
      en: "Yorkshire Terrier",
      zh: "约克夏 (Yorkie)",
      ja: "ヨークシャーテリア",
      ko: "요크셔 테리어",
    },
  },
  {
    id: "mini_schnauzer",
    defaultWeightLbs: 16,
    coatGroup: "wire",
    label: {
      en: "Miniature Schnauzer",
      zh: "迷你雪纳瑞",
      ja: "ミニチュアシュナウザー",
      ko: "미니어처 슈나우저",
    },
  },
  {
    id: "standard_poodle",
    defaultWeightLbs: 50,
    coatGroup: "curly",
    label: {
      en: "Standard Poodle",
      zh: "标准贵宾犬 (巨贵)",
      ja: "スタンダードプードル",
      ko: "스탠다드 푸들",
    },
  },
  {
    id: "labradoodle",
    defaultWeightLbs: 48,
    coatGroup: "curly",
    label: {
      en: "Labradoodle / Bernedoodle",
      zh: "拉布拉多/伯恩山涂鸦犬",
      ja: "ラブラドゥードル / バーニードゥードル",
      ko: "래브라두들 / 버니두들",
    },
  },
  {
    id: "golden_retriever",
    defaultWeightLbs: 65,
    coatGroup: "double_coat",
    label: {
      en: "Golden / Labrador Retriever",
      zh: "金毛 / 拉布拉多寻回犬",
      ja: "ゴールデン / ラブラドールレトリバー",
      ko: "골든 / 라브라도 리트리버",
    },
  },
  {
    id: "border_collie_shepherd",
    defaultWeightLbs: 42,
    coatGroup: "double_coat",
    label: {
      en: "Border Collie / Aussie / Sheltie",
      zh: "边牧 / 澳牧 / 喜乐蒂",
      ja: "ボーダーコリー / シェルティ",
      ko: "보더콜리 / 셔틀랜드 쉽독",
    },
  },
  {
    id: "cavalier",
    defaultWeightLbs: 16,
    coatGroup: "long_silky",
    label: {
      en: "Cavalier / Cocker Spaniel",
      zh: "查理王小猎犬 / 可卡犬",
      ja: "キャバリア / コッカースパニエル",
      ko: "카발리에 / 코카 스파니엘",
    },
  },
  {
    id: "westie",
    defaultWeightLbs: 17,
    coatGroup: "wire",
    label: {
      en: "Westie / Wire Terrier",
      zh: "西高地白梗 / 刚毛梗",
      ja: "ウェスティ / テリア系",
      ko: "웨스티 / 와이어 테리어",
    },
  },
  {
    id: "french_bulldog",
    defaultWeightLbs: 24,
    coatGroup: "short_smooth",
    label: {
      en: "French Bulldog / Pug / Boston",
      zh: "法国斗牛犬 / 巴哥 / 波士顿梗",
      ja: "フレンチブルドッグ / パグ",
      ko: "프렌치 불독 / 퍼그",
    },
  },
  {
    id: "chihuahua_dachshund",
    defaultWeightLbs: 12,
    coatGroup: "short_smooth",
    label: {
      en: "Chihuahua / Dachshund / Beagle",
      zh: "吉娃娃 / 腊肠 / 比格等短毛犬",
      ja: "チワワ / ダックス / ビーグル",
      ko: "치와와 / 닥스훈트 / 비글",
    },
  },
  {
    id: "long_hair_cat",
    defaultWeightLbs: 11,
    coatGroup: "long_silky",
    label: {
      en: "Long-Haired Cat (Ragdoll / Persian)",
      zh: "长毛猫（布偶 / 波斯 / 缅因）",
      ja: "長毛猫（ラグドール / ペルシャ）",
      ko: "장모 고양이 (랙돌 / 페르시안)",
    },
  },
  {
    id: "short_hair_cat",
    defaultWeightLbs: 10,
    coatGroup: "short_smooth",
    label: {
      en: "Short-Haired Cat (British / Tabby)",
      zh: "短毛猫（英短 / 美短 / 暹罗）",
      ja: "短毛猫（ブリティッシュ / アメショ）",
      ko: "단모 고양이 (브리티시 / 코숏)",
    },
  },
  {
    id: "mixed_small",
    defaultWeightLbs: 15,
    coatGroup: "curly",
    label: {
      en: "Mixed Breed (Small / Under 20 lbs)",
      zh: "小型混血犬（20磅以下）",
      ja: "ミックス犬（小型 20 lbs未満）",
      ko: "믹스견 (소형 20 lbs 미만)",
    },
  },
  {
    id: "mixed_large",
    defaultWeightLbs: 45,
    coatGroup: "double_coat",
    label: {
      en: "Mixed Breed (Medium–Large 20+ lbs)",
      zh: "中大型混血犬（20磅以上）",
      ja: "ミックス犬（中〜大型 20 lbs以上）",
      ko: "믹스견 (중·대형 20 lbs 이상)",
    },
  },
];

export function getBreedById(id: string): BreedOption {
  return BREED_OPTIONS.find((b) => b.id === id) || BREED_OPTIONS[0];
}

export interface BreedClassificationInput {
  className: string;
  probability: number;
}

export interface BreedMatchResult {
  petFound: boolean;
  primaryBreedId: string;
  candidateBreedIds: string[];
  confidence: number;
  rawTopClass: string;
}

const DIRECT_IMAGENET_RULES: Array<{
  pattern: RegExp;
  breedId: string;
  fallbacks: string[];
}> = [
  {
    pattern: /samoyed/i,
    breedId: "samoyed_husky",
    fallbacks: ["japanese_spitz", "pomeranian"],
  },
  {
    pattern: /keeshond/i,
    breedId: "japanese_spitz",
    fallbacks: ["pomeranian", "samoyed_husky"],
  },
  {
    pattern: /pomeranian|schipperke/i,
    breedId: "pomeranian",
    fallbacks: ["japanese_spitz", "chihuahua_dachshund"],
  },
  {
    pattern: /eskimo dog|siberian husky|malamute/i,
    breedId: "samoyed_husky",
    fallbacks: ["japanese_spitz", "shiba_inu"],
  },
  {
    pattern: /pembroke|cardigan|corgi/i,
    breedId: "corgi",
    fallbacks: ["shiba_inu", "mixed_small"],
  },
  {
    pattern: /dingo|basenji|norwegian elkhound|chow|red fox|kit fox/i,
    breedId: "shiba_inu",
    fallbacks: ["pomeranian", "samoyed_husky"],
  },
  {
    pattern: /maltese dog/i,
    breedId: "maltese",
    fallbacks: ["bichon_frise", "shih_tzu"],
  },
  {
    pattern: /shih-tzu|pekinese|pekingese|lhasa|japanese spaniel|tibetan terrier|affenpinscher|brabancon/i,
    breedId: "shih_tzu",
    fallbacks: ["maltese", "maltipoo"],
  },
  {
    pattern: /toy poodle|miniature poodle/i,
    breedId: "toy_poodle",
    fallbacks: ["bichon_frise", "goldendoodle"],
  },
  {
    pattern: /standard poodle/i,
    breedId: "standard_poodle",
    fallbacks: ["goldendoodle", "labradoodle"],
  },
  {
    pattern: /soft-coated wheaten|otterhound|komondor|irish water spaniel|bedlington/i,
    breedId: "goldendoodle",
    fallbacks: ["labradoodle", "toy_poodle"],
  },
  {
    pattern: /old english sheepdog|briard|curly-coated retriever|bernese mountain|newfoundland|saint bernard|tibetan mastiff|leonberg/i,
    breedId: "labradoodle",
    fallbacks: ["goldendoodle", "golden_retriever"],
  },
  {
    pattern: /golden retriever|labrador retriever|flat-coated retriever|chesapeake|setter|kuvasz|great pyrenees/i,
    breedId: "golden_retriever",
    fallbacks: ["goldendoodle", "labradoodle"],
  },
  {
    pattern: /shetland sheepdog|collie|german shepherd|groenendael|malinois|kelpie/i,
    breedId: "border_collie_shepherd",
    fallbacks: ["samoyed_husky", "golden_retriever"],
  },
  {
    pattern: /yorkshire terrier|silky terrier|australian terrier|norfolk terrier|norwich terrier/i,
    breedId: "yorkshire_terrier",
    fallbacks: ["maltese", "westie"],
  },
  {
    pattern: /schnauzer|scotch terrier|scottish terrier|bouvier/i,
    breedId: "mini_schnauzer",
    fallbacks: ["westie", "yorkshire_terrier"],
  },
  {
    pattern: /west highland|wire-haired fox|lakeland terrier|airedale|cairn|border terrier|dandie dinmont|sealyham|irish terrier|kerry blue/i,
    breedId: "westie",
    fallbacks: ["mini_schnauzer", "maltese"],
  },
  {
    pattern: /blenheim spaniel|papillon|cocker spaniel|springer|brittany|clumber|sussex spaniel/i,
    breedId: "cavalier",
    fallbacks: ["maltipoo", "golden_retriever"],
  },
  {
    pattern: /french bulldog|pug|boston bull|boxer|bull mastiff|staffordshire/i,
    breedId: "french_bulldog",
    fallbacks: ["chihuahua_dachshund", "mixed_small"],
  },
  {
    pattern: /chihuahua|toy terrier|miniature pinscher|beagle|basset|greyhound|whippet|dalmatian|doberman|rottweiler|weimaraner|vizsla|pointer|ridgeback|great dane|bloodhound|coonhound|foxhound|redbone|bluetick|borzoi|saluki|deerhound|wolfhound|ibizan|mexican hairless/i,
    breedId: "chihuahua_dachshund",
    fallbacks: ["french_bulldog", "mixed_small"],
  },
  {
    pattern: /persian cat|angora/i,
    breedId: "long_hair_cat",
    fallbacks: ["short_hair_cat"],
  },
  {
    pattern: /tabby|tiger cat|siamese|egyptian cat|lynx/i,
    breedId: "short_hair_cat",
    fallbacks: ["long_hair_cat"],
  },
];

/**
 * Maps ImageNet-1K top softmax predictions (on a cropped pet bounding box) +
 * scene scale cues into GroomShield's 25 grooming breed categories.
 */
export function mapClassificationsToBreedCandidates(
  preds: BreedClassificationInput[],
  opts: {
    detectedSpecies?: "dog" | "cat" | null;
    isSmallIndoorPet?: boolean;
  } = {}
): BreedMatchResult {
  const scores = new Map<string, number>();
  let fallbackOrder: string[] = [];
  let topMatchedClass = "";
  let totalPetProb = 0;

  let poodleProb = 0;
  let shaggyDoodleProb = 0;
  let malteseBichonProb = 0;
  let whiteSpitzProb = 0;

  for (const p of preds) {
    const cls = p.className.toLowerCase();
    const prob = p.probability;

    if (/toy poodle|miniature poodle|standard poodle/.test(cls)) {
      poodleProb += prob;
    }
    if (
      /soft-coated wheaten|otterhound|komondor|irish water spaniel|bedlington|irish terrier|golden retriever|old english sheepdog|briard|dandie dinmont/.test(
        cls
      )
    ) {
      shaggyDoodleProb += prob;
    }
    if (/maltese dog|west highland|sealyham|lhasa|shih-tzu|blenheim spaniel/.test(cls)) {
      malteseBichonProb += prob;
    }
    if (/samoyed|white wolf|arctic fox|eskimo dog|pomeranian|keeshond/.test(cls)) {
      whiteSpitzProb += prob;
    }

    for (const rule of DIRECT_IMAGENET_RULES) {
      if (rule.pattern.test(p.className)) {
        totalPetProb += prob;
        if (!topMatchedClass) {
          topMatchedClass = p.className;
          fallbackOrder = rule.fallbacks;
        }
        scores.set(rule.breedId, (scores.get(rule.breedId) || 0) + prob);
        break;
      }
    }
  }

  // If COCO-SSD confirmed a cat, prioritize cat breeds
  if (opts.detectedSpecies === "cat") {
    const longCat = scores.get("long_hair_cat") || 0;
    const shortCat = scores.get("short_hair_cat") || 0;
    const primary = longCat >= shortCat && longCat > 0.05 ? "long_hair_cat" : "short_hair_cat";
    const secondary = primary === "long_hair_cat" ? "short_hair_cat" : "long_hair_cat";
    return {
      petFound: true,
      primaryBreedId: primary,
      candidateBreedIds: [primary, secondary],
      confidence: Math.max(0.65, Math.min(0.98, longCat + shortCat)),
      rawTopClass: topMatchedClass || "Cat",
    };
  }

  // No pet detected by either COCO-SSD or ImageNet pet synsets
  if (!opts.detectedSpecies && totalPetProb < 0.06) {
    return {
      petFound: false,
      primaryBreedId: "mixed_small",
      candidateBreedIds: ["goldendoodle", "toy_poodle", "japanese_spitz"],
      confidence: 0,
      rawTopClass: preds[0]?.className || "",
    };
  }

  // Special composite disambiguation #1: White Spitz family
  // ImageNet-1K groups Japanese Spitz / American Eskimo / White Pom / Samoyed under "Samoyed".
  // Use indoor object scale cues to distinguish small/medium indoor Spitz (12-20 lbs) from full Samoyed (50+ lbs).
  const samoyedScore = scores.get("samoyed_husky") || 0;
  const pomScore = scores.get("pomeranian") || 0;
  if (whiteSpitzProb >= 0.35 && samoyedScore > pomScore && /samoyed/i.test(topMatchedClass)) {
    const primary = opts.isSmallIndoorPet ? "japanese_spitz" : "samoyed_husky";
    const secondary = opts.isSmallIndoorPet ? "pomeranian" : "japanese_spitz";
    const tertiary = opts.isSmallIndoorPet ? "samoyed_husky" : "pomeranian";
    return {
      petFound: true,
      primaryBreedId: primary,
      candidateBreedIds: [primary, secondary, tertiary],
      confidence: Math.min(0.98, whiteSpitzProb),
      rawTopClass: topMatchedClass,
    };
  }

  // Special composite disambiguation #2: Goldendoodle / Labradoodle vs pure Poodle
  // ImageNet-1K predates Goldendoodles, so shaggy doodles split probability across Poodle + Wheaten/Otterhound/Komondor.
  if (poodleProb >= 0.15 && shaggyDoodleProb >= 0.08) {
    return {
      petFound: true,
      primaryBreedId: "goldendoodle",
      candidateBreedIds: ["goldendoodle", "labradoodle", "toy_poodle"],
      confidence: Math.min(0.95, poodleProb + shaggyDoodleProb),
      rawTopClass: "Doodle / Curly Mix",
    };
  }

  // Special composite disambiguation #3: Maltipoo / Bichon blend
  if (poodleProb >= 0.12 && malteseBichonProb >= 0.12) {
    const primary = poodleProb >= malteseBichonProb ? "bichon_frise" : "maltipoo";
    return {
      petFound: true,
      primaryBreedId: primary,
      candidateBreedIds: [primary, "maltipoo", "toy_poodle", "maltese"].slice(0, 3),
      confidence: Math.min(0.94, poodleProb + malteseBichonProb),
      rawTopClass: topMatchedClass || "Bichon / Maltipoo",
    };
  }

  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const primaryBreedId =
    ranked[0]?.[0] || (opts.isSmallIndoorPet ? "mixed_small" : "mixed_large");

  const candidateSet = new Set<string>([primaryBreedId]);
  for (const [id] of ranked.slice(1)) {
    if (candidateSet.size >= 3) break;
    candidateSet.add(id);
  }
  for (const fb of fallbackOrder) {
    if (candidateSet.size >= 3) break;
    candidateSet.add(fb);
  }

  return {
    petFound: true,
    primaryBreedId,
    candidateBreedIds: [...candidateSet].slice(0, 3),
    confidence: Math.max(0.45, Math.min(0.98, totalPetProb)),
    rawTopClass: topMatchedClass || "Companion Dog",
  };
}
