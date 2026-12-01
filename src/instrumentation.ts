import type { Instrumentation } from "next";
import { errorFields, logEvent } from "./server/log";

// Server errors that Next catches outside our route handlers' own try/catch (page rendering,
// anything thrown before `handle`). One log line: the route file path, the method and the error
// class. Never request.path (it carries the query string) and never request.headers.
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  logEvent("error", "request.error", {
    route: context.routePath,
    method: request.method,
    ...errorFields(err),
  });
};
