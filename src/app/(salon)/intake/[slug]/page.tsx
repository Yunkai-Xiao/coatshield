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
  Info,
  Printer,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  HeartHandshake,
} from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";
import { STYLE_PRESET_LABELS, fmt, type UIStrings } from "@/lib/i18n";
import { BREED_OPTIONS, getBreedById } from "@/lib/breeds";
import { generateSalonWaiverDocument } from "@/lib/waiver-template";
import {
  detectBreedFromPhoto,
  warmUpVisionModels,
} from "@/lib/vision-breed-detector";
import { SignaturePad } from "@/components/SignaturePad";
import { DemoBanner } from "@/components/DemoBanner";
import { apiPaths } from "@/shared/api/paths";
import { seniorClauseApplies } from "@/shared/intake-rules";
import {
  COAT_PHOTO_OPTS,
  VACCINE_DOC_OPTS,
  downscaleImageFile,
  readFileAsDataUrl,
} from "@/lib/image-downscale";
import {
  AIProviderMode,
  CoatAssessment,
  MattingRisk,
  SalonConfig,
  StylePreset,
  VaccineRecord,
} from "@/lib/types";

const SAMPLE_DOGS = [
  {
    key: "boba",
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

const STEPS = [1, 2, 3, 4] as const;

// Warm, zero-shame wording shown ONLY to pet parents (the blunt risk labels stay on the groomer desk).
function ownerCoatMessage(risk: MattingRisk, s: UIStrings["intake"], minutes: number) {
  if (risk === "high") return { badge: s.coatHighBadge, note: fmt(s.coatHighNote, { minutes }) };
  if (risk === "moderate") return { badge: s.coatModerateBadge, note: fmt(s.coatModerateNote, { minutes }) };
  return { badge: s.coatLowBadge, note: s.coatLowNote };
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

/** `fresh`: a restarted intake ("Submit another pet") starts at step 1 whatever `?step=` says. */
function IntakeContent({ fresh, onRestart }: { fresh: boolean; onRestart: () => void }) {
  // The salon is decided by the server (single demo salon until Phase 4 tenancy), not by the URL slug.
  const searchParams = useSearchParams();
  const { locale, t } = useLocale();
  const s = t.intake;

  const initialStepParam = Number(searchParams.get("step"));
  const initialStep: 1 | 2 | 3 | 4 =
    !fresh && (initialStepParam === 2 || initialStepParam === 3 || initialStepParam === 4)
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

  // Step 1: coat photo, breed (with suggestions from the in-browser photo check) and pet details.
  const [coatPhotoUrl, setCoatPhotoUrl] = useState<string>("/images/boba.jpg");
  const [activeSample, setActiveSample] = useState<string | null>("boba");
  const [petCropUrl, setPetCropUrl] = useState<string | null>(null);
  const [detectingBreed, setDetectingBreed] = useState<boolean>(false);
  // Only a real photo check fills these: no invented candidates or percentages (A9).
  const [aiCandidateIds, setAiCandidateIds] = useState<string[]>([]);
  const [aiPrimaryBreedId, setAiPrimaryBreedId] = useState<string | null>(null);
  const [breedConfidence, setBreedConfidence] = useState<number | null>(null);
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

  // Step 2: Style & Temperament. `null` = the visitor has not edited the prefilled answer, which
  // then follows the page language.
  const [preset, setPreset] = useState<StylePreset>("asian_teddy");
  const [bodyLengthInput, setBodyLength] = useState<string | null>(null);
  const [facePreferenceInput, setFacePreference] = useState<string | null>(null);
  const [earPreferenceInput, setEarPreference] = useState<string | null>(null);
  const [keepWhiskers, setKeepWhiskers] = useState(true);
  const [customNotes, setCustomNotes] = useState("");
  const [isSenior, setIsSenior] = useState(false);
  const [isAnxious, setIsAnxious] = useState(false);
  const [dryerSensitive, setDryerSensitive] = useState(true);
  const [pawSensitive, setPawSensitive] = useState(false);
  const [reactiveToDogs, setReactiveToDogs] = useState(false);
  const [medicalNotes, setMedicalNotes] = useState("");
  const bodyLength = bodyLengthInput ?? s.defaultBodyLength;
  const facePreference = facePreferenceInput ?? s.defaultFace;
  const earPreference = earPreferenceInput ?? s.defaultEars;

  // Step 3: Vaccines
  const [verifyingVaccine, setVerifyingVaccine] = useState(false);
  const [vaccine, setVaccine] = useState<VaccineRecord>(NO_VACCINE_RECORD);
  // Server's AI mode. While it is "demo" (including before /api/salon answers), no photo or
  // document leaves the browser for analysis.
  const [activeProvider, setActiveProvider] = useState<AIProviderMode>("demo");
  // Incremented on every photo choice (upload or sample) so slower, older work cannot overwrite it.
  const photoSelection = useRef(0);
  // Fields the owner changed while a photo check was running: its result must not overwrite them.
  const editedDuringCheck = useRef({ breed: false, weight: false });
  // Same idea for vaccine checks and coat checks: only the latest one may update the form.
  const vaccineSelection = useRef(0);
  const coatCheck = useRef(0);

  // Step 4: Full Salon Waiver & E-Signature
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [preferredDateInput, setPreferredDate] = useState<string | null>(null);
  const preferredDate = preferredDateInput ?? s.defaultPreferredDate;
  // Consent is an affirmative tick: every box starts empty (8a).
  const [acceptedMatting, setAcceptedMatting] = useState(false);
  const [acceptedSenior, setAcceptedSenior] = useState(false);
  const [acceptedCancel, setAcceptedCancel] = useState(false);
  const [waiverExpanded, setWaiverExpanded] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [signedTimestamp, setSignedTimestamp] = useState("");
  // The receipt shows what was sent (signer and signature as of the click), not the live form.
  const [receipt, setReceipt] = useState<{ name: string; signature: string } | null>(null);
  const [showReceiptWaiver, setShowReceiptWaiver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // The senior clause is part of the agreement whenever the pet is marked senior or is 9+ (A4):
  // the same condition shows the box, requires it and saves it.
  const seniorApplies = seniorClauseApplies({ isSenior, petAgeYears: ageYears });
  // When the clause newly appears, it must be ticked again (adjusting state during render).
  const [seniorAppliedBefore, setSeniorAppliedBefore] = useState(seniorApplies);
  if (seniorApplies !== seniorAppliedBefore) {
    setSeniorAppliedBefore(seniorApplies);
    if (seniorApplies) setAcceptedSenior(false);
  }

  // Any change to the photo or pet fields drops the estimate and any coat check still running.
  const invalidateAssessment = () => {
    coatCheck.current += 1;
    setAssessment(null);
    setAnalyzing(false);
  };

  // Every step change clears the error so a message never shows up on an unrelated step.
  // Leaving step 4 unmounts the signature pad, so the signature goes with it: a pad that looks empty
  // never submits an earlier signature (e.g. after the owner went back and changed the pet).
  const goToStep = (next: 1 | 2 | 3 | 4) => {
    if (submitting) return; // the form is frozen while it is being sent
    setErrorMsg(null);
    if (step === 4 && next !== 4) {
      setSignatureDataUrl("");
      setSignedTimestamp("");
    }
    setStep(next);
  };

  const selectedBreedObj = getBreedById(breedId);
  const breedDisplayName = selectedBreedObj.label.en;
  const breedLabel = selectedBreedObj.label[locale];
  const isDoubleCoatBreed = selectedBreedObj.coatGroup === "double_coat";
  const salonName = salon?.name || "Kumo Pet Atelier";
  const cancelHours = salon?.cancellationHours ?? 48;

  const fullWaiverText = generateSalonWaiverDocument({
    locale,
    salonName,
    city: salon?.city || "Cambie Village, Vancouver, BC",
    cancelHours,
    noShowFee: fmt(s.noShowFeeValue, { percent: salon?.noShowFeePercent ?? 100 }),
    dematFee: salon?.dematRatePer15Min ?? 20,
    threeStrike: salon?.threeStrikeMattingRule ?? true,
    seniorClause: seniorApplies,
    doubleCoat: isDoubleCoatBreed,
    latePickup: true,
    petName,
    petBreed: breedLabel,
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

  const chooseBreed = (id: string) => {
    editedDuringCheck.current = { breed: true, weight: true };
    const next = BREED_OPTIONS.find((b) => b.id === id);
    setBreedId(id);
    if (next) setWeightLbs(next.defaultWeightLbs);
    invalidateAssessment();
  };

  // Records that belong to one pet: a different pet starts without them.
  const clearPetRecords = () => {
    vaccineSelection.current += 1; // a verification still running cannot fill the new pet's form
    setVerifyingVaccine(false);
    setVaccine(NO_VACCINE_RECORD);
  };

  const loadSampleDog = (sample: (typeof SAMPLE_DOGS)[number]) => {
    photoSelection.current += 1; // cancels any upload still being processed
    clearPetRecords();
    setDetectingBreed(false);
    setErrorMsg(null);
    setActiveSample(sample.key);
    setCoatPhotoUrl(sample.img);
    setPetCropUrl(null);
    setNoPetWarning(false);
    setPetName(sample.petName);
    setBreedId(sample.breedId);
    // A sample is not a photo check: no suggestions and no percentage.
    setAiCandidateIds([]);
    setAiPrimaryBreedId(null);
    setBreedConfidence(null);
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
    setActiveSample(null);
    setPetCropUrl(null);
    setNoPetWarning(false);
    setAiCandidateIds([]);
    setAiPrimaryBreedId(null);
    setBreedConfidence(null);
    invalidateAssessment();
    editedDuringCheck.current = { breed: false, weight: false };
    clearPetRecords();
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
        // A breed or weight the owner entered meanwhile wins; the result stays a suggestion.
        const setsBreed = !editedDuringCheck.current.breed;
        const setsWeight = !editedDuringCheck.current.weight;
        if (setsBreed) setBreedId(detection.primaryBreedId);
        setAiPrimaryBreedId(detection.primaryBreedId);
        if (setsWeight) setWeightLbs(detection.estimatedWeightLbs);
        // An estimate made while the check ran was for the old breed or weight.
        if (setsBreed || setsWeight) invalidateAssessment();
        setAiCandidateIds(detection.candidateBreedIds);
        setPetCropUrl(detection.petCropDataUrl || null);
        setBreedConfidence(detection.confidence === null ? null : Math.round(detection.confidence * 100));
        setNoPetWarning(false);
      } else {
        setNoPetWarning(true);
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
    // The stepper can skip step 1's check: send the owner back to the empty field.
    if (!petName.trim()) {
      goToStep(1);
      setErrorMsg(s.errPetName);
      return;
    }
    if (!ownerName.trim() || !ownerPhone.trim()) {
      setErrorMsg(s.errContact);
      return;
    }
    if (!acceptedMatting || !acceptedCancel || (seniorApplies && !acceptedSenior)) {
      setErrorMsg(s.errClauses);
      return;
    }
    if (!signatureDataUrl) {
      setErrorMsg(s.errSignature);
      return;
    }

    setSubmitting(true);
    try {
      // The server recomputes the coat assessment and assigns the salon; neither is sent.
      const sent = { name: ownerName, signature: signatureDataUrl };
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
            acceptedSeniorClause: seniorApplies ? acceptedSenior : false,
            acceptedCancellationClause: acceptedCancel,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.intake?.id) {
        setErrorMsg(t.demo.requestError);
      } else {
        // The server's time is the one stored as waiver.signedAt.
        setSignedTimestamp(new Date(data.intake.createdAt).toLocaleString(locale));
        setReceipt(sent);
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
        <div className="container-narrow stack-6">
          <div className="panel stack-6">
            <div className="success-head">
              <span className="success-mark" aria-hidden="true">
                <CheckCircle2 size={30} />
              </span>
              <h1 className="page-title">{fmt(s.successTitle, { salon: salonName })}</h1>
              <p>{s.successSubtitle}</p>
            </div>

            {/* The pet parent's copy of what they signed. */}
            <div className="panel-muted stack-4">
              <div className="stack-1">
                <h2 className="card-title">{s.receiptTitle}</h2>
                <p className="text-ui">{fmt(s.petAndBreed, { pet: petName, breed: breedLabel })}</p>
                <p className="text-sm text-secondary">
                  {fmt(s.receiptSignedBy, { name: receipt?.name ?? ownerName, date: signedTimestamp })}
                </p>
              </div>
              {receipt?.signature && <img src={receipt.signature} alt={s.altSignature} className="signature-img" />}
              <div className="cluster no-print">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-expanded={showReceiptWaiver}
                  aria-controls="receipt-agreement-text"
                  onClick={() => setShowReceiptWaiver((v) => !v)}
                >
                  <FileText size={14} aria-hidden="true" />
                  {showReceiptWaiver ? s.hideSigned : s.viewSigned}
                </button>
                <button
                  type="button"
                  className="btn btn-quiet btn-sm"
                  onClick={() => {
                    setShowReceiptWaiver(true);
                    setTimeout(() => window.print(), 100);
                  }}
                >
                  <Printer size={14} aria-hidden="true" />
                  {s.printSigned}
                </button>
              </div>
              {showReceiptWaiver && (
                <pre id="receipt-agreement-text" className="agreement-box expanded on-surface">
                  {fullWaiverText}
                </pre>
              )}
            </div>

            <div className="no-print">
              <button
                type="button"
                className="btn btn-quiet"
                id="success-submit-another"
                onClick={onRestart}
              >
                {s.submitAnother}
              </button>
            </div>
          </div>

          {/* Demo hand-over to the desk; disappears when real salon accounts replace the demo. */}
          <aside className="notice notice-warn no-print" role="note">
            <Info size={16} aria-hidden="true" />
            <div className="stack-3">
              <p>{s.successDemoNote}</p>
              <div>
                <Link
                  href={`/demo?selected=${submittedId}`}
                  className="btn btn-primary"
                  id="success-view-dashboard"
                >
                  {s.viewInDashboard}
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </section>
    );
  }

  const ownerFriendly = assessment
    ? ownerCoatMessage(assessment.mattingRisk, s, assessment.extraDematMinutes)
    : null;

  // The salon's terms and AI mode could not be loaded: shown on steps 1, 3 and 4 with a retry.
  const salonAlert =
    salonState === "error" ? (
      <div id="salon-load-error" role="alert" className="notice notice-error">
        <AlertTriangle size={16} aria-hidden="true" />
        <div className="stack-2">
          <span>{t.demo.loadError}</span>
          <div>
            <button
              type="button"
              id="salon-retry-btn"
              className="btn btn-secondary btn-sm"
              onClick={retrySalon}
            >
              {t.demo.retry}
            </button>
          </div>
        </div>
      </div>
    ) : null;

  const errorAlert = errorMsg ? (
    <div role="alert" className="notice notice-error">
      <AlertTriangle size={16} aria-hidden="true" />
      <span>{errorMsg}</span>
    </div>
  ) : null;

  // One status line under the coat photo. A percentage is shown only for the breed the photo
  // check ranked first, never for a breed the visitor picked (A9).
  const photoStatus = detectingBreed
    ? { tone: "", icon: <Sparkles size={14} aria-hidden="true" />, text: s.scanning }
    : noPetWarning
      ? { tone: " is-warn", icon: <AlertTriangle size={14} aria-hidden="true" />, text: s.noPetFound }
      : breedId === aiPrimaryBreedId && breedConfidence !== null
        ? {
            tone: " is-ok",
            icon: <CheckCircle2 size={14} aria-hidden="true" />,
            text: fmt(s.photoMatch, { breed: breedLabel, percent: breedConfidence }),
          }
        : {
            tone: "",
            icon: <CheckCircle2 size={14} aria-hidden="true" />,
            text: fmt(s.breedSelected, { breed: breedLabel }),
          };

  const showBreedSuggestions = !detectingBreed && !noPetWarning && aiCandidateIds.length > 1;

  return (
    <section className="intake-shell">
      <div className="container-narrow stack-6">
        <DemoBanner tour />
        <div className="intake-head">
          <h1 className="page-title">{s.title}</h1>
          <p>{s.subtitle}</p>
        </div>

        <ol className="stepper" aria-label={s.stepsLabel}>
          {STEPS.map((num) => {
            const done = step > num;
            return (
              <li key={num}>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => goToStep(num)}
                  className={`step-tab${done ? " done" : ""}`}
                  aria-current={step === num ? "step" : undefined}
                  id={`intake-step-tab-${num}`}
                >
                  {done && <CheckCircle2 size={14} aria-hidden="true" />}
                  {s[`step${num}`]}
                  {done && <span className="visually-hidden"> ({s.stepDone})</span>}
                </button>
              </li>
            );
          })}
        </ol>

        <div className="panel">
          {step === 1 && (
            <div className="stack-6">
              {salonAlert}
              <label
                className="upload-dropzone"
                htmlFor="coat-photo-input"
                aria-disabled={!salonReady}
              >
                <input
                  id="coat-photo-input"
                  type="file"
                  accept="image/*"
                  className="visually-hidden"
                  disabled={!salonReady}
                  onChange={handleCoatFileChange}
                />
                <div className="upload-body">
                  <div className="upload-thumbs">
                    <img src={coatPhotoUrl} alt={s.altCoatPhoto} className="upload-thumb" />
                    {petCropUrl && (
                      <img src={petCropUrl} alt={s.altPetCrop} className="upload-crop" />
                    )}
                  </div>
                  <div className="upload-text">
                    <span className="upload-title">
                      <Camera size={17} aria-hidden="true" />
                      {s.uploadCoatLabel}
                    </span>
                    <span className="field-help">{s.uploadCoatHint}</span>
                    <span className={`upload-status${photoStatus.tone}`} role="status">
                      {photoStatus.icon}
                      {photoStatus.text}
                    </span>
                  </div>
                </div>
              </label>

              <div className="stack-2">
                <p className="field-label" id="sample-pets-label">
                  {s.quickSamples}
                </p>
                <div className="chip-row" role="group" aria-labelledby="sample-pets-label">
                  {SAMPLE_DOGS.map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      className="chip"
                      id={`sample-dog-${d.key}`}
                      aria-pressed={activeSample === d.key}
                      onClick={() => loadSampleDog(d)}
                    >
                      <img src={d.img} alt="" />
                      <span>{d.petName}</span>
                      <span className="sample-chip-breed">{getBreedById(d.breedId).label[locale]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-grid">
                <div className="field">
                  <label htmlFor="pet-name">{s.petName}</label>
                  <input
                    id="pet-name"
                    className="input"
                    value={petName}
                    onChange={(e) => setPetName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pet-breed-select">{s.breed}</label>
                  <select
                    id="pet-breed-select"
                    className="select"
                    value={breedId}
                    onChange={(e) => chooseBreed(e.target.value)}
                  >
                    {BREED_OPTIONS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label[locale]}
                      </option>
                    ))}
                  </select>
                  {showBreedSuggestions && (
                    <div className="stack-2">
                      <span className="field-help" id="breed-suggestions-label">
                        {s.breedFromPhoto}
                      </span>
                      <div className="chip-row" role="group" aria-labelledby="breed-suggestions-label">
                        {aiCandidateIds.map((cid) => (
                          <button
                            key={cid}
                            type="button"
                            className="chip"
                            aria-pressed={breedId === cid}
                            onClick={() => chooseBreed(cid)}
                          >
                            {getBreedById(cid).label[locale]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="pet-weight">{s.weightLbs}</label>
                  <input
                    id="pet-weight"
                    type="number"
                    inputMode="numeric"
                    min={2}
                    max={180}
                    className="input"
                    value={weightLbs}
                    onChange={(e) => {
                      editedDuringCheck.current.weight = true;
                      setWeightLbs(Number(e.target.value));
                      invalidateAssessment();
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pet-age">{s.ageYears}</label>
                  <input
                    id="pet-age"
                    type="number"
                    inputMode="numeric"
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
                  <label htmlFor="pet-weeks">{s.lastGroomWeeks}</label>
                  <input
                    id="pet-weeks"
                    type="number"
                    inputMode="numeric"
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
                <div className="field">
                  <label htmlFor="pet-brush">{s.brushFreq}</label>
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
                    <option value="daily">{s.brushDaily}</option>
                    <option value="weekly">{s.brushWeekly}</option>
                    <option value="rarely">{s.brushRarely}</option>
                  </select>
                </div>
              </div>

              {/* Warm, non-judgmental estimate for the pet parent. */}
              {assessment && ownerFriendly && (
                <div className="panel-muted stack-4">
                  <div className="estimate-head">
                    <h2 className="card-title upload-title">
                      <HeartHandshake size={17} aria-hidden="true" />
                      {s.assessmentTitle}
                    </h2>
                    <span
                      className={`badge ${
                        assessment.mattingRisk === "low" ? "badge-sage" : "badge-amber"
                      }`}
                    >
                      {ownerFriendly.badge}
                    </span>
                  </div>
                  <dl className="estimate">
                    <div>
                      <dt>{s.estPrice}</dt>
                      <dd className="num">
                        ${assessment.estimatedPriceMinCAD}–${assessment.estimatedPriceMaxCAD}{" "}
                        {salon?.currency || "CAD"}
                      </dd>
                    </div>
                    <div>
                      <dt>{s.estTime}</dt>
                      <dd className="num">
                        {fmt(s.estMinutes, {
                          minutes: Math.round(assessment.estimatedMinutes / 15) * 15,
                        })}
                      </dd>
                    </div>
                  </dl>
                  <p className="estimate-note">{ownerFriendly.note}</p>
                </div>
              )}

              {errorAlert}

              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  id="run-coat-analysis-btn"
                  disabled={analyzing}
                  onClick={runCoatAnalysis}
                >
                  <Sparkles size={16} aria-hidden="true" />
                  {analyzing ? s.analyzing : s.analyzeBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  id="step1-continue-btn"
                  disabled={!salonReady}
                  onClick={async () => {
                    if (!petName.trim()) {
                      setErrorMsg(s.errPetName);
                      document.getElementById("pet-name")?.focus();
                      return;
                    }
                    // Stay on step 1 (with the error visible) if the coat check is rejected.
                    if (!assessment && !(await runCoatAnalysis())) return;
                    goToStep(2);
                  }}
                >
                  {s.continue}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="stack-6">
              <div className="stack-3">
                <h2 className="card-title">{s.styleTitle}</h2>
                <div className="preset-grid">
                  {STYLE_PRESETS.map((key) => {
                    const info = STYLE_PRESET_LABELS[key][locale];
                    return (
                      <button
                        key={key}
                        type="button"
                        className="preset-option"
                        aria-pressed={preset === key}
                        onClick={() => setPreset(key)}
                      >
                        <span className="preset-title">{info.title}</span>
                        <span className="preset-desc">{info.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field-grid">
                <div className="field field-full">
                  <label htmlFor="style-body-length">{s.bodyLength}</label>
                  <input
                    id="style-body-length"
                    className="input"
                    value={bodyLength}
                    onChange={(e) => setBodyLength(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="style-face">{s.facePref}</label>
                  <input
                    id="style-face"
                    className="input"
                    value={facePreference}
                    onChange={(e) => setFacePreference(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="style-ears">{s.earPref}</label>
                  <input
                    id="style-ears"
                    className="input"
                    value={earPreference}
                    onChange={(e) => setEarPreference(e.target.value)}
                  />
                </div>
              </div>

              <label className="check-row">
                <input
                  type="checkbox"
                  id="style-keep-whiskers"
                  checked={keepWhiskers}
                  onChange={(e) => setKeepWhiskers(e.target.checked)}
                />
                <span>{s.keepWhiskers}</span>
              </label>

              <div className="field">
                <label htmlFor="style-notes">{s.customNotes}</label>
                <textarea
                  id="style-notes"
                  className="textarea"
                  placeholder={s.customNotesPlaceholder}
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                />
              </div>

              <div className="stack-3">
                <h2 className="card-title">{s.temperamentTitle}</h2>
                <div className="stack-2">
                  <label className="check-row">
                    <input
                      type="checkbox"
                      id="flag-senior"
                      checked={isSenior}
                      onChange={(e) => setIsSenior(e.target.checked)}
                    />
                    <span>{s.flagSenior}</span>
                  </label>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      id="flag-anxious"
                      checked={isAnxious}
                      onChange={(e) => setIsAnxious(e.target.checked)}
                    />
                    <span>{s.flagAnxious}</span>
                  </label>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      id="flag-dryer"
                      checked={dryerSensitive}
                      onChange={(e) => setDryerSensitive(e.target.checked)}
                    />
                    <span>{s.flagDryer}</span>
                  </label>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      id="flag-paws"
                      checked={pawSensitive}
                      onChange={(e) => setPawSensitive(e.target.checked)}
                    />
                    <span>{s.flagPaws}</span>
                  </label>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      id="flag-reactive"
                      checked={reactiveToDogs}
                      onChange={(e) => setReactiveToDogs(e.target.checked)}
                    />
                    <span>{s.flagReactive}</span>
                  </label>
                </div>
              </div>

              <div className="field">
                <label htmlFor="pet-medical-notes">{s.medicalNotes}</label>
                <input
                  id="pet-medical-notes"
                  className="input"
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                />
              </div>

              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => goToStep(1)}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  {s.back}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  id="step2-continue-btn"
                  onClick={() => goToStep(3)}
                >
                  {s.continue}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="stack-6">
              <div className="stack-1">
                <h2 className="card-title">{s.vaccineTitle}</h2>
                <p className="text-secondary">{s.vaccineSubtitle}</p>
              </div>

              {salonAlert}

              <div className="cluster">
                <label
                  className="btn btn-secondary upload-btn"
                  htmlFor="vaccine-file-input"
                  aria-disabled={!salonReady}
                >
                  <input
                    id="vaccine-file-input"
                    type="file"
                    accept="image/*"
                    className="visually-hidden"
                    disabled={!salonReady}
                    onChange={handleVaccineFileChange}
                  />
                  <FileCheck2 size={16} aria-hidden="true" />
                  {s.uploadVaccineBtn}
                </label>
                <button
                  type="button"
                  className="btn btn-quiet"
                  id="sample-vaccine-btn"
                  disabled={verifyingVaccine}
                  onClick={() => runVaccineVerification()}
                >
                  <Sparkles size={15} aria-hidden="true" />
                  {verifyingVaccine ? s.verifyingVaccine : s.useSampleVaccine}
                </button>
              </div>

              {vaccine.status !== "missing" && (
                <div className="panel-muted stack-4">
                  <div className="stack-1">
                    <div className="vaccine-head">
                      <strong>{vaccine.clinicName}</strong>
                      {/* The badge states the record's status; "Verified" only when no date runs out soon. */}
                      {vaccine.providerUsed === "demo" ? (
                        <span className="badge badge-amber">{t.demo.sampleBadgeShort}</span>
                      ) : vaccine.status === "expiring_soon" ? (
                        <span className="badge badge-amber">{t.dashboard.vaxExpiring}</span>
                      ) : (
                        <span className="badge badge-sage">
                          <CheckCircle2 size={12} aria-hidden="true" />
                          {fmt(s.vaccineVerified, { percent: Math.round(vaccine.confidence * 100) })}
                        </span>
                      )}
                    </div>
                    {vaccine.providerUsed === "demo" && (
                      <p className="field-help">{t.demo.sampleBadge}</p>
                    )}
                  </div>
                  <dl className="meta-grid">
                    <div>
                      <dt>{s.vaccineRabies}</dt>
                      <dd className="num">{vaccine.rabiesExpiry || "—"}</dd>
                    </div>
                    <div>
                      <dt>{s.vaccineDhpp}</dt>
                      <dd className="num">{vaccine.dhppExpiry || "—"}</dd>
                    </div>
                    <div>
                      <dt>{s.vaccineBordetella}</dt>
                      <dd className="num">{vaccine.bordetellaExpiry || "—"}</dd>
                    </div>
                  </dl>
                </div>
              )}

              {errorAlert}

              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => goToStep(2)}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  {s.back}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  id="step3-continue-btn"
                  onClick={() => goToStep(4)}
                >
                  {vaccine.status === "missing" ? s.skipVaccine : s.continue}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="stack-6">
              <div className="stack-1">
                <h2 className="card-title">{s.waiverTitle}</h2>
                <p className="text-secondary">{s.waiverSubtitle}</p>
              </div>

              {/* The salon's terms must load before the waiver can be read, accepted or signed. */}
              {salonAlert}

              <div className="stack-2">
                <div className="agreement-head">
                  <span className="agreement-title" id="agreement-title">
                    <FileText size={16} aria-hidden="true" />
                    {fmt(s.agreementTitle, { salon: salonName })}
                  </span>
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm"
                    aria-expanded={waiverExpanded}
                    aria-controls="waiver-full-text"
                    onClick={() => setWaiverExpanded((v) => !v)}
                  >
                    {waiverExpanded ? s.showLess : s.showFullText}
                  </button>
                </div>
                <pre
                  id="waiver-full-text"
                  className={`agreement-box${waiverExpanded ? " expanded" : ""}`}
                  role="region"
                  aria-labelledby="agreement-title"
                  tabIndex={0}
                >
                  {salonReady
                    ? fullWaiverText
                    : salonState === "loading"
                      ? t.demo.loading
                      : t.demo.loadError}
                </pre>
              </div>

              {/* Each clause is an affirmative tick; none starts checked. */}
              <div className="stack-2">
                <label className="check-row">
                  <input
                    type="checkbox"
                    id="clause-matting-checkbox"
                    checked={acceptedMatting}
                    disabled={!salonReady}
                    onChange={(e) => setAcceptedMatting(e.target.checked)}
                  />
                  <span>{s.clauseMatting}</span>
                </label>
                {seniorApplies && (
                  <label className="check-row">
                    <input
                      type="checkbox"
                      id="clause-senior-checkbox"
                      checked={acceptedSenior}
                      disabled={!salonReady}
                      onChange={(e) => setAcceptedSenior(e.target.checked)}
                    />
                    <span>{s.clauseSenior}</span>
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
                  <span>{fmt(s.clauseCancel, { hours: cancelHours })}</span>
                </label>
              </div>

              <div className="field-grid">
                <div className="field">
                  <label htmlFor="owner-name">{s.ownerName}</label>
                  <input
                    id="owner-name"
                    className="input"
                    autoComplete="name"
                    placeholder={s.ownerNamePlaceholder}
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="owner-phone">{s.ownerPhone}</label>
                  <input
                    id="owner-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    className="input"
                    placeholder="(604) 555-0123"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="owner-email">{s.ownerEmail}</label>
                  <input
                    id="owner-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    className="input"
                    placeholder="alex@example.ca"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="preferred-date">{s.preferredDate}</label>
                  <input
                    id="preferred-date"
                    className="input"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                  />
                </div>
              </div>

              {salonReady ? (
                <SignaturePad
                  key={termsVersion}
                  onChange={setSignatureDataUrl}
                  defaultTypedName={ownerName}
                />
              ) : (
                <p id="signature-unavailable" className="field-help">
                  {salonState === "loading" ? t.demo.loading : t.demo.loadError}
                </p>
              )}

              {errorAlert}

              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submitting}
                  onClick={() => goToStep(3)}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  {s.back}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  id="submit-intake-btn"
                  disabled={submitting || verifyingVaccine || !salonReady}
                  onClick={handleSubmitAll}
                >
                  <CheckCircle2 size={16} aria-hidden="true" />
                  {submitting ? s.submitting : s.submitIntake}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default function IntakePage() {
  // "Submit another pet" remounts the form, so nothing from the last pet (consent ticks, signature,
  // vaccine record, owner details) can carry over into the next one.
  const [run, setRun] = useState(0);
  return (
    <Suspense fallback={<div className="intake-shell" />}>
      <IntakeContent
        key={run}
        fresh={run > 0}
        onRestart={() => {
          setRun((r) => r + 1);
          window.scrollTo(0, 0);
        }}
      />
    </Suspense>
  );
}
