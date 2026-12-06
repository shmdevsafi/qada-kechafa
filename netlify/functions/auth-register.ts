import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import { sensitiveActionLimiter } from "../../server/middleware/security";
import { registerRouter } from "../../server/routes/auth";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/auth/register", sensitiveActionLimiter, registerRouter);
});
