import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import sessionsRoutes from "../../server/routes/sessions";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/sessions", sessionsRoutes);
});
