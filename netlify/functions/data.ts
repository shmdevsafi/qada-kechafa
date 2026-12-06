import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import dataRoutes from "../../server/routes/data";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/data", dataRoutes);
});
