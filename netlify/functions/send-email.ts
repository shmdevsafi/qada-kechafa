import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import { sensitiveActionLimiter, verifyEmailPinLimiter } from "../../server/middleware/security";
import emailRoutes from "../../server/routes/email";
import sendMemberDocumentsRoutes from "../../server/routes/sendMemberDocuments";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/auth/send-verification-pin", sensitiveActionLimiter);
  app.use("/api/auth/verify-email-pin", sensitiveActionLimiter, verifyEmailPinLimiter);
  app.use("/api/auth", emailRoutes);
  app.use("/api/members", sendMemberDocumentsRoutes);
});
