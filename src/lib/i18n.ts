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

export interface UIStrings {
  nav: {
    overview: string;
    intakeDemo: string;
    dashboard: string;
    waiverTool: string;
    templates: string;
    tryIntake: string;
    signIn: string;
  };
  home: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    ctaPrimary: string;
    ctaSecondary: string;
    ctaWaiver: string;
    trustLine: string;
    howTitle: string;
    howSubtitle: string;
    steps: { num: string; title: string; body: string }[];
    scenariosTitle: string;
    scenariosSubtitle: string;
    tryScenario: string;
    apiNoteTitle: string;
    apiNoteBody: string;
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
  };
  dashboard: {
    title: string;
    subtitle: string;
    tabQueue: string;
    tabSettings: string;
    statTotal: string;
    statMatting: string;
    statQuiet: string;
    statVerified: string;
    filterAll: string;
    filterHighMat: string;
    filterQuiet: string;
    filterPending: string;
    groomerLangLabel: string;
    ownerWroteIn: string;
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
    shareLinkTitle: string;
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
  };
  demo: {
    bannerTitle: string;
    bannerBody: string;
    sampleBadge: string;
    requestError: string;
    photoError: string;
    /** The salon's details (policy, queue) could not be loaded; shown with a retry button. */
    loadError: string;
    retry: string;
    loading: string;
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
      intakeDemo: "Owner Intake",
      dashboard: "Groomer Desk",
      waiverTool: "Free Waiver Tool",
      templates: "Templates",
      tryIntake: "Try 60s Intake",
      signIn: "Sign in",
    },
    home: {
      eyebrow: "Built for Boutique & Asian Fusion Grooming Salons",
      headline: "Stop matting fights before the dog walks through your door.",
      subheadline:
        "One shareable pre-groom link that inspects coat photos, translates Asian Fusion cut specs across English, Chinese, Japanese & Korean, verifies vaccine receipts, and locks in signed matting & cancellation waivers—without replacing MoeGo or Square.",
      ctaPrimary: "Try Pet Owner Intake Link",
      ctaSecondary: "Open Groomer Prep Desk",
      ctaWaiver: "Free Matting Waiver Generator",
      trustLine:
        "Works alongside MoeGo, Gingr, Square, Setmore, or phone booking. Zero migration.",
      howTitle: "A calm 60-second pre-groom ritual",
      howSubtitle:
        "Drop your GroomShield link in your Instagram bio, website, or SMS reply. Every dog arrives pre-screened, pre-quoted, and pre-signed.",
      steps: [
        {
          num: "01",
          title: "Photo Coat & Matting Check",
          body: "Owners upload a quick photo. Vision AI estimates coat density, matting zones, extra dematting time, and a realistic price range upfront.",
        },
        {
          num: "02",
          title: "4-Language Cut & Anxiety Spec",
          body: "Clients pick Asian Fusion, Japanese Master, or Comfort cuts in EN/中文/日本語/한국어. Groomers read the exact recipe and noise/dryer triggers in their own language.",
        },
        {
          num: "03",
          title: "Vaccine OCR & Signed Shield",
          body: "AI extracts Rabies, DHPP & Bordetella expiry dates from vet photos and captures a timestamped matting, senior, and 48-hour cancellation waiver.",
        },
      ],
      scenariosTitle: "Live Vancouver Atelier Scenarios",
      scenariosSubtitle:
        "See how GroomShield protects margins and prevents pickup disputes across three real salon profiles.",
      tryScenario: "Preview in Groomer Desk",
      apiNoteTitle: "Provider-Agnostic AI Vision Engine",
      apiNoteBody:
        "Running in instant Demo Mode right now. Drop a Gemini, OpenAI, or Claude API key into .env.local anytime to switch to live vision analysis with zero code changes.",
    },
    intake: {
      title: "Pre-Groom Coat & Style Check",
      subtitle:
        "Takes 60 seconds. Helps your stylist reserve the right time, prepare gentle tools, and confirm accurate pricing before drop-off.",
      step1: "1. Coat Photo",
      step2: "2. Style & Comfort",
      step3: "3. Vaccines",
      step4: "4. Waiver & Sign",
      quickSamples: "No dog photo handy? Load a realistic demo pet:",
      uploadCoatLabel: "Upload a clear photo of your dog's coat",
      uploadCoatHint: "JPG or PNG — front or side view showing ears, legs & body fur",
      petName: "Pet's Name",
      breed: "Breed / Mix",
      weightLbs: "Approx. Weight (lbs)",
      ageYears: "Age (years)",
      lastGroomWeeks: "Weeks Since Last Groom",
      brushFreq: "Home Brushing Frequency",
      brushDaily: "Daily / Every 2 days",
      brushWeekly: "Once a week",
      brushRarely: "Rarely / Not recently",
      analyzeBtn: "Run AI Coat & Price Check",
      analyzing: "Inspecting coat density & matting risk...",
      assessmentTitle: "Pre-Groom Coat Estimate",
      mattingRisk: "Matting Risk",
      estTime: "Est. Table Time",
      estPrice: "Est. Range",
      extraDemat: "Dematting Buffer",
      shaveAlertTitle: "Humane Shave-Down Advisory",
      shaveAlertBody:
        "Based on coat density and brushing interval, tight knots near the skin may require a shorter humane clip rather than painful brushing. Your stylist will confirm in person at drop-off.",
      styleTitle: "Choose Your Cut & Styling Notes",
      bodyLength: "Desired Body Length",
      facePref: "Face / Muzzle Style",
      earPref: "Ears & Tail Preference",
      keepWhiskers: "Preserve long whiskers / natural brows (do not shave muzzle close)",
      customNotes: "Extra Styling Requests (write in any language)",
      customNotesPlaceholder:
        "e.g. Keep fluffy teddy bear cheeks, round paws, leave tail like a plume...",
      temperamentTitle: "Comfort & Quiet-Slot Triage",
      flagSenior: "Senior dog (9+ yrs — comfort & gentle breaks prioritized)",
      flagAnxious: "Anxious or nervous in busy salons (request quiet 1-on-1 slot)",
      flagDryer: "Sensitive to high-velocity blow dryers",
      flagPaws: "Sensitive about paws, nails, or face handling",
      flagReactive: "Reactive around other dogs (needs private lobby handoff)",
      medicalNotes: "Skin sensitivities, allergies, lumps, or arthritis notes",
      vaccineTitle: "Instant Vaccine Verification",
      vaccineSubtitle:
        "Snap a photo of your vet invoice or vaccination certificate. AI extracts expiry dates automatically.",
      uploadVaccineBtn: "Upload Vet Vaccine Receipt",
      useSampleVaccine: "Test with Sample BC Vet Receipt",
      verifyingVaccine: "Reading Rabies, DHPP & Bordetella dates...",
      skipVaccine: "I'll bring paper proof at drop-off",
      waiverTitle: "Review & Sign Pre-Groom Agreement",
      waiverSubtitle:
        "Clear expectations protect your pet's comfort and keep every appointment calm and on time.",
      ownerName: "Pet Parent Full Name",
      ownerPhone: "Mobile Number (for ready-for-pickup SMS)",
      ownerEmail: "Email Address",
      preferredDate: "Preferred Appointment Window",
      clauseMatting:
        "Matting & Humanity-First Policy: I understand tight mats cannot be painfully brushed out. Extra dematting is billed per 15 min, and if severe matting is found, I authorize a humane short clip to protect my pet's skin.",
      clauseSenior:
        "Senior & Comfort-First Care: I confirm my pet's health conditions are disclosed and agree that comfort and safety take priority over cosmetic finish.",
      clauseCancel:
        "Cancellation & Late Policy: I agree to provide 48 hours notice to reschedule or cancel. Late cancellations or no-shows incur the salon's policy fee.",
      signBelow: "Sign with finger or mouse",
      clearSig: "Clear",
      submitIntake: "Send Prep Card to Salon",
      submitting: "Generating Multilingual Prep Card...",
      back: "Back",
      continue: "Continue",
      successTitle: "Prep Card Sent to Kumo Atelier",
      successSubtitle:
        "Your stylist now has your coat photo, translated cut specs, vaccine dates, and signed agreement.",
      viewInDashboard: "View Your Card on Groomer Desk",
      submitAnother: "Submit Another Pet",
    },
    dashboard: {
      title: "Groomer Prep Desk",
      subtitle:
        "Every incoming dog pre-screened for matting, quiet-slot needs, vaccines, and signed waivers.",
      tabQueue: "Incoming Prep Cards",
      tabSettings: "Salon Link & Policies",
      statTotal: "Active Prep Cards",
      statMatting: "Matting Alerts",
      statQuiet: "Quiet 1-on-1 Needed",
      statVerified: "Vaccines Verified",
      filterAll: "All Pets",
      filterHighMat: "Matting Risk",
      filterQuiet: "Quiet / Senior",
      filterPending: "Needs Review",
      groomerLangLabel: "Translate Prep Card for Stylist:",
      ownerWroteIn: "Submitted in",
      approveBtn: "Approve Standard Slot",
      quietSlotBtn: "Assign Quiet 1-on-1 Slot",
      callNeededBtn: "Flag for Pre-Groom Call",
      statusPending: "Needs Review",
      statusApproved: "Slot Approved",
      statusQuiet: "Quiet 1-on-1 Assigned",
      statusCall: "Pre-Groom Call Needed",
      coatReport: "AI Coat & Margin Assessment",
      styleCard: "Translated Cut & Style Spec",
      temperamentFlags: "Comfort & Handling Alerts",
      vaccineStatus: "Vaccine OCR Record",
      signedWaiverProof: "Timestamped Digital Waiver",
      shareLinkTitle: "Your Shareable Pre-Groom Link & QR",
      copyLink: "Copy Intake Link",
      copied: "Copied!",
      saveSettings: "Save Salon Policies",
      saved: "Policies Saved",
    },
    waiver: {
      title: "Free Grooming Matting & Cancellation Waiver Generator",
      subtitle:
        "Create a clear, humane salon policy in English, Chinese, Japanese, or Korean in 30 seconds. Paste onto your website, MoeGo, or Square—free forever.",
      salonName: "Salon Name",
      city: "City / Region",
      cancelWindow: "Cancellation Notice Window",
      noShowFee: "Late Cancel / No-Show Fee",
      dematFee: "Dematting Fee (per 15 min)",
      includeThreeStrike: "Include 3-Strike Repeat Severe Matting Policy",
      includeSenior: "Include Senior Dog Comfort-Over-Vanity Clause",
      includeDoubleCoat: "Include Double-Coat Non-Shave Advisory",
      includeLatePickup: "Include Late Pickup / Daycare Holding Fee",
      copyText: "Copy Policy Text",
      copied: "Copied to Clipboard",
      printPdf: "Print / Save as PDF",
      upgradeBannerTitle: "Want owners to sign this automatically with a coat photo?",
      upgradeBannerBody:
        "Stop chasing PDFs and arguing at pickup. GroomShield turns this exact policy into a 60-second mobile link with AI matting checks and e-signatures.",
      upgradeCta: "Try Live GroomShield Intake",
      copyFailed: "Couldn't copy. Select the text and copy it manually.",
    },
    risk: {
      low: "Low Matting Risk",
      moderate: "Moderate Tangling",
      high: "High Matting Risk",
    },
    demo: {
      bannerTitle: "Demo: do not enter real personal information.",
      bannerBody: "Use made-up names, phone numbers and emails. What you submit is visible only in this browser, can reset at any time, and can no longer be opened after 24 hours.",
      sampleBadge: "Sample result (demo), not a real check",
      requestError: "That didn't go through. Please check your details and try again.",
      photoError: "We couldn't read this photo. Please try a JPEG or PNG image.",
      loadError: "We couldn't load the salon's current details. Please try again in a moment.",
      retry: "Try again",
      loading: "Loading the salon's current details…",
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
      confirmTitle: "Finish signing in",
      confirmBody: "Press the button to sign in on this device.",
      confirmButton: "Continue",
      errorInvalidLink: "This sign-in link or code is invalid or has expired. Please request a new one.",
      errorRateLimited: "Too many attempts. Please wait a few minutes and try again.",
      errorEmail: "Enter a valid email address.",
      errorGeneric: "Something went wrong. Please try again.",
      unavailableTitle: "Sign-in isn't available here yet",
      unavailableBody: "Salon accounts are not switched on in this environment. You can still try the demo desk.",
      tryDemo: "Open the demo desk",
      demoHint: "Just looking? The demo needs no account.",
      privacyNote: "We use your email only to sign you in and to contact you about your salon account.",
      signedInAs: "Signed in as",
      signOut: "Sign out",
      noSalonTitle: "Your salon isn't set up yet",
      noSalonBody: "You're signed in, but this account isn't linked to a salon yet. Salon setup is opening soon. Until then, the demo desk shows how the Groomer Desk works.",
      checking: "Checking your session…",
    },
  },
  zh: {
    nav: {
      overview: "产品概览",
      intakeDemo: "客户预检链接",
      dashboard: "美容师工作台",
      waiverTool: "免费免责协议工具",
      templates: "协议模板",
      tryIntake: "体验60秒预检",
      signIn: "登录",
    },
    home: {
      eyebrow: "专为精品宠物沙龙与日韩精修美容店打造",
      headline: "在狗狗进门前，化解开结纠纷与剃光争议。",
      subheadline:
        "一条可分享的洗护预检链接：AI照片识别毛发打结风险、中英日韩四语精准翻译日韩造型需求、自动识别疫苗单有效期，并在线签署开结与爽约协议——无需更换 MoeGo 或 Square。",
      ctaPrimary: "体验宠主预检链接",
      ctaSecondary: "进入美容师工作台",
      ctaWaiver: "免费生成开结/免责协议",
      trustLine: "可与 MoeGo、Gingr、Square、Setmore 或电话预约无缝配合，零迁移成本。",
      howTitle: "60秒优雅完成到店前预检",
      howSubtitle:
        "将 GroomShield 链接放在小红书、Instagram 简介、官网或短信自动回复中，每只狗狗到店前都已完成评估、报价与签字。",
      steps: [
        {
          num: "01",
          title: "照片识别毛况与打结风险",
          body: "宠主随手拍一张毛发照片，AI 视觉模型预估毛量、打结区域、预计开结耗时与透明价格区间。",
        },
        {
          num: "02",
          title: "四语造型单与敏感度筛查",
          body: "宠主用中文/英文/日文/韩文选择泰迪熊或日式精修需求，美容师一键切换成自己的工作语言，精准掌握留毛细节与怕吹风等敏感点。",
        },
        {
          num: "03",
          title: "疫苗单 OCR 与电子签字保障",
          body: "拍照自动提取狂犬/核心疫苗有效期，并根据毛况与年龄动态生成开结、老年犬及48小时取消电子协议。",
        },
      ],
      scenariosTitle: "温哥华精品美容店真实场景",
      scenariosSubtitle: "点击查看 GroomShield 如何应对日韩精修、严重打结涂鸦犬与敏感老年犬。",
      tryScenario: "在美容师工作台查看",
      apiNoteTitle: "多模型 AI 视觉引擎（支持自由切换）",
      apiNoteBody:
        "当前运行在零配置演示模式。随时在 .env.local 填入 Gemini、OpenAI 或 Claude API Key，即可无缝切换至真实多模态识别。",
    },
    intake: {
      title: "到店前毛况与造型预检",
      subtitle: "只需 60 秒，帮助美容师预留充足时间、准备温和洗护工具，并在到店前确认准确报价。",
      step1: "1. 毛发照片",
      step2: "2. 造型与性格",
      step3: "3. 疫苗识别",
      step4: "4. 协议签字",
      quickSamples: "手边没有狗狗照片？一键载入真实演示案例：",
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
      analyzeBtn: "AI 评估毛况与报价",
      analyzing: "正在分析毛量密度与打结风险...",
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
      vaccineSubtitle: "上传宠物医院疫苗单或收据照片，AI 自动读取到期日期。",
      uploadVaccineBtn: "上传疫苗证明照片",
      useSampleVaccine: "使用温哥华医院示例疫苗单",
      verifyingVaccine: "正在识别狂犬、DHPP 与犬窝咳有效期...",
      skipVaccine: "我将在到店时出示纸质证明",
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
        "取消与爽约条款：改期或取消需提前48小时通知，临时取消或未到店将按门店规定收取费用。",
      signBelow: "请用手指或鼠标在下方签名",
      clearSig: "清除重签",
      submitIntake: "发送预检卡给美容店",
      submitting: "正在生成多语言美容预检卡...",
      back: "上一步",
      continue: "下一步",
      successTitle: "预检卡已发送至 Kumo Atelier",
      successSubtitle: "美容师现已收到毛发照片、已翻译的造型单、疫苗记录及您的电子签名。",
      viewInDashboard: "在美容师工作台查看此单",
      submitAnother: "继续提交另一只宠物",
    },
    dashboard: {
      title: "美容师预检工作台",
      subtitle: "每只待到店宠物的打结风险、安静时段需求、疫苗状态与电子协议一目了然。",
      tabQueue: "待处理预检卡",
      tabSettings: "门店链接与条款设置",
      statTotal: "总预检单",
      statMatting: "高打结预警",
      statQuiet: "需安静一对一",
      statVerified: "疫苗已核验",
      filterAll: "全部宠物",
      filterHighMat: "打结预警",
      filterQuiet: "安静/老年犬",
      filterPending: "待确认",
      groomerLangLabel: "美容师阅读语言（一键翻译）：",
      ownerWroteIn: "宠主填写语言",
      approveBtn: "确认常规时段",
      quietSlotBtn: "安排安静一对一时段",
      callNeededBtn: "标记需提前致电沟通",
      statusPending: "待审核",
      statusApproved: "已确认时段",
      statusQuiet: "已排安静一对一",
      statusCall: "需先致电确认",
      coatReport: "AI 毛况与工时预估",
      styleCard: "多语言造型工艺单",
      temperamentFlags: "安抚与敏感点提示",
      vaccineStatus: "疫苗 OCR 核验记录",
      signedWaiverProof: "带时间戳的电子签字凭证",
      shareLinkTitle: "您的专属预检链接与二维码",
      copyLink: "复制预检链接",
      copied: "已复制！",
      saveSettings: "保存门店规则",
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
      upgradeBannerBody: "告别到店扯皮与差评。GroomShield 将这套条款升级为60秒手机预检链接，附带 AI 开结评估与电子留证。",
      upgradeCta: "体验 GroomShield 实时预检",
      copyFailed: "复制失败，请手动选中文本后复制。",
    },
    risk: {
      low: "低打结风险",
      moderate: "轻中度缠结",
      high: "高打结/板结风险",
    },
    demo: {
      bannerTitle: "演示环境：请勿填写真实个人信息。",
      bannerBody: "请使用虚构的姓名、电话和邮箱。您提交的内容仅在当前浏览器中可见，可能随时重置，24 小时后将无法再打开。",
      sampleBadge: "示例结果（演示），并非真实核验",
      requestError: "提交未成功，请检查填写内容后重试。",
      photoError: "无法读取这张照片，请换一张 JPEG 或 PNG 图片。",
      loadError: "暂时无法加载门店的最新信息，请稍后重试。",
      retry: "重试",
      loading: "正在加载门店的最新信息…",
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
      confirmTitle: "完成登录",
      confirmBody: "点击按钮，在此设备上登录。",
      confirmButton: "继续",
      errorInvalidLink: "此登录链接或验证码无效或已过期，请重新获取。",
      errorRateLimited: "尝试次数过多，请几分钟后再试。",
      errorEmail: "请输入有效的邮箱地址。",
      errorGeneric: "出了点问题，请重试。",
      unavailableTitle: "此环境暂未开放登录",
      unavailableBody: "此环境尚未开启门店账号，您仍可体验演示工作台。",
      tryDemo: "打开演示工作台",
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
      intakeDemo: "事前チェック",
      dashboard: "トリマー管理",
      waiverTool: "無料同意書作成",
      templates: "テンプレート",
      tryIntake: "60秒事前チェック",
      signIn: "ログイン",
    },
    home: {
      eyebrow: "ブティック＆アジアンフュージョン専門サロン向け",
      headline: "毛玉トラブルと仕上がり認識ズレを、ご来店前にゼロへ。",
      subheadline:
        "1つのリンクを共有するだけ。写真から毛玉リスクをAI診断し、日・英・中・韓の4言語でカット希望を翻訳。ワクチン証明の自動読み取りと同意書サインまで完結します。",
      ctaPrimary: "飼い主さま用リンクを試す",
      ctaSecondary: "トリマー管理画面を見る",
      ctaWaiver: "無料・毛玉同意書ジェネレーター",
      trustLine: "MoeGo・Gingr・Square・Setmore・電話予約のまま導入可能。乗り換え不要。",
      howTitle: "ご来店前の穏やかな60秒ステップ",
      howSubtitle:
        "Instagramや公式サイト、SMSにリンクを貼るだけ。すべてのワンちゃんが事前確認・見積もり・同意済みでご来店します。",
      steps: [
        {
          num: "01",
          title: "写真で被毛・毛玉チェック",
          body: "スマホ写真から被毛の密度・毛玉リスク・必要な追加時間と目安料金を事前にご案内します。",
        },
        {
          num: "02",
          title: "4言語カット＆性格カルテ",
          body: "飼い主さまが母国語で入力したテディベア等のカット希望やドライヤー苦手情報を、トリマーの希望言語に自動変換。",
        },
        {
          num: "03",
          title: "ワクチンOCR＆電子同意書",
          body: "接種証明書の写真から期限を自動読み取り。毛玉・シニア犬・48時間前キャンセル規定の電子署名を取得します。",
        },
      ],
      scenariosTitle: "バンクーバー・サロンの実例カルテ",
      scenariosSubtitle:
        "アジアンフュージョン、毛玉リスクの高いドゥードル、繊細なシニア犬の3ケースを確認できます。",
      tryScenario: "トリマー画面で確認",
      apiNoteTitle: "選べるAIビジョンエンジン",
      apiNoteBody:
        "現在はデモモードで即時体験できます。.env.localにGemini・OpenAI・ClaudeいずれかのAPIキーを設定するだけで本番稼働します。",
    },
    intake: {
      title: "ご来店前 被毛＆スタイルチェック",
      subtitle:
        "所要時間60秒。愛犬に最適な施術時間・優しいケア準備・正確な目安料金を事前に確認できます。",
      step1: "1. 被毛写真",
      step2: "2. スタイル＆性格",
      step3: "3. ワクチン",
      step4: "4. 同意・署名",
      quickSamples: "写真がお手元にない場合はデモ犬をお試しください：",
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
      analyzeBtn: "AI被毛チェック＆目安見積もり",
      analyzing: "被毛の密度と毛玉リスクを確認中...",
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
      vaccineSubtitle: "動物病院の領収書や証明書を撮影するだけで有効期限を自動抽出します。",
      uploadVaccineBtn: "ワクチン証明書をアップロード",
      useSampleVaccine: "サンプル証明書でテスト",
      verifyingVaccine: "狂犬病・混合ワクチンの期限を読み取り中...",
      skipVaccine: "当日紙の証明書を持参します",
      waiverTitle: "施術前同意書のご確認と署名",
      waiverSubtitle: "愛犬の安全と穏やかな予約運営のため、内容をご確認のうえご署名ください。",
      ownerName: "飼い主さまお名前",
      ownerPhone: "携帯番号（お迎え連絡SMS用）",
      ownerEmail: "メールアドレス",
      preferredDate: "ご希望日時",
      clauseMatting:
        "毛玉・負担軽減ポリシー：強い毛玉の無理なブラッシングは行わず、15分単位の追加料金または安全重視の短め仕上げに同意します。",
      clauseSenior:
        "シニア犬ケアポリシー：健康状態を正確に申告し、見た目よりも体調と安全を最優先することに同意します。",
      clauseCancel:
        "キャンセル規定：予約変更・キャンセルは48時間前までにご連絡ください。直前キャンセルや無断キャンセルには規定料金が発生します。",
      signBelow: "指またはマウスでご署名ください",
      clearSig: "書き直す",
      submitIntake: "事前カルテをサロンへ送信",
      submitting: "多言語カルテを作成中...",
      back: "戻る",
      continue: "次へ",
      successTitle: "Kumo Atelierへ事前カルテを送信しました",
      successSubtitle: "被毛写真・翻訳済みオーダー・ワクチン期限・署名がトリマーに届きました。",
      viewInDashboard: "トリマー画面でカルテを見る",
      submitAnother: "別のペットを入力する",
    },
    dashboard: {
      title: "トリマー事前カルテ管理",
      subtitle: "ご来店前の毛玉リスク、静かな1対1枠の要否、ワクチン期限、同意書を一目で確認。",
      tabQueue: "受信カルテ一覧",
      tabSettings: "サロンリンク＆規定設定",
      statTotal: "受信カルテ",
      statMatting: "毛玉注意",
      statQuiet: "静か枠・シニア",
      statVerified: "ワクチン確認済",
      filterAll: "すべて",
      filterHighMat: "毛玉注意",
      filterQuiet: "静か枠/シニア",
      filterPending: "未確認",
      groomerLangLabel: "トリマー表示言語（自動翻訳）：",
      ownerWroteIn: "入力言語",
      approveBtn: "通常枠で承認",
      quietSlotBtn: "静かな1対1枠を割当",
      callNeededBtn: "事前電話確認フラグ",
      statusPending: "確認待ち",
      statusApproved: "承認済み",
      statusQuiet: "静か枠 割当済",
      statusCall: "事前確認が必要",
      coatReport: "AI 被毛＆所要時間レポート",
      styleCard: "翻訳済みカット仕様書",
      temperamentFlags: "配慮・ハンドリング注意点",
      vaccineStatus: "ワクチンOCR確認結果",
      signedWaiverProof: "電子署名済み同意書",
      shareLinkTitle: "共有用 事前チェックリンク＆QR",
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
      upgradeBannerBody: "GroomShieldなら、この規定をそのまま60秒のスマホ事前チェックリンクに変換できます。",
      upgradeCta: "GroomShield 事前チェックを試す",
      copyFailed: "コピーできませんでした。テキストを選択して手動でコピーしてください。",
    },
    risk: {
      low: "毛玉リスク低",
      moderate: "軽〜中度の絡まり",
      high: "重度毛玉リスク",
    },
    demo: {
      bannerTitle: "デモ環境です。実際の個人情報は入力しないでください。",
      bannerBody: "氏名・電話番号・メールアドレスは架空のものをご利用ください。送信した内容はこのブラウザでのみ表示され、予告なくリセットされることがあり、24時間後には開けなくなります。",
      sampleBadge: "サンプル結果（デモ）。実際の確認ではありません",
      requestError: "送信できませんでした。入力内容をご確認のうえ、もう一度お試しください。",
      photoError: "この写真を読み込めませんでした。JPEG または PNG 画像でお試しください。",
      loadError: "サロンの最新情報を読み込めませんでした。しばらくしてからもう一度お試しください。",
      retry: "再試行",
      loading: "サロンの最新情報を読み込んでいます…",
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
      confirmTitle: "ログインを完了",
      confirmBody: "ボタンを押して、この端末でログインします。",
      confirmButton: "続ける",
      errorInvalidLink: "このログインリンクまたはコードは無効か、有効期限が切れています。もう一度リクエストしてください。",
      errorRateLimited: "試行回数が多すぎます。数分後にもう一度お試しください。",
      errorEmail: "有効なメールアドレスを入力してください。",
      errorGeneric: "問題が発生しました。もう一度お試しください。",
      unavailableTitle: "ここではまだログインできません",
      unavailableBody: "この環境ではサロンアカウントが有効になっていません。デモデスクはお試しいただけます。",
      tryDemo: "デモデスクを開く",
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
      intakeDemo: "사전 체크 링크",
      dashboard: "미용사 데스크",
      waiverTool: "무료 동의서 생성기",
      templates: "양식 모음",
      tryIntake: "60초 사전 체크",
      signIn: "로그인",
    },
    home: {
      eyebrow: "부티크 및 아시안 퓨전 애견미용실 전용",
      headline: "아이가 미용실에 들어오기 전에 엉킴 분쟁을 예방하세요.",
      subheadline:
        "공유 가능한 사전 체크 링크 하나로 사진 기반 털 엉킴 진단, 한·영·중·일 4개 국어 가위컷 스타일 번역, 예방접종 OCR 확인, 전자 동의서 서명까지—MoeGo나 Square 교체 없이 바로 연동됩니다.",
      ctaPrimary: "보호자 사전 체크 체험",
      ctaSecondary: "미용사 데스크 열기",
      ctaWaiver: "무료 엉킴/노쇼 동의서 만들기",
      trustLine: "MoeGo, Gingr, Square, Setmore 또는 전화 예약과 그대로 함께 사용 가능.",
      howTitle: "방문 전 60초 사전 체크 리추얼",
      howSubtitle:
        "인스타그램 프로필, 웹사이트, 문자 답장에 링크만 올리세요. 모든 아이가 사전 진단·견적·동의 완료 상태로 방문합니다.",
      steps: [
        {
          num: "01",
          title: "사진 모질·엉킴 사전 진단",
          body: "보호자가 올린 사진으로 모량, 엉킴 위험 부위, 추가 풀기 시간 및 예상 금액 범위를 미리 안내합니다.",
        },
        {
          num: "02",
          title: "4개 국어 스타일 & 예민도 분류",
          body: "보호자가 편한 언어(한국어/영어/중국어/일본어)로 작성한 테디베어 컷 요청과 드라이어 민감도를 미용사 언어로 즉시 번역합니다.",
        },
        {
          num: "03",
          title: "접종표 OCR & 전자 서명 보호",
          body: "병원 영수증 사진에서 광견병/종합백신 만료일을 자동 추출하고 엉킴·노령견·48시간 취소 동의서 서명을 저장합니다.",
        },
      ],
      scenariosTitle: "밴쿠버 부티크 살롱 실전 케이스",
      scenariosSubtitle:
        "아시안 퓨전 푸들, 엉킴 심한 골든두들, 예민한 노령 말티즈 3가지 실제 시나리오를 확인해보세요.",
      tryScenario: "미용사 데스크에서 보기",
      apiNoteTitle: "유연한 멀티 AI 비전 엔진",
      apiNoteBody:
        "현재 데모 모드로 즉시 작동합니다. .env.local에 Gemini, OpenAI 또는 Claude API 키만 입력하면 코드 수정 없이 실제 비전 분석으로 전환됩니다.",
    },
    intake: {
      title: "방문 전 모질 & 스타일 체크",
      subtitle:
        "60초면 완료됩니다. 스타일리스트가 충분한 시간과 순한 도구를 준비하고 정확한 예상 금액을 안내해 드립니다.",
      step1: "1. 모질 사진",
      step2: "2. 스타일 & 성향",
      step3: "3. 예방접종",
      step4: "4. 동의 & 서명",
      quickSamples: "사진이 없으신가요? 실제 샘플 강아지로 체험해 보세요:",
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
      analyzeBtn: "AI 모질 & 예상 금액 확인",
      analyzing: "모량 밀도와 엉킴 위험도를 분석 중...",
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
      vaccineSubtitle: "동물병원 접종표나 영수증 사진을 올리면 AI가 만료일을 자동 인식합니다.",
      uploadVaccineBtn: "접종 증명서 사진 업로드",
      useSampleVaccine: "샘플 밴쿠버 병원 영수증 테스트",
      verifyingVaccine: "광견병·종합백신 만료일 판독 중...",
      skipVaccine: "방문 시 종이 증명서를 지참할게요",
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
        "취소 및 노쇼 규정: 일정 변경 및 취소는 최소 48시간 전에 연락드리며, 당일 취소나 노쇼 시 매장 규정에 따른 위약금이 부과됨에 동의합니다.",
      signBelow: "손가락이나 마우스로 아래에 서명해 주세요",
      clearSig: "지우기",
      submitIntake: "살롱에 사전 체크 카드 전송",
      submitting: "다국어 미용 준비 카드 생성 중...",
      back: "이전",
      continue: "다음",
      successTitle: "Kumo Atelier에 사전 카드가 전송되었습니다",
      successSubtitle:
        "미용사가 모질 사진, 번역된 스타일 요청서, 접종일, 서명된 동의서를 바로 확인할 수 있습니다.",
      viewInDashboard: "미용사 데스크에서 확인하기",
      submitAnother: "다른 반려동물 등록하기",
    },
    dashboard: {
      title: "미용사 사전 준비 데스크",
      subtitle: "방문 예정 아이들의 엉킴 위험, 1:1 조용한 시간 필요 여부, 접종 및 서명 현황을 한눈에 확인하세요.",
      tabQueue: "접수된 사전 카드",
      tabSettings: "매장 링크 & 규정 설정",
      statTotal: "전체 사전 카드",
      statMatting: "엉킴 주의",
      statQuiet: "1:1 / 노령 케어",
      statVerified: "접종 확인 완료",
      filterAll: "전체 보기",
      filterHighMat: "엉킴 주의",
      filterQuiet: "조용한 1:1 / 노령",
      filterPending: "검토 필요",
      groomerLangLabel: "미용사 열람 언어 (원클릭 번역):",
      ownerWroteIn: "보호자 작성 언어",
      approveBtn: "일반 예약 승인",
      quietSlotBtn: "1:1 조용한 타임 배정",
      callNeededBtn: "사전 전화 상담 표시",
      statusPending: "검토 대기",
      statusApproved: "예약 승인됨",
      statusQuiet: "1:1 조용한 타임 배정",
      statusCall: "사전 전화 필요",
      coatReport: "AI 모질 & 예상 시간 리포트",
      styleCard: "번역된 스타일 작업지시서",
      temperamentFlags: "핸들링 & 주의 사항",
      vaccineStatus: "예방접종 OCR 기록",
      signedWaiverProof: "타임스탬프 전자 동의서",
      shareLinkTitle: "매장 전용 사전 체크 링크 & QR",
      copyLink: "링크 복사",
      copied: "복사됨!",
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
      upgradeBannerBody: "GroomShield로 이 규정을 60초 모바일 사전 체크 링크와 AI 엉킴 진단으로 자동화하세요.",
      upgradeCta: "GroomShield 사전 체크 체험",
      copyFailed: "복사하지 못했습니다. 텍스트를 선택해 직접 복사해 주세요.",
    },
    risk: {
      low: "엉킴 위험 낮음",
      moderate: "중간 수준 엉킴",
      high: "심한 엉킴 위험",
    },
    demo: {
      bannerTitle: "데모 환경입니다. 실제 개인정보를 입력하지 마세요.",
      bannerBody: "이름, 전화번호, 이메일은 가상의 정보를 사용해 주세요. 제출한 내용은 이 브라우저에서만 보이며, 예고 없이 초기화될 수 있고 24시간이 지나면 더 이상 열 수 없습니다.",
      sampleBadge: "샘플 결과(데모), 실제 확인이 아닙니다",
      requestError: "처리하지 못했습니다. 입력 내용을 확인한 뒤 다시 시도해 주세요.",
      photoError: "사진을 읽을 수 없습니다. JPEG 또는 PNG 이미지로 다시 시도해 주세요.",
      loadError: "매장의 최신 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
      retry: "다시 시도",
      loading: "매장의 최신 정보를 불러오는 중…",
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
      confirmTitle: "로그인 완료",
      confirmBody: "버튼을 눌러 이 기기에서 로그인하세요.",
      confirmButton: "계속",
      errorInvalidLink: "로그인 링크 또는 코드가 잘못되었거나 만료되었습니다. 다시 요청해 주세요.",
      errorRateLimited: "시도 횟수가 너무 많습니다. 몇 분 후 다시 시도해 주세요.",
      errorEmail: "올바른 이메일 주소를 입력하세요.",
      errorGeneric: "문제가 발생했습니다. 다시 시도해 주세요.",
      unavailableTitle: "아직 로그인을 사용할 수 없습니다",
      unavailableBody: "이 환경에서는 살롱 계정이 아직 활성화되지 않았습니다. 데모 데스크는 체험하실 수 있습니다.",
      tryDemo: "데모 데스크 열기",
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
