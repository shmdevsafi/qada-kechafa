import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import badgesRoutes from "../../server/routes/badges";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/badges", badgesRoutes);
});
