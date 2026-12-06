import { createNetlifyHandler } from "../../server/lib/netlifyFunction";

export const handler = createNetlifyHandler((app) => {
  app.get("/api/ping", (_req, res) => {
    res.json({ message: process.env.PING_MESSAGE ?? "ping" });
  });
});
