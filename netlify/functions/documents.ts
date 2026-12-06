import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import documentsRoutes from "../../server/routes/documents";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/documents", documentsRoutes);
});
