import type { Express } from "express";
import serverless from "serverless-http";
import { createBaseApp } from "../app";
import { parseEventBody } from "./netlifyBody";

export function createNetlifyHandler(mount: (app: Express) => void) {
  const app = createBaseApp();
  mount(app);

  const server = serverless(app, {
    request(req: any, event: any) {
      const parsed = parseEventBody(event);
      if (parsed !== undefined) {
        req.body = parsed;
      }
    },
  });

  return async (event: any, context: any) => server(event, context);
}
