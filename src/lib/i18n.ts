import { Locale, StylePreset } from "./types";

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "EN",
  zh: "中文",
  ja: "日本語",
  ko: "한국어",
};

export const LOCALE_FULL_NAMES: Record<Locale, string> = {
  en: "English",
  zh: "简体中文",
  ja: "日本語",
  ko: "한국어",
};

export const STYLE_PRESET_LABELS: Record<
  StylePreset,
  Record<Locale, { title: string; desc: string }>
> = {
  asian_teddy: {
    en: {
      title: "Asian Fusion Teddy",
      desc: "Plush hand-scissored silhouette, soft round muzzle & fluffy boots",
    },
    zh: {
      title: "日韩泰迪熊造型",
      desc: "全手工剪裁蓬松轮廓、圆润泰迪脸与甜美喇叭腿",
    },
    ja: {
      title: "アジアンフュージョン・テディ",
      desc: "ふんわり丸みのあるお顔とシザー仕上げのぬいぐるみ風スタイル",
    },
    ko: {
      title: "아시안 퓨전 테디베어 컷",
      desc: "가위컷 기반의 둥근 곰돌이 얼굴과 풍성한 실루엣",
    },
  },
  japanese_round: {
    en: {
      title: "Japanese Master Round",
      desc: "Sculpted precision scissor finish, balanced dome head & blended ears",
    },
    zh: {
      title: "日式精修圆头造型",
      desc: "高精密度纯剪刀雕塑轮廓，圆润头顶与自然融合耳部线条",
    },
    ja: {
      title: "ジャパニーズ・マスターカット",
      desc: "骨格に合わせた精密なシザー仕上げと美しいラウンドシルエット",
    },
    ko: {
      title: "재패니즈 마스터 라운드 컷",
      desc: "골격에 맞춘 정교한 올가위컷과 균형 잡힌 둥근 라인",
    },
  },
  breed_standard: {
    en: {
      title: "Breed Standard Trim",
      desc: "Classic balanced clipper + scissor tidy true to breed proportions",
    },
    zh: {
      title: "犬种标准修剪",
      desc: "电推结合手剪，保留犬种经典比例与整洁线条",
    },
    ja: {
      title: "スタンダード・トリミング",
      desc: "犬種本来のバランスを活かしたクラシックな整えカット",
    },
    ko: {
      title: "견종 스탠다드 트림",
      desc: "클리핑과 가위컷을 조화시킨 깔끔한 기본 견종 스타일",
    },
  },
  comfort_short: {
    en: {
      title: "Comfort / Low-Maintenance",
      desc: "Shorter hygienic trim ideal for seniors, active dogs, or matted coats",
    },
    zh: {
      title: "舒适短毛 / 卫生修剪",
      desc: "清爽易打理的短剪方案，适合老年犬、爱跑闹或打结严重的毛发",
    },
    ja: {
      title: "コンフォート・すっきり短め",
      desc: "シニア犬や毛玉対策に負担の少ない快適重視の短めカット",
    },
    ko: {
      title: "컴포트 숏 / 위생 중심 컷",
      desc: "노령견이나 엉킴이 심한 모질에 부담이 적은 짧은 케어 컷",
    },
  },
  bath_tidy: {
    en: {
      title: "Bath, Blowout & Tidy",
      desc: "Spa wash, fluff dry, nails, paws, sanitary & eye trim (no full cut)",
    },
    zh: {
      title: "精致洗护 + 局部修剪",
      desc: "深层洗浴吹拉、剪甲修脚底毛、眼周及腹底卫生修剪（不含全身造型）",
    },
    ja: {
      title: "シャンプー＆部分カット",
      desc: "スパシャンプー・ブロー・爪切り・足裏・目元と衛生部分の整え",
    },
    ko: {
      title: "스파 목욕 & 부분 미용",
      desc: "스파 목욕, 드라이, 발톱, 발바닥, 위생 및 눈앞 정리 (전체 컷 제외)",
    },
  },
};

/** Replaces `{name}` placeholders in a UI string, e.g. fmt("{n} min", { n: 45 }). */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

export interface UIStrings {
  nav: {
    overview: string;
    intakeDemo: string;
    dashboard: string;
    waiverTool: string;
    templates: string;
    tryIntake: string;
    signIn: string;
    menu: string;
    language: string;
    closeMenu: string;
  };
  footer: {
    tagline: string;
    worksWith: string;
    productTitle: string;
    toolsTitle: string;
    languageTitle: string;
    copyright: string;
  };
  home: {
    /** Sentence-case audience line above the hero h1 (`.kicker`). */
    kicker: string;
    headline: string;
    subheadline: string;
    ctaPrimary: string;
    ctaSecondary: string;
    trustLine: string;
    howTitle: string;
    howSubtitle: string;
    steps: { num: string; title: string; body: string }[];
    scenariosTitle: string;
    scenariosSubtitle: string;
    /** Hero visual: a preview of seed prep card cs-102. */
    prepCard: {
      name: string;
      breed: string;
      badge: string;
      priceLabel: string;
      price: string;
      timeLabel: string;
      time: string;
      facts: [string, string, string];
      salon: string;
    };
    /** Sample case cards, in the order cs-101 (high), cs-102 (low), cs-103 (moderate). */
    scenarios: { name: string; breed: string; badge: string; facts: [string, string, string] }[];
    closingTitle: string;
    closingBody: string;
  };
  intake: {
    title: string;
    subtitle: string;
    step1: string;
    step2: string;
    step3: string;
    step4: string;
    quickSamples: string;
    uploadCoatLabel: string;
    uploadCoatHint: string;
    petName: string;
    breed: string;
    weightLbs: string;
    ageYears: string;
    lastGroomWeeks: string;
    brushFreq: string;
    brushDaily: string;
    brushWeekly: string;
    brushRarely: string;
    analyzeBtn: string;
    analyzing: string;
    assessmentTitle: string;
    mattingRisk: string;
    estTime: string;
    estPrice: string;
    extraDemat: string;
    shaveAlertTitle: string;
    shaveAlertBody: string;
    styleTitle: string;
    bodyLength: string;
    facePref: string;
    earPref: string;
    keepWhiskers: string;
    customNotes: string;
    customNotesPlaceholder: string;
    temperamentTitle: string;
    flagSenior: string;
    flagAnxious: string;
    flagDryer: string;
    flagPaws: string;
    flagReactive: string;
    medicalNotes: string;
    vaccineTitle: string;
    vaccineSubtitle: string;
    uploadVaccineBtn: string;
    useSampleVaccine: string;
    verifyingVaccine: string;
    skipVaccine: string;
    waiverTitle: string;
    waiverSubtitle: string;
    ownerName: string;
    ownerPhone: string;
    ownerEmail: string;
    preferredDate: string;
    clauseMatting: string;
    clauseSenior: string;
    clauseCancel: string;
    signBelow: string;
    clearSig: string;
    submitIntake: string;
    submitting: string;
    back: string;
    continue: string;
    successTitle: string;
    successSubtitle: string;
    viewInDashboard: string;
    submitAnother: string;
    /** Accessible name of the stepper list, and the screen-reader suffix of a finished step. */
    stepsLabel: string;
    stepDone: string;
    /** Photo status line under the coat photo. `{breed}`, `{percent}`. */
    scanning: string;
    noPetFound: string;
    photoMatch: string;
    breedSelected: string;
    breedFromPhoto: string;
    altCoatPhoto: string;
    altPetCrop: string;
    /** Owner-facing coat estimate (warm wording; the blunt risk labels stay on the desk). `{minutes}`. */
    coatHighBadge: string;
    coatHighNote: string;
    coatModerateBadge: string;
    coatModerateNote: string;
    coatLowBadge: string;
    coatLowNote: string;
    estMinutes: string;
    /** Prefilled answers on steps 2 and 4 (the visitor can change them). */
    defaultBodyLength: string;
    defaultFace: string;
    defaultEars: string;
    defaultPreferredDate: string;
    vaccineRabies: string;
    vaccineDhpp: string;
    vaccineBordetella: string;
    vaccineVerified: string;
    vaccineExpiredNote: string;
    errVaccineExpired: string;
    /** Step 4. `{salon}` in the agreement title. */
    agreementTitle: string;
    showFullText: string;
    showLess: string;
    ownerNamePlaceholder: string;
    errContact: string;
    errPetName: string;
    errClauses: string;
    errSignature: string;
    errAgreementChanged: string;
    agreementUpdated: string;
    agreementOutdated: string;
    reload: string;
    /** Signature pad. */
    sigMethod: string;
    sigDraw: string;
    sigType: string;
    sigSigned: string;
    sigPlaceholder: string;
    /** Type mode: the typed signature is the owner-name field (A2). */
    sigTypedEmpty: string;
    sigTypedHelp: string;
    sigTypedCaption: string;
    sigLegal: string;
    /** Success screen. `{name}`, `{date}`, `{pet}`, `{breed}`. */
    receiptTitle: string;
    receiptSignedBy: string;
    /** `{version}`, `{ref}` (first 12 hex characters of the agreement's SHA-256). */
    receiptVersion: string;
    petAndBreed: string;
    altSignature: string;
    viewSigned: string;
    hideSigned: string;
    printSigned: string;
    successDemoNote: string;
    /** No-show fee as written into the agreement text. `{percent}`. */
    noShowFeeValue: string;
  };
  /** The groomer desk (/demo). Value formats use `fmt` placeholders. */
  dashboard: {
    title: string;
    tabQueue: string;
    tabSettings: string;
    /** Accessible name of the summary row and of the filter chips. */
    summaryLabel: string;
    filterLabel: string;
    statTotal: string;
    statMatting: string;
    statQuiet: string;
    statVerified: string;
    filterAll: string;
    filterHighMat: string;
    filterQuiet: string;
    filterPending: string;
    emptyFilter: string;
    groomerLangLabel: string;
    approveBtn: string;
    quietSlotBtn: string;
    callNeededBtn: string;
    statusPending: string;
    statusApproved: string;
    statusQuiet: string;
    statusCall: string;
    coatReport: string;
    styleCard: string;
    temperamentFlags: string;
    vaccineStatus: string;
    signedWaiverProof: string;
    metaWeight: string;
    metaAge: string;
    metaLastGroom: string;
    metaOwner: string;
    metaPhone: string;
    metaPreferred: string;
    metaWrittenIn: string;
    valueLbs: string;
    valueYears: string;
    valueWeeksAgo: string;
    valueMinutes: string;
    valueExtraMinutes: string;
    estPrice: string;
    estTime: string;
    estDemat: string;
    nextStep: string;
    styleBody: string;
    styleFace: string;
    styleEars: string;
    styleWhiskers: string;
    whiskersKeep: string;
    whiskersTidy: string;
    ownerNotes: string;
    notesUntranslated: string;
    flagSenior: string;
    flagAnxious: string;
    flagDryer: string;
    flagPaws: string;
    flagReactive: string;
    flagCalm: string;
    noMedical: string;
    vaxVerified: string;
    vaxExpiring: string;
    vaxExpired: string;
    vaxExpiredNote: string;
    /** `{date}`. */
    vaxCheckedOn: string;
    vaxLegacy: string;
    /** `{date}`: a vaccine date that has passed. */
    dateExpired: string;
    vaxMissing: string;
    vaxMissingNote: string;
    vaxClinic: string;
    vaxRabies: string;
    vaxDhpp: string;
    vaxBordetella: string;
    waiverMatting: string;
    waiverSenior: string;
    waiverCancel: string;
    signedBy: string;
    signedOn: string;
    viewSigned: string;
    hideSigned: string;
    printSigned: string;
    photoAlt: string;
    signatureAlt: string;
    typedSignature: string;
    signedIn: string;
    agreementVersion: string;
    agreementRef: string;
    signedDocLegacy: string;
    signedDocMismatch: string;
    /** `{language}`. */
    signedDocLanguage: string;
    qrAlt: string;
    policiesTitle: string;
    fieldSalonName: string;
    fieldCity: string;
    fieldDematRate: string;
    fieldCancelHours: string;
    shareLinkTitle: string;
    shareLinkBody: string;
    shareLinkLabel: string;
    qrCaption: string;
    copyLink: string;
    copied: string;
    saveSettings: string;
    saved: string;
  };
  waiver: {
    title: string;
    subtitle: string;
    salonName: string;
    city: string;
    cancelWindow: string;
    noShowFee: string;
    dematFee: string;
    includeThreeStrike: string;
    includeSenior: string;
    includeDoubleCoat: string;
    includeLatePickup: string;
    copyText: string;
    copied: string;
    printPdf: string;
    upgradeBannerTitle: string;
    upgradeBannerBody: string;
    upgradeCta: string;
    copyFailed: string;
  };
  risk: {
    low: string;
    moderate: string;
    high: string;
    /** One-word badge text for the desk queue and detail panel. */
    short: { low: string; moderate: string; high: string };
  };
  demo: {
    bannerTitle: string;
    bannerBody: string;
    /** Full sentence shown as text next to the short badge. */
    sampleBadge: string;
    /** One-word badge for a sample (demo) result. */
    sampleBadgeShort: string;
    requestError: string;
    photoError: string;
    /** The salon's details (policy, queue) could not be loaded; shown with a retry button. */
    loadError: string;
    retry: string;
    loading: string;
    /** Demo-tour links inside the demo notice on the intake (never shown to a real salon's clients). */
    tourDesk: string;
    tourSite: string;
  };
  /** Sign-in pages (/login, /auth/confirm) and the signed-in desk (/dashboard). */
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    emailLabel: string;
    sendLink: string;
    sending: string;
    sentTitle: string;
    sentBody: string;
    codeLabel: string;
    verifyCode: string;
    useDifferentEmail: string;
    haveCode: string;
    passwordTitle: string;
    passwordHint: string;
    passwordLabel: string;
    passwordSubmit: string;
    errorCredentials: string;
    confirmTitle: string;
    confirmBody: string;
    confirmButton: string;
    errorInvalidLink: string;
    errorRateLimited: string;
    errorEmail: string;
    errorGeneric: string;
    unavailableTitle: string;
    unavailableBody: string;
    tryDemo: string;
    /** Same wording as nav.tryIntake. */
    tryIntake: string;
    demoHint: string;
    privacyNote: string;
    signedInAs: string;
    signOut: string;
    noSalonTitle: string;
    noSalonBody: string;
    checking: string;
  };
}

