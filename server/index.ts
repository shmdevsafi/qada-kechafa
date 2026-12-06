import "dotenv/config";
import { createBaseApp } from "./app";
import { loginIpLimiter, loginLimiter, noStore, sensitiveActionLimiter, verifyEmailPinLimiter } from "./middleware/security";
import { requireAuth } from "./middleware/requireAuth";
import { loginRouter, registerRouter } from "./routes/auth";
import attendanceRoutes from "./routes/attendance";
import badgesRoutes from "./routes/badges";
import membershipRoutes from "./routes/membership";
import sessionsRoutes from "./routes/sessions";
import membersRoutes from "./routes/members";
import emailRoutes from "./routes/email";
import pendingRegistrationsRoutes from "./routes/pendingRegistrations";
import sendMemberDocumentsRoutes from "./routes/sendMemberDocuments";
import dataRoutes from "./routes/data";
import documentsRoutes from "./routes/documents";
import aiRoutes, { aiLimiter } from "./routes/ai";
import sequenceReportRoutes from "./routes/sequenceReport";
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

  // Montée avant /api/ai : ce routeur répond toujours, et les garde-fous
  // de aiRoutes ne doivent pas être appliqués une seconde fois.
  app.use("/api/ai/sequence-report", requireAuth, noStore, aiLimiter, sequenceReportRoutes);
  app.use("/api/ai", aiRoutes);

  app.use("/api/data", dataRoutes);
  app.use("/api/documents", documentsRoutes);
  app.use("/api/offline", offlineVerifyRoutes);
  app.use("/api/attendance", attendanceRoutes);
  app.use("/api/badges", badgesRoutes);
  app.use("/api/membership", membershipRoutes);
  app.use("/api/sessions", sessionsRoutes);
  app.use("/api/members", membersRoutes);
  app.use("/api/pending-registrations", pendingRegistrationsRoutes);
  app.use("/api/members", sendMemberDocumentsRoutes);

  return app;
}
