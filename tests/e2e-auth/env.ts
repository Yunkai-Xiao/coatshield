// Shared by playwright.auth.config.ts, the setup and the spec.
export const AUTH_PORT = 3101;
export const AUTH_BASE_URL = `http://127.0.0.1:${AUTH_PORT}`;
/** Set by global setup for the workers: the stand-in identity provider's base URL. */
export const FAKE_GOTRUE_ENV = "E2E_FAKE_GOTRUE_URL";
/** Set by global setup for the workers: the test login's made-up address and password. */
export const TEST_LOGIN_EMAIL_ENV = "E2E_TEST_LOGIN_EMAIL";
export const TEST_LOGIN_PASSWORD_ENV = "E2E_TEST_LOGIN_PASSWORD";
