import type { ReadScope, WriteScope } from "../repos/types";

/**
 * Who is calling, as the services see it. Route handlers pass one in; they never build a scope.
 * `read` never sets a cookie; `ensure` may. Call `ensure` immediately before the write.
 */
export interface VisitorSession {
  read(): Promise<ReadScope>;
  ensure(): Promise<WriteScope>;
}
