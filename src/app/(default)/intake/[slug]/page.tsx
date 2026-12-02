"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  AlertTriangle,
  FileCheck2,
  FileText,
  Printer,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  HeartHandshake,
} from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";
import { STYLE_PRESET_LABELS } from "@/lib/i18n";
import { BREED_OPTIONS, getBreedById } from "@/lib/breeds";
import { generateSalonWaiverDocument } from "@/lib/waiver-template";
import { SITE_NAME } from "@/lib/seo/site";
import {
  detectBreedFromPhoto,
  warmUpVisionModels,
} from "@/lib/vision-breed-detector";
import { SignaturePad } from "@/components/SignaturePad";
import { DemoBanner } from "@/components/DemoBanner";
import { apiPaths } from "@/shared/api/paths";
import {
  COAT_PHOTO_OPTS,
  VACCINE_DOC_OPTS,
  downscaleImageFile,
  readFileAsDataUrl,
} from "@/lib/image-downscale";
import {
  AIProviderMode,
  CoatAssessment,
  Locale,
  MattingRisk,
  SalonConfig,
  StylePreset,
  VaccineRecord,
} from "@/lib/types";

const SAMPLE_DOGS = [
  {
    key: "boba",
    label: "Boba · Goldendoodle",
    img: "/images/boba.jpg",
    petName: "Boba",
    breedId: "goldendoodle",
    weightLbs: 38,
    ageYears: 3,
    weeksSinceLastGroom: 10,
    brushFrequency: "rarely" as const,
  },
  {
    key: "mochi",
    label: "Mochi · Toy Poodle",
    img: "/images/mochi.jpg",
    petName: "Mochi",
    breedId: "toy_poodle",
    weightLbs: 8,
    ageYears: 2,
    weeksSinceLastGroom: 5,
    brushFrequency: "daily" as const,
  },
  {
    key: "yuzu",
    label: "Yuzu · Senior Maltese",
    img: "/images/yuzu.jpg",
    petName: "Yuzu",
    breedId: "maltese",
    weightLbs: 9,
    ageYears: 12,
    weeksSinceLastGroom: 6,
    brushFrequency: "weekly" as const,
  },
];

const STYLE_PRESETS: StylePreset[] = [
  "asian_teddy",
  "japanese_round",
  "breed_standard",
  "comfort_short",
  "bath_tidy",
];

// Warm, zero-shame messaging shown ONLY to Pet Parents (blunt risk badges stay in Groomer Desk)
function getOwnerFriendlyCoatMessage(risk: MattingRisk, locale: Locale, extraMin: number) {
  if (risk === "high") {
    return {
      badge:
        locale === "zh"
          ? "需要温柔加时护理"
          : locale === "ja"
            ? "じっくり優しいケア枠"
            : locale === "ko"
              ? "부드러운 집중 케어 추천"
              : "Extra-TLC Fluffy Coat",
      note:
        locale === "zh"
          ? `检测到毛发较厚或较久未修剪，美容师将为您多预留约 ${extraMin} 分钟进行温柔梳理。若贴近皮肤处有紧绷毛结，我们会在到店时与您当面沟通最舒适的修剪长度，确保宝贝全程轻松无痛。`
          : locale === "ja"
            ? `ふんわりボリュームのある被毛のため、トリマーが約${extraMin}分の優しいケア枠を確保いたします。皮膚近くに絡まりがある場合は、お預かり時に負担の少ない長さを一緒にご相談いたします。`
            : locale === "ko"
              ? `풍성한 모질과 미용 주기를 고려해 약 ${extraMin}분의 부드러운 집중 케어 시간을 여유 있게 배정해 드립니다. 피부 가까이 엉킴이 있는 경우 방문 시 가장 편안한 길이를 함께 상의해 드려요.`
              : `Your stylist will reserve an extra ~${extraMin} min of gentle coat-care time so your pup stays completely relaxed. If any tight knots sit close to the skin, we'll always chat with you first at drop-off to pick the most comfortable length.`,
    };
  }
  if (risk === "moderate") {
    return {
      badge:
        locale === "zh"
          ? "建议轻柔顺毛加时"
          : locale === "ja"
            ? "優しいブラッシング枠"
            : locale === "ko"
              ? "가벼운 브러싱 케어"
              : "Gentle Detangling Care",
      note:
        locale === "zh"
          ? `我们会多预留约 ${extraMin} 分钟细心梳理耳后与胸背带常摩擦的部位，让造型更加蓬松顺滑。`
          : locale === "ja"
            ? `耳裏やハーネス周りを丁寧にほぐすため、約${extraMin}分のゆとりを確保いたします。`
            : locale === "ko"
              ? `귀 뒤와 하네스 부위를 부드럽게 정리할 수 있도록 약 ${extraMin}분의 여유 시간을 확보해 드립니다.`
              : `We'll include an extra ~${extraMin} min of gentle brushing around ears and harness areas to keep the coat silky and comfortable.`,
    };
  }
  return {
    badge:
      locale === "zh"
        ? "毛况极佳 · 适合精致造型"
        : locale === "ja"
          ? "被毛状態良好・スタイル対応可"
          : locale === "ko"
            ? "모질 상태 최상 · 스타일링 추천"
            : "Plush & Styling-Ready",
    note:
      locale === "zh"
        ? "宝贝毛发状态非常健康蓬松，标准时段即可完成您心仪的日韩精致造型！"
        : locale === "ja"
          ? "とても綺麗な被毛状態です。通常枠でご希望のスタイルを丁寧に仕上げられます！"
          : locale === "ko"
            ? "모질 관리가 아주 잘 되어 있어요! 기본 타임으로 원하시는 스타일을 예쁘게 완성할 수 있습니다."
            : "Your pup's coat looks wonderfully maintained and ready for your preferred styling in a standard appointment window.",
  };
}

