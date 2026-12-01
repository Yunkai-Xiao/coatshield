// Repo implementation 1: the sandboxed JSON demo store (./store.ts), behind the async interfaces.
// Results are deep copies: the store's views share nested objects (seed cards, the default salon)
// with module constants, which callers must not be able to change.
import type { Repos } from "../types";
import {
  addIntake,
  deleteIntake,
  getSalonConfig,
  isKnownIntakeId,
  listIntakes,
  updateIntake,
  updateSalonPolicy,
} from "./store";

const copy = <T>(value: T): T => structuredClone(value);

export const jsonRepos: Repos = {
  intakes: {
    list: async (scope) => copy(listIntakes(scope.sandboxId)),
    exists: async (scope, id) => isKnownIntakeId(scope.sandboxId, id),
    add: async (scope, record) => copy(addIntake(scope.sandboxId, copy(record))),
    update: async (scope, id, patch) => copy(updateIntake(scope.sandboxId, id, patch)),
    remove: async (scope, id) => deleteIntake(scope.sandboxId, id),
  },
  salons: {
    get: async (scope) => copy(getSalonConfig(scope.sandboxId)),
    updatePolicy: async (scope, patch) => copy(updateSalonPolicy(scope.sandboxId, patch)),
  },
};
