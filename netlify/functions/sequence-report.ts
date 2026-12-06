import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import { requireAuth } from "../../server/middleware/requireAuth";
import { noStore } from "../../server/middleware/security";
import { aiLimiter } from "../../server/routes/ai";
import sequenceReportRoutes from "../../server/routes/sequenceReport";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/ai/sequence-report", requireAuth, noStore, aiLimiter, sequenceReportRoutes);
});