const NO_VACCINE_RECORD: VaccineRecord = {
  status: "missing",
  clinicName: "",
  rabiesExpiry: "",
  dhppExpiry: "",
  bordetellaExpiry: "",
  confidence: 0,
  providerUsed: "demo",
};

function IntakeContent() {
  // The salon is decided by the server (single demo salon until Phase 4 tenancy), not by the URL slug.
  const searchParams = useSearchParams();
  const { locale, t } = useLocale();

  const initialStepParam = Number(searchParams.get("step"));
  const initialStep: 1 | 2 | 3 | 4 =
    initialStepParam === 2 || initialStepParam === 3 || initialStepParam === 4
      ? initialStepParam
      : 1;

  const [salon, setSalon] = useState<SalonConfig | null>(null);
  // The waiver states the salon's own terms, so it can be accepted and submitted only once they
  // have loaded; a failed load (e.g. 503 while the database is down) shows a retry instead.
  const [salonState, setSalonState] = useState<"loading" | "ready" | "error">("loading");
  const [salonAttempt, setSalonAttempt] = useState(0);
  const salonReady = salonState === "ready";
  // Bumped on every successful load: the signature pad is remounted (cleared) for new terms.
  const [termsVersion, setTermsVersion] = useState(0);
  const loadedTerms = useRef<string | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(initialStep);

  // Step 1: Photo-First Coat & Neural Auto-Detected Breed
  const [coatPhotoUrl, setCoatPhotoUrl] = useState<string>("/images/boba.jpg");
  const [petCropUrl, setPetCropUrl] = useState<string | null>(null);
  const [detectingBreed, setDetectingBreed] = useState<boolean>(false);
  const [aiCandidateIds, setAiCandidateIds] = useState<string[]>([
    "goldendoodle",
    "labradoodle",
    "toy_poodle",
  ]);
  const [breedConfidence, setBreedConfidence] = useState<number | null>(94);
  const [noPetWarning, setNoPetWarning] = useState<boolean>(false);
  const [petName, setPetName] = useState("Boba");
  const [breedId, setBreedId] = useState("goldendoodle");
  const [weightLbs, setWeightLbs] = useState(38);
  const [ageYears, setAgeYears] = useState(3);
  const [weeksSinceLastGroom, setWeeksSinceLastGroom] = useState(10);
  const [brushFrequency, setBrushFrequency] = useState<"daily" | "weekly" | "rarely">(
    "rarely"
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [assessment, setAssessment] = useState<CoatAssessment | null>(null);

  // Step 2: Style & Temperament
  const [preset, setPreset] = useState<StylePreset>("asian_teddy");
  const [bodyLength, setBodyLength] = useState("1/2 inch plush trim (or comfort length)");
  const [facePreference, setFacePreference] = useState("Soft rounded teddy bear face");
  const [earPreference, setEarPreference] = useState("Fluffy rounded ears");
  const [keepWhiskers, setKeepWhiskers] = useState(true);
  const [customNotes, setCustomNotes] = useState("");
  const [isSenior, setIsSenior] = useState(false);
  const [isAnxious, setIsAnxious] = useState(false);
  const [dryerSensitive, setDryerSensitive] = useState(true);
  const [pawSensitive, setPawSensitive] = useState(false);
  const [reactiveToDogs, setReactiveToDogs] = useState(false);
  const [medicalNotes, setMedicalNotes] = useState("");

  // Step 3: Vaccines
  const [verifyingVaccine, setVerifyingVaccine] = useState(false);
  const [vaccine, setVaccine] = useState<VaccineRecord>(NO_VACCINE_RECORD);
  // Server's AI mode. While it is "demo" (including before /api/salon answers), no photo or
  // document leaves the browser for analysis.
  const [activeProvider, setActiveProvider] = useState<AIProviderMode>("demo");
  // Incremented on every photo choice (upload or sample) so slower, older work cannot overwrite it.
  const photoSelection = useRef(0);
  // Same idea for vaccine checks and coat checks: only the latest one may update the form.
  const vaccineSelection = useRef(0);
  const coatCheck = useRef(0);

  // Step 4: Full Salon Waiver & E-Signature
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [preferredDate, setPreferredDate] = useState("Sat, Dec 12 · 10:00 AM");
  const [acceptedMatting, setAcceptedMatting] = useState(true);
  const [acceptedSenior, setAcceptedSenior] = useState(true);
  const [acceptedCancel, setAcceptedCancel] = useState(true);
  const [waiverExpanded, setWaiverExpanded] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [signedTimestamp, setSignedTimestamp] = useState("");
  const [showReceiptWaiver, setShowReceiptWaiver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Any change to the photo or pet fields drops the estimate and any coat check still running.
  const invalidateAssessment = () => {
    coatCheck.current += 1;
    setAssessment(null);
    setAnalyzing(false);
  };

  // Every step change clears the error so a message never shows up on an unrelated step.
  const goToStep = (next: 1 | 2 | 3 | 4) => {
    setErrorMsg(null);
    setStep(next);
  };

  const selectedBreedObj = getBreedById(breedId);
  const breedDisplayName = selectedBreedObj.label.en;
  const isDoubleCoatBreed = selectedBreedObj.coatGroup === "double_coat";

  const fullWaiverText = generateSalonWaiverDocument({
    locale,
    salonName: salon?.name || "Kumo Pet Atelier",
    city: salon?.city || "Cambie Village, Vancouver, BC",
    cancelHours: salon?.cancellationHours ?? 48,
    noShowFee: `${salon?.noShowFeePercent ?? 100}% of booked service`,
    dematFee: salon?.dematRatePer15Min ?? 20,
    threeStrike: salon?.threeStrikeMattingRule ?? true,
    seniorClause: isSenior || ageYears >= 9,
    doubleCoat: isDoubleCoatBreed,
    latePickup: true,
    petName,
    petBreed: selectedBreedObj.label[locale],
    ownerName: ownerName || undefined,
  });

  useEffect(() => {
    let cancelled = false;
    fetch(apiPaths.salon)
      .then(async (r) => {
        const d = r.ok ? await r.json() : null;
        if (!d?.salon) throw new Error("salon not loaded");
        return d;
      })
      .then((d) => {
        if (cancelled) return;
        const terms = JSON.stringify(d.salon);
        if (loadedTerms.current !== null && loadedTerms.current !== terms) {
          // Different terms from the ones shown before: they must be accepted again.
          setAcceptedMatting(false);
          setAcceptedSenior(false);
          setAcceptedCancel(false);
        }
        loadedTerms.current = terms;
        // A signature always belongs to the terms on screen when it was made.
        setSignatureDataUrl("");
        setTermsVersion((n) => n + 1);
        setSalon(d.salon);
        if (d.activeProvider) setActiveProvider(d.activeProvider);
        setSalonState("ready");
      })
      .catch(() => {
        if (!cancelled) setSalonState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [salonAttempt]);

  const retrySalon = () => {
    setSalonState("loading");
    setSalonAttempt((n) => n + 1);
  };

  useEffect(() => {
    // Quietly pre-warm WebGL COCO-SSD + MobileNetV2 models in the background
    warmUpVisionModels().catch(() => {});
  }, []);

  const loadSampleDog = (sample: (typeof SAMPLE_DOGS)[number]) => {
    photoSelection.current += 1; // cancels any upload still being processed
    setDetectingBreed(false);
    setErrorMsg(null);
    setCoatPhotoUrl(sample.img);
    setPetCropUrl(null);
    setNoPetWarning(false);
    setPetName(sample.petName);
    setBreedId(sample.breedId);
    setAiCandidateIds([sample.breedId]);
    setBreedConfidence(96);
    setWeightLbs(sample.weightLbs);
    setAgeYears(sample.ageYears);
    setWeeksSinceLastGroom(sample.weeksSinceLastGroom);
    setBrushFrequency(sample.brushFrequency);
    setIsSenior(sample.ageYears >= 9);
    invalidateAssessment();
  };

  const handleCoatFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Whether the photo may be sent for analysis depends on the server's AI mode: wait for it.
    if (!file || !salonReady) return;

    // This selection owns the busy state from now on; older selections stop touching the form.
    const selection = ++photoSelection.current;
    const isCurrent = () => selection === photoSelection.current;
    setErrorMsg(null);
    setPetCropUrl(null);
    setNoPetWarning(false);
    invalidateAssessment();
    setDetectingBreed(true);

    try {
      // Only a downsized copy is kept and sent to the server; the original stays in this function.
      let small: string;
      try {
        small = await downscaleImageFile(file, COAT_PHOTO_OPTS);
      } catch {
        if (isCurrent()) setErrorMsg(t.demo.photoError);
        return;
      }
      if (!isCurrent()) return;
      setCoatPhotoUrl(small);

      // In-browser breed detection still sees the full-resolution original. The server-side
      // vision model is used only when a live provider is configured.
      const original = await readFileAsDataUrl(file);
      const detection = await detectBreedFromPhoto(original, {
        useServerVision: activeProvider !== "demo",
      });
      if (!isCurrent()) return;
      if (detection.petFound) {
        setBreedId(detection.primaryBreedId);
        setWeightLbs(detection.estimatedWeightLbs);
        setAiCandidateIds(detection.candidateBreedIds);
        setPetCropUrl(detection.petCropDataUrl || null);
        setBreedConfidence(Math.round(detection.confidence * 100));
        setNoPetWarning(false);
      } else {
        setNoPetWarning(true);
        setBreedConfidence(null);
      }
    } catch (err) {
      console.warn("Vision breed detection failed:", err);
    } finally {
      if (isCurrent()) setDetectingBreed(false);
    }
  };

  /**
   * Runs the coat check for the current inputs. Resolves to false when it failed (error shown)
   * or when the inputs changed while it ran (its result is then discarded).
   */
  const runCoatAnalysis = async (): Promise<boolean> => {
    const check = ++coatCheck.current;
    const isCurrent = () => check === coatCheck.current;
    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const res = await fetch(apiPaths.analyzeCoat, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          breed: breedDisplayName,
          weightLbs,
          ageYears,
          weeksSinceLastGroom,
          brushFrequency,
          // In demo mode the server uses a heuristic, so the photo is not transmitted at all.
          imageDataUrl:
            activeProvider !== "demo" && coatPhotoUrl.startsWith("data:") ? coatPhotoUrl : undefined,
        }),
      });
      const data = await res.json();
      if (!isCurrent()) return false;
      if (!res.ok || !data.assessment) {
        setErrorMsg(t.demo.requestError);
        return false;
      }
      setAssessment(data.assessment);
      return true;
    } catch {
      if (isCurrent()) setErrorMsg(t.demo.requestError);
      return false;
    } finally {
      if (isCurrent()) setAnalyzing(false);
    }
  };

  /**
   * Runs a vaccine check. Without `getImage` it asks for the labelled sample; with it, the image
   * is prepared first. Only the latest check may update the form; a new check clears the old result.
   */
  const runVaccineVerification = async (getImage?: () => Promise<string>) => {
    const selection = ++vaccineSelection.current;
    const isCurrent = () => selection === vaccineSelection.current;
    setErrorMsg(null);
    setVaccine(NO_VACCINE_RECORD);
    setVerifyingVaccine(true);
    try {
      let imageDataUrl: string | undefined;
      if (getImage) {
        try {
          imageDataUrl = await getImage();
        } catch {
          if (isCurrent()) setErrorMsg(t.demo.photoError);
          return;
        }
        if (!isCurrent()) return;
      }
      const res = await fetch(apiPaths.verifyVaccine, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl }),
      });
      const data = await res.json();
      if (!isCurrent()) return;
      if (!res.ok) {
        setErrorMsg(t.demo.requestError);
      } else if (data.vaccine) {
        setVaccine(data.vaccine);
        // A document the live model could not read comes back "missing": say so instead of
        // silently showing nothing.
        if (imageDataUrl && data.vaccine.status === "missing") setErrorMsg(t.demo.photoError);
      }
    } catch {
      if (isCurrent()) setErrorMsg(t.demo.requestError);
    } finally {
      if (isCurrent()) setVerifyingVaccine(false);
    }
  };

  const handleVaccineFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Until the AI mode is known, a real document would silently become the demo sample.
    if (!file || !salonReady) return;
    // In demo mode the result is a sample: do not read or upload the visitor's document.
    await runVaccineVerification(
      activeProvider === "demo" ? undefined : () => downscaleImageFile(file, VACCINE_DOC_OPTS)
    );
  };

  const handleSubmitAll = async () => {
    setErrorMsg(null);
    // Never submit a waiver whose terms did not come from the salon.
    if (!salonReady) return;
    if (!ownerName.trim() || !ownerPhone.trim()) {
      setErrorMsg(
        locale === "zh"
          ? "请填写家长姓名和手机号码。"
          : "Please enter your name and mobile number."
      );
      return;
    }
    if (!acceptedMatting || !acceptedCancel) {
      setErrorMsg(
        locale === "zh"
          ? "请勾选开结护理条款和改期/取消政策。"
          : "Please accept the coat-care and cancellation clauses."
      );
      return;
    }
    if (!signatureDataUrl) {
      setErrorMsg(
        locale === "zh"
          ? "请在签名框中手写签名或点击“输入姓名生成电子签”完成签署。"
          : "Please sign the agreement above (draw with finger/mouse or click 'Type to Sign')."
      );
      return;
    }

    setSubmitting(true);
    try {
      // The server recomputes the coat assessment and assigns the salon; neither is sent.
      const nowDisplay = new Date().toLocaleString();
      const res = await fetch(apiPaths.intakes, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientLocale: locale,
          ownerName,
          ownerPhone,
          ownerEmail,
          preferredDate,
          petName,
          petBreed: breedDisplayName,
          petWeightLbs: weightLbs,
          petAgeYears: ageYears,
          weeksSinceLastGroom,
          brushFrequency,
          coatPhotoUrl,
          temperament: {
            isSenior,
            isAnxious,
            dryerSensitive,
            pawSensitive,
            reactiveToDogs,
            medicalNotes,
          },
          styleSpec: {
            preset,
            bodyLength,
            facePreference,
            earPreference,
            keepWhiskers,
            customNotes,
          },
          vaccine,
          waiver: {
            signedByName: ownerName,
            signatureDataUrl,
            acceptedMattingClause: acceptedMatting,
            acceptedSeniorClause: isSenior ? acceptedSenior : false,
            acceptedCancellationClause: acceptedCancel,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.intake?.id) {
        setErrorMsg(t.demo.requestError);
      } else {
        setSignedTimestamp(nowDisplay);
        setSubmittedId(data.intake.id);
      }
    } catch {
      setErrorMsg(t.demo.requestError);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedId) {
    return (
      <section className="intake-shell">
        <div className="container-narrow">
          <DemoBanner />
          <div className="surface-card" style={{ padding: "36px 32px" }}>
            <div style={{ textAlign: "center" }}>
              <CheckCircle2
                size={46}
                color="var(--sage)"
                style={{ margin: "0 auto 14px" }}
              />
              <h1 className="section-title">{t.intake.successTitle}</h1>
              <p
                className="lead-copy"
                style={{ margin: "10px auto 22px", maxWidth: 520 }}
              >
                {t.intake.successSubtitle}
              </p>
            </div>

            {/* Customer's Signed Waiver Receipt Card */}
            <div
              className="surface-muted"
              style={{
                padding: "18px 20px",
                borderRadius: 14,
                marginBottom: 24,
                textAlign: "left",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div>
                  <span className="badge badge-sage" style={{ marginBottom: 6 }}>
                    <CheckCircle2 size={12} />
                    {locale === "zh"
                      ? "已签署电子美容协议副本"
                      : "Signed Salon Agreement Copy"}
                  </span>
                  <div style={{ fontWeight: 600, fontSize: "0.95rem", marginTop: 4 }}>
                    {petName} · {selectedBreedObj.label[locale]}
                  </div>
                  <div style={{ fontSize: "0.82rem", color: "var(--ink-secondary)", marginTop: 2 }}>
                    {locale === "zh" ? "签署人：" : "Signed by: "}
                    <strong>{ownerName}</strong> · {signedTimestamp}
                  </div>
                </div>
                {signatureDataUrl && (
                  <img
                    src={signatureDataUrl}
                    alt="Customer signature"
                    style={{
                      height: 54,
                      background: "#ffffff",
                      border: "1px solid var(--border-hairline)",
                      borderRadius: 8,
                      padding: 4,
                    }}
                  />
                )}
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowReceiptWaiver((v) => !v)}
                >
                  <FileText size={14} />
                  {showReceiptWaiver
                    ? locale === "zh"
                      ? "收起协议全文"
                      : "Hide Agreement Text"
                    : locale === "zh"
                      ? "查看已签署协议全文"
                      : "View Signed Agreement Text"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm no-print"
                  onClick={() => {
                    setShowReceiptWaiver(true);
                    setTimeout(() => window.print(), 100);
                  }}
                >
                  <Printer size={14} />
                  {locale === "zh" ? "打印 / 保存 PDF" : "Print / Save PDF"}
                </button>
              </div>

              {showReceiptWaiver && (
                <pre
                  style={{
                    marginTop: 14,
                    padding: 16,
                    borderRadius: 10,
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-hairline)",
                    whiteSpace: "pre-wrap",
                    fontFamily: "var(--font-sans)",
                    fontSize: "0.83rem",
                    lineHeight: 1.65,
                  }}
                >
                  {fullWaiverText}
                </pre>
              )}
            </div>

            <div
              className="no-print"
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <Link
                href={`/demo?selected=${submittedId}`}
                className="btn btn-accent"
                id="success-view-dashboard"
              >
                {t.intake.viewInDashboard}
                <ArrowRight size={16} />
              </Link>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSubmittedId(null);
                  goToStep(1);
                }}
              >
                {t.intake.submitAnother}
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const ownerFriendly = assessment
    ? getOwnerFriendlyCoatMessage(
        assessment.mattingRisk,
        locale,
        assessment.extraDematMinutes
      )
    : null;

  // The salon's terms and AI mode could not be loaded: shown on steps 1, 3 and 4 with a retry.
  const salonAlert =
    salonState === "error" ? (
      <div
        id="salon-load-error"
        role="alert"
        className="inline-alert"
        style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}
      >
        <span>{t.demo.loadError}</span>
        <button
          type="button"
          id="salon-retry-btn"
          className="btn btn-secondary btn-sm"
          onClick={retrySalon}
        >
          {t.demo.retry}
        </button>
      </div>
    ) : null;

  const errorAlert = errorMsg ? (
    <div
      role="alert"
      style={{
        padding: 12,
        borderRadius: 10,
        background: "var(--rust-soft)",
        color: "var(--rust)",
        display: "flex",
        alignItems: "center",
        gap: 8,
        fontSize: "0.88rem",
      }}
    >
      <AlertTriangle size={16} />
      {errorMsg}
    </div>
  ) : null;

  return (
    <section className="intake-shell">
      <div className="container-narrow">
        <DemoBanner />
        <div style={{ marginBottom: 8 }}>
          <h1 className="section-title" style={{ marginTop: 4 }}>
            {t.intake.title}
          </h1>
          <p style={{ color: "var(--ink-secondary)", marginTop: 6, fontSize: "0.95rem" }}>
            {t.intake.subtitle}
          </p>
        </div>

        <div className="stepper" role="tablist">
          {[
            { num: 1 as const, label: t.intake.step1 },
            { num: 2 as const, label: t.intake.step2 },
            { num: 3 as const, label: t.intake.step3 },
            { num: 4 as const, label: t.intake.step4 },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => goToStep(s.num)}
              className={`step-tab${step === s.num ? " active" : step > s.num ? " done" : ""}`}
              id={`intake-step-tab-${s.num}`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="surface-card" style={{ padding: "28px 28px 32px" }}>
          {step === 1 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              {salonAlert}
              {/* Photo-First Upload with Real Neural Vision Detection */}
              <label
                className="upload-dropzone"
                htmlFor="coat-photo-input"
                aria-disabled={!salonReady}
                style={salonReady ? undefined : { opacity: 0.6, cursor: "not-allowed" }}
              >
                <input
                  id="coat-photo-input"
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  disabled={!salonReady}
                  onChange={handleCoatFileChange}
                />
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                    justifyContent: "center",
                    flexWrap: "wrap",
                  }}
                >
                  {coatPhotoUrl && (
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <img
                        src={coatPhotoUrl}
                        alt="Uploaded pet coat"
                        style={{
                          width: 136,
                          height: 102,
                          borderRadius: 12,
                          objectFit: "cover",
                          border: "1px solid var(--border-hairline)",
                        }}
                      />
                      {petCropUrl && (
                        <img
                          src={petCropUrl}
                          alt="AI zoomed pet crop"
                          title="AI detected pet region"
                          style={{
                            width: 68,
                            height: 68,
                            borderRadius: 12,
                            objectFit: "cover",
                            border: "2px solid var(--sage)",
                          }}
                        />
                      )}
                    </div>
                  )}
                  <div style={{ textAlign: "left", maxWidth: 360 }}>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        fontWeight: 600,
                      }}
                    >
                      <Camera size={17} color="var(--accent)" />
                      {t.intake.uploadCoatLabel}
                    </div>
                    <div
                      style={{
                        fontSize: "0.82rem",
                        color: "var(--ink-muted)",
                        marginTop: 4,
                      }}
                    >
                      {t.intake.uploadCoatHint}
                    </div>
                    <div style={{ marginTop: 8 }}>
                      {detectingBreed ? (
                        <span className="badge badge-amber">
                          <Sparkles size={12} />
                          {locale === "zh"
                            ? "AI 正在扫描识别照片中的爱宠..."
                            : locale === "ja"
                              ? "AIが写真からペットを解析中..."
                              : locale === "ko"
                                ? "AI가 사진 속 반려동물을 분석 중..."
                                : "Scanning photo with AI Vision..."}
                        </span>
                      ) : noPetWarning ? (
                        <span className="badge badge-amber">
                          <AlertTriangle size={12} />
                          {locale === "zh"
                            ? "未清晰识别到犬猫主体，请在下方选择品种"
                            : locale === "ja"
                              ? "ペットがはっきり検出されませんでした。下から選択してください"
                              : locale === "ko"
                                ? "반려동물이 명확히 감지되지 않았습니다. 아래에서 선택해 주세요"
                                : "Could not clearly isolate pet — please select breed below"}
                        </span>
                      ) : (
                        <span className="badge badge-sage">
                          <Sparkles size={12} />
                          {locale === "zh"
                            ? `AI 视觉识别：${selectedBreedObj.label.zh}${breedConfidence ? ` (${breedConfidence}%)` : ""}`
                            : locale === "ja"
                              ? `AI 画像判定：${selectedBreedObj.label.ja}${breedConfidence ? ` (${breedConfidence}%)` : ""}`
                              : locale === "ko"
                                ? `AI 비전 인식: ${selectedBreedObj.label.ko}${breedConfidence ? ` (${breedConfidence}%)` : ""}`
                                : `AI Vision Match: ${selectedBreedObj.label.en}${breedConfidence ? ` (${breedConfidence}%)` : ""}`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </label>

              {errorAlert}

              {/* Top-3 AI Photo Candidate Chips (for close spitz / doodle / poodle cousins) */}
              {!detectingBreed && !noPetWarning && aiCandidateIds.length > 1 && (
                <div
                  style={{
                    padding: "12px 14px",
                    borderRadius: 12,
                    background: "var(--surface-muted)",
                    border: "1px solid var(--border-hairline)",
                  }}
                >
                  <div
                    style={{
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      color: "var(--ink-secondary)",
                      marginBottom: 8,
                    }}
                  >
                    {locale === "zh"
                      ? "✦ AI 照片最相近品种（点击可一键切换）："
                      : locale === "ja"
                        ? "✦ AI 写真から推定された近い犬種（タップで切替）："
                        : locale === "ko"
                          ? "✦ AI 사진 유사 견종 후보 (터치하여 변경):"
                          : "✦ Closest AI Photo Matches (tap to switch):"}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {aiCandidateIds.map((cid) => {
                      const b = getBreedById(cid);
                      const active = breedId === cid;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => {
                            setBreedId(b.id);
                            setWeightLbs(b.defaultWeightLbs);
                            invalidateAssessment();
                          }}
                          className={`btn btn-sm ${active ? "btn-primary" : "btn-secondary"}`}
                          style={{ padding: "5px 12px", fontSize: "0.78rem" }}
                        >
                          {active ? "✓ " : ""}
                          {b.label[locale]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div
                  style={{
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    color: "var(--ink-muted)",
                  }}
                >
                  {t.intake.quickSamples}
                </div>
                <div className="sample-strip">
                  {SAMPLE_DOGS.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      className="sample-chip"
                      id={`sample-dog-${s.key}`}
                      onClick={() => loadSampleDog(s)}
                    >
                      <img src={s.img} alt={s.petName} />
                      <span>{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Popular Breed Quick-Tap Chips + Full 25-Breed Dropdown */}
              <div>
                <div
                  style={{
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    color: "var(--ink-primary)",
                    marginBottom: 8,
                  }}
                >
                  {t.intake.breed}
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 6,
                    marginBottom: 10,
                  }}
                >
                  {BREED_OPTIONS.filter((b) => b.popular).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setBreedId(b.id);
                        setWeightLbs(b.defaultWeightLbs);
                        invalidateAssessment();
                      }}
                      className={`btn btn-sm ${
                        breedId === b.id ? "btn-primary" : "btn-secondary"
                      }`}
                      style={{ padding: "5px 12px", fontSize: "0.78rem" }}
                    >
                      {b.label[locale]}
                    </button>
                  ))}
                </div>
                <select
                  id="pet-breed-select"
                  className="select"
                  value={breedId}
                  onChange={(e) => {
                    const next = BREED_OPTIONS.find((b) => b.id === e.target.value);
                    setBreedId(e.target.value);
                    if (next) {
                      setWeightLbs(next.defaultWeightLbs);
                    }
                    invalidateAssessment();
                  }}
                >
                  {BREED_OPTIONS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label[locale]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-grid">
                <div className="field">
                  <label htmlFor="pet-name">{t.intake.petName}</label>
                  <input
                    id="pet-name"
                    className="input"
                    value={petName}
                    onChange={(e) => setPetName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pet-weight">{t.intake.weightLbs}</label>
                  <input
                    id="pet-weight"
                    type="number"
                    min={2}
                    max={180}
                    className="input"
                    value={weightLbs}
                    onChange={(e) => {
                      setWeightLbs(Number(e.target.value));
                      invalidateAssessment();
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pet-age">{t.intake.ageYears}</label>
                  <input
                    id="pet-age"
                    type="number"
                    min={0}
                    max={22}
                    className="input"
                    value={ageYears}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setAgeYears(val);
                      setIsSenior(val >= 9);
                      invalidateAssessment();
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pet-weeks">{t.intake.lastGroomWeeks}</label>
                  <input
                    id="pet-weeks"
                    type="number"
                    min={1}
                    max={52}
                    className="input"
                    value={weeksSinceLastGroom}
                    onChange={(e) => {
                      setWeeksSinceLastGroom(Number(e.target.value));
                      invalidateAssessment();
                    }}
                  />
                </div>
                <div className="field" style={{ gridColumn: "1 / -1" }}>
                  <label htmlFor="pet-brush">{t.intake.brushFreq}</label>
                  <select
                    id="pet-brush"
                    className="select"
                    value={brushFrequency}
                    onChange={(e) => {
                      setBrushFrequency(
                        e.target.value as "daily" | "weekly" | "rarely"
                      );
                      invalidateAssessment();
                    }}
                  >
                    <option value="daily">{t.intake.brushDaily}</option>
                    <option value="weekly">{t.intake.brushWeekly}</option>
                    <option value="rarely">{t.intake.brushRarely}</option>
                  </select>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  className="btn btn-accent"
                  id="run-coat-analysis-btn"
                  disabled={analyzing}
                  onClick={runCoatAnalysis}
                >
                  <Sparkles size={16} />
                  {analyzing ? t.intake.analyzing : t.intake.analyzeBtn}
                </button>
              </div>

              {/* Warm, non-judgmental Owner Coat Care Estimate */}
              {assessment && ownerFriendly && (
                <div
                  className="surface-muted"
                  style={{
                    padding: 20,
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                    }}
                  >
                    <strong
                      style={{
                        fontSize: "0.96rem",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <HeartHandshake size={17} color="var(--accent)" />
                      {t.intake.assessmentTitle}
                    </strong>
                    <span
                      className={`badge ${
                        assessment.mattingRisk === "low" ? "badge-sage" : "badge-amber"
                      }`}
                    >
                      {ownerFriendly.badge}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, 1fr)",
                      gap: 12,
                    }}
                  >
                    <div className="info-block" style={{ padding: 12 }}>
                      <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>
                        {t.intake.estPrice}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: "1.1rem", marginTop: 2 }}>
                        ${assessment.estimatedPriceMinCAD}–${assessment.estimatedPriceMaxCAD}{" "}
                        {salon?.currency || "CAD"}
                      </div>
                    </div>
                    <div className="info-block" style={{ padding: 12 }}>
                      <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>
                        {t.intake.estTime}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: "1.1rem", marginTop: 2 }}>
                        ~{Math.round(assessment.estimatedMinutes / 15) * 15} min
                      </div>
                    </div>
                  </div>

                  <p style={{ fontSize: "0.9rem", color: "var(--ink-secondary)" }}>
                    {ownerFriendly.note}
                  </p>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  id="step1-continue-btn"
                  disabled={!salonReady}
                  onClick={async () => {
                    // Stay on step 1 (with the error visible) if the coat check is rejected.
                    if (!assessment && !(await runCoatAnalysis())) return;
                    goToStep(2);
                  }}
                >
                  {t.intake.continue}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              <div>
                <h2 className="card-title">{t.intake.styleTitle}</h2>
                <div className="preset-grid" style={{ marginTop: 14 }}>
                  {STYLE_PRESETS.map((key) => {
                    const info = STYLE_PRESET_LABELS[key][locale];
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`preset-option${preset === key ? " selected" : ""}`}
                        onClick={() => setPreset(key)}
                      >
                        <div style={{ fontWeight: 600, fontSize: "0.94rem" }}>
                          {info.title}
                        </div>
                        <div
                          style={{
                            fontSize: "0.82rem",
                            color: "var(--ink-secondary)",
                            marginTop: 4,
                          }}
                        >
                          {info.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field-grid">
                <div className="field">
                  <label>{t.intake.bodyLength}</label>
                  <input
                    className="input"
                    value={bodyLength}
                    onChange={(e) => setBodyLength(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>{t.intake.facePref}</label>
                  <input
                    className="input"
                    value={facePreference}
                    onChange={(e) => setFacePreference(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>{t.intake.earPref}</label>
                  <input
                    className="input"
                    value={earPreference}
                    onChange={(e) => setEarPreference(e.target.value)}
                  />
                </div>
                <div className="field" style={{ justifyContent: "flex-end" }}>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={keepWhiskers}
                      onChange={(e) => setKeepWhiskers(e.target.checked)}
                    />
                    <span>{t.intake.keepWhiskers}</span>
                  </label>
                </div>
              </div>

              <div className="field">
                <label>{t.intake.customNotes}</label>
                <textarea
                  className="textarea"
                  placeholder={t.intake.customNotesPlaceholder}
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                />
              </div>

              <div>
                <h2 className="card-title" style={{ marginBottom: 12 }}>
                  {t.intake.temperamentTitle}
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={isSenior}
                      onChange={(e) => setIsSenior(e.target.checked)}
                    />
                    <span>{t.intake.flagSenior}</span>
                  </label>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={isAnxious}
                      onChange={(e) => setIsAnxious(e.target.checked)}
                    />
                    <span>{t.intake.flagAnxious}</span>
                  </label>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={dryerSensitive}
                      onChange={(e) => setDryerSensitive(e.target.checked)}
                    />
                    <span>{t.intake.flagDryer}</span>
                  </label>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={pawSensitive}
                      onChange={(e) => setPawSensitive(e.target.checked)}
                    />
                    <span>{t.intake.flagPaws}</span>
                  </label>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={reactiveToDogs}
                      onChange={(e) => setReactiveToDogs(e.target.checked)}
                    />
                    <span>{t.intake.flagReactive}</span>
                  </label>
                </div>
              </div>

              <div className="field">
                <label>{t.intake.medicalNotes}</label>
                <input
                  className="input"
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => goToStep(1)}
                >
                  <ArrowLeft size={16} />
                  {t.intake.back}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  id="step2-continue-btn"
                  onClick={() => goToStep(3)}
                >
                  {t.intake.continue}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div>
                <h2 className="card-title">{t.intake.vaccineTitle}</h2>
                <p style={{ color: "var(--ink-secondary)", fontSize: "0.92rem", marginTop: 4 }}>
                  {t.intake.vaccineSubtitle}
                </p>
              </div>

              {salonAlert}

              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <label
                  className="btn btn-accent"
                  htmlFor="vaccine-file-input"
                  aria-disabled={!salonReady}
                  style={salonReady ? undefined : { opacity: 0.6, cursor: "not-allowed" }}
                >
                  <input
                    id="vaccine-file-input"
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    disabled={!salonReady}
                    onChange={handleVaccineFileChange}
                  />
                  <FileCheck2 size={16} />
                  {t.intake.uploadVaccineBtn}
                </label>
                <button
                  type="button"
                  className="btn btn-secondary"
                  id="sample-vaccine-btn"
                  disabled={verifyingVaccine}
                  onClick={() => runVaccineVerification()}
                >
                  <Sparkles size={15} />
                  {verifyingVaccine
                    ? t.intake.verifyingVaccine
                    : t.intake.useSampleVaccine}
                </button>
              </div>

              {errorAlert}

              {vaccine.status !== "missing" && (
                <div className="surface-muted" style={{ padding: 20 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 12,
                    }}
                  >
                    <strong>{vaccine.clinicName}</strong>
                    {vaccine.providerUsed === "demo" ? (
                      <span className="badge badge-amber">{t.demo.sampleBadge}</span>
                    ) : (
                      <span className="badge badge-sage">
                        <CheckCircle2 size={14} />
                        OCR Verified ({Math.round(vaccine.confidence * 100)}%)
                      </span>
                    )}
                  </div>
                  <div className="field-grid">
                    <div>
                      <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                        Rabies Expiry
                      </div>
                      <div style={{ fontWeight: 600 }}>{vaccine.rabiesExpiry}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                        DHPP / Core Expiry
                      </div>
                      <div style={{ fontWeight: 600 }}>{vaccine.dhppExpiry}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                        Bordetella Expiry
                      </div>
                      <div style={{ fontWeight: 600 }}>{vaccine.bordetellaExpiry}</div>
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => goToStep(2)}
                >
                  <ArrowLeft size={16} />
                  {t.intake.back}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  id="step3-continue-btn"
                  onClick={() => goToStep(4)}
                >
                  {vaccine.status === "missing" ? t.intake.skipVaccine : t.intake.continue}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div>
                <h2 className="card-title">{t.intake.waiverTitle}</h2>
                <p style={{ color: "var(--ink-secondary)", fontSize: "0.92rem", marginTop: 4 }}>
                  {t.intake.waiverSubtitle}
                </p>
              </div>

              {/* The salon's terms must load before the waiver can be read, accepted or signed. */}
              {salonAlert}

              {/* 1. Full Personalized Salon Agreement Document Shown Directly to Customer */}
              <div
                style={{
                  border: "1px solid var(--border-strong)",
                  borderRadius: 14,
                  background: "var(--bg-muted)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    padding: "12px 16px",
                    borderBottom: "1px solid var(--border-hairline)",
                    background: "var(--bg-surface)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <FileText size={16} color="var(--accent)" />
                    <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>
                      {locale === "zh"
                        ? `${salon?.name || "Kumo Pet Atelier"} · 美容服务与开结护理协议全文`
                        : locale === "ja"
                          ? `${salon?.name || "Kumo Pet Atelier"} · 施術・毛玉・キャンセル規約全文`
                          : locale === "ko"
                            ? `${salon?.name || "Kumo Pet Atelier"} · 미용·엉킴·취소 동의서 전문`
                            : `${salon?.name || "Kumo Pet Atelier"} · Full Salon Care & Waiver Agreement`}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: "4px 10px", fontSize: "0.75rem" }}
                      onClick={() => setWaiverExpanded((v) => !v)}
                    >
                      {waiverExpanded
                        ? locale === "zh"
                          ? "折叠收起"
                          : "Compact View"
                        : locale === "zh"
                          ? "展开全部阅读"
                          : "Expand Full Text"}
                    </button>
                  </div>
                </div>
                <pre
                  style={{
                    margin: 0,
                    padding: "16px 18px",
                    maxHeight: waiverExpanded ? "none" : 230,
                    overflowY: "auto",
                    whiteSpace: "pre-wrap",
                    fontFamily: "var(--font-sans)",
                    fontSize: "0.84rem",
                    lineHeight: 1.68,
                    color: "var(--ink-primary)",
                  }}
                  id="waiver-full-text"
                >
                  {salonReady
                    ? fullWaiverText
                    : salonState === "loading"
                      ? t.demo.loading
                      : t.demo.loadError}
                </pre>
              </div>

              {/* 2. Key Clause Checkboxes */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <label className="check-row">
                  <input
                    type="checkbox"
                    id="clause-matting-checkbox"
                    checked={acceptedMatting}
                    disabled={!salonReady}
                    onChange={(e) => setAcceptedMatting(e.target.checked)}
                  />
                  <span>{t.intake.clauseMatting}</span>
                </label>
                {(isSenior || ageYears >= 9) && (
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={acceptedSenior}
                      disabled={!salonReady}
                      onChange={(e) => setAcceptedSenior(e.target.checked)}
                    />
                    <span>{t.intake.clauseSenior}</span>
                  </label>
                )}
                <label className="check-row">
                  <input
                    type="checkbox"
                    id="clause-cancel-checkbox"
                    checked={acceptedCancel}
                    disabled={!salonReady}
                    onChange={(e) => setAcceptedCancel(e.target.checked)}
                  />
                  <span>{t.intake.clauseCancel}</span>
                </label>
              </div>

              {/* 3. Pet Parent Contact Details */}
              <div className="field-grid">
                <div className="field">
                  <label htmlFor="owner-name">{t.intake.ownerName}</label>
                  <input
                    id="owner-name"
                    className="input"
                    placeholder="e.g. Alex Chen"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="owner-phone">{t.intake.ownerPhone}</label>
                  <input
                    id="owner-phone"
                    className="input"
                    placeholder="(604) 555-0123"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="owner-email">{t.intake.ownerEmail}</label>
                  <input
                    id="owner-email"
                    className="input"
                    placeholder="alex@example.ca"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="preferred-date">{t.intake.preferredDate}</label>
                  <input
                    id="preferred-date"
                    className="input"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                  />
                </div>
              </div>

              {/* 4. Dual-Mode Customer E-Signature (Draw or Type) */}
              {salonReady ? (
                <SignaturePad
                  key={termsVersion}
                  onChange={setSignatureDataUrl}
                  hintLabel={t.intake.signBelow}
                  clearLabel={t.intake.clearSig}
                  defaultTypedName={ownerName}
                  locale={locale}
                />
              ) : (
                <p id="signature-unavailable" style={{ color: "var(--ink-muted)", fontSize: "0.88rem" }}>
                  {salonState === "loading" ? t.demo.loading : t.demo.loadError}
                </p>
              )}

              {errorAlert}

              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => goToStep(3)}
                >
                  <ArrowLeft size={16} />
                  {t.intake.back}
                </button>
                <button
                  type="button"
                  className="btn btn-accent"
                  id="submit-intake-btn"
                  disabled={submitting || verifyingVaccine || !salonReady}
                  onClick={handleSubmitAll}
                >
                  <CheckCircle2 size={16} />
                  {submitting ? t.intake.submitting : t.intake.submitIntake}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Subtle Demo Switcher Bar for Salon Owners testing the live consumer view */}
        <div
          style={{
            marginTop: 22,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            fontSize: "0.8rem",
            color: "var(--ink-muted)",
          }}
        >
          <span>Powered by {SITE_NAME} · White-labeled Pet Parent View</span>
          <div style={{ display: "flex", gap: 14 }}>
            <Link href="/demo" style={{ textDecoration: "underline" }}>
              Open the demo Groomer Desk →
            </Link>
            <Link href="/" style={{ textDecoration: "underline" }}>
              Back to Product Overview
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function IntakePage() {
  return (
    <Suspense fallback={<div className="intake-shell" />}>
      <IntakeContent />
    </Suspense>
  );
}
