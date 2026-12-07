import "dotenv/config";
import { createBaseApp } from "./app";
import { loginIpLimiter, loginLimiter, sensitiveActionLimiter, verifyEmailPinLimiter } from "./middleware/security";
import { loginRouter, registerRouter } from "./routes/auth";
import emailRoutes from "./routes/email";
import dataRoutes from "./routes/data";
import documentsRoutes from "./routes/documents";
import offlineVerifyRoutes from "./routes/offlineVerify";

export function createServer() {
  const app = createBaseApp();

  app.get("/api/ping", (_req, res) => {
    const ping = process.env.PING_MESSAGE ?? "ping";
    res.json({ message: ping });
  });

  app.use("/api/auth/login", loginIpLimiter, loginLimiter, loginRouter);
  app.use("/api/auth/register", sensitiveActionLimiter, registerRouter);
  app.use("/api/auth/send-verification-pin", sensitiveActionLimiter);
  app.use("/api/auth/verify-email-pin", sensitiveActionLimiter, verifyEmailPinLimiter);
  app.use("/api/auth", emailRoutes);

  app.use("/api/data", dataRoutes);
  app.use("/api/documents", documentsRoutes);
  app.use("/api/offline", offlineVerifyRoutes);

  return app;
}
