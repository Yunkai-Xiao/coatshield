import "server-only";
// Composition root: the only file that picks implementations. Phase 3 swaps `jsonRepos` for the
// Postgres repos here and nowhere else.
import { liveAi } from "./ai/provider";
import { jsonRepos } from "./repos/json";
import { createAiService } from "./services/ai";
import { createIntakeService, newIntakeId } from "./services/intakes";
import { createSalonService } from "./services/salon";

export const intakeService = createIntakeService({
  repos: jsonRepos,
  ai: liveAi,
  now: () => new Date(),
  newId: newIntakeId,
});

export const salonService = createSalonService({ repos: jsonRepos, ai: liveAi });

export const aiService = createAiService({ repos: jsonRepos, ai: liveAi });
