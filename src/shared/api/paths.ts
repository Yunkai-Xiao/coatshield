// The API's URLs, for every caller in the browser. /api/* (unversioned) are deprecated aliases.
export const API_BASE = "/api/v1";

export const apiPaths = {
  intakes: `${API_BASE}/intakes`,
  intake: (id: string) => `${API_BASE}/intakes/${encodeURIComponent(id)}`,
  salon: `${API_BASE}/salon`,
  analyzeCoat: `${API_BASE}/analyze-coat`,
  verifyVaccine: `${API_BASE}/verify-vaccine`,
  detectBreed: `${API_BASE}/detect-breed`,
  health: `${API_BASE}/health`,
  me: `${API_BASE}/me`,
  authEmail: `${API_BASE}/auth/email`,
  authConfirm: `${API_BASE}/auth/confirm`,
  authPassword: `${API_BASE}/auth/password`,
  authLogout: `${API_BASE}/auth/logout`,
} as const;
