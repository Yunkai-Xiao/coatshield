// Records → response bodies. Every field is named, so a field added to a stored record later
// (a storage path, a salon id) is not sent to the browser unless it is added here on purpose.
import type { IntakeRecord, LocalizedText, SalonConfig } from "@/lib/types";
import type { IntakeCreatedResponse, IntakeDTO, SalonDTO } from "@/shared/api/dto";
import { checkAgreement } from "./agreement";

/** `{ [key]: value }` only when the value is defined: an older record's JSON gains no new keys. */
const optional = <K extends string, V>(key: K, value: V | undefined) =>
  (value !== undefined ? { [key]: value } : {}) as Partial<Record<K, V>>;

const localized = (t: LocalizedText): LocalizedText => ({ en: t.en, zh: t.zh, ja: t.ja, ko: t.ko });

export function toIntakeDTO(r: IntakeRecord): IntakeDTO {
  return {
    id: r.id,
    salonSlug: r.salonSlug,
    createdAt: r.createdAt,
    status: r.status,
    clientLocale: r.clientLocale,
    ownerName: r.ownerName,
    ownerPhone: r.ownerPhone,
    ownerEmail: r.ownerEmail,
    preferredDate: r.preferredDate,
    petName: r.petName,
    petBreed: r.petBreed,
    petWeightLbs: r.petWeightLbs,
    petAgeYears: r.petAgeYears,
    weeksSinceLastGroom: r.weeksSinceLastGroom,
    brushFrequency: r.brushFrequency,
    coatPhotoUrl: r.coatPhotoUrl,
    assessment: {
      detectedBreed: r.assessment.detectedBreed,
      coatType: r.assessment.coatType,
      mattingRisk: r.assessment.mattingRisk,
      mattingZones: [...r.assessment.mattingZones],
      estimatedMinutes: r.assessment.estimatedMinutes,
      extraDematMinutes: r.assessment.extraDematMinutes,
      estimatedPriceMinCAD: r.assessment.estimatedPriceMinCAD,
      estimatedPriceMaxCAD: r.assessment.estimatedPriceMaxCAD,
      shaveDownWarningRequired: r.assessment.shaveDownWarningRequired,
      summary: localized(r.assessment.summary),
      groomerActionNote: localized(r.assessment.groomerActionNote),
      providerUsed: r.assessment.providerUsed,
    },
    temperament: {
      isSenior: r.temperament.isSenior,
      isAnxious: r.temperament.isAnxious,
      dryerSensitive: r.temperament.dryerSensitive,
      pawSensitive: r.temperament.pawSensitive,
      reactiveToDogs: r.temperament.reactiveToDogs,
      medicalNotes: r.temperament.medicalNotes,
    },
    styleSpec: {
      preset: r.styleSpec.preset,
      bodyLength: r.styleSpec.bodyLength,
      facePreference: r.styleSpec.facePreference,
      earPreference: r.styleSpec.earPreference,
      keepWhiskers: r.styleSpec.keepWhiskers,
      customNotes: r.styleSpec.customNotes,
      translatedNotes: localized(r.styleSpec.translatedNotes),
    },
    vaccine: {
      status: r.vaccine.status,
      clinicName: r.vaccine.clinicName,
      rabiesExpiry: r.vaccine.rabiesExpiry,
      dhppExpiry: r.vaccine.dhppExpiry,
      bordetellaExpiry: r.vaccine.bordetellaExpiry,
      confidence: r.vaccine.confidence,
      providerUsed: r.vaccine.providerUsed,
      ...optional("verifiedAt", r.vaccine.verifiedAt),
      // vaccine.verificationId is never sent.
    },
    waiver: {
      signedByName: r.waiver.signedByName,
      signedAt: r.waiver.signedAt,
      signatureDataUrl: r.waiver.signatureDataUrl,
      acceptedMattingClause: r.waiver.acceptedMattingClause,
      acceptedSeniorClause: r.waiver.acceptedSeniorClause,
      acceptedCancellationClause: r.waiver.acceptedCancellationClause,
      ...optional("signatureMethod", r.waiver.signatureMethod),
      ...optional("agreementText", r.waiver.agreementText),
      ...optional("agreementVersion", r.waiver.agreementVersion),
      ...optional("agreementLocale", r.waiver.agreementLocale),
      ...optional("agreementSha256", r.waiver.agreementSha256),
      agreementCheck: checkAgreement(r.waiver),
    },
    ...(r.internalGroomerNote !== undefined ? { internalGroomerNote: r.internalGroomerNote } : {}),
  };
}

export function toIntakeCreatedDTO(r: IntakeRecord): IntakeCreatedResponse["intake"] {
  return {
    id: r.id,
    status: r.status,
    createdAt: r.createdAt,
    waiver: {
      signedByName: r.waiver.signedByName,
      agreementVersion: r.waiver.agreementVersion ?? "",
      agreementSha256: r.waiver.agreementSha256 ?? "",
    },
  };
}

export function toSalonDTO(s: SalonConfig): SalonDTO {
  return {
    slug: s.slug,
    name: s.name,
    city: s.city,
    address: s.address,
    phone: s.phone,
    currency: s.currency,
    dematRatePer15Min: s.dematRatePer15Min,
    cancellationHours: s.cancellationHours,
    noShowFeePercent: s.noShowFeePercent,
    seniorSurcharge: s.seniorSurcharge,
    threeStrikeMattingRule: s.threeStrikeMattingRule,
    languages: [...s.languages],
  };
}
