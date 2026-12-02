// Sealing and checking a stored agreement (A2). The hash detects a stored text that was changed or
// damaged without its hash, and gives owner and salon a short reference to compare copies; it is
// not a keyed signature (see docs/plans/2026-12-02-waiver-vaccine-integrity.md, open question 9).
import { createHash } from "node:crypto";
import type { SignedWaiver } from "@/lib/types";
import type { BuiltAgreement } from "@/shared/agreement";
import type { AgreementCheck } from "@/shared/api/dto";

export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** The fields stored on the waiver for an agreement the server built and the page matched. */
export function sealAgreement(built: BuiltAgreement) {
  return {
    agreementText: built.text,
    agreementVersion: built.version,
    agreementLocale: built.locale,
    agreementSha256: sha256Hex(built.text),
  };
}

/**
 * `not_stored` only for a card stored before agreements were (no text and no hash); `ok` only when
 * a string text and its hash agree. Anything else (a missing half, a damaged value) is `mismatch`,
 * never an exception: one damaged card must not take the whole queue down.
 */
export function checkAgreement(waiver: Pick<SignedWaiver, "agreementText" | "agreementSha256">): AgreementCheck {
  const text: unknown = waiver.agreementText;
  const sha: unknown = waiver.agreementSha256;
  if (text === undefined && sha === undefined) return "not_stored";
  if (typeof text !== "string" || typeof sha !== "string") return "mismatch";
  return sha === sha256Hex(text) ? "ok" : "mismatch";
}
