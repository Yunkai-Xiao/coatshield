import { createMemoryAccounts } from "@/server/repos/memory";
import { accountContract } from "./account-contract";

accountContract("memory accounts", () => createMemoryAccounts());
