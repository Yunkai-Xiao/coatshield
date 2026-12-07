# Sign-in email templates

The owner pastes these into the Supabase dashboard. Nothing in the repo deploys them.

**Custom SMTP first.** Supabase stopped template editing for Free projects created on or after 3 June 2026 that send through its built-in sender ([changelog](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)). `coatshield-prod` is such a project, so these templates can be saved only after a custom SMTP sender is configured (Authentication → Emails → SMTP Settings), or on a paid plan. The default template's `{{ .ConfirmationURL }}` link does not work with our sign-in, so production sign-in stays off (no `SUPABASE_*` secrets in the GitHub Environment `production`) until these templates are in place.

**Turn click tracking off** in the SMTP provider (and any link rewriting). A tracking redirect can drop the `#…` part of the link, and the page then says the link is invalid. Before turning sign-in on, send yourself one email and check that its link opens `https://groomshield.aokanalab.com/auth/confirm` directly and shows **Continue**.

| Dashboard template (Authentication → Emails → Templates) | File | Subject |
| :--- | :--- | :--- |
| **Magic Link** | `magic-link.html` | `Your GroomShield sign-in link / 登录链接 / ログインリンク / 로그인 링크` |
| **Confirm signup** | `confirm-signup.html` | the same subject |

Paste both. Supabase's docs say passwordless sign-in uses the Magic Link template. They do not say which template a brand-new address gets when "Confirm email" is on, so the Confirm signup template carries the same link and code.

## Rules for editing

- The link must stay exactly `{{ .SiteURL }}/auth/confirm#email={{ .Email }}&amp;code={{ .Token }}`. It carries the same address and 6-digit code the person could type, so one per-address attempt limit covers both ways in. Do not switch to `{{ .TokenHash }}`: Supabase derives it from the address and the code, so it would be a second, separately limited way to guess the same code. Both values are in the fragment (after `#`), so they never reach a server log or a `Referer` header. The page signs in only when the person presses **Continue**, so a mail scanner that opens the link cannot use it up.
- Never use `{{ .ConfirmationURL }}`. That link signs in on a plain GET, through Supabase's own redirect, and bypasses our session.
- `{{ .Token }}` is the 6-digit code. It lets someone sign in from a phone whose mail app opens links in its own browser.
- `{{ .SiteURL }}` is Authentication → URL Configuration → **Site URL**. It must be `https://groomshield.aokanalab.com`.
- Variable names were checked against Supabase's email-template docs (2026-12-02).
- No images, no tracking pixels, no external fonts.
