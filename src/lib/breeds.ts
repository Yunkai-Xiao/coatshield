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
    label: { en: "Goldendoodle", zh: "金毛涂鸦犬 (Goldendoodle)", ja: "ゴールデンドゥードル", ko: "골든두들" },
  },
  {
    id: "toy_poodle",
    defaultWeightLbs: 8,
    coatGroup: "curly",
    popular: true,
    label: { en: "Toy / Mini Poodle", zh: "玩具/迷你贵宾犬 (泰迪)", ja: "トイ・ミニチュアプードル", ko: "토이 / 미니어처 푸들" },
  },
  {
    id: "bichon_frise",
    defaultWeightLbs: 13,
    coatGroup: "curly",
    popular: true,
    label: { en: "Bichon Frise", zh: "比熊犬 (Bichon Frise)", ja: "ビションフリーゼ", ko: "비숑 프리제" },
  },
  {
    id: "maltese",
    defaultWeightLbs: 8,
    coatGroup: "long_silky",
    popular: true,
    label: { en: "Maltese", zh: "马尔济斯犬 (Maltese)", ja: "マルチーズ", ko: "말티즈" },
  },
  {
    id: "maltipoo",
    defaultWeightLbs: 11,
    coatGroup: "curly",
    popular: true,
    label: { en: "Maltipoo / Cavapoo", zh: "马尔泰 / 查理王泰迪混血", ja: "マルプー / キャバプー", ko: "말티푸 / 카바푸" },
  },
  {
    id: "shih_tzu",
    defaultWeightLbs: 13,
    coatGroup: "long_silky",
    popular: true,
    label: { en: "Shih Tzu", zh: "西施犬 (Shih Tzu)", ja: "シーズー", ko: "시츄" },
  },
  {
    id: "pomeranian",
    defaultWeightLbs: 7,
    coatGroup: "double_coat",
    popular: true,
    label: { en: "Pomeranian", zh: "博美犬 (Pomeranian)", ja: "ポメラニアン", ko: "포메라니안" },
  },
  {
    id: "yorkshire_terrier",
    defaultWeightLbs: 7,
    coatGroup: "long_silky",
    label: { en: "Yorkshire Terrier", zh: "约克夏 (Yorkie)", ja: "ヨークシャーテリア", ko: "요크셔 테리어" },
  },
  {
    id: "mini_schnauzer",
    defaultWeightLbs: 16,
    coatGroup: "wire",
    label: { en: "Miniature Schnauzer", zh: "迷你雪纳瑞", ja: "ミニチュアシュナウザー", ko: "미니어처 슈나우저" },
  },
  {
    id: "labradoodle",
    defaultWeightLbs: 48,
    coatGroup: "curly",
    label: { en: "Labradoodle / Bernedoodle", zh: "拉布拉多/伯恩山涂鸦犬", ja: "ラブラドゥードル / バーニードゥードル", ko: "래브라두들 / 버니두들" },
  },
  {
    id: "corgi",
    defaultWeightLbs: 26,
    coatGroup: "double_coat",
    label: { en: "Corgi", zh: "柯基犬 (Corgi)", ja: "コーギー", ko: "웰시코기" },
  },
  {
    id: "shiba_inu",
    defaultWeightLbs: 22,
    coatGroup: "double_coat",
    label: { en: "Shiba Inu", zh: "柴犬 (Shiba Inu)", ja: "柴犬", ko: "시바견" },
  },
  {
    id: "golden_retriever",
    defaultWeightLbs: 65,
    coatGroup: "double_coat",
    label: { en: "Golden Retriever", zh: "金毛寻回犬", ja: "ゴールデンレトリバー", ko: "골든 리트리버" },
  },
  {
    id: "samoyed_husky",
    defaultWeightLbs: 55,
    coatGroup: "double_coat",
    label: { en: "Samoyed / Husky / Malamute", zh: "萨摩耶 / 哈士奇 / 阿拉斯加", ja: "サモエド / ハスキー / マラミュート", ko: "사모예드 / 허스키 / 말라뮤트" },
  },
  {
    id: "cavalier",
    defaultWeightLbs: 16,
    coatGroup: "long_silky",
    label: { en: "Cavalier King Charles Spaniel", zh: "查理王小猎犬", ja: "キャバリア", ko: "카발리에 킹 찰스 스파니엘" },
  },
  {
    id: "westie",
    defaultWeightLbs: 17,
    coatGroup: "wire",
    label: { en: "West Highland Terrier (Westie)", zh: "西高地白梗", ja: "ウェストハイランドテリア", ko: "웨스트 하이랜드 화이트 테리어" },
  },
  {
    id: "french_bulldog",
    defaultWeightLbs: 24,
    coatGroup: "short_smooth",
    label: { en: "French Bulldog / Pug", zh: "法国斗牛犬 / 巴哥", ja: "フレンチブルドッグ / パグ", ko: "프렌치 불독 / 퍼그" },
  },
  {
    id: "long_hair_cat",
    defaultWeightLbs: 11,
    coatGroup: "long_silky",
    label: { en: "Long-Haired Cat (Ragdoll / Persian)", zh: "长毛猫（布偶 / 波斯等）", ja: "長毛猫（ラグドール / ペルシャ）", ko: "장모 고양이 (랙돌 / 페르시안)" },
  },
  {
    id: "mixed_small",
    defaultWeightLbs: 15,
    coatGroup: "curly",
    label: { en: "Mixed Breed (Small / Under 20 lbs)", zh: "小型混血犬（20磅以下）", ja: "ミックス犬（小型 20 lbs未満）", ko: "믹스견 (소형 20 lbs 미만)" },
  },
  {
    id: "mixed_large",
    defaultWeightLbs: 45,
    coatGroup: "double_coat",
    label: { en: "Mixed Breed (Medium–Large 20+ lbs)", zh: "中大型混血犬（20磅以上）", ja: "ミックス犬（中〜大型 20 lbs以上）", ko: "믹스견 (중·대형 20 lbs 이상)" },
  },
];

export function guessBreedFromImageHint(filenameOrUrl: string): BreedOption {
  const lower = filenameOrUrl.toLowerCase();
  if (lower.includes("boba") || lower.includes("doodle")) {
    return BREED_OPTIONS.find((b) => b.id === "goldendoodle")!;
  }
  if (lower.includes("mochi") || lower.includes("poodle")) {
    return BREED_OPTIONS.find((b) => b.id === "toy_poodle")!;
  }
  if (lower.includes("yuzu") || lower.includes("maltese")) {
    return BREED_OPTIONS.find((b) => b.id === "maltese")!;
  }
  if (lower.includes("bichon")) {
    return BREED_OPTIONS.find((b) => b.id === "bichon_frise")!;
  }
  if (lower.includes("pom")) {
    return BREED_OPTIONS.find((b) => b.id === "pomeranian")!;
  }
  if (lower.includes("shih")) {
    return BREED_OPTIONS.find((b) => b.id === "shih_tzu")!;
  }
  if (lower.includes("cat") || lower.includes("ragdoll")) {
    return BREED_OPTIONS.find((b) => b.id === "long_hair_cat")!;
  }
  return BREED_OPTIONS.find((b) => b.id === "maltipoo")!;
}
