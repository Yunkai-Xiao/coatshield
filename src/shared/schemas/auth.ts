import { z } from "zod";

// Sign-in request bodies (POST /api/v1/auth/email, /auth/confirm and /auth/password).

/** Trimmed, lower-cased, at most 254 characters (the SMTP path limit). */
export const EmailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const SignInEmailRequestSchema = z.strictObject({
  email: EmailSchema,
  // Validated later by safeNextPath; anything unsafe or too long becomes /dashboard. Generous
  // here so an odd return address never blocks sign-in.
  next: z.string().max(1024).optional(),
});
export type SignInEmailRequest = z.infer<typeof SignInEmailRequestSchema>;

/** The address plus the 6-digit code from its email (typed in, or carried by the emailed link). */
export const ConfirmRequestSchema = z.strictObject({
  email: EmailSchema,
  code: z.string().regex(/^[0-9]{6}$/),
});
export type ConfirmRequest = z.infer<typeof ConfirmRequestSchema>;

/** The temporary test account's sign-in (docs/plans/2026-12-02-test-login.md). The password's
 *  8-character minimum applies to the configured value only: a short submitted one is just wrong. */
export const PasswordSignInRequestSchema = z.strictObject({
  email: EmailSchema,
  // 256 UTF-16 units: room for the longest accepted configured value (128 code points).
  password: z.string().min(1).max(256),
  next: z.string().max(1024).optional(),
});
export type PasswordSignInRequest = z.infer<typeof PasswordSignInRequestSchema>;
