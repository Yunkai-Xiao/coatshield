// Records ↔ rows of the app schema (supabase/migrations). Pure: no driver, no server-only import,
// so the mapping is unit-tested without a database and reused by the seed script.
//
// Every field is named in both directions: a column added later is not read into a record, and a
// record field added later is not written, unless it is added here on purpose.
import { createHash } from "node:crypto";
import type {
  CoatAssessment,
  IntakeRecord,
  IntakeStatus,
  Locale,
  SalonConfig,
  SignedWaiver,
  StyleSpec,
  TemperamentProfile,
  VaccineRecord,
} from "@/lib/types";

/**
 * The sandbox's key in app.demo_sandboxes: hex SHA-256 of the cookie value. The cookie is a
 * bearer secret, so the database never stores it.
 */
export function sandboxKey(sid: string): string {
  return createHash("sha256").update(sid, "utf8").digest("hex");
}

/** UTF-8 size of the record as stored (app.intakes.payload_bytes, for the byte ceiling). */
export function payloadBytes(record: IntakeRecord): number {
  return Buffer.byteLength(JSON.stringify(record), "utf8");
}

/** The columns of app.intakes that hold record data (not id, salon_id, sandbox_id, source). */
export interface IntakeDataRow {
  public_id: string;
  status: IntakeStatus;
  client_locale: Locale;
  owner_name: string;
  owner_phone: string;
  owner_email: string;
  preferred_date: string;
  pet_name: string;
  pet_breed: string;
  pet_weight_lbs: number;
  pet_age_years: number;
  weeks_since_last_groom: number;
  brush_frequency: IntakeRecord["brushFrequency"];
  coat_photo_url: string;
  assessment: CoatAssessment;
  temperament: TemperamentProfile;
  style_spec: StyleSpec;
  vaccine: VaccineRecord;
  waiver: SignedWaiver;
  internal_groomer_note: string | null;
  payload_bytes: number;
  created_at: Date;
}

/** The data columns, listed once: inserts, the seed upsert and the sandbox seed copy use it. */
export const INTAKE_DATA_COLUMNS = [
  "public_id",
  "status",
  "client_locale",
  "owner_name",
  "owner_phone",
  "owner_email",
  "preferred_date",
  "pet_name",
  "pet_breed",
  "pet_weight_lbs",
  "pet_age_years",
  "weeks_since_last_groom",
  "brush_frequency",
  "coat_photo_url",
  "assessment",
  "temperament",
  "style_spec",
  "vaccine",
  "waiver",
  "internal_groomer_note",
  "payload_bytes",
  "created_at",
] as const satisfies readonly (keyof IntakeDataRow)[];

/** The data columns of a record. The repo adds salon_id, sandbox_id and source; salonSlug is not stored. */
export function intakeToRow(record: IntakeRecord): IntakeDataRow {
  return {
    public_id: record.id,
    status: record.status,
    client_locale: record.clientLocale,
    owner_name: record.ownerName,
    owner_phone: record.ownerPhone,
    owner_email: record.ownerEmail,
    preferred_date: record.preferredDate,
    pet_name: record.petName,
    pet_breed: record.petBreed,
    pet_weight_lbs: record.petWeightLbs,
    pet_age_years: record.petAgeYears,
    weeks_since_last_groom: record.weeksSinceLastGroom,
    brush_frequency: record.brushFrequency,
    coat_photo_url: record.coatPhotoUrl,
    assessment: record.assessment,
    temperament: record.temperament,
    style_spec: record.styleSpec,
    vaccine: record.vaccine,
    waiver: record.waiver,
    internal_groomer_note: record.internalGroomerNote ?? null,
    payload_bytes: payloadBytes(record),
    created_at: new Date(record.createdAt),
  };
}

/** A row as read back: the driver parses jsonb and returns timestamptz as a Date. */
export function rowToIntake(row: IntakeDataRow, salonSlug: string): IntakeRecord {
  const record: IntakeRecord = {
    id: row.public_id,
    salonSlug,
    createdAt: row.created_at.toISOString(),
    status: row.status,
    clientLocale: row.client_locale,
    ownerName: row.owner_name,
    ownerPhone: row.owner_phone,
    ownerEmail: row.owner_email,
    preferredDate: row.preferred_date,
    petName: row.pet_name,
    petBreed: row.pet_breed,
    petWeightLbs: row.pet_weight_lbs,
    petAgeYears: row.pet_age_years,
    weeksSinceLastGroom: row.weeks_since_last_groom,
    brushFrequency: row.brush_frequency,
    coatPhotoUrl: row.coat_photo_url,
    assessment: row.assessment,
    temperament: row.temperament,
    styleSpec: row.style_spec,
    vaccine: row.vaccine,
    waiver: row.waiver,
  };
  if (row.internal_groomer_note !== null) record.internalGroomerNote = row.internal_groomer_note;
  return record;
}

/** The data columns of app.salons (not id, plan, is_demo, timestamps). */
export interface SalonDataRow {
  slug: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  currency: SalonConfig["currency"];
  /** numeric(8,2): the driver returns it as a string. */
  demat_rate_per_15_min: string | number;
  cancellation_hours: number;
  no_show_fee_percent: number;
  /** numeric(8,2): the driver returns it as a string. */
  senior_surcharge: string | number;
  three_strike_matting_rule: boolean;
  languages: Locale[];
}

export const SALON_DATA_COLUMNS = [
  "slug",
  "name",
  "city",
  "address",
  "phone",
  "currency",
  "demat_rate_per_15_min",
  "cancellation_hours",
  "no_show_fee_percent",
  "senior_surcharge",
  "three_strike_matting_rule",
  "languages",
] as const satisfies readonly (keyof SalonDataRow)[];

export function rowToSalon(row: SalonDataRow): SalonConfig {
  return {
    slug: row.slug,
    name: row.name,
    city: row.city,
    address: row.address,
    phone: row.phone,
    currency: row.currency,
    dematRatePer15Min: Number(row.demat_rate_per_15_min),
    cancellationHours: row.cancellation_hours,
    noShowFeePercent: row.no_show_fee_percent,
    seniorSurcharge: Number(row.senior_surcharge),
    threeStrikeMattingRule: row.three_strike_matting_rule,
    languages: [...row.languages],
  };
}

/** For the seed script. */
export function salonToRow(salon: SalonConfig): SalonDataRow {
  return {
    slug: salon.slug,
    name: salon.name,
    city: salon.city,
    address: salon.address,
    phone: salon.phone,
    currency: salon.currency,
    demat_rate_per_15_min: salon.dematRatePer15Min,
    cancellation_hours: salon.cancellationHours,
    no_show_fee_percent: salon.noShowFeePercent,
    senior_surcharge: salon.seniorSurcharge,
    three_strike_matting_rule: salon.threeStrikeMattingRule,
    languages: [...salon.languages],
  };
}
