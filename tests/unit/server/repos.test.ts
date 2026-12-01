import { newDemoSid } from "@/server/demo-sid";
import { jsonRepos } from "@/server/repos/json";
import { createMemoryRepos } from "@/server/repos/memory";
import { TEST_SALON } from "../../helpers/fixtures";
import { repoContract } from "./repo-contract";

repoContract("json", () => ({
  repos: jsonRepos,
  baseline: 3,
  scopeA: { sandboxId: newDemoSid(Date.now()) },
  scopeB: { sandboxId: newDemoSid(Date.now()) },
}));

repoContract("memory", () => ({
  repos: createMemoryRepos({ salon: TEST_SALON }),
  baseline: 0,
  scopeA: { sandboxId: "sandbox-a" },
  scopeB: { sandboxId: "sandbox-b" },
}));
