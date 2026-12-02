// The route handlers under test, by stable names. When routes move, only this file changes.
export * as intakes from "@/app/api/v1/intakes/route";
export * as intakeById from "@/app/api/v1/intakes/[id]/route";
export * as salon from "@/app/api/v1/salon/route";
export * as analyzeCoat from "@/app/api/v1/analyze-coat/route";
export * as verifyVaccine from "@/app/api/v1/verify-vaccine/route";
export * as detectBreed from "@/app/api/v1/detect-breed/route";
export * as health from "@/app/api/v1/health/route";
export * as me from "@/app/api/v1/me/route";
export * as authEmail from "@/app/api/v1/auth/email/route";
export * as authConfirm from "@/app/api/v1/auth/confirm/route";
export * as authPassword from "@/app/api/v1/auth/password/route";
export * as authLogout from "@/app/api/v1/auth/logout/route";
