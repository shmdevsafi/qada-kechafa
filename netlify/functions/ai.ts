import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import aiRoutes from "../../server/routes/ai";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/ai", aiRoutes);
});
