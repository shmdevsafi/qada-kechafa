import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import offlineVerifyRoutes from "../../server/routes/offlineVerify";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/offline", offlineVerifyRoutes);
});
