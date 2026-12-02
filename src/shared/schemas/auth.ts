import { z } from "zod";

// Sign-in request bodies (POST /api/v1/auth/email and /auth/confirm).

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