export const UI: Record<Locale, UIStrings> = {
  en: {
    nav: {
      overview: "Overview",
      intakeDemo: "Intake demo",
      dashboard: "Groomer desk",
      waiverTool: "Waiver generator",
      templates: "Templates",
      tryIntake: "Try the intake demo",
      signIn: "Sign in",
      menu: "Menu",
      language: "Language",
      closeMenu: "Close menu",
    },
    footer: {
      tagline: "Pre-groom intake and signed matting waivers for pet grooming salons, in four languages.",
      worksWith: "Used alongside MoeGo, Square Appointments, Vagaro, Gingr and Setmore.",
      productTitle: "Product",
      toolsTitle: "Free tools",
      languageTitle: "Language",
      copyright: "© 2026 GroomShield",
    },
    home: {
      kicker: "For boutique and Asian Fusion grooming salons",
      headline: "Stop matting fights before the dog walks through your door.",
      subheadline:
        "One shareable pre-groom link that inspects coat photos, translates Asian Fusion cut specs across English, Chinese, Japanese & Korean, verifies vaccine receipts, and locks in signed matting & cancellation waivers—without replacing MoeGo or Square.",
      ctaPrimary: "Try the intake demo",
      ctaSecondary: "Open the groomer desk",
      trustLine:
        "Works alongside MoeGo, Gingr, Square, Setmore, or phone booking. Zero migration.",
      howTitle: "A calm 60-second pre-groom ritual",
      howSubtitle:
        "Drop your GroomShield link in your Instagram bio, website, or SMS reply. Every dog arrives pre-screened, pre-quoted, and pre-signed.",
      steps: [
        {
          num: "1",
          title: "Coat photo and matting check",
          body: "Owners upload a quick photo. Vision AI estimates coat density, matting zones, extra dematting time, and a realistic price range upfront.",
        },
        {
          num: "2",
          title: "Cut and handling notes in four languages",
          body: "Clients pick Asian Fusion, Japanese Master, or Comfort cuts in EN/中文/日本語/한국어. Groomers read the exact recipe and noise/dryer triggers in their own language.",
        },
        {
          num: "3",
          title: "Vaccine check and signed waiver",
          body: "AI extracts Rabies, DHPP & Bordetella expiry dates from vet photos and captures a timestamped matting, senior, and 48-hour cancellation waiver.",
        },
      ],
      scenariosTitle: "Sample cases from a Vancouver salon",
      scenariosSubtitle:
        "See how GroomShield protects margins and prevents pickup disputes across three sample dogs.",
      prepCard: {
        name: "Mochi",
        breed: "Toy Poodle, 8 lbs",
        badge: "Low matting risk",
        priceLabel: "Price",
        price: "$115–$130 CAD",
        timeLabel: "Time",
        time: "110 min",
        facts: ["Japanese round trim", "Vaccines verified", "Waiver signed"],
        salon: "Kumo Pet Atelier, Vancouver",
      },
      scenarios: [
        {
          name: "Boba",
          breed: "Medium Goldendoodle, 38 lbs",
          badge: "High matting risk",
          facts: ["10 weeks since the last groom", "45 extra minutes for dematting", "Shave-down waiver signed"],
        },
        {
          name: "Mochi",
          breed: "Toy Poodle, 8 lbs",
          badge: "Low matting risk",
          facts: ["Brushed daily", "Japanese round trim", "Vaccines verified"],
        },
        {
          name: "Yuzu",
          breed: "Senior Maltese, 12 yrs",
          badge: "Moderate matting risk",
          facts: ["Dryer sensitive, quiet slot", "Senior comfort clause signed", "Rabies vaccine expiring soon"],
        },
      ],
      closingTitle: "Try it with a sample dog",
      closingBody: "The demo uses made-up data and needs no account.",
    },
    intake: {
      title: "Pre-groom coat & style check",
      subtitle:
        "Takes about a minute. Helps your stylist set aside the right time, prepare gentle tools and confirm the price before drop-off.",
      step1: "1. Coat photo",
      step2: "2. Style & comfort",
      step3: "3. Vaccines",
      step4: "4. Waiver & sign",
      quickSamples: "Try a sample pet",
      uploadCoatLabel: "Upload a clear photo of your dog's coat",
      uploadCoatHint: "JPG or PNG, front or side view showing the ears, legs and body.",
      petName: "Pet's name",
      breed: "Breed or mix",
      weightLbs: "Weight (lbs, approx.)",
      ageYears: "Age (years)",
      lastGroomWeeks: "Weeks since last groom",
      brushFreq: "Brushing at home",
      brushDaily: "Daily or every 2 days",
      brushWeekly: "Once a week",
      brushRarely: "Rarely or not recently",
      analyzeBtn: "Check coat & estimate",
      analyzing: "Checking the coat…",
      assessmentTitle: "Your coat estimate",
      mattingRisk: "Matting risk",
      estTime: "Table time",
      estPrice: "Price range",
      extraDemat: "Dematting buffer",
      shaveAlertTitle: "Humane shave-down advisory",
      shaveAlertBody:
        "Based on coat density and brushing interval, tight knots near the skin may require a shorter humane clip rather than painful brushing. Your stylist will confirm in person at drop-off.",
      styleTitle: "Cut & styling notes",
      bodyLength: "Body length",
      facePref: "Face & muzzle",
      earPref: "Ears & tail",
      keepWhiskers: "Keep long whiskers and natural brows (do not shave the muzzle close)",
      customNotes: "Other styling requests (any language)",
      customNotesPlaceholder:
        "e.g. Keep fluffy teddy bear cheeks, round paws, leave the tail like a plume",
      temperamentTitle: "Comfort & handling",
      flagSenior: "Senior dog (9+ years: comfort and gentle breaks come first)",
      flagAnxious: "Anxious or nervous in busy salons (asks for a quiet 1-on-1 slot)",
      flagDryer: "Sensitive to high-velocity dryers",
      flagPaws: "Sensitive about paws, nails or face handling",
      flagReactive: "Reactive around other dogs (needs a private hand-over)",
      medicalNotes: "Skin sensitivities, allergies, lumps or arthritis",
      vaccineTitle: "Vaccine record",
      vaccineSubtitle:
        "Take a photo of your vet invoice or vaccination certificate. The expiry dates are read for the salon.",
      uploadVaccineBtn: "Upload vaccine record",
      useSampleVaccine: "Use sample record",
      verifyingVaccine: "Reading the record…",
      skipVaccine: "Skip for now",
      waiverTitle: "Review & sign the agreement",
      waiverSubtitle:
        "Clear expectations protect your pet's comfort and keep every appointment calm and on time.",
      ownerName: "Your full name",
      ownerPhone: "Mobile number (for the pickup text)",
      ownerEmail: "Email",
      preferredDate: "Preferred appointment time",
      clauseMatting:
        "Matting & comfort-first policy: I understand tight mats cannot be painfully brushed out. Extra dematting is billed per 15 minutes, and if severe matting is found, I authorize a humane short clip to protect my pet's skin.",
      clauseSenior:
        "Senior comfort-first care: I have disclosed my pet's health conditions and agree that comfort and safety come before a cosmetic finish.",
      clauseCancel:
        "Cancellation & late policy: I agree to give {hours} hours' notice to reschedule or cancel. Late cancellations and no-shows are charged the salon's policy fee.",
      signBelow: "Your signature",
      clearSig: "Clear",
      submitIntake: "Sign & send",
      submitting: "Sending…",
      back: "Back",
      continue: "Continue",
      successTitle: "Your prep card is with {salon}",
      successSubtitle:
        "Your stylist now has your coat photo, translated cut notes, vaccine dates and signed agreement.",
      viewInDashboard: "Open this card in the groomer desk",
      submitAnother: "Submit another pet",
      stepsLabel: "Steps",
      stepDone: "done",
      scanning: "Looking for your dog in the photo…",
      noPetFound: "We couldn't find a dog in this photo. Please choose the breed below.",
      photoMatch: "Photo match: {breed} ({percent}%)",
      breedSelected: "Breed: {breed}",
      breedFromPhoto: "From your photo",
      altCoatPhoto: "Your dog's coat photo",
      altPetCrop: "The dog found in your photo",
      coatHighBadge: "Extra care time",
      coatHighNote:
        "Your stylist will set aside about {minutes} extra minutes of gentle coat care so your dog stays relaxed. If there are tight knots close to the skin, we will talk with you at drop-off about the most comfortable length.",
      coatModerateBadge: "Gentle detangling",
      coatModerateNote:
        "We'll add about {minutes} minutes of gentle brushing around the ears and harness area to keep the coat soft and comfortable.",
      coatLowBadge: "Ready for styling",
      coatLowNote: "Your dog's coat looks well kept and ready for your chosen style in a standard appointment.",
      estMinutes: "About {minutes} min",
      defaultBodyLength: "1/2 inch plush trim (or comfort length)",
      defaultFace: "Soft rounded teddy bear face",
      defaultEars: "Fluffy rounded ears",
      defaultPreferredDate: "Sat, Dec 12, 10:00 AM",
      vaccineRabies: "Rabies expiry",
      vaccineDhpp: "DHPP / core expiry",
      vaccineBordetella: "Bordetella expiry",
      vaccineVerified: "Verified ({percent}%)",
      vaccineExpiredNote: "At least one vaccine date has passed. You can still send this check-in; the salon may ask for an updated record.",
      errVaccineExpired: "Your vaccine check is no longer valid. Please add the record again, or skip this step.",
      agreementTitle: "{salon} care and waiver agreement",
      showFullText: "Show full text",
      showLess: "Show less",
      ownerNamePlaceholder: "e.g. Alex Chen",
      errContact: "Please enter your name and mobile number.",
      errPetName: "Please enter your pet's name.",
      errClauses: "Please tick each agreement box above before signing.",
      errSignature: "Please sign in the box above, by drawing or by typing your name.",
      errAgreementChanged: "The salon updated its agreement while you were reading. Please read it again, tick the boxes and sign.",
      agreementUpdated: "The agreement text changed. Please read it, tick the boxes and sign again.",
      agreementOutdated: "This page is out of date. Reload it to see the salon's current agreement.",
      reload: "Reload",
      sigMethod: "Signature method",
      sigDraw: "Draw",
      sigType: "Type",
      sigSigned: "Signed",
      sigPlaceholder: "Sign here with your finger or mouse",
      sigTypedEmpty: "Enter your full name above to sign",
      sigTypedHelp: "Your typed signature is the full name entered above.",
      sigTypedCaption: "Typed signature",
      sigLegal: "Your electronic signature is timestamped and saved with this agreement.",
      receiptTitle: "Your signed agreement",
      receiptSignedBy: "Signed by {name} on {date}",
      receiptVersion: "Agreement version {version}, reference {ref}",
      petAndBreed: "{pet}, {breed}",
      altSignature: "Your signature",
      viewSigned: "View signed agreement",
      hideSigned: "Hide agreement",
      printSigned: "Print / save PDF",
      successDemoNote: "Demo: see this card the way the salon receives it.",
      noShowFeeValue: "{percent}% of the booked service price",
    },
    dashboard: {
      title: "Groomer desk",
      tabQueue: "Prep cards",
      tabSettings: "Salon link & policies",
      summaryLabel: "Queue summary",
      filterLabel: "Filter prep cards",
      statTotal: "Total",
      statMatting: "Matting alerts",
      statQuiet: "Quiet slot needed",
      statVerified: "Vaccines verified",
      filterAll: "All",
      filterHighMat: "Matting risk",
      filterQuiet: "Quiet / senior",
      filterPending: "Needs review",
      emptyFilter: "No prep cards match this filter.",
      groomerLangLabel: "Show card in",
      approveBtn: "Approve standard slot",
      quietSlotBtn: "Assign quiet slot",
      callNeededBtn: "Flag for a call",
      statusPending: "Needs review",
      statusApproved: "Approved",
      statusQuiet: "Quiet slot",
      statusCall: "Call first",
      coatReport: "Coat & estimate",
      styleCard: "Cut & style",
      temperamentFlags: "Handling",
      vaccineStatus: "Vaccines",
      signedWaiverProof: "Signed waiver",
      metaWeight: "Weight",
      metaAge: "Age",
      metaLastGroom: "Last groom",
      metaOwner: "Owner",
      metaPhone: "Phone",
      metaPreferred: "Preferred time",
      metaWrittenIn: "Written in",
      valueLbs: "{n} lbs",
      valueYears: "{n} yrs",
      valueWeeksAgo: "{n} wks ago",
      valueMinutes: "{n} min",
      valueExtraMinutes: "+{n} min",
      estPrice: "Price",
      estTime: "Time",
      estDemat: "Dematting",
      nextStep: "Next step:",
      styleBody: "Body",
      styleFace: "Face",
      styleEars: "Ears",
      styleWhiskers: "Whiskers",
      whiskersKeep: "Keep natural",
      whiskersTidy: "Standard tidy",
      ownerNotes: "Owner's notes",
      notesUntranslated: "As written: no translation in the demo",
      flagSenior: "Senior comfort",
      flagAnxious: "Anxious, 1-on-1",
      flagDryer: "Dryer sensitive",
      flagPaws: "Paw sensitive",
      flagReactive: "Dog reactive",
      flagCalm: "Calm, standard handling",
      noMedical: "No medical issues reported.",
      vaxVerified: "Verified",
      vaxExpiring: "Expiring soon",
      vaxExpired: "Expired",
      vaxExpiredNote: "A vaccine date has passed. Ask for an updated record before the groom.",
      vaxCheckedOn: "Checked by the server on {date}",
      vaxLegacy: "Recorded before server-bound checks. Confirm the dates on the paper record.",
      dateExpired: "{date} (expired)",
      vaxMissing: "Missing",
      vaxMissingNote: "Paper proof expected at drop-off.",
      vaxClinic: "Clinic",
      vaxRabies: "Rabies",
      vaxDhpp: "DHPP",
      vaxBordetella: "Bordetella",
      waiverMatting: "Matting / shave-down policy",
      waiverSenior: "Senior comfort clause",
      waiverCancel: "Cancellation policy",
      signedBy: "Signed by",
      signedOn: "Signed on",
      viewSigned: "View signed agreement",
      hideSigned: "Hide signed agreement",
      printSigned: "Print",
      photoAlt: "Coat photo of {name}",
      signatureAlt: "Owner's signature",
      typedSignature: "Typed signature",
      signedIn: "Signed in",
      agreementVersion: "Agreement version",
      agreementRef: "Reference",
      signedDocLegacy: "This card was signed before GroomShield stored agreement texts. The text below is rebuilt from the salon's current policies and may differ from what the owner saw.",
      signedDocMismatch: "The stored agreement does not match its reference. Do not rely on this copy.",
      signedDocLanguage: "Shown as signed, in {language}.",
      qrAlt: "QR code for the intake link",
      policiesTitle: "Salon policies",
      fieldSalonName: "Salon name",
      fieldCity: "City / neighbourhood",
      fieldDematRate: "Dematting rate ($ per 15 min)",
      fieldCancelHours: "Cancellation notice (hours)",
      shareLinkTitle: "Intake link & QR code",
      shareLinkBody:
        "In the demo, this link opens the intake in this browser only: submissions and policy changes stay in your browser's demo sandbox. When salon accounts open, the same link and QR code go in your Instagram bio, booking confirmations or at the front counter.",
      shareLinkLabel: "Intake link",
      qrCaption: "{salon}: pre-groom check",
      copyLink: "Copy intake link",
      copied: "Copied",
      saveSettings: "Save salon policies",
      saved: "Policies saved",
    },
    waiver: {
      title: "Free Grooming Matting & Cancellation Waiver Generator",
      subtitle:
        "Create a clear, humane salon policy in English, Chinese, Japanese, or Korean in 30 seconds. Paste onto your website, MoeGo, or Square—free forever.",
      salonName: "Salon name",
      city: "City or region",
      cancelWindow: "Cancellation notice",
      noShowFee: "Late cancel / no-show fee",
      dematFee: "Dematting fee (per 15 min)",
      includeThreeStrike: "Include the 3-strike repeat matting rule",
      includeSenior: "Include the senior dog comfort clause",
      includeDoubleCoat: "Include the double-coat shaving advisory",
      includeLatePickup: "Include the late pickup fee",
      copyText: "Copy policy text",
      copied: "Copied",
      printPdf: "Print / save as PDF",
      upgradeBannerTitle: "Want owners to sign this on their phone, with a coat photo?",
      upgradeBannerBody:
        "GroomShield puts a policy like this into a 60-second mobile link with a coat photo check and e-signature. The demo shows a sample salon's policy.",
      upgradeCta: "Try the intake demo",
      copyFailed: "Couldn't copy. Select the text and copy it manually.",
    },
    risk: {
      low: "Low Matting Risk",
      moderate: "Moderate Tangling",
      high: "High Matting Risk",
      short: { low: "Low", moderate: "Moderate", high: "High" },
    },
    demo: {
      bannerTitle: "Demo: do not enter real personal information.",
      bannerBody: "Use made-up names, phone numbers and emails. What you submit is visible only in this browser, can reset at any time, and can no longer be opened after 24 hours.",
      sampleBadge: "Sample result (demo), not a real check",
      sampleBadgeShort: "Sample",
      requestError: "That didn't go through. Please check your details and try again.",
      photoError: "We couldn't read this photo. Please try a JPEG or PNG image.",
      loadError: "We couldn't load the salon's current details. Please try again in a moment.",
      retry: "Try again",
      loading: "Loading the salon's current details…",
      tourDesk: "Open the groomer desk",
      tourSite: "About GroomShield",
    },
    auth: {
      loginTitle: "Sign in to your salon desk",
      loginSubtitle: "Enter your work email. We'll send a sign-in link and a 6-digit code. No password needed.",
      emailLabel: "Email",
      sendLink: "Email me a sign-in link",
      sending: "Sending…",
      sentTitle: "Check your email",
      sentBody: "If the address is valid, a sign-in email is on its way. Open the link in it, or enter the 6-digit code here. Both expire after a short time.",
      codeLabel: "6-digit code",
      verifyCode: "Verify and sign in",
      useDifferentEmail: "Use a different email",
      haveCode: "I already have a code",
      passwordTitle: "Sign in with a password",
      passwordHint: "For test accounts only.",
      passwordLabel: "Password",
      passwordSubmit: "Sign in",
      errorCredentials: "The email or password is incorrect.",
      confirmTitle: "Finish signing in",
      confirmBody: "Press the button to sign in on this device.",
      confirmButton: "Continue",
      errorInvalidLink: "This sign-in link or code is invalid or has expired. Please request a new one.",
      errorRateLimited: "Too many attempts. Please wait a few minutes and try again.",
      errorEmail: "Enter a valid email address.",
      errorGeneric: "Something went wrong. Please try again.",
      unavailableTitle: "Sign-in isn't available here yet",
      unavailableBody: "Salon accounts are not switched on in this environment. You can still try the demo desk.",
      tryDemo: "Open the groomer desk",
      tryIntake: "Try the intake demo",
      demoHint: "Just looking? The demo needs no account.",
      privacyNote: "We use your email only to sign you in and to contact you about your salon account.",
      signedInAs: "Signed in as",
      signOut: "Sign out",
      noSalonTitle: "Your salon isn't set up yet",
      noSalonBody: "You're signed in, but this account isn't linked to a salon yet. Salon setup is opening soon. Until then, the demo shows how the groomer desk works.",
      checking: "Checking your session…",
    },
  },
  zh: {
    nav: {
      overview: "产品概览",
      intakeDemo: "预检演示",
      dashboard: "美容师工作台",
      waiverTool: "协议生成器",
      templates: "协议模板",
      tryIntake: "体验预检演示",
      signIn: "登录",
      menu: "菜单",
      language: "语言",
      closeMenu: "关闭菜单",
    },
    footer: {
      tagline: "为宠物美容店提供到店前预检与开结免责协议签署，支持四种语言。",
      worksWith: "可与 MoeGo、Square Appointments、Vagaro、Gingr 和 Setmore 并行使用。",
      productTitle: "产品",
      toolsTitle: "免费工具",
      languageTitle: "语言",
      copyright: "© 2026 GroomShield",
    },
    home: {
      kicker: "专为精品宠物沙龙与日韩精修美容店打造",
      headline: "在狗狗进门前，化解开结纠纷与剃光争议。",
      subheadline:
        "一条可分享的洗护预检链接：AI照片识别毛发打结风险、中英日韩四语精准翻译日韩造型需求、自动识别疫苗单有效期，并在线签署开结与爽约协议——无需更换 MoeGo 或 Square。",
      ctaPrimary: "体验预检演示",
      ctaSecondary: "打开美容师工作台",
      trustLine: "可与 MoeGo、Gingr、Square、Setmore 或电话预约无缝配合，零迁移成本。",
      howTitle: "60秒优雅完成到店前预检",
      howSubtitle:
        "将 GroomShield 链接放在小红书、Instagram 简介、官网或短信自动回复中，每只狗狗到店前都已完成评估、报价与签字。",
      steps: [
        {
          num: "1",
          title: "照片识别毛况与打结风险",
          body: "宠主随手拍一张毛发照片，AI 视觉模型预估毛量、打结区域、预计开结耗时与透明价格区间。",
        },
        {
          num: "2",
          title: "四语造型单与敏感度筛查",
          body: "宠主用中文/英文/日文/韩文选择泰迪熊或日式精修需求，美容师一键切换成自己的工作语言，精准掌握留毛细节与怕吹风等敏感点。",
        },
        {
          num: "3",
          title: "疫苗单 OCR 与电子签字保障",
          body: "拍照自动提取狂犬/核心疫苗有效期，并根据毛况与年龄动态生成开结、老年犬及48小时取消电子协议。",
        },
      ],
      scenariosTitle: "温哥华精品美容店示例案例",
      scenariosSubtitle: "点击查看 GroomShield 如何应对日韩精修、严重打结涂鸦犬与敏感老年犬。",
      prepCard: {
        name: "Mochi",
        breed: "玩具贵宾，8 磅",
        badge: "低打结风险",
        priceLabel: "价格",
        price: "$115–$130 CAD",
        timeLabel: "时长",
        time: "110 分钟",
        facts: ["日式圆头造型", "疫苗已核验", "协议已签署"],
        salon: "Kumo Pet Atelier，温哥华",
      },
      scenarios: [
        {
          name: "Boba",
          breed: "中型金贵宾，38 磅",
          badge: "高打结风险",
          facts: ["距上次美容已 10 周", "预留 45 分钟开结时间", "已签剃短协议"],
        },
        {
          name: "Mochi",
          breed: "玩具贵宾，8 磅",
          badge: "低打结风险",
          facts: ["每日梳毛", "日式圆头造型", "疫苗已核验"],
        },
        {
          name: "Yuzu",
          breed: "老年马尔济斯，12 岁",
          badge: "中度打结风险",
          facts: ["怕吹水机，安排安静时段", "已签老年犬舒适条款", "狂犬疫苗即将到期"],
        },
      ],
      closingTitle: "用示例狗狗试一试",
      closingBody: "演示使用虚构数据，无需注册账号。",
    },
    intake: {
      title: "到店前毛况与造型预检",
      subtitle: "只需 60 秒，帮助美容师预留充足时间、准备温和洗护工具，并在到店前确认准确报价。",
      step1: "1. 毛发照片",
      step2: "2. 造型与性格",
      step3: "3. 疫苗识别",
      step4: "4. 协议签字",
      quickSamples: "试用示例狗狗",
      uploadCoatLabel: "上传一张清晰的毛发近照",
      uploadCoatHint: "支持 JPG / PNG — 请展示耳后、四肢及身体毛发状态",
      petName: "宠物名字",
      breed: "犬种 / 混血",
      weightLbs: "约重（磅 lbs）",
      ageYears: "年龄（岁）",
      lastGroomWeeks: "距离上次美容（周）",
      brushFreq: "日常在家梳毛频率",
      brushDaily: "每天 / 每两天一次",
      brushWeekly: "每周一次",
      brushRarely: "很少 / 最近未梳理",
      analyzeBtn: "评估毛况与报价",
      analyzing: "正在评估毛况…",
      assessmentTitle: "到店前毛况预估",
      mattingRisk: "打结风险",
      estTime: "预计耗时",
      estPrice: "预估费用",
      extraDemat: "预留开结时间",
      shaveAlertTitle: "人道剃短温馨提示",
      shaveAlertBody:
        "根据毛发长度与梳毛周期，紧贴皮肤的死结强行开结会让狗狗疼痛。如需贴皮剃短以保护皮肤，美容师会在您到店交接时当面确认。",
      styleTitle: "选择造型风格与细节要求",
      bodyLength: "期望身体留毛长度",
      facePref: "脸部 / 嘴部造型",
      earPref: "耳朵与尾巴偏好",
      keepWhiskers: "保留自然胡须与眉部毛发（请勿剃光嘴周）",
      customNotes: "其他造型说明（可使用任意语言填写）",
      customNotesPlaceholder: "例如：脸部修成圆润泰迪熊，脚掌修圆，尾巴保留蓬松感...",
      temperamentTitle: "情绪与安静时段分诊",
      flagSenior: "老年犬（9岁以上 — 舒适与分段休息优先）",
      flagAnxious: "容易紧张/怕吵（希望安排一对一安静时段）",
      flagDryer: "对强力吹水机敏感",
      flagPaws: "对碰爪子、剪指甲或脸部修剪敏感",
      flagReactive: "对其他狗狗敏感（需要错峰进店交接）",
      medicalNotes: "皮肤敏感、过敏史、肿块或关节炎等健康说明",
      vaccineTitle: "疫苗记录拍照识别",
      vaccineSubtitle: "上传宠物医院疫苗单或收据照片，系统会为门店读取到期日期。",
      uploadVaccineBtn: "上传疫苗记录",
      useSampleVaccine: "使用示例记录",
      verifyingVaccine: "正在读取记录…",
      skipVaccine: "暂时跳过",
      waiverTitle: "确认并签署美容预检协议",
      waiverSubtitle: "清晰透明的约定能保护爱宠的舒适与安全，也让每次预约从容准时。",
      ownerName: "家长姓名",
      ownerPhone: "手机号码（用于完工短信通知）",
      ownerEmail: "电子邮箱",
      preferredDate: "期望预约时间段",
      clauseMatting:
        "开结与人道优先条款：本人知悉紧贴皮肤的严重死结无法强行梳开。额外开结按每15分钟计费；若存在严重毡化打结，本人授权美容师进行人道剃短以保护皮肤健康。",
      clauseSenior:
        "老年犬舒适优先条款：本人已如实告知宠物健康状况，并同意美容过程以舒适与安全为先，不以牺牲健康换取造型完美。",
      clauseCancel:
        "取消与爽约条款：改期或取消需提前 {hours} 小时通知，临时取消或未到店将按门店规定收取费用。",
      signBelow: "您的签名",
      clearSig: "清除重签",
      submitIntake: "签署并发送",
      submitting: "正在发送…",
      back: "上一步",
      continue: "下一步",
      successTitle: "预检卡已发送至 {salon}",
      successSubtitle: "美容师现已收到毛发照片、已翻译的造型单、疫苗记录及您的电子签名。",
      viewInDashboard: "在工作台查看此卡",
      submitAnother: "再提交一只宠物",
      stepsLabel: "步骤",
      stepDone: "已完成",
      scanning: "正在识别照片中的狗狗…",
      noPetFound: "未能在照片中清晰识别到狗狗，请在下方选择犬种。",
      photoMatch: "照片识别：{breed}（{percent}%）",
      breedSelected: "犬种：{breed}",
      breedFromPhoto: "照片中最接近的犬种",
      altCoatPhoto: "狗狗的毛发照片",
      altPetCrop: "照片中识别出的狗狗",
      coatHighBadge: "需要温柔加时护理",
      coatHighNote:
        "检测到毛发较厚或较久未修剪，美容师将为您多预留约 {minutes} 分钟进行温柔梳理。若贴近皮肤处有紧绷毛结，我们会在到店时与您当面沟通最舒适的修剪长度，确保宝贝全程轻松无痛。",
      coatModerateBadge: "建议轻柔顺毛",
      coatModerateNote: "我们会多预留约 {minutes} 分钟细心梳理耳后与胸背带常摩擦的部位，让毛发更加蓬松顺滑。",
      coatLowBadge: "毛况良好",
      coatLowNote: "宝贝的毛发状态健康蓬松，标准时段即可完成您想要的造型。",
      estMinutes: "约 {minutes} 分钟",
      defaultBodyLength: "1/2 英寸蓬松修剪（或舒适长度）",
      defaultFace: "圆润柔和的泰迪熊脸",
      defaultEars: "蓬松圆润的耳朵",
      defaultPreferredDate: "12月12日（周六）上午 10:00",
      vaccineRabies: "狂犬疫苗到期日",
      vaccineDhpp: "DHPP / 核心疫苗到期日",
      vaccineBordetella: "犬窝咳疫苗到期日",
      vaccineVerified: "已核验（{percent}%）",
      vaccineExpiredNote: "至少有一项疫苗已过期。您仍可提交本次登记，门店可能会请您提供更新后的疫苗记录。",
      errVaccineExpired: "您的疫苗核验已失效，请重新添加疫苗记录，或跳过此步骤。",
      agreementTitle: "{salon} 美容服务与开结护理协议",
      showFullText: "展开全文",
      showLess: "收起",
      ownerNamePlaceholder: "例如：陈小明",
      errContact: "请填写家长姓名和手机号码。",
      errPetName: "请填写宠物的名字。",
      errClauses: "请先勾选上方每一项协议条款。",
      errSignature: "请在上方签名框中手写签名，或输入姓名生成签名。",
      errAgreementChanged: "您阅读期间门店更新了协议内容。请重新阅读、勾选并签名。",
      agreementUpdated: "协议内容已变更，请阅读后重新勾选并签名。",
      agreementOutdated: "此页面已过时，请刷新以查看门店最新的协议。",
      reload: "刷新",
      sigMethod: "签名方式",
      sigDraw: "手写",
      sigType: "输入姓名",
      sigSigned: "已签字",
      sigPlaceholder: "请在此处用手指或鼠标签名",
      sigTypedEmpty: "请先在上方填写全名以完成签名",
      sigTypedHelp: "输入式签名即为您在上方填写的全名。",
      sigTypedCaption: "输入式签名",
      sigLegal: "电子签名提交后将附上时间戳，并与本协议一同保存。",
      receiptTitle: "您已签署的协议",
      receiptSignedBy: "签署人：{name}，{date}",
      receiptVersion: "协议版本 {version}，参考编号 {ref}",
      petAndBreed: "{pet}，{breed}",
      altSignature: "您的签名",
      viewSigned: "查看已签署协议",
      hideSigned: "收起协议",
      printSigned: "打印 / 保存 PDF",
      successDemoNote: "演示：查看美容店收到的这张预检卡。",
      noShowFeeValue: "预约服务价格的{percent}%",
    },
    dashboard: {
      title: "美容师工作台",
      tabQueue: "预检卡",
      tabSettings: "门店链接与条款",
      summaryLabel: "队列概览",
      filterLabel: "筛选预检卡",
      statTotal: "总数",
      statMatting: "打结预警",
      statQuiet: "需安静时段",
      statVerified: "疫苗已核验",
      filterAll: "全部",
      filterHighMat: "打结风险",
      filterQuiet: "安静/老年犬",
      filterPending: "待审核",
      emptyFilter: "没有符合此筛选条件的预检卡。",
      groomerLangLabel: "预检卡语言",
      approveBtn: "确认常规时段",
      quietSlotBtn: "安排安静时段",
      callNeededBtn: "标记需致电",
      statusPending: "待审核",
      statusApproved: "已确认",
      statusQuiet: "安静时段",
      statusCall: "需先致电",
      coatReport: "毛况与预估",
      styleCard: "造型要求",
      temperamentFlags: "安抚与处理",
      vaccineStatus: "疫苗",
      signedWaiverProof: "已签协议",
      metaWeight: "体重",
      metaAge: "年龄",
      metaLastGroom: "上次美容",
      metaOwner: "宠主",
      metaPhone: "电话",
      metaPreferred: "期望时间",
      metaWrittenIn: "填写语言",
      valueLbs: "{n} 磅",
      valueYears: "{n} 岁",
      valueWeeksAgo: "{n} 周前",
      valueMinutes: "{n} 分钟",
      valueExtraMinutes: "+{n} 分钟",
      estPrice: "价格",
      estTime: "时长",
      estDemat: "开结",
      nextStep: "下一步：",
      styleBody: "身体",
      styleFace: "脸部",
      styleEars: "耳朵",
      styleWhiskers: "胡须",
      whiskersKeep: "保留自然胡须",
      whiskersTidy: "常规修整",
      ownerNotes: "宠主备注",
      notesUntranslated: "原文显示：演示版不提供翻译",
      flagSenior: "老年犬照护",
      flagAnxious: "易紧张，需一对一",
      flagDryer: "怕吹风机",
      flagPaws: "脚掌敏感",
      flagReactive: "对其他狗有反应",
      flagCalm: "性格平稳，常规处理",
      noMedical: "未报告健康问题。",
      vaxVerified: "已核验",
      vaxExpiring: "即将到期",
      vaxExpired: "已过期",
      vaxExpiredNote: "有疫苗已过期。美容前请向宠主索取更新后的记录。",
      vaxCheckedOn: "系统于 {date} 核验",
      vaxLegacy: "此记录早于系统核验功能，请对照纸质记录确认日期。",
      dateExpired: "{date}（已过期）",
      vaxMissing: "未提供",
      vaxMissingNote: "到店时需出示纸质证明。",
      vaxClinic: "诊所",
      vaxRabies: "狂犬疫苗",
      vaxDhpp: "DHPP 核心疫苗",
      vaxBordetella: "犬窝咳疫苗",
      waiverMatting: "打结/剃毛条款",
      waiverSenior: "老年犬舒适条款",
      waiverCancel: "取消条款",
      signedBy: "签字人",
      signedOn: "签署时间",
      viewSigned: "查看已签协议",
      hideSigned: "收起已签协议",
      printSigned: "打印",
      photoAlt: "{name} 的毛况照片",
      signatureAlt: "宠主签名",
      typedSignature: "输入式签名",
      signedIn: "签署语言",
      agreementVersion: "协议版本",
      agreementRef: "参考编号",
      signedDocLegacy: "此卡片签署于 GroomShield 保存协议原文之前。以下文本根据门店当前政策重建，可能与宠主当时看到的内容不同。",
      signedDocMismatch: "已保存的协议与其参考编号不符，请勿依赖此副本。",
      signedDocLanguage: "按签署时的语言（{language}）显示。",
      qrAlt: "预检链接二维码",
      policiesTitle: "门店条款",
      fieldSalonName: "门店名称",
      fieldCity: "城市 / 街区",
      fieldDematRate: "开结费（每 15 分钟，$）",
      fieldCancelHours: "提前取消时限（小时）",
      shareLinkTitle: "预检链接与二维码",
      shareLinkBody: "演示版中，这个链接只在当前浏览器里打开预检：提交的卡片和政策修改都只保存在你浏览器的演示沙盒里。沙龙账号开放后，同一个链接和二维码可以放进 Instagram 简介、预约确认短信或前台。",
      shareLinkLabel: "预检链接",
      qrCaption: "{salon}：到店前预检",
      copyLink: "复制预检链接",
      copied: "已复制",
      saveSettings: "保存门店条款",
      saved: "已保存",
    },
    waiver: {
      title: "免费宠物美容开结与爽约协议生成器",
      subtitle: "30秒生成专业、温和的门店条款（支持中/英/日/韩），直接粘贴到官网、MoeGo 或 Square，永久免费。",
      salonName: "门店名称",
      city: "所在城市",
      cancelWindow: "提前取消时限",
      noShowFee: "临时取消/爽约收费",
      dematFee: "额外开结费（每15分钟）",
      includeThreeStrike: "包含“三次严重打结拒接”条款",
      includeSenior: "包含老年犬“舒适优于美观”条款",
      includeDoubleCoat: "包含双层毛犬种不建议剃光提醒",
      includeLatePickup: "包含超时滞留/晚接看护费条款",
      copyText: "一键复制协议文本",
      copied: "已复制到剪贴板",
      printPdf: "打印 / 导出 PDF",
      upgradeBannerTitle: "想让宠主拍照上传毛况并自动在线签字？",
      upgradeBannerBody: "GroomShield 可以把这样的条款放进一条 60 秒手机预检链接，附带毛况照片检查与电子签字。演示中展示的是一家示例门店的条款。",
      upgradeCta: "体验预检演示",
      copyFailed: "复制失败，请手动选中文本后复制。",
    },
    risk: {
      low: "低打结风险",
      moderate: "轻中度缠结",
      high: "高打结/板结风险",
      short: { low: "低风险", moderate: "中风险", high: "高风险" },
    },
    demo: {
      bannerTitle: "演示环境：请勿填写真实个人信息。",
      bannerBody: "请使用虚构的姓名、电话和邮箱。您提交的内容仅在当前浏览器中可见，可能随时重置，24 小时后将无法再打开。",
      sampleBadge: "示例结果（演示），并非真实核验",
      sampleBadgeShort: "示例",
      requestError: "提交未成功，请检查填写内容后重试。",
      photoError: "无法读取这张照片，请换一张 JPEG 或 PNG 图片。",
      loadError: "暂时无法加载门店的最新信息，请稍后重试。",
      retry: "重试",
      loading: "正在加载门店的最新信息…",
      tourDesk: "打开美容师工作台",
      tourSite: "了解 GroomShield",
    },
    auth: {
      loginTitle: "登录您的门店工作台",
      loginSubtitle: "输入您的工作邮箱，我们会发送登录链接和 6 位验证码，无需密码。",
      emailLabel: "邮箱",
      sendLink: "发送登录链接",
      sending: "发送中…",
      sentTitle: "请查收邮件",
      sentBody: "如果邮箱有效，登录邮件已在发送途中。请打开邮件中的链接，或在此输入 6 位验证码。两者都会在短时间后失效。",
      codeLabel: "6 位验证码",
      verifyCode: "验证并登录",
      useDifferentEmail: "换一个邮箱",
      haveCode: "我已有验证码",
      passwordTitle: "使用密码登录",
      passwordHint: "仅供测试账号使用。",
      passwordLabel: "密码",
      passwordSubmit: "登录",
      errorCredentials: "邮箱或密码不正确。",
      confirmTitle: "完成登录",
      confirmBody: "点击按钮，在此设备上登录。",
      confirmButton: "继续",
      errorInvalidLink: "此登录链接或验证码无效或已过期，请重新获取。",
      errorRateLimited: "尝试次数过多，请几分钟后再试。",
      errorEmail: "请输入有效的邮箱地址。",
      errorGeneric: "出了点问题，请重试。",
      unavailableTitle: "此环境暂未开放登录",
      unavailableBody: "此环境尚未开启门店账号，您仍可体验演示工作台。",
      tryDemo: "打开美容师工作台",
      tryIntake: "体验预检演示",
      demoHint: "只是想看看？演示无需账号。",
      privacyNote: "您的邮箱仅用于登录以及就门店账号与您联系。",
      signedInAs: "已登录：",
      signOut: "退出登录",
      noSalonTitle: "您的门店尚未开通",
      noSalonBody: "您已登录，但此账号尚未关联门店。门店开通功能即将上线，在此之前可以通过演示工作台了解美容师工作台。",
      checking: "正在检查登录状态…",
    },
  },
  ja: {
    nav: {
      overview: "概要",
      intakeDemo: "事前チェックのデモ",
      dashboard: "トリマーデスク",
      waiverTool: "同意書ジェネレーター",
      templates: "テンプレート",
      tryIntake: "事前チェックを試す",
      signIn: "ログイン",
      menu: "メニュー",
      language: "言語",
      closeMenu: "メニューを閉じる",
    },
    footer: {
      tagline: "トリミングサロン向けの来店前事前チェックと毛玉同意書の電子署名。4か国語に対応。",
      worksWith: "MoeGo・Square Appointments・Vagaro・Gingr・Setmoreと併用できます。",
      productTitle: "製品",
      toolsTitle: "無料ツール",
      languageTitle: "言語",
      copyright: "© 2026 GroomShield",
    },
    home: {
      kicker: "ブティック＆アジアンフュージョン専門サロン向け",
      headline: "毛玉トラブルと仕上がり認識ズレを、ご来店前にゼロへ。",
      subheadline:
        "1つのリンクを共有するだけ。写真から毛玉リスクをAI診断し、日・英・中・韓の4言語でカット希望を翻訳。ワクチン証明の自動読み取りと同意書サインまで完結します。",
      ctaPrimary: "事前チェックを試す",
      ctaSecondary: "トリマーデスクを開く",
      trustLine: "MoeGo・Gingr・Square・Setmore・電話予約のまま導入可能。乗り換え不要。",
      howTitle: "ご来店前の穏やかな60秒ステップ",
      howSubtitle:
        "Instagramや公式サイト、SMSにリンクを貼るだけ。すべてのワンちゃんが事前確認・見積もり・同意済みでご来店します。",
      steps: [
        {
          num: "1",
          title: "写真で被毛・毛玉チェック",
          body: "スマホ写真から被毛の密度・毛玉リスク・必要な追加時間と目安料金を事前にご案内します。",
        },
        {
          num: "2",
          title: "4言語カット＆性格カルテ",
          body: "飼い主さまが母国語で入力したテディベア等のカット希望やドライヤー苦手情報を、トリマーの希望言語に自動変換。",
        },
        {
          num: "3",
          title: "ワクチンOCR＆電子同意書",
          body: "接種証明書の写真から期限を自動読み取り。毛玉・シニア犬・48時間前キャンセル規定の電子署名を取得します。",
        },
      ],
      scenariosTitle: "バンクーバーのサロンのサンプルカルテ",
      scenariosSubtitle:
        "アジアンフュージョン、毛玉リスクの高いドゥードル、繊細なシニア犬の3ケースを確認できます。",
      prepCard: {
        name: "Mochi",
        breed: "トイプードル、8ポンド",
        badge: "毛玉リスク低",
        priceLabel: "料金",
        price: "$115–$130 CAD",
        timeLabel: "所要時間",
        time: "110分",
        facts: ["ジャパニーズ丸カット", "ワクチン確認済み", "同意書に署名済み"],
        salon: "Kumo Pet Atelier（バンクーバー）",
      },
      scenarios: [
        {
          name: "Boba",
          breed: "ミディアム ゴールデンドゥードル、38ポンド",
          badge: "毛玉リスク高",
          facts: ["前回のトリミングから10週間", "毛玉取りに45分を追加確保", "短め仕上げの同意書に署名済み"],
        },
        {
          name: "Mochi",
          breed: "トイプードル、8ポンド",
          badge: "毛玉リスク低",
          facts: ["毎日ブラッシング", "ジャパニーズ丸カット", "ワクチン確認済み"],
        },
        {
          name: "Yuzu",
          breed: "シニア マルチーズ、12歳",
          badge: "毛玉リスク中",
          facts: ["ドライヤーが苦手、静かな枠", "シニア犬条項に署名済み", "狂犬病ワクチンの期限が間近"],
        },
      ],
      closingTitle: "サンプルのワンちゃんで試す",
      closingBody: "デモは架空のデータを使っており、アカウントは不要です。",
    },
    intake: {
      title: "ご来店前 被毛＆スタイルチェック",
      subtitle:
        "所要時間60秒。愛犬に最適な施術時間・優しいケア準備・正確な目安料金を事前に確認できます。",
      step1: "1. 被毛写真",
      step2: "2. スタイル＆性格",
      step3: "3. ワクチン",
      step4: "4. 同意・署名",
      quickSamples: "サンプルのワンちゃんで試す",
      uploadCoatLabel: "ワンちゃんの被毛写真をアップロード",
      uploadCoatHint: "JPG / PNG — 耳裏・足回り・全体の毛並みが分かる写真",
      petName: "ペットのお名前",
      breed: "犬種 / ミックス",
      weightLbs: "おおよその体重 (lbs)",
      ageYears: "年齢（歳）",
      lastGroomWeeks: "前回のトリミングから（週）",
      brushFreq: "ご自宅でのブラッシング頻度",
      brushDaily: "毎日〜2日に1回",
      brushWeekly: "週に1回程度",
      brushRarely: "ほとんどしていない",
      analyzeBtn: "被毛チェックと目安料金",
      analyzing: "被毛をチェック中…",
      assessmentTitle: "ご来店前の被毛チェック結果",
      mattingRisk: "毛玉リスク",
      estTime: "目安施術時間",
      estPrice: "目安料金",
      extraDemat: "毛玉取り目安",
      shaveAlertTitle: "負担軽減のための短めカットのご案内",
      shaveAlertBody:
        "皮膚に近いフェルト状の毛玉は無理にとかすと強い痛みを伴います。安全のため短めのバリカン仕上げをご提案する場合がございます。",
      styleTitle: "ご希望のスタイルと詳細",
      bodyLength: "ボディの長さ希望",
      facePref: "お顔・マズルの雰囲気",
      earPref: "お耳・しっぽの希望",
      keepWhiskers: "おひげ・自然な眉周りを残す（短く剃らない）",
      customNotes: "その他のご要望（どの言語でも入力可）",
      customNotesPlaceholder: "例：頬は丸くふんわり、足先は丸く、お耳は自然に整えてほしい...",
      temperamentTitle: "安心ケア・貸切枠チェック",
      flagSenior: "シニア犬（9歳以上 — 体調・休憩最優先）",
      flagAnxious: "緊張しやすい・音に敏感（静かな1対1枠を希望）",
      flagDryer: "強風ドライヤーが苦手",
      flagPaws: "足先・爪切り・お顔周りが苦手",
      flagReactive: "他のワンちゃんが苦手（貸切受け渡し希望）",
      medicalNotes: "皮膚トラブル、アレルギー、関節の不安など",
      vaccineTitle: "ワクチン証明の自動確認",
      vaccineSubtitle: "動物病院の領収書や証明書を撮影すると、有効期限を読み取ってサロンに届けます。",
      uploadVaccineBtn: "証明書をアップロード",
      useSampleVaccine: "サンプルを使う",
      verifyingVaccine: "証明書を読み取り中…",
      skipVaccine: "今はスキップ",
      waiverTitle: "施術前同意書のご確認と署名",
      waiverSubtitle: "愛犬の安全と穏やかな予約運営のため、内容をご確認のうえご署名ください。",
      ownerName: "飼い主さまお名前",
      ownerPhone: "携帯番号（お迎えのご連絡用）",
      ownerEmail: "メールアドレス",
      preferredDate: "ご希望日時",
      clauseMatting:
        "毛玉・負担軽減ポリシー：強い毛玉の無理なブラッシングは行わず、15分単位の追加料金または安全重視の短め仕上げに同意します。",
      clauseSenior:
        "シニア犬ケアポリシー：健康状態を正確に申告し、見た目よりも体調と安全を最優先することに同意します。",
      clauseCancel:
        "キャンセル規定：予約変更・キャンセルは{hours}時間前までにご連絡ください。直前キャンセルや無断キャンセルには規定料金が発生します。",
      signBelow: "ご署名",
      clearSig: "書き直す",
      submitIntake: "署名して送信",
      submitting: "送信中…",
      back: "戻る",
      continue: "次へ",
      successTitle: "{salon}へ事前カルテを送信しました",
      successSubtitle: "被毛写真、翻訳済みのオーダー、ワクチン期限、署名がトリマーに届きました。",
      viewInDashboard: "デスクでカルテを開く",
      submitAnother: "別のペットを登録",
      stepsLabel: "ステップ",
      stepDone: "完了",
      scanning: "写真からワンちゃんを確認しています…",
      noPetFound: "写真からワンちゃんを検出できませんでした。下で犬種を選んでください。",
      photoMatch: "写真の判定：{breed}（{percent}%）",
      breedSelected: "犬種：{breed}",
      breedFromPhoto: "写真から推定",
      altCoatPhoto: "ワンちゃんの被毛写真",
      altPetCrop: "写真から切り出したワンちゃん",
      coatHighBadge: "じっくりケア枠",
      coatHighNote:
        "ふんわりボリュームのある被毛のため、トリマーが約{minutes}分の優しいケア枠を確保いたします。皮膚近くに絡まりがある場合は、お預かり時に負担の少ない長さを一緒にご相談いたします。",
      coatModerateBadge: "優しいブラッシング枠",
      coatModerateNote: "耳裏やハーネス周りを丁寧にほぐすため、約{minutes}分のゆとりを確保いたします。",
      coatLowBadge: "被毛状態良好",
      coatLowNote: "とても綺麗な被毛状態です。通常枠でご希望のスタイルを丁寧に仕上げられます。",
      estMinutes: "約{minutes}分",
      defaultBodyLength: "1/2インチのふんわりカット（または楽な長さ）",
      defaultFace: "丸くやわらかいテディベア顔",
      defaultEars: "ふんわり丸いお耳",
      defaultPreferredDate: "12月12日（土）午前10:00",
      vaccineRabies: "狂犬病ワクチン期限",
      vaccineDhpp: "混合ワクチン（DHPP）期限",
      vaccineBordetella: "ケンネルコフ（ボルデテラ）期限",
      vaccineVerified: "確認済み（{percent}%）",
      vaccineExpiredNote: "期限切れのワクチンがあります。このままチェックインを送信できますが、サロンから最新の証明書をお願いする場合があります。",
      errVaccineExpired: "ワクチンの確認が無効になりました。もう一度証明書を追加するか、このステップをスキップしてください。",
      agreementTitle: "{salon} 施術・毛玉・キャンセル規約",
      showFullText: "全文を表示",
      showLess: "折りたたむ",
      ownerNamePlaceholder: "例：山田 花子",
      errContact: "お名前と携帯番号を入力してください。",
      errPetName: "ペットのお名前を入力してください。",
      errClauses: "上の同意項目すべてにチェックを入れてください。",
      errSignature: "上の枠に手書きするか、お名前を入力して署名してください。",
      errAgreementChanged: "ご確認中にサロンが同意書を更新しました。もう一度お読みいただき、チェックを入れて署名してください。",
      agreementUpdated: "同意書の内容が変わりました。お読みのうえ、もう一度チェックと署名をお願いします。",
      agreementOutdated: "このページは最新ではありません。再読み込みしてサロンの最新の同意書をご確認ください。",
      reload: "再読み込み",
      sigMethod: "署名方法",
      sigDraw: "手書き",
      sigType: "名前入力",
      sigSigned: "署名済み",
      sigPlaceholder: "ここに指またはマウスで署名してください",
      sigTypedEmpty: "署名するには上にフルネームを入力してください",
      sigTypedHelp: "入力による署名は、上に入力されたフルネームです。",
      sigTypedCaption: "入力による署名",
      sigLegal: "電子署名には日時が記録され、この同意書と一緒に保存されます。",
      receiptTitle: "署名済みの同意書",
      receiptSignedBy: "{name} さまが {date} に署名",
      receiptVersion: "同意書バージョン {version}、参照番号 {ref}",
      petAndBreed: "{pet}（{breed}）",
      altSignature: "ご署名",
      viewSigned: "同意書を見る",
      hideSigned: "同意書を閉じる",
      printSigned: "印刷 / PDF 保存",
      successDemoNote: "デモ：サロンに届いたカルテを確認できます。",
      noShowFeeValue: "ご予約料金の{percent}%",
    },
    dashboard: {
      title: "トリマーデスク",
      tabQueue: "カルテ",
      tabSettings: "サロンリンクと規定",
      summaryLabel: "受付状況の概要",
      filterLabel: "カルテを絞り込む",
      statTotal: "合計",
      statMatting: "毛玉注意",
      statQuiet: "静か枠が必要",
      statVerified: "ワクチン確認済み",
      filterAll: "すべて",
      filterHighMat: "毛玉リスク",
      filterQuiet: "静か枠/シニア",
      filterPending: "要確認",
      emptyFilter: "この条件に合うカルテはありません。",
      groomerLangLabel: "表示言語",
      approveBtn: "通常枠で承認",
      quietSlotBtn: "静か枠を割り当て",
      callNeededBtn: "電話確認が必要",
      statusPending: "要確認",
      statusApproved: "承認済み",
      statusQuiet: "静か枠",
      statusCall: "要電話",
      coatReport: "被毛と見積もり",
      styleCard: "カットとスタイル",
      temperamentFlags: "ハンドリング",
      vaccineStatus: "ワクチン",
      signedWaiverProof: "署名済み同意書",
      metaWeight: "体重",
      metaAge: "年齢",
      metaLastGroom: "前回のトリミング",
      metaOwner: "飼い主",
      metaPhone: "電話",
      metaPreferred: "希望日時",
      metaWrittenIn: "入力言語",
      valueLbs: "{n} ポンド",
      valueYears: "{n} 歳",
      valueWeeksAgo: "{n} 週間前",
      valueMinutes: "{n} 分",
      valueExtraMinutes: "+{n} 分",
      estPrice: "料金",
      estTime: "所要時間",
      estDemat: "毛玉取り",
      nextStep: "次の対応：",
      styleBody: "ボディ",
      styleFace: "顔",
      styleEars: "耳",
      styleWhiskers: "ひげ",
      whiskersKeep: "自然に残す",
      whiskersTidy: "標準カット",
      ownerNotes: "飼い主のメモ",
      notesUntranslated: "原文のまま表示（デモでは翻訳しません）",
      flagSenior: "シニアへの配慮",
      flagAnxious: "不安が強い・1対1",
      flagDryer: "ドライヤーが苦手",
      flagPaws: "足先が敏感",
      flagReactive: "他の犬に反応する",
      flagCalm: "落ち着いている・通常対応",
      noMedical: "健康上の申告はありません。",
      vaxVerified: "確認済み",
      vaxExpiring: "期限間近",
      vaxExpired: "期限切れ",
      vaxExpiredNote: "期限切れのワクチンがあります。施術前に最新の証明書をご依頼ください。",
      vaxCheckedOn: "{date} にサーバーで確認",
      vaxLegacy: "サーバー確認の導入前に記録されました。紙の証明書で日付をご確認ください。",
      dateExpired: "{date}（期限切れ）",
      vaxMissing: "未提出",
      vaxMissingNote: "ご来店時に紙の証明書を確認します。",
      vaxClinic: "動物病院",
      vaxRabies: "狂犬病",
      vaxDhpp: "DHPP（混合）",
      vaxBordetella: "ボルデテラ",
      waiverMatting: "毛玉・丸刈り規定",
      waiverSenior: "シニア配慮条項",
      waiverCancel: "キャンセル規定",
      signedBy: "署名者",
      signedOn: "署名日時",
      viewSigned: "署名済み同意書を見る",
      hideSigned: "同意書を閉じる",
      printSigned: "印刷",
      photoAlt: "{name}の被毛写真",
      signatureAlt: "飼い主の署名",
      typedSignature: "入力による署名",
      signedIn: "署名言語",
      agreementVersion: "同意書バージョン",
      agreementRef: "参照番号",
      signedDocLegacy: "このカードは GroomShield が同意書の本文を保存する前に署名されました。以下はサロンの現在のポリシーから再構成したもので、飼い主さまが見た内容と異なる場合があります。",
      signedDocMismatch: "保存された同意書が参照番号と一致しません。この写しには依拠しないでください。",
      signedDocLanguage: "署名時の言語（{language}）で表示しています。",
      qrAlt: "事前チェックリンクのQRコード",
      policiesTitle: "サロン規定",
      fieldSalonName: "サロン名",
      fieldCity: "エリア / 都市",
      fieldDematRate: "毛玉取り料金（15分あたり、$）",
      fieldCancelHours: "キャンセル期限（時間）",
      shareLinkTitle: "事前チェックリンクとQRコード",
      shareLinkBody: "デモでは、このリンクはこのブラウザでのみ事前チェックを開きます。送信内容とポリシーの変更は、このブラウザのデモ用サンドボックスにだけ保存されます。サロンアカウントの提供開始後は、同じリンクとQRコードをInstagramのプロフィール、予約確認、受付に置けます。",
      shareLinkLabel: "事前チェックリンク",
      qrCaption: "{salon}：事前チェック",
      copyLink: "リンクをコピー",
      copied: "コピーしました",
      saveSettings: "サロン規定を保存",
      saved: "保存しました",
    },
    waiver: {
      title: "無料・毛玉＆キャンセル同意書ジェネレーター",
      subtitle: "日・英・中・韓対応の丁寧なサロン規定を30秒で作成。公式サイトやMoeGoにそのまま貼り付けられます。",
      salonName: "サロン名",
      city: "エリア / 都市",
      cancelWindow: "キャンセル期限",
      noShowFee: "直前キャンセル・無断欠席料",
      dematFee: "毛玉取り料金（15分あたり）",
      includeThreeStrike: "重度毛玉3回繰り返しお断り規定を含める",
      includeSenior: "シニア犬の安全最優先条項を含める",
      includeDoubleCoat: "ダブルコート犬種の丸刈り注意を含める",
      includeLatePickup: "お迎え遅延・一時預かり料金を含める",
      copyText: "規定テキストをコピー",
      copied: "コピーしました",
      printPdf: "印刷 / PDF保存",
      upgradeBannerTitle: "被毛写真と電子署名を自動化しませんか？",
      upgradeBannerBody: "GroomShieldなら、このような規定を被毛の写真チェックと電子署名つきの60秒スマホリンクにできます。デモではサンプルサロンの規定を表示します。",
      upgradeCta: "事前チェックを試す",
      copyFailed: "コピーできませんでした。テキストを選択して手動でコピーしてください。",
    },
    risk: {
      low: "毛玉リスク低",
      moderate: "軽〜中度の絡まり",
      high: "重度毛玉リスク",
      short: { low: "低リスク", moderate: "中リスク", high: "高リスク" },
    },
    demo: {
      bannerTitle: "デモ環境です。実際の個人情報は入力しないでください。",
      bannerBody: "氏名・電話番号・メールアドレスは架空のものをご利用ください。送信した内容はこのブラウザでのみ表示され、予告なくリセットされることがあり、24時間後には開けなくなります。",
      sampleBadge: "サンプル結果（デモ）。実際の確認ではありません",
      sampleBadgeShort: "サンプル",
      requestError: "送信できませんでした。入力内容をご確認のうえ、もう一度お試しください。",
      photoError: "この写真を読み込めませんでした。JPEG または PNG 画像でお試しください。",
      loadError: "サロンの最新情報を読み込めませんでした。しばらくしてからもう一度お試しください。",
      retry: "再試行",
      loading: "サロンの最新情報を読み込んでいます…",
      tourDesk: "トリマーデスクを開く",
      tourSite: "GroomShield について",
    },
    auth: {
      loginTitle: "サロンデスクにログイン",
      loginSubtitle: "仕事用のメールアドレスを入力してください。ログインリンクと6桁のコードをお送りします。パスワードは不要です。",
      emailLabel: "メールアドレス",
      sendLink: "ログインリンクを送信",
      sending: "送信中…",
      sentTitle: "メールをご確認ください",
      sentBody: "アドレスが有効であれば、ログイン用のメールをお送りしました。メール内のリンクを開くか、6桁のコードをここに入力してください。どちらも短時間で無効になります。",
      codeLabel: "6桁のコード",
      verifyCode: "確認してログイン",
      useDifferentEmail: "別のメールアドレスを使う",
      haveCode: "コードをお持ちの方",
      passwordTitle: "パスワードでログイン",
      passwordHint: "テスト用アカウント専用です。",
      passwordLabel: "パスワード",
      passwordSubmit: "ログイン",
      errorCredentials: "メールアドレスまたはパスワードが正しくありません。",
      confirmTitle: "ログインを完了",
      confirmBody: "ボタンを押して、この端末でログインします。",
      confirmButton: "続ける",
      errorInvalidLink: "このログインリンクまたはコードは無効か、有効期限が切れています。もう一度リクエストしてください。",
      errorRateLimited: "試行回数が多すぎます。数分後にもう一度お試しください。",
      errorEmail: "有効なメールアドレスを入力してください。",
      errorGeneric: "問題が発生しました。もう一度お試しください。",
      unavailableTitle: "ここではまだログインできません",
      unavailableBody: "この環境ではサロンアカウントが有効になっていません。デモデスクはお試しいただけます。",
      tryDemo: "トリマーデスクを開く",
      tryIntake: "事前チェックを試す",
      demoHint: "まずは見てみたい方へ：デモはアカウント不要です。",
      privacyNote: "メールアドレスは、ログインとサロンアカウントに関するご連絡にのみ使用します。",
      signedInAs: "ログイン中：",
      signOut: "ログアウト",
      noSalonTitle: "サロンの設定がまだ完了していません",
      noSalonBody: "ログイン済みですが、このアカウントはまだサロンに紐づいていません。サロン設定はまもなく公開予定です。それまではデモデスクで機能をご確認いただけます。",
      checking: "ログイン状態を確認中…",
    },
  },
  ko: {
    nav: {
      overview: "소개",
      intakeDemo: "사전 체크 데모",
      dashboard: "미용사 데스크",
      waiverTool: "동의서 생성기",
      templates: "양식 모음",
      tryIntake: "사전 체크 체험하기",
      signIn: "로그인",
      menu: "메뉴",
      language: "언어",
      closeMenu: "메뉴 닫기",
    },
    footer: {
      tagline: "애견미용실을 위한 방문 전 사전 체크와 털 엉킴 동의서 전자 서명. 4개 국어 지원.",
      worksWith: "MoeGo, Square Appointments, Vagaro, Gingr, Setmore와 함께 사용할 수 있습니다.",
      productTitle: "제품",
      toolsTitle: "무료 도구",
      languageTitle: "언어",
      copyright: "© 2026 GroomShield",
    },
    home: {
      kicker: "부티크 및 아시안 퓨전 애견미용실 전용",
      headline: "아이가 미용실에 들어오기 전에 엉킴 분쟁을 예방하세요.",
      subheadline:
        "공유 가능한 사전 체크 링크 하나로 사진 기반 털 엉킴 진단, 한·영·중·일 4개 국어 가위컷 스타일 번역, 예방접종 OCR 확인, 전자 동의서 서명까지—MoeGo나 Square 교체 없이 바로 연동됩니다.",
      ctaPrimary: "사전 체크 체험하기",
      ctaSecondary: "미용사 데스크 열기",
      trustLine: "MoeGo, Gingr, Square, Setmore 또는 전화 예약과 그대로 함께 사용 가능.",
      howTitle: "방문 전 60초 사전 체크 리추얼",
      howSubtitle:
        "인스타그램 프로필, 웹사이트, 문자 답장에 링크만 올리세요. 모든 아이가 사전 진단·견적·동의 완료 상태로 방문합니다.",
      steps: [
        {
          num: "1",
          title: "사진 모질·엉킴 사전 진단",
          body: "보호자가 올린 사진으로 모량, 엉킴 위험 부위, 추가 풀기 시간 및 예상 금액 범위를 미리 안내합니다.",
        },
        {
          num: "2",
          title: "4개 국어 스타일 & 예민도 분류",
          body: "보호자가 편한 언어(한국어/영어/중국어/일본어)로 작성한 테디베어 컷 요청과 드라이어 민감도를 미용사 언어로 즉시 번역합니다.",
        },
        {
          num: "3",
          title: "접종표 OCR & 전자 서명 보호",
          body: "병원 영수증 사진에서 광견병/종합백신 만료일을 자동 추출하고 엉킴·노령견·48시간 취소 동의서 서명을 저장합니다.",
        },
      ],
      scenariosTitle: "밴쿠버 부티크 살롱 샘플 케이스",
      scenariosSubtitle:
        "아시안 퓨전 푸들, 엉킴 심한 골든두들, 예민한 노령 말티즈 3가지 샘플 시나리오를 확인해보세요.",
      prepCard: {
        name: "Mochi",
        breed: "토이 푸들, 8파운드",
        badge: "엉킴 위험 낮음",
        priceLabel: "가격",
        price: "$115–$130 CAD",
        timeLabel: "소요 시간",
        time: "110분",
        facts: ["재패니즈 라운드 컷", "예방접종 확인 완료", "동의서 서명 완료"],
        salon: "Kumo Pet Atelier, 밴쿠버",
      },
      scenarios: [
        {
          name: "Boba",
          breed: "미디엄 골든두들, 38파운드",
          badge: "엉킴 위험 높음",
          facts: ["마지막 미용 후 10주 경과", "엉킴 풀기 45분 추가 확보", "짧은 클리핑 동의서 서명 완료"],
        },
        {
          name: "Mochi",
          breed: "토이 푸들, 8파운드",
          badge: "엉킴 위험 낮음",
          facts: ["매일 빗질", "재패니즈 라운드 컷", "예방접종 확인 완료"],
        },
        {
          name: "Yuzu",
          breed: "노령 말티즈, 12세",
          badge: "엉킴 위험 보통",
          facts: ["드라이어 민감, 조용한 타임", "노령견 조항 서명 완료", "광견병 접종 만료 임박"],
        },
      ],
      closingTitle: "샘플 강아지로 체험해 보세요",
      closingBody: "데모는 가상의 데이터를 사용하며 계정이 필요 없습니다.",
    },
    intake: {
      title: "방문 전 모질 & 스타일 체크",
      subtitle:
        "60초면 완료됩니다. 스타일리스트가 충분한 시간과 순한 도구를 준비하고 정확한 예상 금액을 안내해 드립니다.",
      step1: "1. 모질 사진",
      step2: "2. 스타일 & 성향",
      step3: "3. 예방접종",
      step4: "4. 동의 & 서명",
      quickSamples: "샘플 강아지로 체험",
      uploadCoatLabel: "강아지 털 상태가 잘 보이는 사진 업로드",
      uploadCoatHint: "JPG / PNG — 귀 뒤, 다리, 몸통 털 상태가 보이는 사진",
      petName: "반려동물 이름",
      breed: "견종 / 믹스",
      weightLbs: "예상 체중 (lbs)",
      ageYears: "나이 (살)",
      lastGroomWeeks: "마지막 미용 후 경과 (주)",
      brushFreq: "가정 내 빗질 빈도",
      brushDaily: "매일 / 이틀에 한 번",
      brushWeekly: "주 1회 정도",
      brushRarely: "거의 안 함 / 최근 못 함",
      analyzeBtn: "모질 확인 & 예상 금액",
      analyzing: "모질 확인 중…",
      assessmentTitle: "방문 전 모질 사전 견적",
      mattingRisk: "엉킴 위험도",
      estTime: "예상 소요시간",
      estPrice: "예상 금액",
      extraDemat: "엉킴 풀기 여유",
      shaveAlertTitle: "스트레스 방지 짧은 클리핑 안내",
      shaveAlertBody:
        "피부에 밀착된 심한 엉킴을 무리하게 빗으면 아이가 큰 통증을 느낍니다. 피부 보호를 위해 짧은 컷이 필요할 수 있으며 픽업 전 미리 상담드립니다.",
      styleTitle: "원하는 스타일 및 세부 요청",
      bodyLength: "몸통 털 길이 요청",
      facePref: "얼굴 / 머즐 스타일",
      earPref: "귀 & 꼬리 스타일",
      keepWhiskers: "수염과 자연스러운 눈썹 라인 유지 (바짝 밀지 않음)",
      customNotes: "추가 스타일 요청 (어떤 언어로도 작성 가능)",
      customNotesPlaceholder: "예: 볼살은 둥근 곰돌이 느낌으로, 발끝은 동그랗게 정리해 주세요...",
      temperamentTitle: "안심 케어 & 1:1 조용한 시간 배정",
      flagSenior: "노령견 (9세 이상 — 컨디션 및 휴식 최우선)",
      flagAnxious: "소음·긴장에 예민함 (조용한 1:1 타임 요청)",
      flagDryer: "강한 드라이어 바람에 민감함",
      flagPaws: "발 만지기, 발톱 정리, 얼굴 터치에 예민함",
      flagReactive: "다른 강아지에게 예민함 (단독 입장 희망)",
      medicalNotes: "피부 민감도, 알레르기, 종기, 관절 특이사항",
      vaccineTitle: "예방접종 자동 확인",
      vaccineSubtitle: "동물병원 접종표나 영수증 사진을 올리면 만료일을 읽어 살롱에 전달합니다.",
      uploadVaccineBtn: "접종 기록 업로드",
      useSampleVaccine: "샘플 기록 사용",
      verifyingVaccine: "기록 판독 중…",
      skipVaccine: "지금은 건너뛰기",
      waiverTitle: "사전 미용 동의서 확인 및 서명",
      waiverSubtitle: "투명한 사전 약속은 아이의 안전과 편안한 미용 시간을 지켜줍니다.",
      ownerName: "보호자 성함",
      ownerPhone: "휴대폰 번호 (미용 완료 문자 안내용)",
      ownerEmail: "이메일 주소",
      preferredDate: "희망 예약 날짜/시간",
      clauseMatting:
        "엉킴 및 안전 우선 규정: 피부에 밀착된 심한 엉킴은 고통스러운 브러싱을 진행하지 않으며, 15분 단위 추가 비용 또는 안전한 짧은 클리핑에 동의합니다.",
      clauseSenior:
        "노령견 편안함 우선 규정: 건강 상태를 정확히 고지했으며, 미용 완성도보다 아이의 안전과 컨디션이 최우선임에 동의합니다.",
      clauseCancel:
        "취소 및 노쇼 규정: 일정 변경 및 취소는 최소 {hours}시간 전에 연락드리며, 당일 취소나 노쇼 시 매장 규정에 따른 위약금이 부과됨에 동의합니다.",
      signBelow: "보호자 서명",
      clearSig: "지우기",
      submitIntake: "서명하고 보내기",
      submitting: "보내는 중…",
      back: "이전",
      continue: "다음",
      successTitle: "{salon}에 사전 카드가 전송되었습니다",
      successSubtitle:
        "미용사가 모질 사진, 번역된 스타일 요청서, 접종일, 서명된 동의서를 바로 확인할 수 있습니다.",
      viewInDashboard: "데스크에서 카드 열기",
      submitAnother: "다른 반려동물 등록",
      stepsLabel: "단계",
      stepDone: "완료",
      scanning: "사진에서 강아지를 찾는 중…",
      noPetFound: "사진에서 강아지를 찾지 못했습니다. 아래에서 견종을 선택해 주세요.",
      photoMatch: "사진 인식: {breed} ({percent}%)",
      breedSelected: "견종: {breed}",
      breedFromPhoto: "사진 기반 추천",
      altCoatPhoto: "강아지 모질 사진",
      altPetCrop: "사진에서 찾은 강아지",
      coatHighBadge: "집중 케어 추천",
      coatHighNote:
        "풍성한 모질과 미용 주기를 고려해 약 {minutes}분의 부드러운 집중 케어 시간을 여유 있게 배정해 드립니다. 피부 가까이 엉킴이 있는 경우 방문 시 가장 편안한 길이를 함께 상의해 드려요.",
      coatModerateBadge: "가벼운 브러싱 케어",
      coatModerateNote: "귀 뒤와 하네스 부위를 부드럽게 정리할 수 있도록 약 {minutes}분의 여유 시간을 확보해 드립니다.",
      coatLowBadge: "모질 상태 좋음",
      coatLowNote: "모질 관리가 아주 잘 되어 있어요. 기본 시간으로 원하시는 스타일을 예쁘게 완성할 수 있습니다.",
      estMinutes: "약 {minutes}분",
      defaultBodyLength: "1/2인치 풍성한 컷 (또는 편안한 길이)",
      defaultFace: "둥글고 부드러운 곰돌이 얼굴",
      defaultEars: "풍성하고 둥근 귀",
      defaultPreferredDate: "12월 12일 (토) 오전 10:00",
      vaccineRabies: "광견병 만료일",
      vaccineDhpp: "DHPP / 종합백신 만료일",
      vaccineBordetella: "켄넬코프(보르데텔라) 만료일",
      vaccineVerified: "확인됨 ({percent}%)",
      vaccineExpiredNote: "만료된 예방접종이 있습니다. 이 체크인은 그대로 보낼 수 있지만, 매장에서 최신 접종 기록을 요청할 수 있습니다.",
      errVaccineExpired: "예방접종 확인이 더 이상 유효하지 않습니다. 기록을 다시 추가하거나 이 단계를 건너뛰세요.",
      agreementTitle: "{salon} 미용·엉킴·취소 동의서",
      showFullText: "전문 보기",
      showLess: "접기",
      ownerNamePlaceholder: "예: 김민지",
      errContact: "성함과 휴대폰 번호를 입력해 주세요.",
      errPetName: "반려동물 이름을 입력해 주세요.",
      errClauses: "위의 동의 항목에 모두 체크해 주세요.",
      errSignature: "위 칸에 직접 서명하거나 이름을 입력해 서명해 주세요.",
      errAgreementChanged: "확인하시는 동안 매장이 동의서를 업데이트했습니다. 다시 읽고 체크한 뒤 서명해 주세요.",
      agreementUpdated: "동의서 내용이 바뀌었습니다. 읽어 보신 뒤 다시 체크하고 서명해 주세요.",
      agreementOutdated: "이 페이지는 최신이 아닙니다. 새로고침하여 매장의 최신 동의서를 확인하세요.",
      reload: "새로고침",
      sigMethod: "서명 방법",
      sigDraw: "직접 서명",
      sigType: "이름 입력",
      sigSigned: "서명 완료",
      sigPlaceholder: "이곳에 손가락이나 마우스로 서명해 주세요",
      sigTypedEmpty: "서명하려면 위에 성함을 입력하세요",
      sigTypedHelp: "입력 서명은 위에 입력하신 성함입니다.",
      sigTypedCaption: "입력 서명",
      sigLegal: "전자 서명은 시간이 기록되어 이 동의서와 함께 저장됩니다.",
      receiptTitle: "서명한 동의서",
      receiptSignedBy: "{name} 님이 {date}에 서명",
      receiptVersion: "동의서 버전 {version}, 참조 번호 {ref}",
      petAndBreed: "{pet} ({breed})",
      altSignature: "보호자 서명",
      viewSigned: "서명한 동의서 보기",
      hideSigned: "동의서 닫기",
      printSigned: "인쇄 / PDF 저장",
      successDemoNote: "데모: 살롱에 도착한 카드를 확인해 보세요.",
      noShowFeeValue: "예약 서비스 금액의 {percent}%",
    },
    dashboard: {
      title: "미용사 데스크",
      tabQueue: "사전 카드",
      tabSettings: "매장 링크 & 규정",
      summaryLabel: "대기열 요약",
      filterLabel: "사전 카드 필터",
      statTotal: "전체",
      statMatting: "엉킴 주의",
      statQuiet: "조용한 타임 필요",
      statVerified: "접종 확인",
      filterAll: "전체",
      filterHighMat: "엉킴 위험",
      filterQuiet: "조용한 타임/노령",
      filterPending: "검토 필요",
      emptyFilter: "이 필터에 맞는 사전 카드가 없습니다.",
      groomerLangLabel: "카드 언어",
      approveBtn: "일반 예약 승인",
      quietSlotBtn: "조용한 타임 배정",
      callNeededBtn: "전화 확인 표시",
      statusPending: "검토 필요",
      statusApproved: "승인됨",
      statusQuiet: "조용한 타임",
      statusCall: "전화 필요",
      coatReport: "모질 & 견적",
      styleCard: "컷 & 스타일",
      temperamentFlags: "핸들링",
      vaccineStatus: "예방접종",
      signedWaiverProof: "서명된 동의서",
      metaWeight: "체중",
      metaAge: "나이",
      metaLastGroom: "마지막 미용",
      metaOwner: "보호자",
      metaPhone: "전화",
      metaPreferred: "희망 시간",
      metaWrittenIn: "작성 언어",
      valueLbs: "{n}파운드",
      valueYears: "{n}살",
      valueWeeksAgo: "{n}주 전",
      valueMinutes: "{n}분",
      valueExtraMinutes: "+{n}분",
      estPrice: "가격",
      estTime: "소요 시간",
      estDemat: "엉킴 제거",
      nextStep: "다음 단계:",
      styleBody: "몸",
      styleFace: "얼굴",
      styleEars: "귀",
      styleWhiskers: "수염",
      whiskersKeep: "자연스럽게 유지",
      whiskersTidy: "기본 정리",
      ownerNotes: "보호자 메모",
      notesUntranslated: "원문 그대로 표시(데모에서는 번역하지 않음)",
      flagSenior: "노령견 배려",
      flagAnxious: "불안, 1:1 필요",
      flagDryer: "드라이어 민감",
      flagPaws: "발 민감",
      flagReactive: "다른 개에 반응",
      flagCalm: "차분함, 일반 핸들링",
      noMedical: "보고된 건강 문제가 없습니다.",
      vaxVerified: "확인됨",
      vaxExpiring: "만료 임박",
      vaxExpired: "만료됨",
      vaxExpiredNote: "만료된 예방접종이 있습니다. 미용 전에 최신 기록을 요청하세요.",
      vaxCheckedOn: "{date}에 서버에서 확인됨",
      vaxLegacy: "서버 확인 도입 이전에 기록되었습니다. 종이 기록에서 날짜를 확인하세요.",
      dateExpired: "{date} (만료됨)",
      vaxMissing: "미제출",
      vaxMissingNote: "방문 시 종이 증명서를 확인합니다.",
      vaxClinic: "동물병원",
      vaxRabies: "광견병",
      vaxDhpp: "DHPP(종합)",
      vaxBordetella: "켄넬코프",
      waiverMatting: "엉킴 / 클리핑 규정",
      waiverSenior: "노령견 배려 조항",
      waiverCancel: "취소 규정",
      signedBy: "서명자",
      signedOn: "서명 일시",
      viewSigned: "서명된 동의서 보기",
      hideSigned: "동의서 닫기",
      printSigned: "인쇄",
      photoAlt: "{name}의 모질 사진",
      signatureAlt: "보호자 서명",
      typedSignature: "입력 서명",
      signedIn: "서명 언어",
      agreementVersion: "동의서 버전",
      agreementRef: "참조 번호",
      signedDocLegacy: "이 카드는 GroomShield가 동의서 원문을 저장하기 전에 서명되었습니다. 아래 내용은 매장의 현재 정책으로 다시 만든 것으로, 보호자가 본 내용과 다를 수 있습니다.",
      signedDocMismatch: "저장된 동의서가 참조 번호와 일치하지 않습니다. 이 사본을 신뢰하지 마세요.",
      signedDocLanguage: "서명한 언어({language})로 표시됩니다.",
      qrAlt: "사전 체크 링크 QR 코드",
      policiesTitle: "매장 규정",
      fieldSalonName: "매장 이름",
      fieldCity: "도시 / 지역",
      fieldDematRate: "엉킴 제거 비용 (15분당, $)",
      fieldCancelHours: "취소 가능 기한 (시간)",
      shareLinkTitle: "사전 체크 링크 & QR 코드",
      shareLinkBody: "데모에서는 이 링크가 이 브라우저에서만 사전 체크를 엽니다. 제출 내용과 정책 변경은 이 브라우저의 데모 샌드박스에만 저장됩니다. 살롱 계정이 열리면 같은 링크와 QR 코드를 인스타그램 프로필, 예약 확인 문자, 카운터에 둘 수 있습니다.",
      shareLinkLabel: "사전 체크 링크",
      qrCaption: "{salon} 사전 체크",
      copyLink: "링크 복사",
      copied: "복사됨",
      saveSettings: "매장 규정 저장",
      saved: "저장 완료",
    },
    waiver: {
      title: "무료 애견미용 엉킴 & 노쇼 동의서 생성기",
      subtitle: "한·영·중·일 4개 국어로 깔끔한 살롱 규정을 30초 만에 만들어 웹사이트나 MoeGo에 바로 붙여넣으세요.",
      salonName: "매장 이름",
      city: "도시 / 지역",
      cancelWindow: "취소 가능 기한",
      noShowFee: "당일 취소 / 노쇼 위약금",
      dematFee: "엉킴 추가 비용 (15분당)",
      includeThreeStrike: "심한 엉킴 3회 반복 시 이용 제한 조항 포함",
      includeSenior: "노령견 안전 우선 조항 포함",
      includeDoubleCoat: "이중모 빡빡이 클리핑 주의 안내 포함",
      includeLatePickup: "픽업 지연 / 데이케어 보호 비용 포함",
      copyText: "규정 텍스트 복사",
      copied: "클립보드에 복사됨",
      printPdf: "인쇄 / PDF 저장",
      upgradeBannerTitle: "보호자가 모질 사진과 함께 온라인 서명하게 하시겠어요?",
      upgradeBannerBody: "GroomShield는 이런 규정을 모질 사진 체크와 전자 서명이 포함된 60초 모바일 링크로 만들어 줍니다. 데모에서는 샘플 매장의 규정을 보여 줍니다.",
      upgradeCta: "사전 체크 체험하기",
      copyFailed: "복사하지 못했습니다. 텍스트를 선택해 직접 복사해 주세요.",
    },
    risk: {
      low: "엉킴 위험 낮음",
      moderate: "중간 수준 엉킴",
      high: "심한 엉킴 위험",
      short: { low: "낮음", moderate: "보통", high: "높음" },
    },
    demo: {
      bannerTitle: "데모 환경입니다. 실제 개인정보를 입력하지 마세요.",
      bannerBody: "이름, 전화번호, 이메일은 가상의 정보를 사용해 주세요. 제출한 내용은 이 브라우저에서만 보이며, 예고 없이 초기화될 수 있고 24시간이 지나면 더 이상 열 수 없습니다.",
      sampleBadge: "샘플 결과(데모), 실제 확인이 아닙니다",
      sampleBadgeShort: "샘플",
      requestError: "처리하지 못했습니다. 입력 내용을 확인한 뒤 다시 시도해 주세요.",
      photoError: "사진을 읽을 수 없습니다. JPEG 또는 PNG 이미지로 다시 시도해 주세요.",
      loadError: "매장의 최신 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
      retry: "다시 시도",
      loading: "매장의 최신 정보를 불러오는 중…",
      tourDesk: "미용사 데스크 열기",
      tourSite: "GroomShield 소개",
    },
    auth: {
      loginTitle: "살롱 데스크 로그인",
      loginSubtitle: "업무용 이메일을 입력하세요. 로그인 링크와 6자리 코드를 보내드립니다. 비밀번호는 필요 없습니다.",
      emailLabel: "이메일",
      sendLink: "로그인 링크 보내기",
      sending: "보내는 중…",
      sentTitle: "이메일을 확인하세요",
      sentBody: "주소가 유효하면 로그인 이메일이 발송됩니다. 이메일의 링크를 열거나 6자리 코드를 여기에 입력하세요. 둘 다 잠시 후 만료됩니다.",
      codeLabel: "6자리 코드",
      verifyCode: "확인 후 로그인",
      useDifferentEmail: "다른 이메일 사용",
      haveCode: "이미 코드가 있어요",
      passwordTitle: "비밀번호로 로그인",
      passwordHint: "테스트 계정 전용입니다.",
      passwordLabel: "비밀번호",
      passwordSubmit: "로그인",
      errorCredentials: "이메일 또는 비밀번호가 올바르지 않습니다.",
      confirmTitle: "로그인 완료",
      confirmBody: "버튼을 눌러 이 기기에서 로그인하세요.",
      confirmButton: "계속",
      errorInvalidLink: "로그인 링크 또는 코드가 잘못되었거나 만료되었습니다. 다시 요청해 주세요.",
      errorRateLimited: "시도 횟수가 너무 많습니다. 몇 분 후 다시 시도해 주세요.",
      errorEmail: "올바른 이메일 주소를 입력하세요.",
      errorGeneric: "문제가 발생했습니다. 다시 시도해 주세요.",
      unavailableTitle: "아직 로그인을 사용할 수 없습니다",
      unavailableBody: "이 환경에서는 살롱 계정이 아직 활성화되지 않았습니다. 데모 데스크는 체험하실 수 있습니다.",
      tryDemo: "미용사 데스크 열기",
      tryIntake: "사전 체크 체험하기",
      demoHint: "둘러보기만 하시나요? 데모는 계정 없이 이용할 수 있습니다.",
      privacyNote: "이메일은 로그인과 살롱 계정 관련 안내에만 사용됩니다.",
      signedInAs: "로그인 계정:",
      signOut: "로그아웃",
      noSalonTitle: "살롱이 아직 설정되지 않았습니다",
      noSalonBody: "로그인되었지만 이 계정은 아직 살롱에 연결되어 있지 않습니다. 살롱 설정 기능이 곧 열립니다. 그동안 데모 데스크에서 기능을 살펴보세요.",
      checking: "로그인 상태 확인 중…",
    },
  },
};
