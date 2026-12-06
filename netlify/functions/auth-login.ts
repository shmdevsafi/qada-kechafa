import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import { loginIpLimiter, loginLimiter } from "../../server/middleware/security";
import { loginRouter } from "../../server/routes/auth";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/auth/login", loginIpLimiter, loginLimiter, loginRouter);
});
