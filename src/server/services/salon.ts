// Salon policy rules: who sees which policy, and how submitted values are rounded.
import type { AIProviderMode, SalonConfig } from "@/lib/types";
import { AGREEMENT_VERSION } from "@/shared/agreement";
import { pickPolicyFields, type SalonPolicyUpdate } from "@/shared/schemas/salon";
import type { AiPort } from "../ai/types";
import type { Repos } from "../repos/types";
import type { VisitorSession } from "./types";

const round2 = (n: number | undefined) => (n === undefined ? undefined : Math.round(n * 100) / 100);
const round0 = (n: number | undefined) => (n === undefined ? undefined : Math.round(n));

/**
 * Only the editable policy fields, with money to cents and hours/percentages to whole numbers;
 * fields left out stay out.
 */
export function roundPolicy(patch: SalonPolicyUpdate): SalonPolicyUpdate {
  return pickPolicyFields({
    name: patch.name,
    city: patch.city,
    dematRatePer15Min: round2(patch.dematRatePer15Min),
    cancellationHours: round0(patch.cancellationHours),
    noShowFeePercent: round0(patch.noShowFeePercent),
    seniorSurcharge: round2(patch.seniorSurcharge),
    threeStrikeMattingRule: patch.threeStrikeMattingRule,
  });
}

export interface SalonView {
  salon: SalonConfig;
  activeProvider: AIProviderMode;
  /** The agreement version this server builds and accepts (A2). */
  agreementVersion: string;
}

export function createSalonService({ repos, ai }: { repos: Repos; ai: AiPort }) {
  return {
    async get(session: VisitorSession): Promise<SalonView> {
      const salon = await repos.salons.get(await session.read());
      return { salon, activeProvider: ai.activeProvider(), agreementVersion: AGREEMENT_VERSION };
    },

    /** Stores the visitor's overrides in their own sandbox only. */
    async updatePolicy(session: VisitorSession, patch: SalonPolicyUpdate): Promise<SalonView> {
      const rounded = roundPolicy(patch);
      const salon = await repos.salons.updatePolicy(await session.ensure(), rounded);
      return { salon, activeProvider: ai.activeProvider(), agreementVersion: AGREEMENT_VERSION };
    },
  };
}

export type SalonService = ReturnType<typeof createSalonService>;
